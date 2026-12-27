import { randomUUID } from "node:crypto";

/**
 * Registry for live (streaming) video+audio merges. A video requests two
 * separate YouTube streams (video-only + audio-only); MediaForge muxes them
 * on the fly with ffmpeg straight into the HTTP response, so the download
 * starts immediately instead of waiting for a full local merge first.
 */

export interface StreamMergeJob {
  id: string;
  videoUrl: string;
  audioUrl: string;
  ext: "mp4" | "mkv";
  /** True when the audio track is not AAC/M4A and must be re-encoded for mp4. */
  reencodeAudio: boolean;
  filename: string;
  createdAt: number;
}

const TTL_MS = 30 * 60_000;

const jobs = new Map<string, StreamMergeJob>();

export function registerStreamMerge(
  job: Omit<StreamMergeJob, "id" | "createdAt">,
): string {
  const entry: StreamMergeJob = {
    ...job,
    id: randomUUID(),
    createdAt: Date.now(),
  };
  jobs.set(entry.id, entry);
  return entry.id;
}

export function getStreamMerge(id: string): StreamMergeJob | undefined {
  const job = jobs.get(id);
  if (!job) return undefined;
  if (Date.now() - job.createdAt > TTL_MS) {
    jobs.delete(id);
    return undefined;
  }
  return job;
}

export function releaseStreamMerge(id: string): void {
  jobs.delete(id);
}

setInterval(() => {
  const now = Date.now();
  for (const [id, job] of jobs) {
    if (now - job.createdAt > TTL_MS) jobs.delete(id);
  }
}, 60_000).unref?.();