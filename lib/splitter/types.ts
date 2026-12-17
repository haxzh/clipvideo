import type { CutMode } from '@/lib/types';

export interface ClipPlan {
  index: number;
  startSec: number;
  durationSec: number;
  outputName: string;
}

export interface ClipProgress {
  index: number;
  outputName: string;
  status: 'queued' | 'processing' | 'done' | 'error';
  percent: number;
  sizeBytes?: number;
  error?: string;
}

export interface SplitStats {
  totalClips: number;
  completedClips: number;
  overallPercent: number;
  elapsedMs: number;
  etaMs: number | null;
  speedLabel: string;
  workerCount: number;
  usingSharedArrayBuffer: boolean;
}

export interface SplitJobOptions {
  file: File;
  durationSec: number;
  clipLengthSec: number;
  mode: CutMode;
  namingPattern?: string;
  directoryHandle?: FileSystemDirectoryHandle | null;
  onProgress?: (stats: SplitStats, clips: ClipProgress[]) => void;
  onClipReady?: (clip: { index: number; name: string; blob: Blob }) => void;
}

export type SplitterErrorCode =
  | 'UNSUPPORTED_CODEC'
  | 'CORRUPT_FILE'
  | 'DISK_FULL'
  | 'PERMISSION_DENIED'
  | 'CANCELLED'
  | 'UNKNOWN';

export class SplitterError extends Error {
  code: SplitterErrorCode;
  constructor(code: SplitterErrorCode, message: string) {
    super(message);
    this.code = code;
    this.name = 'SplitterError';
  }
}
