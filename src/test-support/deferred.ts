/**
 * A promise the test settles by hand. Use it to hold a mocked fetch in flight, so a "loading" state can be
 * asserted deterministically: an already-resolved mock can finish during the async `render()` on a slow CI
 * machine, and the loading UI is gone before the first assertion.
 */
export function deferred<T = void>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((settle) => {
    resolve = settle;
  });
  return { promise, resolve };
}
