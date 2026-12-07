import type { Checklist } from './editor-rules';

type Props = {
  checklist: Checklist;
  isLive: boolean;
  busy: boolean;
  onPublish: () => void;
  onUnpublish: () => void;
};

/** Bottom bar of wireframe p.2. Publish is disabled until the checklist passes. */
export function PublishBar({ checklist, isLive, busy, onPublish, onUnpublish }: Props) {
  return (
    <section aria-label="Publish series" className="mt-6 flex items-center justify-between gap-6 rounded-lg border-2 border-line px-4 py-3">
      <div className="min-w-0">
        <ul className="flex flex-wrap gap-x-5 gap-y-1">
          {checklist.items.map((item) => (
            <li key={item.key} className={`text-sm font-semibold ${item.ok ? '' : 'text-neutral-500'}`}>
              <span aria-hidden="true">{item.ok ? '✓' : '○'}</span> {item.label}
              <span className="sr-only">{item.ok ? ' done' : ' missing'}</span>
            </li>
          ))}
        </ul>
        {checklist.heldBackWarning ? (
          <p className="mt-1 text-sm font-semibold text-amber-800">⚠ {checklist.heldBackWarning}</p>
        ) : null}
      </div>
      {isLive ? (
        <button
          type="button"
          disabled={busy}
          onClick={onUnpublish}
          className="shrink-0 rounded-lg border-2 border-line px-4 py-2 text-sm font-semibold enabled:hover:bg-neutral-100 disabled:opacity-40"
        >
          Unpublish series
        </button>
      ) : (
        <button
          type="button"
          disabled={busy || !checklist.canPublish}
          title={checklist.canPublish ? undefined : 'Complete the checklist first'}
          onClick={onPublish}
          className="shrink-0 rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-white enabled:hover:bg-accent-hover disabled:opacity-40"
        >
          Publish series
        </button>
      )}
    </section>
  );
}
