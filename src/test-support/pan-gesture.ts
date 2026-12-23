/**
 * Drives a React Native `PanResponder` (the `panHandlers` props of a rendered host view) with a
 * single finger, without a device. Test-only.
 */
import { act } from '@testing-library/react-native';

type Handlers = Record<string, ((event: unknown) => unknown) | undefined>;
type Point = { x: number; y: number };

export function createPanDriver(handlers: Handlers, start: Point = { x: 300, y: 50 }) {
  let time = 1000;
  let previous = { ...start, time };
  let current = { ...start, time };

  const event = (active: boolean) => ({
    touchHistory: {
      indexOfSingleActiveTouch: 0,
      mostRecentTimeStamp: current.time,
      numberActiveTouches: active ? 1 : 0,
      touchBank: [
        {
          touchActive: active,
          startPageX: start.x,
          startPageY: start.y,
          startTimeStamp: 1000,
          currentPageX: current.x,
          currentPageY: current.y,
          currentTimeStamp: current.time,
          previousPageX: previous.x,
          previousPageY: previous.y,
          previousTimeStamp: previous.time,
        },
      ],
    },
    nativeEvent: { pageX: current.x, pageY: current.y, timestamp: current.time, touches: active ? [{}] : [] },
    timeStamp: current.time,
  });
  const call = (name: string, active = true) => handlers[name]?.(event(active));
  /** Handlers update React state and Animated values: run each step inside `act`. */
  const inAct = async <T,>(step: () => T): Promise<T> => {
    let value!: T;
    await act(async () => {
      value = step();
    });
    return value;
  };

  let granted = false;
  return {
    /** Finger down at `start`. */
    down: () =>
      inAct(() => {
        call('onStartShouldSetResponderCapture');
        call('onStartShouldSetResponder');
        call('onResponderStart');
      }),
    /** Finger moves to `start + (dx, dy)` over `ms`. Returns whether the row took the gesture. */
    move: (dx: number, dy = 0, ms = 50) =>
      inAct(() => {
        previous = current;
        time += ms;
        current = { x: start.x + dx, y: start.y + dy, time };
        if (!granted) {
          const takes = Boolean(call('onMoveShouldSetResponderCapture') || call('onMoveShouldSetResponder'));
          if (takes) {
            granted = true;
            call('onResponderGrant');
          }
          return takes;
        }
        call('onResponderMove');
        return true;
      }),
    /**
     * A whole drag whose travel *after the row takes the gesture* is `dx` / `dy`, over `ms`: a
     * first nudge of `grantNudge` px, then the rest (RN's PanResponder restarts counting at the
     * grant). Returns whether the row took it.
     */
    async drag(dx: number, dy = 0, ms = 400, grantNudge = 0) {
      const nudge = Math.sign(dx) * grantNudge;
      const took = await this.move(nudge, 0, 10);
      return took ? this.move(nudge + dx, dy, ms) : false;
    },
    release: () =>
      inAct(() => {
        previous = current;
        time += 1;
        current = { ...current, time };
        call('onResponderRelease', false);
        call('onResponderEnd', false);
        granted = false;
      }),
    terminate: () =>
      inAct(() => {
        call('onResponderTerminate');
        granted = false;
      }),
    /** Whether the responder may be taken away from the row mid-drag (it must not). */
    canBeTerminated() {
      return Boolean(call('onResponderTerminationRequest'));
    },
  };
}
