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

  it('success path still marks processing and reports no error', async () => {
    api.fetchEpisodeVideoState.mockResolvedValue(ready);
    uploads.requestVideoUpload.mockResolvedValue({ uploadUrl: 'u', uid: 'new' });
    const { errors } = await run();
    expect(api.markProcessing).toHaveBeenCalledWith('e', 'new');
    expect(errors).toEqual([]);
    expect(api.restoreEpisodeVideo).not.toHaveBeenCalled();
  });
});
