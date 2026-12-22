import { FunctionsHttpError } from '@supabase/supabase-js';

import type { VideoMeta } from '../features/series-editor/editor-rules';
import { supabase } from './supabase';

/**
 * Browser side of uploads. The admin never talks to Cloudflare with a credential: the `admin-uploads`
 * Edge Function returns one-time URLs and the browser sends the file straight to them.
 */

async function readFunctionError(error: unknown): Promise<string> {
  if (error instanceof FunctionsHttpError) {
    try {
      const body = (await (error.context as Response).json()) as { error?: string };
      if (body.error) return body.error;
    } catch {
      /* fall through */
    }
  }
  return error instanceof Error ? error.message : 'Upload service unavailable';
}

/** `mode` is absent when talking to an admin-uploads deployed before the pending-replacement migration. */
export type VideoUploadTicket = { uploadUrl: string; uid: string; mode?: 'replace' | 'direct' };
export type PosterUploadTicket = { uploadUrl: string; publicUrl: string; key: string };

export async function requestVideoUpload(args: {
  seriesId: string;
  episodeId: string;
  fileName: string;
  fileSize: number;
}): Promise<VideoUploadTicket> {
  const result = await supabase.functions.invoke<VideoUploadTicket>('admin-uploads', { body: { kind: 'video', ...args } });
  const error: unknown = result.error;
  if (error || !result.data) throw new Error(await readFunctionError(error));
  return result.data;
}

export async function requestPosterUpload(args: {
  seriesId: string;
  contentType: string;
  fileSize: number;
}): Promise<PosterUploadTicket> {
  const result = await supabase.functions.invoke<PosterUploadTicket>('admin-uploads', { body: { kind: 'poster', ...args } });
  const error: unknown = result.error;
  if (error || !result.data) throw new Error(await readFunctionError(error));
  return result.data;
}

/** Sends the request with progress events (fetch cannot report upload progress). */
function send(method: 'POST' | 'PUT', url: string, body: Blob | FormData, headers: Record<string, string>, onProgress?: (percent: number) => void): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open(method, url);
    for (const [name, value] of Object.entries(headers)) xhr.setRequestHeader(name, value);
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && onProgress) onProgress((event.loaded / event.total) * 100);
    };
    xhr.onload = () => (xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new Error(`Upload failed (${xhr.status})`)));
    xhr.onerror = () => reject(new Error('Network error during upload'));
    xhr.onabort = () => reject(new Error('Upload cancelled'));
    xhr.send(body);
  });
}

/** Stream direct upload: multipart form with a `file` field. */
export function uploadVideoFile(uploadUrl: string, file: File, onProgress: (percent: number) => void): Promise<void> {
  const form = new FormData();
  form.append('file', file);
  return send('POST', uploadUrl, form, {}, onProgress);
}

/** R2 presigned PUT. The Content-Type must match the one that was signed. */
export function uploadPosterFile(uploadUrl: string, file: File): Promise<void> {
  return send('PUT', uploadUrl, file, { 'Content-Type': file.type });
}

/** Reads width, height and duration in the browser, before any upload URL is requested. */
export function readVideoMeta(file: File): Promise<VideoMeta> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const video = document.createElement('video');
    video.preload = 'metadata';
    const cleanup = () => {
      window.clearTimeout(timer);
      URL.revokeObjectURL(url);
      video.removeAttribute('src');
      video.load();
    };
    video.onloadedmetadata = () => {
      const meta = { width: video.videoWidth, height: video.videoHeight, durationSeconds: video.duration };
      cleanup();
      resolve(meta);
    };
    const fail = () => {
      cleanup();
      reject(new Error('This browser cannot read the video. Use an MP4 (H.264) or MOV file.'));
    };
    video.onerror = fail;
    // Some browsers fire neither event for a codec they cannot read; do not wait forever.
    const timer = window.setTimeout(fail, 15_000);
    video.src = url;
  });
}
