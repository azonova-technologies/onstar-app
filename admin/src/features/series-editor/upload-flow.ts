import { create } from 'zustand';

import { readVideoMeta, requestVideoUpload, uploadVideoFile } from '../../lib/uploads';
import { checkVideoFile, checkVideoMeta } from './editor-rules';
import { fetchEpisodeVideoState, markFailed, markProcessing, restoreEpisodeVideo, type EpisodeVideoState } from './series-api';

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
 * A brand-new episode (already 'uploading') is marked failed. For Retry/Replace the previous stream_uid, status,
 * duration and thumbnail are captured first and restored if the upload fails, so a ready video survives.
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
    const reason = error instanceof Error ? error.message : 'Upload failed';
    let message = `The upload failed (${reason}). Upload the video again.`;
    if (previous === undefined) {
      // Could not even read the row: nothing was changed.
    } else if (previous.video_status === 'uploading') {
      // Brand-new episode: nothing to go back to, so it shows Failed + Retry.
      try {
        await markFailed(episodeId, message, uid);
      } catch {
        /* the row stays "uploading"; the 2-hour sweep will fail it */
      }
    } else {
      // Retry / Replace: the ticket call already swapped stream_uid and status. Put the old values back so a
      // working video is never lost to a failed upload (no-op when the ticket was never issued).
      try {
        await restoreEpisodeVideo(episodeId, previous, uid);
        if (previous.video_status === 'ready') message = `The upload failed (${reason}). The previous video was kept.`;
      } catch (restoreError) {
        const detail = restoreError instanceof Error ? restoreError.message : 'unknown error';
        message = `${message} The previous video could not be restored (${detail}); it will show as uploading until the 2-hour sweep marks it failed.`;
      }
    }
    onError(message);
  } finally {
    setPercent(episodeId, null);
    onDone();
  }
}
