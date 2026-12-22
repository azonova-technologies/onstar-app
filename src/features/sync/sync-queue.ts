/** What the durable retry queue keeps (W3): "this series changed here and the server has not seen it". */
export type SyncKind = 'save' | 'like' | 'progress';

export type DirtyEntry = {
  kind: SyncKind;
  seriesId: string;
  /** Bumped on every change, so a send that finished after a newer change does not clear it. */
  rev: number;
  /** Not sent before this time (ms): throttle for progress, backoff after a failure. */
  notBefore: number;
  attempts: number;
};

export type DirtyMap = Readonly<Record<string, DirtyEntry>>;

/** Progress is sent at most this often per series, apart from pause / episode change / leaving. */
export const PROGRESS_SYNC_INTERVAL_MS = 20_000;

export const entryKey = (kind: SyncKind, seriesId: string) => `${kind}:${seriesId}`;

export function markDirty(
  dirty: DirtyMap,
  kind: SyncKind,
  seriesId: string,
  options: { now: number; urgent?: boolean; lastSentAt?: number },
): DirtyMap {
  const key = entryKey(kind, seriesId);
  const existing = dirty[key];
  const throttled = kind === 'progress' && !options.urgent && options.lastSentAt !== undefined;
  const earliest = throttled ? Math.max(options.now, (options.lastSentAt ?? 0) + PROGRESS_SYNC_INTERVAL_MS) : options.now;
  // A waiting entry keeps its place (so steady ticks do not push the send further away); urgent resets it.
  const notBefore = existing && !options.urgent ? Math.min(existing.notBefore, earliest) : earliest;
  return {
    ...dirty,
    [key]: { kind, seriesId, rev: (existing?.rev ?? 0) + 1, notBefore, attempts: options.urgent ? 0 : (existing?.attempts ?? 0) },
  };
}

export function dueEntries(dirty: DirtyMap, now: number): DirtyEntry[] {
  return Object.values(dirty)
    .filter((entry) => entry.notBefore <= now)
    .sort((a, b) => a.notBefore - b.notBefore);
}

export function nextWakeAt(dirty: DirtyMap): number | null {
  const times = Object.values(dirty).map((entry) => entry.notBefore);
  return times.length ? Math.min(...times) : null;
}

export function backoffMs(attempts: number): number {
  return Math.min(300_000, 2_000 * 2 ** Math.max(0, attempts));
}

/** Postgres codes the server answers when it will never accept the write: FK violation, RLS refusal, bad input. */
const PERMANENT_CODES = new Set(['23503', '42501', '23514', '22P02', '23502']);

export function classifyError(error: unknown): 'permanent' | 'transient' {
  const code = (error as { code?: unknown } | null | undefined)?.code;
  return typeof code === 'string' && PERMANENT_CODES.has(code) ? 'permanent' : 'transient';
}
