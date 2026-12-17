'use client';

import { useRef, useState } from 'react';

type OutputHandle = FileSystemDirectoryHandle & {
  getFileHandle(name: string, options?: { create?: boolean }): Promise<FileSystemFileHandle>;
};

declare global {
  interface Window {
    showDirectoryPicker?: (options?: { mode?: 'read' | 'readwrite' }) => Promise<FileSystemDirectoryHandle>;
  }
}

export default function Splitter() {
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [duration, setDuration] = useState(0);
  const [minutes, setMinutes] = useState(1);
  const [accurate, setAccurate] = useState(false);
  const [folderName, setFolderName] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [folder, setFolder] = useState<OutputHandle | null>(null);
  const [progress, setProgress] = useState(0);
  const ffmpegRef = useRef<{ terminate?: () => void } | null>(null);

  function selectFile(selected: File) {
    setFile(selected);
    setMessage('');
    const video = document.createElement('video');
    video.preload = 'metadata';
    video.onloadedmetadata = () => setDuration(Number.isFinite(video.duration) ? video.duration : 0);
    video.src = URL.createObjectURL(selected);
  }

  async function chooseFolder() {
    if (!window.showDirectoryPicker) {
      setFolderName('Browser download fallback');
      return;
    }
    try {
      const handle = await window.showDirectoryPicker({ mode: 'readwrite' }) as OutputHandle;
      setFolder(handle);
      setFolderName(handle.name);
    } catch {
      setMessage('Folder permission was not granted.');
    }
  }

  function cancelSplit() {
    ffmpegRef.current?.terminate?.();
    setBusy(false);
    setMessage('Splitting cancelled.');
  }

  async function createClips() {
    if (!file || !duration) {
      setMessage('Choose a readable video first.');
      return;
    }
    setBusy(true);
    setMessage('Preparing local FFmpeg split...');
    try {
      const { FFmpeg, FFFSType } = await import('@ffmpeg/ffmpeg');
      const ffmpeg = new FFmpeg();
      ffmpegRef.current = ffmpeg;
      ffmpeg.on('progress', ({ progress: clipProgress }) => {
        if (Number.isFinite(clipProgress)) setProgress(Math.round(Math.max(0, Math.min(1, clipProgress)) * 100));
      });
      await ffmpeg.load({
        coreURL: `${window.location.origin}/ffmpeg/ffmpeg-core.js`,
        wasmURL: `${window.location.origin}/ffmpeg/ffmpeg-core.wasm`
      });
      await ffmpeg.createDir('/source').catch(() => undefined);
      await ffmpeg.mount(FFFSType.WORKERFS, { files: [file] }, '/source');
      const segmentSeconds = Math.max(1, Math.round(minutes * 60));
      const count = Math.ceil(duration / segmentSeconds);
      for (let index = 0; index < count; index++) {
        const start = index * segmentSeconds;
        const length = Math.min(segmentSeconds, duration - start);
        const output = `/clip_${String(index + 1).padStart(3, '0')}.mp4`;
        const args = ['-ss', start.toFixed(3), '-i', `/source/${file.name}`, '-t', length.toFixed(3), '-map', '0:v:0', '-map', '0:a?', ...(accurate ? ['-c:v','libx264','-preset','ultrafast','-crf','22','-c:a','aac','-b:a','160k'] : ['-c','copy']), '-avoid_negative_ts','make_zero','-f','mp4',output];
        await ffmpeg.exec(args);
        const data = await ffmpeg.readFile(output);
        const blob = new Blob([data as BlobPart], { type: 'video/mp4' });
        const name = `${file.name.replace(/\.[^.]+$/, '')}_clip_${String(index + 1).padStart(3, '0')}.mp4`;
        if (folder) {
          const handle = await folder.getFileHandle(name, { create: true });
          const writable = await handle.createWritable();
          await writable.write(blob);
          await writable.close();
        } else {
          const url = URL.createObjectURL(blob);
          const link = document.createElement('a');
          link.href = url;
          link.download = name;
          link.click();
          setTimeout(() => URL.revokeObjectURL(url), 1000);
        }
        await ffmpeg.deleteFile(output);
        setMessage(`Saved ${index + 1} of ${count} clips`);
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'The video could not be split. Try MP4 or an accurate cut.');
    } finally {
      setBusy(false);
    }
  }

  const clipCount = duration ? Math.ceil(duration / Math.max(1, minutes * 60)) : 0;

  return (
    <section className="splitter" aria-label="Video splitter">
      <button className="dropzone" type="button" onClick={() => inputRef.current?.click()}>
        <input ref={inputRef} type="file" accept="video/*,.mp4,.mov,.mkv,.avi,.webm" hidden onChange={(event) => event.target.files?.[0] && selectFile(event.target.files[0])} />
        <div className="uploadIcon">↑</div>
        <strong>{file ? file.name : 'Drop your video here'}</strong>
        <span>{file ? `${(file.size / 1024 ** 2).toFixed(1)} MB · ${duration ? `${Math.round(duration)} seconds` : 'reading metadata'} · ${clipCount} clips` : 'or browse files · MP4, MOV, MKV, AVI, WebM'}</span>
      </button>
      <div className="splitControls">
        <div className="controlRow">
          <label>Clip length
            <select value={minutes} onChange={(event) => setMinutes(Number(event.target.value))}>
              <option value={0.25}>15 seconds</option><option value={0.5}>30 seconds</option><option value={1}>1 minute</option>
              <option value={2}>2 minutes</option><option value={3}>3 minutes</option><option value={5}>5 minutes</option>
            </select>
          </label>
          <label className="modeLabel"><input type="checkbox" checked={accurate} onChange={(event) => setAccurate(event.target.checked)} /> Accurate cut</label>
        </div>
        <button className="folderButton" type="button" onClick={chooseFolder}>{folderName || 'Choose destination folder'}</button>
        <button className="primaryButton" type="button" disabled={!file || busy} onClick={createClips}>{busy ? 'Splitting locally...' : 'Create clips'}</button>
        {busy && <button className="folderButton" type="button" onClick={cancelSplit}>Cancel</button>}
        {busy && <progress max="100" value={progress} aria-label="Clip progress" />}
        {message && <p className="status" role="status">{message}</p>}
      </div>
    </section>
  );
}
