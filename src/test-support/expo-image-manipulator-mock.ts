/** Stand-in for expo-image-manipulator in Jest: records the chain and "saves" a fixed JPEG. */
export enum SaveFormat {
  JPEG = 'jpeg',
  PNG = 'png',
  WEBP = 'webp',
}

export enum FlipType {
  Vertical = 'vertical',
  Horizontal = 'horizontal',
}

/** "OnStar" as base64: tests check that these bytes are what gets uploaded. */
export const MOCK_JPEG_BASE64 = 'T25TdGFy';
export const MOCK_SAVED_URI = 'file:///manipulated/avatar.jpg';

/** Every chain built, in order: `{ source, actions: [['crop', …], ['resize', …]] }`. */
export const mockManipulations: { source: string; actions: [string, unknown][] }[] = [];
/** Tests set this to make the next render or save fail (an unreadable file). */
export const mockManipulatorFailure: { next: Error | null } = { next: null };

type SavedImage = { uri: string; width: number; height: number; base64?: string };
type Rendered = {
  width: number;
  height: number;
  saveAsync: (options: { format?: SaveFormat; compress?: number; base64?: boolean }) => Promise<SavedImage>;
};
type Chain = {
  crop: (rect: { width: number; height: number }) => Chain;
  resize: (next: { width: number; height: number }) => Chain;
  rotate: () => Chain;
  flip: () => Chain;
  reset: () => Chain;
  renderAsync: () => Promise<Rendered>;
};

function context(source: string, size: { width: number; height: number }): Chain {
  const entry = { source, actions: [] as [string, unknown][] };
  mockManipulations.push(entry);
  let width = size.width;
  let height = size.height;
  const chain: Chain = {
    crop: jest.fn((rect: { width: number; height: number }) => {
      entry.actions.push(['crop', rect]);
      width = rect.width;
      height = rect.height;
      return chain;
    }),
    resize: jest.fn((next: { width: number; height: number }) => {
      entry.actions.push(['resize', next]);
      width = next.width;
      height = next.height;
      return chain;
    }),
    rotate: jest.fn(() => chain),
    flip: jest.fn(() => chain),
    reset: jest.fn(() => chain),
    renderAsync: jest.fn(async () => {
      if (mockManipulatorFailure.next) {
        const error = mockManipulatorFailure.next;
        mockManipulatorFailure.next = null;
        throw error;
      }
      return {
        width,
        height,
        saveAsync: jest.fn(async (options: { format?: SaveFormat; compress?: number; base64?: boolean }) => {
          entry.actions.push(['save', options]);
          return { uri: MOCK_SAVED_URI, width, height, base64: options.base64 ? MOCK_JPEG_BASE64 : undefined };
        }),
      };
    }),
  };
  return chain;
}

/** The size a source "really" has when the picker reports 0 × 0. */
export const mockSourceSize = { width: 1200, height: 800 };

export const ImageManipulator = {
  manipulate: jest.fn((source: string) => context(source, mockSourceSize)),
};
export const useImageManipulator = jest.fn((source: string) => context(source, mockSourceSize));
export const manipulateAsync = jest.fn();
