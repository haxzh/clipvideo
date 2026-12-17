import type { CutMode } from '@/lib/types';
import { SplitterError, type ClipPlan } from './types';

export function buildClipPlan(
  fileName: string,
  durationSec: number,
  clipLengthSec: number,
  namingPattern = '{name}_clip_{index}'
): ClipPlan[] {
  if (!Number.isFinite(durationSec) || durationSec <= 0) return [];
  const safeLen = Math.max(1, Math.round(clipLengthSec));
  const baseName = fileName.replace(/\.[^.]+$/, '') || 'video';
  const count = Math.ceil(durationSec / safeLen);
  const padWidth = Math.max(3, String(count).length);

  const clips: ClipPlan[] = [];
  for (let i = 0; i < count; i++) {
    const startSec = i * safeLen;
    const dur = Math.min(safeLen, durationSec - startSec);
    if (dur <= 0.05) continue;
    const idxStr = String(i + 1).padStart(padWidth, '0');
    const rawName = namingPattern
      .replaceAll('{name}', baseName)
      .replaceAll('{index}', idxStr);
    const cleanName = rawName.replace(/[<>:"/\\|?*]+/g, '_');
    clips.push({
      index: i,
      startSec,
      durationSec: dur,
      outputName: `${cleanName}.mp4`,
    });
  }
  return clips;
}

export function buildFfmpegArgs(
  inputPath: string,
  outputPath: string,
  startSec: number,
  durationSec: number,
  mode: CutMode
): string[] {
  if (mode === 'accurate') {
    return [
      '-ss', startSec.toFixed(3),
      '-i', inputPath,
      '-t', durationSec.toFixed(3),
      '-map', '0:v:0',
      '-map', '0:a?',
      '-c:v', 'libx264',
      '-preset', 'ultrafast',
      '-crf', '22',
      '-c:a', 'aac',
      '-b:a', '160k',
      '-movflags', '+faststart',
      '-avoid_negative_ts', 'make_zero',
      '-f', 'mp4',
      outputPath,
    ];
  }
  return [
    '-ss', startSec.toFixed(3),
    '-i', inputPath,
    '-t', durationSec.toFixed(3),
    '-map', '0:v:0',
    '-map', '0:a?',
    '-c', 'copy',
    '-avoid_negative_ts', 'make_zero',
    '-f', 'mp4',
    outputPath,
  ];
}

export function getOptimalWorkerCount(clipCount: number, mode: CutMode): number {
  if (typeof navigator === 'undefined') return 1;
  const cores = navigator.hardwareConcurrency || 4;
  const mem = (navigator as Navigator & { deviceMemory?: number }).deviceMemory || 4;
  // Each ffmpeg.wasm instance uses ~60-120MB in fast copy, more in accurate mode
  const maxByMem = mode === 'accurate' ? Math.max(1, Math.floor(mem / 2)) : Math.max(1, Math.floor(mem));
  const maxByCores = mode === 'accurate' ? Math.max(1, Math.floor(cores / 2)) : Math.min(4, Math.max(1, Math.floor(cores / 2)));
  return Math.max(1, Math.min(clipCount, maxByCores, maxByMem, 4));
}

export function hasSharedArrayBuffer(): boolean {
  return typeof SharedArrayBuffer !== 'undefined' && typeof crossOriginIsolated !== 'undefined' && crossOriginIsolated;
}

export function classifySplitterError(err: unknown): SplitterError {
  if (err instanceof SplitterError) return err;
  const msg = err instanceof Error ? err.message : String(err);
  const lower = msg.toLowerCase();
  if (lower.includes('abort') || lower.includes('cancel') || lower.includes('terminate')) {
    return new SplitterError('CANCELLED', 'Splitting was cancelled.');
  }
  if (lower.includes('notallowed') || lower.includes('permission')) {
    return new SplitterError('PERMISSION_DENIED', 'Folder write permission was denied. Please grant permission or use ZIP download.');
  }
  if (lower.includes('quota') || lower.includes('space') || lower.includes('disk')) {
    return new SplitterError('DISK_FULL', 'Not enough disk space to write the next clip.');
  }
  if (lower.includes('moov') || lower.includes('invalid data') || lower.includes('corrupt')) {
    return new SplitterError('CORRUPT_FILE', 'This video file appears corrupted or incomplete.');
  }
  if (lower.includes('codec') || lower.includes('unsupported') || lower.includes('encoder')) {
    return new SplitterError('UNSUPPORTED_CODEC', 'Unsupported stream codec for Fast copy. Try switching to Accurate cut.');
  }
  return new SplitterError('UNKNOWN', msg || 'Could not split this video. Try Accurate cut or MP4 format.');
}
