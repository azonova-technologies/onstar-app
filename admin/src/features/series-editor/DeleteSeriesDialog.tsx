import { useEffect, useRef, useState } from 'react';

import { canDeleteSeries, deleteConfirmMatches } from './editor-rules';

type Props = {
  title: string;
  status: string;
  episodeCount: number;
  busy: boolean;
  error: string | null;
  onCancel: () => void;
  onConfirm: () => void;
};

/** Wireframe p.5 #13: typed confirmation. Blocked entirely while the series is live. */
export function DeleteSeriesDialog({ title, status, episodeCount, busy, error, onCancel, onConfirm }: Props) {
  const [typed, setTyped] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const allowed = canDeleteSeries(status);

  useEffect(() => {
    (inputRef.current ?? closeRef.current)?.focus();
  }, []);

  // Modal behavior: Escape cancels, and Tab cycles within the dialog (focus trap).
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onCancel();
        return;
      }
      if (event.key !== 'Tab') return;
      const focusables = dialogRef.current?.querySelectorAll<HTMLElement>('input, button:not([disabled])');
      if (!focusables || focusables.length === 0) return;
      const first = focusables.item(0);
      const last = focusables.item(focusables.length - 1);
      if (event.shiftKey && document.activeElement === first) {
        last.focus();
        event.preventDefault();
      } else if (!event.shiftKey && document.activeElement === last) {
        first.focus();
        event.preventDefault();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [onCancel]);

  return (
    <div className="fixed inset-0 z-20 flex items-center justify-center bg-black/70">
      <div ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby="delete-title" className="w-[28rem] rounded-xl border-2 border-line bg-surface p-6">
        <h2 id="delete-title" className="text-xl font-extrabold">
          Delete “{title}”?
        </h2>
        {allowed ? (
          <>
            <p className="mt-2 text-sm text-neutral-700">
              This {status} series and its {episodeCount} episode{episodeCount === 1 ? '' : 's'} are removed for good. Live series must be
              unpublished first.
            </p>
            <label htmlFor="delete-confirm" className="mt-4 block text-sm font-bold">
              Type the series title to confirm
            </label>
            <input
              id="delete-confirm"
              ref={inputRef}
              value={typed}
              onChange={(event) => setTyped(event.target.value)}
              placeholder={title}
              className="mt-1 w-full rounded-lg border-2 border-line px-3 py-1.5"
            />
          </>
        ) : (
          <p role="alert" className="mt-2 text-sm font-semibold text-red-800">
            This series is live. Unpublish it first, then delete it.
          </p>
        )}
        {error ? (
          <p role="alert" className="mt-3 text-sm font-semibold text-red-800">
            {error}
          </p>
        ) : null}
        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            ref={closeRef}
            onClick={onCancel}
            className="rounded-lg border-2 border-line px-4 py-2 text-sm font-semibold hover:bg-neutral-100"
          >
            {allowed ? 'Cancel' : 'Close'}
          </button>
          {allowed ? (
            <button
              type="button"
              disabled={busy || !deleteConfirmMatches(typed, title)}
              onClick={onConfirm}
              className="rounded-lg bg-red-700 px-4 py-2 text-sm font-semibold text-white enabled:hover:bg-red-600 disabled:opacity-40"
            >
              Delete series
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
}
