'use client';

import { downloadZip } from 'client-zip';
import { SplitterError } from './types';

export type DirectoryHandle = FileSystemDirectoryHandle & {
  getFileHandle(name: string, options?: { create?: boolean }): Promise<FileSystemFileHandle>;
};

export function supportsDirectoryPicker(): boolean {
  return typeof window !== 'undefined' && typeof (window as Window & { showDirectoryPicker?: unknown }).showDirectoryPicker === 'function';
}

export async function pickOutputDirectory(): Promise<DirectoryHandle> {
  const picker = (window as Window & {
    showDirectoryPicker?: (opts?: { mode?: 'read' | 'readwrite' }) => Promise<FileSystemDirectoryHandle>;
  }).showDirectoryPicker;
  if (!picker) {
    throw new SplitterError('PERMISSION_DENIED', 'Direct folder saving is not supported in this browser.');
  }
  try {
    return (await picker({ mode: 'readwrite' })) as DirectoryHandle;
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      throw new SplitterError('CANCELLED', 'Folder selection was cancelled.');
    }
    throw new SplitterError('PERMISSION_DENIED', 'Folder permission was not granted.');
  }
}

export async function writeClipToDirectory(
  dir: DirectoryHandle,
  fileName: string,
  blob: Blob
): Promise<void> {
  try {
    const fileHandle = await dir.getFileHandle(fileName, { create: true });
    const writable = await fileHandle.createWritable();
    await writable.write(blob);
    await writable.close();
  } catch (err) {
    const msg = err instanceof Error ? err.message.toLowerCase() : '';
    if (msg.includes('quota') || msg.includes('space')) {
      throw new SplitterError('DISK_FULL', 'Disk is full or browser storage quota exceeded.');
    }
    throw new SplitterError('PERMISSION_DENIED', 'Could not write to the selected folder.');
  }
}

export async function downloadClipsAsZip(
  clips: Array<{ name: string; blob: Blob }>,
  zipFileName: string
): Promise<void> {
  const response = downloadZip(
    clips.map((c) => ({
      name: c.name,
      input: c.blob,
      lastModified: new Date(),
    }))
  );
  const zipBlob = await response.blob();
  triggerSingleDownload(zipBlob, zipFileName);
}

export function triggerSingleDownload(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
