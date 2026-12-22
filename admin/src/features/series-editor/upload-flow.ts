import { create } from 'zustand';

import { readVideoMeta, requestVideoUpload, uploadVideoFile } from '../../lib/uploads';
import { checkVideoFile, checkVideoMeta } from './editor-rules';
import { fetchEpisodeVideoState, markFailed, markProcessing, type EpisodeVideoState } from './series-api';

/** Upload percent per episode id, for uploads running in this browser tab only. */
export const useUploadProgress = create<{ percent: Record<string, number> }>(() => ({ percent: {} }));

function setPercent(episodeId: string, value: number | null): void {
  useUploadProgress.setState((state) => {
    const next = { ...state.percent };
    if (value === null) delete next[episodeId];
    else next[episodeId] = value;
    return { percent: next };
  });
}

/** Validates the file in the browser BEFORE any upload URL is requested. Returns an error message or null. */
export async function validateVideo(file: File): Promise<string | null> {
  const basic = checkVideoFile(file);
  if (!basic.ok) return basic.message;
  try {
    const meta = checkVideoMeta(await readVideoMeta(file));
    return meta.ok ? null : meta.message;
  } catch (error) {
    return error instanceof Error ? error.message : 'The video could not be read';
  }
}

/**
 * Uploads `file` for an existing episode row: ticket from the Edge Function (which sets stream_uid and
 * 'uploading'), send to Stream, then 'processing'. Every failure reaches `onError` with the real reason.
 * A brand-new episode (already 'uploading') is marked failed; Retry/Replace rows are never touched by a
 * ticket failure because the Edge Function changes nothing when Stream refuses.
 */
export async function uploadEpisodeVideo(
  seriesId: string,
  episodeId: string,
  file: File,
  onDone: () => void,
  onError: (message: string) => void = () => undefined,
): Promise<void> {
  // One upload per episode per tab: a second one would race the first for stream_uid.
  if (useUploadProgress.getState().percent[episodeId] !== undefined) return;
  let uid: string | undefined;
  let previous: EpisodeVideoState | undefined;
  try {
    setPercent(episodeId, 0);
    previous = await fetchEpisodeVideoState(episodeId);
    const ticket = await requestVideoUpload({ seriesId, episodeId, fileName: file.name, fileSize: file.size });
    uid = ticket.uid;
    await uploadVideoFile(ticket.uploadUrl, file, (percent) => setPercent(episodeId, percent));
    await markProcessing(episodeId, ticket.uid);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Upload failed';
    onError(`The upload failed (${message}). Upload the video again.`);
    // Only a row that is still 'uploading' with nothing to go back to needs the failed state.
    if (previous?.video_status === 'uploading') {
      try {
        await markFailed(episodeId, `The upload failed (${message}). Upload the video again.`, uid);
      } catch {
        /* the row stays "uploading"; the 2-hour sweep will fail it */
      }
    }
  } finally {
    setPercent(episodeId, null);
    onDone();
  }
}
