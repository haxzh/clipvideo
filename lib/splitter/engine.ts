'use client';

import {
  buildClipPlan,
  buildFfmpegArgs,
  classifySplitterError,
  getOptimalWorkerCount,
  hasSharedArrayBuffer,
} from './plan';
import { writeClipToDirectory, type DirectoryHandle } from './output';
import { SplitterError, type ClipProgress, type SplitJobOptions, type SplitStats } from './types';

let prefetched = false;

export function prefetchFfmpegCore(): void {
  if (prefetched || typeof window === 'undefined') return;
  prefetched = true;
  const urls = ['/ffmpeg/ffmpeg-core.js', '/ffmpeg/ffmpeg-core.wasm'];
  for (const url of urls) {
    fetch(url, { priority: 'low' as RequestPriority }).catch(() => undefined);
  }
}

export interface VideoMetadata {
  durationSec: number;
  width: number;
  height: number;
  thumbnailDataUrl: string | null;
}

export function probeVideoMetadata(file: File): Promise<VideoMetadata> {
  return new Promise((resolve, reject) => {
    const video = document.createElement('video');
    const url = URL.createObjectURL(file);
    video.preload = 'metadata';
    video.muted = true;
    video.playsInline = true;

    const cleanup = () => {
      URL.revokeObjectURL(url);
      video.removeAttribute('src');
    };

    video.onerror = () => {
      cleanup();
      reject(new SplitterError('CORRUPT_FILE', 'Unable to read this video file.'));
    };

    video.onloadedmetadata = () => {
      const durationSec = Number.isFinite(video.duration) ? video.duration : 0;
      const width = video.videoWidth || 0;
      const height = video.videoHeight || 0;

      if (durationSec <= 0) {
        cleanup();
        resolve({ durationSec: 0, width, height, thumbnailDataUrl: null });
        return;
      }

      // Seek to ~1s or 10% for a clean preview thumbnail
      video.currentTime = Math.min(1.5, durationSec * 0.1);
      video.onseeked = () => {
        try {
          const canvas = document.createElement('canvas');
          const targetW = 320;
          const targetH = width && height ? Math.round((height / width) * targetW) : 180;
          canvas.width = targetW;
          canvas.height = targetH;
          const ctx = canvas.getContext('2d');
          ctx?.drawImage(video, 0, 0, targetW, targetH);
          const thumbnailDataUrl = canvas.toDataURL('image/webp', 0.75);
          cleanup();
          resolve({ durationSec, width, height, thumbnailDataUrl });
        } catch {
          cleanup();
          resolve({ durationSec, width, height, thumbnailDataUrl: null });
        }
      };
    };

    video.src = url;
  });
}

export class SplitController {
  private paused = false;
  private cancelled = false;
  private pauseResolvers: Array<() => void> = [];
  private activeWorkers: Array<{ terminate: () => void }> = [];

  pause(): void {
    this.paused = true;
  }

  resume(): void {
    this.paused = false;
    const resolvers = [...this.pauseResolvers];
    this.pauseResolvers = [];
    resolvers.forEach((fn) => fn());
  }

  cancel(): void {
    this.cancelled = true;
    this.resume();
    for (const w of this.activeWorkers) {
      try {
        w.terminate();
      } catch {
        // ignore
      }
    }
    this.activeWorkers = [];
  }

  private async waitIfPaused(): Promise<void> {
    if (this.cancelled) throw new SplitterError('CANCELLED', 'Splitting was cancelled.');
    if (!this.paused) return;
    await new Promise<void>((resolve) => {
      this.pauseResolvers.push(resolve);
    });
    if (this.cancelled) throw new SplitterError('CANCELLED', 'Splitting was cancelled.');
  }

  async run(options: SplitJobOptions): Promise<{
    clips: Array<{ index: number; name: string; blob: Blob }>;
    elapsedMs: number;
    workerCount: number;
  }> {
    const {
      file,
      durationSec,
      clipLengthSec,
      mode,
      namingPattern = '{name}_clip_{index}',
      directoryHandle,
      onProgress,
      onClipReady,
    } = options;

    const plan = buildClipPlan(file.name, durationSec, clipLengthSec, namingPattern);
    if (plan.length === 0) {
      throw new SplitterError('CORRUPT_FILE', 'No clips could be planned from this video.');
    }

    const { FFmpeg, FFFSType } = await import('@ffmpeg/ffmpeg');
    const workerCount = getOptimalWorkerCount(plan.length, mode);
    const usingSAB = hasSharedArrayBuffer();
    const startTime = performance.now();

    const clipStates: ClipProgress[] = plan.map((p) => ({
      index: p.index,
      outputName: p.outputName,
      status: 'queued',
      percent: 0,
    }));

    const results: Array<{ index: number; name: string; blob: Blob }> = [];
    let completedDuration = 0;

    const emitProgress = () => {
      const elapsedMs = performance.now() - startTime;
      const totalPct =
        clipStates.reduce((acc, c) => acc + c.percent, 0) / Math.max(1, clipStates.length);
      const completedClips = clipStates.filter((c) => c.status === 'done').length;
      const etaMs =
        totalPct > 2 && totalPct < 100
          ? Math.round((elapsedMs / totalPct) * (100 - totalPct))
          : null;
      const speedX = elapsedMs > 300 ? (completedDuration / (elapsedMs / 1000)).toFixed(1) : '—';

      const stats: SplitStats = {
        totalClips: plan.length,
        completedClips,
        overallPercent: Math.min(100, Math.round(totalPct)),
        elapsedMs,
        etaMs,
        speedLabel: speedX === '—' ? 'Warming up…' : `${speedX}x realtime`,
        workerCount,
        usingSharedArrayBuffer: usingSAB,
      };
      onProgress?.(stats, [...clipStates]);
    };

    emitProgress();

    let nextJobIndex = 0;
    const coreURL = `${window.location.origin}/ffmpeg/ffmpeg-core.js`;
    const wasmURL = `${window.location.origin}/ffmpeg/ffmpeg-core.wasm`;

    const runWorker = async () => {
      const ffmpeg = new FFmpeg();
      this.activeWorkers.push(ffmpeg);

      await ffmpeg.load({ coreURL, wasmURL });
      await ffmpeg.createDir('/source').catch(() => undefined);
      await ffmpeg.mount(FFFSType.WORKERFS, { files: [file] }, '/source');

      let currentClipIdx = -1;
      ffmpeg.on('progress', ({ progress }) => {
        if (currentClipIdx >= 0 && Number.isFinite(progress)) {
          clipStates[currentClipIdx].percent = Math.min(99, Math.max(0, Math.round(progress * 100)));
          emitProgress();
        }
      });

      while (!this.cancelled) {
        await this.waitIfPaused();
        const jobIdx = nextJobIndex++;
        if (jobIdx >= plan.length) break;

        const job = plan[jobIdx];
        currentClipIdx = job.index;
        clipStates[job.index].status = 'processing';
        clipStates[job.index].percent = 5;
        emitProgress();

        const internalOut = `/out_${job.index}.mp4`;
        const args = buildFfmpegArgs(
          `/source/${file.name}`,
          internalOut,
          job.startSec,
          job.durationSec,
          mode
        );

        try {
          await ffmpeg.exec(args);
          if (this.cancelled) break;

          const data = await ffmpeg.readFile(internalOut);
          await ffmpeg.deleteFile(internalOut).catch(() => undefined);

          const blob = new Blob([data as BlobPart], { type: 'video/mp4' });
          if (directoryHandle) {
            await writeClipToDirectory(directoryHandle as DirectoryHandle, job.outputName, blob);
          }

          const readyClip = { index: job.index, name: job.outputName, blob };
          results.push(readyClip);
          onClipReady?.(readyClip);

          completedDuration += job.durationSec;
          clipStates[job.index].status = 'done';
          clipStates[job.index].percent = 100;
          clipStates[job.index].sizeBytes = blob.size;
          emitProgress();
        } catch (err) {
          const classified = classifySplitterError(err);
          clipStates[job.index].status = 'error';
          clipStates[job.index].error = classified.message;
          emitProgress();
          throw classified;
        }
      }

      try {
        ffmpeg.terminate();
      } catch {
        // ignore
      }
    };

    try {
      await Promise.all(Array.from({ length: workerCount }, () => runWorker()));
    } catch (err) {
      throw classifySplitterError(err);
    }

    if (this.cancelled) {
      throw new SplitterError('CANCELLED', 'Splitting was cancelled.');
    }

    results.sort((a, b) => a.index - b.index);
    return {
      clips: results,
      elapsedMs: performance.now() - startTime,
      workerCount,
    };
  }
}
