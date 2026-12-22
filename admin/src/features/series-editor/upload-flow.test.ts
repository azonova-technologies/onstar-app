import { beforeEach, describe, expect, it, vi } from 'vitest';

const uploads = vi.hoisted(() => ({
  requestVideoUpload: vi.fn(),
  uploadVideoFile: vi.fn(),
  readVideoMeta: vi.fn(),
}));
const api = vi.hoisted(() => ({
  fetchEpisodeVideoState: vi.fn(),
  restoreEpisodeVideo: vi.fn(),
  markProcessing: vi.fn(),
  markFailed: vi.fn(),
  clearPendingReplacement: vi.fn(),
}));
vi.mock('../../lib/uploads', () => uploads);
vi.mock('./series-api', () => api);

import { uploadEpisodeVideo, useUploadProgress } from './upload-flow';

const file = new File(['x'], 'ep.mp4', { type: 'video/mp4' });
const ready = { stream_uid: 'old', video_status: 'ready', duration_seconds: 60, thumbnail_url: 't', error_reason: null, upload_started_at: 'ts' } as const;
const failedRow = { ...ready, video_status: 'failed', duration_seconds: null, thumbnail_url: null, error_reason: 'bad' } as const;
const fresh = { stream_uid: null, video_status: 'uploading', duration_seconds: null, thumbnail_url: null, error_reason: null, upload_started_at: 'ts' } as const;

async function run(): Promise<{ errors: string[]; done: number }> {
  const errors: string[] = [];
  let done = 0;
  await uploadEpisodeVideo('s', 'e', file, () => (done += 1), (m) => errors.push(m));
  return { errors, done };
}

beforeEach(() => {
  vi.clearAllMocks();
  useUploadProgress.setState({ percent: {} });
  api.markProcessing.mockResolvedValue(undefined);
  api.markFailed.mockResolvedValue(undefined);
  api.restoreEpisodeVideo.mockResolvedValue(undefined);
  api.clearPendingReplacement.mockResolvedValue(undefined);
  uploads.uploadVideoFile.mockResolvedValue(undefined);
});

describe('uploadEpisodeVideo failures (W14/W15)', () => {
  it('Retry of a failed episode: ticket error is shown with its real reason and the row is untouched', async () => {
    api.fetchEpisodeVideoState.mockResolvedValue(failedRow);
    uploads.requestVideoUpload.mockRejectedValue(new Error('Cloudflare Stream has no storage available'));
    const { errors, done } = await run();
    expect(errors).toHaveLength(1);
    expect(errors[0]).toContain('Cloudflare Stream has no storage available');
    expect(done).toBe(1);
    expect(api.markFailed).not.toHaveBeenCalled();
  });

  it('Replace of a ready episode: ticket error is shown and the previous video stays', async () => {
    api.fetchEpisodeVideoState.mockResolvedValue(ready);
    uploads.requestVideoUpload.mockRejectedValue(new Error('Not an admin'));
    const { errors } = await run();
    expect(errors[0]).toContain('Not an admin');
    expect(api.markFailed).not.toHaveBeenCalled();
    // The edge function may have swapped the row before the response was lost: undo only if it did.
    expect(api.restoreEpisodeVideo).toHaveBeenCalledWith('e', ready, undefined);
  });

  it('Replace whose bytes fail to upload: the previous ready video is restored, not marked failed', async () => {
    api.fetchEpisodeVideoState.mockResolvedValue(ready);
    uploads.requestVideoUpload.mockResolvedValue({ uploadUrl: 'u', uid: 'new' });
    uploads.uploadVideoFile.mockRejectedValue(new Error('Network error during upload'));
    const { errors } = await run();
    expect(api.restoreEpisodeVideo).toHaveBeenCalledWith('e', ready, 'new');
    expect(api.markFailed).not.toHaveBeenCalled();
    expect(errors[0]).toContain('Network error during upload');
    expect(errors[0]).toContain('previous video');
  });

  it('Retry of a failed episode whose bytes fail: row goes back to the old failed state', async () => {
    api.fetchEpisodeVideoState.mockResolvedValue(failedRow);
    uploads.requestVideoUpload.mockResolvedValue({ uploadUrl: 'u', uid: 'new' });
    uploads.uploadVideoFile.mockRejectedValue(new Error('Upload failed (500)'));
    const { errors } = await run();
    expect(api.restoreEpisodeVideo).toHaveBeenCalledWith('e', failedRow, 'new');
    expect(errors[0]).toContain('Upload failed (500)');
  });

  it('Brand-new episode: failure after the ticket marks the row failed (nothing to restore)', async () => {
    api.fetchEpisodeVideoState.mockResolvedValue(fresh);
    uploads.requestVideoUpload.mockResolvedValue({ uploadUrl: 'u', uid: 'new' });
    uploads.uploadVideoFile.mockRejectedValue(new Error('boom'));
    const { errors } = await run();
    expect(api.markFailed).toHaveBeenCalledWith('e', expect.stringContaining('boom'), 'new');
    expect(api.restoreEpisodeVideo).not.toHaveBeenCalled();
    expect(errors[0]).toContain('boom');
  });

  it('Brand-new episode: ticket failure marks the uploading row failed and tells the admin', async () => {
    api.fetchEpisodeVideoState.mockResolvedValue(fresh);
    uploads.requestVideoUpload.mockRejectedValue(new Error('quota'));
    const { errors } = await run();
    expect(api.markFailed).toHaveBeenCalledWith('e', expect.stringContaining('quota'), undefined);
    expect(errors[0]).toContain('quota');
  });

  it('cannot read the row: aborts before requesting a ticket, with a notice', async () => {
    api.fetchEpisodeVideoState.mockRejectedValue(new Error('rls'));
    const { errors, done } = await run();
    expect(uploads.requestVideoUpload).not.toHaveBeenCalled();
    expect(errors[0]).toContain('rls');
    expect(done).toBe(1);
  });

  it('reports when the restore itself fails', async () => {
    api.fetchEpisodeVideoState.mockResolvedValue(ready);
    uploads.requestVideoUpload.mockResolvedValue({ uploadUrl: 'u', uid: 'new' });
    uploads.uploadVideoFile.mockRejectedValue(new Error('net'));
    api.restoreEpisodeVideo.mockRejectedValue(new Error('db down'));
    const { errors } = await run();
    expect(errors[0]).toContain('db down');
  });

  it('success path still marks processing and reports no error', async () => {
    api.fetchEpisodeVideoState.mockResolvedValue(ready);
    uploads.requestVideoUpload.mockResolvedValue({ uploadUrl: 'u', uid: 'new' });
    const { errors } = await run();
    expect(api.markProcessing).toHaveBeenCalledWith('e', 'new');
    expect(errors).toEqual([]);
    expect(api.restoreEpisodeVideo).not.toHaveBeenCalled();
  });
});

describe('Replace with a pending ticket (W15): the live video is never touched', () => {
  const pendingTicket = { uploadUrl: 'u', uid: 'new', mode: 'replace' };

  it('success: no markProcessing (the row stays ready; the webhook swaps), no restore, no error', async () => {
    api.fetchEpisodeVideoState.mockResolvedValue(ready);
    uploads.requestVideoUpload.mockResolvedValue(pendingTicket);
    const { errors } = await run();
    expect(errors).toEqual([]);
    expect(api.markProcessing).not.toHaveBeenCalled();
    expect(api.restoreEpisodeVideo).not.toHaveBeenCalled();
    expect(api.clearPendingReplacement).not.toHaveBeenCalled();
  });

  it('bytes fail: only the pending slot is cleared, with the reason; nothing is restored or marked failed', async () => {
    api.fetchEpisodeVideoState.mockResolvedValue(ready);
    uploads.requestVideoUpload.mockResolvedValue(pendingTicket);
    uploads.uploadVideoFile.mockRejectedValue(new Error('Network error during upload'));
    const { errors } = await run();
    expect(api.clearPendingReplacement).toHaveBeenCalledWith('e', 'new', expect.stringContaining('Network error during upload'));
    expect(api.restoreEpisodeVideo).not.toHaveBeenCalled();
    expect(api.markFailed).not.toHaveBeenCalled();
    expect(errors[0]).toContain('Network error during upload');
    expect(errors[0]).toContain('current video is still live');
  });

  it('a clear failure is reported but harmless (the 2-hour sweep drops the pending slot)', async () => {
    api.fetchEpisodeVideoState.mockResolvedValue(ready);
    uploads.requestVideoUpload.mockResolvedValue(pendingTicket);
    uploads.uploadVideoFile.mockRejectedValue(new Error('net'));
    api.clearPendingReplacement.mockRejectedValue(new Error('db down'));
    const { errors } = await run();
    expect(errors[0]).toContain('current video is still live');
  });

  it('a refused ticket (busy / not an admin) is shown with its reason and writes nothing', async () => {
    api.fetchEpisodeVideoState.mockResolvedValue(ready);
    uploads.requestVideoUpload.mockRejectedValue(new Error('A replacement video is already uploading for this episode.'));
    const { errors } = await run();
    expect(errors[0]).toContain('already uploading');
    expect(api.clearPendingReplacement).not.toHaveBeenCalled();
    expect(api.markFailed).not.toHaveBeenCalled();
  });
});
