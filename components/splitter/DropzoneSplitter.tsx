'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import {
  Upload,
  FolderOpen,
  Scissors,
  Zap,
  Target,
  Pause,
  Play,
  X,
  CheckCircle2,
  Check,
  Download,
  FileArchive,
  RefreshCw,
  ShieldCheck,
  AlertTriangle,
  Film,
  ArrowRight,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';
import { formatBytes, formatDuration } from '@/lib/utils';
import { addLocalSplitHistory } from '@/lib/local-storage';
import {
  SplitController,
  prefetchFfmpegCore,
  probeVideoMetadata,
  type VideoMetadata,
} from '@/lib/splitter/engine';
import {
  downloadClipsAsZip,
  pickOutputDirectory,
  supportsDirectoryPicker,
  triggerSingleDownload,
  type DirectoryHandle,
} from '@/lib/splitter/output';
import { buildClipPlan } from '@/lib/splitter/plan';
import type { ClipProgress, SplitStats } from '@/lib/splitter/types';
import type { CutMode, PlanRecord } from '@/lib/types';

interface DropzoneSplitterProps {
  planLimits?: PlanRecord['limits'];
  planName?: string;
  isLoggedIn?: boolean;
  defaultClipSeconds?: number;
}

const PRESET_LENGTHS = [
  { label: '15s', seconds: 15 },
  { label: '30s', seconds: 30 },
  { label: '1m', seconds: 60 },
  { label: '2m', seconds: 120 },
  { label: '3m', seconds: 180 },
  { label: '5m', seconds: 300 },
];

function StepNumber({ num }: { num: number }) {
  return (
    <span className="flex h-5 w-5 items-center justify-center rounded-full bg-primary text-[11px] font-bold text-white">
      {num}
    </span>
  );
}

export default function DropzoneSplitter({
  planLimits,
  planName = 'Free',
  isLoggedIn = false,
  defaultClipSeconds = 60,
}: DropzoneSplitterProps) {
  const { toast } = useToast();
  const prefersReducedMotion = useReducedMotion();
  const inputRef = useRef<HTMLInputElement>(null);
  const controllerRef = useRef<SplitController | null>(null);

  const [dragging, setDragging] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [meta, setMeta] = useState<VideoMetadata | null>(null);
  const [probing, setProbing] = useState(false);

  const [clipLengthSec, setClipLengthSec] = useState<number>(defaultClipSeconds);
  const [customSeconds, setCustomSeconds] = useState<string>('45');
  const [useCustom, setUseCustom] = useState(false);
  const [mode, setMode] = useState<CutMode>('fast');
  const [namingPattern, setNamingPattern] = useState('{name}_clip_{index}');

  const [dirHandle, setDirHandle] = useState<DirectoryHandle | null>(null);
  const [folderLabel, setFolderLabel] = useState<string>('');
  const [hasDirPicker] = useState<boolean>(() => supportsDirectoryPicker());

  const [status, setStatus] = useState<'idle' | 'running' | 'paused' | 'done' | 'error'>('idle');
  const [stats, setStats] = useState<SplitStats | null>(null);
  const [clipStates, setClipStates] = useState<ClipProgress[]>([]);
  const [readyClips, setReadyClips] = useState<Array<{ index: number; name: string; blob: Blob }>>([]);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [limitPrompt, setLimitPrompt] = useState<string | null>(null);
  const [zipping, setZipping] = useState(false);

  useEffect(() => {
    if (status !== 'running' && status !== 'paused') return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [status]);

  const effectiveLimits = useMemo(
    () =>
      planLimits ?? {
        maxFileSizeBytes: 300 * 1024 * 1024,
        dailyClipLimit: 15,
        dailySplitLimit: 3,
        modes: ['fast'] as CutMode[],
        batchQueue: false,
        customClipLength: false,
        presetsLimit: 2,
        teamSeats: 1,
      },
    [planLimits]
  );

  const activeClipLength = useCustom
    ? Math.max(5, Math.min(3600, Number(customSeconds) || 30))
    : clipLengthSec;

  const plannedClips = useMemo(() => {
    if (!file || !meta?.durationSec) return [];
    return buildClipPlan(file.name, meta.durationSec, activeClipLength, namingPattern);
  }, [file, meta, activeClipLength, namingPattern]);

  const handleFile = useCallback(
    async (selected: File) => {
      prefetchFfmpegCore();
      setErrorMessage(null);
      setLimitPrompt(null);
      setStatus('idle');
      setReadyClips([]);
      setStats(null);
      setClipStates([]);
      setFile(selected);
      setProbing(true);

      if (selected.size > effectiveLimits.maxFileSizeBytes) {
        setLimitPrompt(
          `This file (${formatBytes(selected.size)}) exceeds the ${planName} limit of ${formatBytes(
            effectiveLimits.maxFileSizeBytes
          )}.`
        );
      }

      try {
        const probed = await probeVideoMetadata(selected);
        setMeta(probed);
      } catch (err) {
        setMeta({ durationSec: 0, width: 0, height: 0, thumbnailDataUrl: null });
        setErrorMessage(err instanceof Error ? err.message : 'Could not read video metadata.');
      } finally {
        setProbing(false);
      }
    },
    [effectiveLimits.maxFileSizeBytes, planName]
  );

  async function handleChooseFolder() {
    try {
      const handle = await pickOutputDirectory();
      setDirHandle(handle);
      setFolderLabel(handle.name);
      toast({
        title: `Folder selected: ${handle.name}`,
        description: 'Clips will stream directly to disk as each one finishes.',
        variant: 'success',
      });
    } catch (err) {
      toast({
        title: 'Folder not selected',
        description: err instanceof Error ? err.message : 'Falling back to ZIP / browser download.',
        variant: 'error',
      });
    }
  }

  async function startSplit() {
    if (!file || !meta?.durationSec) {
      setErrorMessage('Choose a valid video file first.');
      return;
    }
    setErrorMessage(null);
    setLimitPrompt(null);

    try {
      const res = await fetch('/api/entitlements', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fileSizeBytes: file.size,
          clipCount: plannedClips.length,
          mode,
          recordUsage: true,
        }),
      });
      if (res.status === 403 || res.status === 429) {
        const data = await res.json().catch(() => ({}));
        setLimitPrompt(data.reason || 'Plan limit reached. Upgrade to Pro for unlimited local splitting.');
        return;
      }
    } catch {
      if (file.size > effectiveLimits.maxFileSizeBytes) {
        setLimitPrompt(`File exceeds ${planName} limit (${formatBytes(effectiveLimits.maxFileSizeBytes)}).`);
        return;
      }
    }

    const controller = new SplitController();
    controllerRef.current = controller;
    setStatus('running');
    setReadyClips([]);

    try {
      const result = await controller.run({
        file,
        durationSec: meta.durationSec,
        clipLengthSec: activeClipLength,
        mode,
        namingPattern,
        directoryHandle: dirHandle,
        onProgress: (nextStats, nextClips) => {
          setStats(nextStats);
          setClipStates(nextClips);
        },
        onClipReady: (clip) => {
          setReadyClips((prev) => [...prev, clip]);
        },
      });

      setStatus('done');
      addLocalSplitHistory({
        id: `${Date.now()}`,
        fileName: file.name,
        fileSizeBytes: file.size,
        durationSeconds: meta.durationSec,
        clipLengthSeconds: activeClipLength,
        clipCount: result.clips.length,
        mode,
        outputMethod: dirHandle ? 'folder' : 'zip',
        elapsedMs: Math.round(result.elapsedMs),
        createdAt: new Date().toISOString(),
      });

      toast({
        title: `${result.clips.length} clips saved`,
        description: dirHandle
          ? `Saved directly into "${dirHandle.name}".`
          : 'Download all as ZIP or save individual clips below.',
        variant: 'success',
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Splitting failed.';
      if (msg.toLowerCase().includes('cancel')) {
        setStatus('idle');
      } else {
        setStatus('error');
        setErrorMessage(msg);
      }
    }
  }

  function togglePause() {
    if (!controllerRef.current) return;
    if (status === 'running') {
      controllerRef.current.pause();
      setStatus('paused');
    } else if (status === 'paused') {
      controllerRef.current.resume();
      setStatus('running');
    }
  }

  function cancelJob() {
    controllerRef.current?.cancel();
    setStatus('idle');
    toast({ title: 'Splitting cancelled' });
  }

  async function handleDownloadZip() {
    if (!readyClips.length || !file) return;
    setZipping(true);
    try {
      const base = file.name.replace(/\.[^.]+$/, '') || 'cutline';
      await downloadClipsAsZip(readyClips, `${base}_clips.zip`);
    } finally {
      setZipping(false);
    }
  }

  function resetAll() {
    setFile(null);
    setMeta(null);
    setStatus('idle');
    setStats(null);
    setClipStates([]);
    setReadyClips([]);
    setErrorMessage(null);
    setLimitPrompt(null);
  }

  const pct = stats?.overallPercent ?? 0;

  return (
    <div
      className="relative overflow-hidden rounded-panel border border-border-blue bg-white shadow-soft"
      onMouseEnter={() => prefetchFfmpegCore()}
    >
      <div className="grid grid-cols-1 lg:grid-cols-12">
        {/* Step 1: Dropzone / Preview / Progress / Success */}
        <div className="border-b border-border p-6 sm:p-8 lg:col-span-7 lg:border-b-0 lg:border-r">
          <div className="mb-4 flex items-center justify-between">
            <span className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-foreground">
              <StepNumber num={1} />
              Choose video
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-border-blue bg-tint px-2.5 py-1 text-xs font-semibold text-primary">
              <ShieldCheck className="h-3.5 w-3.5" strokeWidth={1.75} />
              Local only
            </span>
          </div>

          <input
            ref={inputRef}
            type="file"
            accept="video/*,.mp4,.mov,.mkv,.avi,.webm,.m4v"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handleFile(f);
            }}
          />

          {!file ? (
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
                prefetchFfmpegCore();
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragging(false);
                const dropped = e.dataTransfer.files?.[0];
                if (dropped) handleFile(dropped);
              }}
              className={`group flex min-h-[340px] w-full flex-col items-center justify-center rounded-card border-2 border-dashed p-8 text-center transition-all duration-150 ${
                dragging
                  ? 'border-primary bg-tint'
                  : 'border-border-blue bg-surface hover:border-primary hover:bg-tint'
              }`}
              aria-label="Drop a video file or click to browse"
            >
              <div
                className={`mb-5 flex h-14 w-14 items-center justify-center rounded-control border transition-all duration-150 motion-safe:group-hover:-translate-y-0.5 ${
                  dragging
                    ? 'border-primary bg-primary text-white shadow-soft-sm'
                    : 'border-border-blue bg-white text-primary shadow-soft-sm'
                }`}
              >
                <Upload className="h-6 w-6" strokeWidth={1.75} />
              </div>
              <p className="text-lg font-bold tracking-tight text-foreground sm:text-xl">
                {dragging ? 'Release to load video' : 'Drop your video here'}
              </p>
              <p className="mt-2 max-w-sm text-sm text-secondary-foreground">
                or click to browse · MP4, MOV, MKV, AVI, WebM · Up to{' '}
                <span className="font-semibold text-foreground">
                  {formatBytes(effectiveLimits.maxFileSizeBytes)}
                </span>{' '}
                on {planName}
              </p>
              <span className="mt-5 inline-flex items-center gap-1.5 rounded-full border border-border-blue bg-white px-3.5 py-1.5 text-xs font-semibold text-primary">
                <ShieldCheck className="h-3.5 w-3.5" strokeWidth={1.75} />
                Your video never leaves your device
              </span>
            </button>
          ) : (
            <div className="flex h-full flex-col justify-between gap-5">
              {/* Video Thumbnail & Metadata */}
              <div className="flex flex-col gap-4 rounded-card border border-border bg-surface p-4 sm:flex-row sm:items-center">
                <div className="relative h-24 w-40 shrink-0 overflow-hidden rounded-control border border-border-blue bg-white">
                  {meta?.thumbnailDataUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={meta.thumbnailDataUrl}
                      alt={file.name}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-primary">
                      <Film className="h-6 w-6" strokeWidth={1.75} />
                    </div>
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="truncate text-base font-bold text-foreground">
                      {file.name}
                    </h3>
                    {status === 'idle' && (
                      <button
                        type="button"
                        onClick={resetAll}
                        className="rounded-lg p-1 text-secondary-foreground transition-colors hover:bg-tint hover:text-primary"
                        aria-label="Remove video"
                      >
                        <X className="h-4 w-4" strokeWidth={1.75} />
                      </button>
                    )}
                  </div>
                  <div className="mt-2.5 flex flex-wrap gap-2 text-xs">
                    <Badge variant="outline">{formatBytes(file.size)}</Badge>
                    <Badge variant="outline">
                      {probing ? 'Reading metadata…' : formatDuration(meta?.durationSec || 0)}
                    </Badge>
                    {meta?.width ? (
                      <Badge variant="outline">
                        {meta.width}×{meta.height}
                      </Badge>
                    ) : null}
                    <Badge variant="default">
                      {plannedClips.length} {plannedClips.length === 1 ? 'clip' : 'clips'}
                    </Badge>
                  </div>
                </div>
              </div>

              <AnimatePresence mode="wait">
                {(status === 'running' || status === 'paused') && stats && (
                  <motion.div
                    key="progress"
                    initial={prefersReducedMotion ? false : { opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={prefersReducedMotion ? undefined : { opacity: 0 }}
                    transition={{ duration: 0.18 }}
                    className="space-y-4 rounded-card border border-border-blue bg-white p-5"
                  >
                    <div className="flex items-baseline justify-between gap-4">
                      <div>
                        <p className="text-sm font-bold text-foreground">
                          {status === 'paused'
                            ? 'Paused'
                            : `Splitting ${stats.completedClips} of ${stats.totalClips} clips`}
                        </p>
                        <p className="mt-0.5 text-xs text-secondary-foreground">
                          {stats.speedLabel} · {stats.workerCount}{' '}
                          {stats.workerCount === 1 ? 'worker' : 'parallel workers'} ·{' '}
                          {stats.etaMs !== null
                            ? `~${formatDuration(Math.ceil(stats.etaMs / 1000))} left`
                            : 'Calculating ETA…'}
                        </p>
                      </div>
                      <span className="font-mono text-xl font-extrabold tabular-nums text-primary">
                        {pct}%
                      </span>
                    </div>

                    {/* Thin Blue Progress Bar */}
                    <div className="h-2 w-full overflow-hidden rounded-full bg-primary-light">
                      <motion.div
                        className="h-full rounded-full bg-primary"
                        initial={{ width: 0 }}
                        animate={{ width: `${pct}%` }}
                        transition={{ ease: 'easeOut', duration: 0.2 }}
                      />
                    </div>

                    {/* Per-clip rows */}
                    <div className="max-h-44 divide-y divide-border overflow-y-auto rounded-control border border-border bg-surface">
                      {clipStates.map((clip) => (
                        <div
                          key={clip.index}
                          className="flex items-center justify-between px-3.5 py-2 text-xs"
                        >
                          <span className="truncate font-mono text-foreground">
                            {clip.outputName}
                          </span>
                          <span
                            className={`ml-3 shrink-0 font-mono font-semibold tabular-nums ${
                              clip.status === 'done'
                                ? 'inline-flex items-center gap-1 text-primary'
                                : clip.status === 'processing'
                                ? 'text-primary'
                                : 'text-secondary-foreground'
                            }`}
                          >
                            {clip.status === 'done' ? (
                              <>
                                <Check className="h-3.5 w-3.5" strokeWidth={2} />
                                Saved
                              </>
                            ) : (
                              `${clip.percent}%`
                            )}
                          </span>
                        </div>
                      ))}
                    </div>
                  </motion.div>
                )}

                {status === 'done' && (
                  <motion.div
                    key="done"
                    initial={prefersReducedMotion ? false : { opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.2 }}
                    className="space-y-4 rounded-card border border-border-blue bg-tint p-6"
                  >
                    <div className="flex items-start gap-3.5">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary text-white">
                        <CheckCircle2 className="h-5 w-5" strokeWidth={2} />
                      </div>
                      <div>
                        <p className="text-lg font-bold text-foreground">
                          {readyClips.length} clips saved cleanly
                        </p>
                        <p className="mt-0.5 text-sm text-secondary-foreground">
                          Finished locally in {stats ? `${(stats.elapsedMs / 1000).toFixed(1)}s` : 'seconds'}.{' '}
                          {dirHandle
                            ? `Open "${dirHandle.name}" on your device to view your clips.`
                            : 'Download all clips as a single ZIP or individually below.'}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2.5">
                      {!dirHandle && (
                        <Button onClick={handleDownloadZip} disabled={zipping}>
                          <FileArchive className="h-4 w-4" strokeWidth={1.75} />
                          {zipping ? 'Building ZIP…' : `Download all (${readyClips.length} clips ZIP)`}
                        </Button>
                      )}
                      <Button variant="secondary" onClick={resetAll}>
                        <RefreshCw className="h-4 w-4" strokeWidth={1.75} />
                        Split another video
                      </Button>
                    </div>

                    {!dirHandle && readyClips.length > 0 && (
                      <div className="max-h-40 divide-y divide-border overflow-y-auto rounded-control border border-border-blue bg-white">
                        {readyClips.map((c) => (
                          <div
                            key={c.index}
                            className="flex items-center justify-between px-3.5 py-2 text-xs"
                          >
                            <span className="truncate font-mono text-foreground">{c.name}</span>
                            <button
                              type="button"
                              onClick={() => triggerSingleDownload(c.blob, c.name)}
                              className="ml-3 inline-flex shrink-0 items-center gap-1 font-semibold text-primary hover:underline"
                            >
                              <Download className="h-3.5 w-3.5" strokeWidth={1.75} />
                              Save
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </motion.div>
                )}

                {status === 'error' && errorMessage && (
                  <div className="space-y-3 rounded-card border border-border-blue bg-surface p-5 text-sm">
                    <div className="flex items-start gap-2.5">
                      <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-deep" strokeWidth={1.75} />
                      <div>
                        <p className="font-semibold text-deep">Splitting stopped</p>
                        <p className="mt-1 text-secondary-foreground">{errorMessage}</p>
                      </div>
                    </div>
                    <Button size="sm" variant="secondary" onClick={startSplit}>
                      <RefreshCw className="h-3.5 w-3.5" strokeWidth={1.75} />
                      Retry
                    </Button>
                  </div>
                )}

                {status === 'idle' && (
                  <div className="rounded-card border border-border bg-surface p-4 text-xs text-secondary-foreground">
                    <p className="font-semibold text-foreground">Ready to split locally</p>
                    <p className="mt-1">
                      Estimated output:{' '}
                      <strong className="text-foreground">{plannedClips.length} clips</strong> of{' '}
                      {formatDuration(activeClipLength)} each using{' '}
                      <strong className="text-foreground">
                        {mode === 'fast' ? 'Fast copy (instant)' : 'Accurate cut (H.264)'}
                      </strong>
                      .
                    </p>
                  </div>
                )}
              </AnimatePresence>

              {limitPrompt && (
                <div className="flex flex-col justify-between gap-3 rounded-card border border-border-blue bg-tint p-4 sm:flex-row sm:items-center">
                  <div className="text-xs">
                    <p className="font-semibold text-foreground">Plan limit reached</p>
                    <p className="mt-0.5 text-secondary-foreground">{limitPrompt}</p>
                  </div>
                  <div className="flex shrink-0 gap-2">
                    {!isLoggedIn && (
                      <Button asChild size="sm" variant="secondary">
                        <Link href="/signup">Sign up</Link>
                      </Button>
                    )}
                    <Button asChild size="sm">
                      <Link href="/pricing">
                        Upgrade to Pro <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} />
                      </Link>
                    </Button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Steps 2, 3, 4 + Primary CTA */}
        <div className="flex flex-col justify-between gap-6 p-6 sm:p-8 lg:col-span-5">
          <div className="space-y-6">
            {/* Step 2: Clip length */}
            <div>
              <div className="mb-2.5 flex items-center justify-between">
                <span className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-foreground">
                  <StepNumber num={2} />
                  Clip length
                </span>
                {useCustom && effectiveLimits.customClipLength && (
                  <span className="text-xs font-semibold text-primary">Custom seconds</span>
                )}
              </div>

              <div className="grid grid-cols-4 gap-2">
                {PRESET_LENGTHS.map((p) => {
                  const active = !useCustom && clipLengthSec === p.seconds;
                  return (
                    <button
                      key={p.seconds}
                      type="button"
                      onClick={() => {
                        setUseCustom(false);
                        setClipLengthSec(p.seconds);
                      }}
                      className={`rounded-control border px-3 py-2 text-sm font-semibold transition-all duration-150 ${
                        active
                          ? 'border-primary bg-primary text-white shadow-soft-sm'
                          : 'border-border bg-white text-foreground hover:border-primary hover:bg-tint'
                      }`}
                    >
                      {p.label}
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => {
                    if (!effectiveLimits.customClipLength) {
                      setLimitPrompt('Custom clip lengths are available on Pro & Studio.');
                      return;
                    }
                    setUseCustom(true);
                  }}
                  className={`col-span-2 inline-flex items-center justify-center gap-1.5 rounded-control border px-3 py-2 text-sm font-semibold transition-all duration-150 ${
                    useCustom
                      ? 'border-primary bg-primary text-white shadow-soft-sm'
                      : 'border-border bg-white text-foreground hover:border-primary hover:bg-tint'
                  }`}
                >
                  <span>Custom</span>
                  {!effectiveLimits.customClipLength && (
                    <span className="rounded-full border border-border-blue bg-tint px-1.5 py-0.5 text-[10px] font-bold leading-none text-primary">
                      Pro
                    </span>
                  )}
                </button>
              </div>

              {useCustom && effectiveLimits.customClipLength && (
                <div className="mt-2.5 flex items-center gap-2">
                  <Input
                    type="number"
                    min={5}
                    max={3600}
                    value={customSeconds}
                    onChange={(e) => setCustomSeconds(e.target.value)}
                    aria-label="Custom clip length in seconds"
                    className="h-9"
                  />
                  <span className="shrink-0 text-xs font-medium text-secondary-foreground">
                    seconds
                  </span>
                </div>
              )}
            </div>

            {/* Step 3: Save folder */}
            <div>
              <span className="mb-2.5 inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-foreground">
                <StepNumber num={3} />
                Save folder
              </span>
              <Button
                type="button"
                variant="outline"
                className="w-full justify-start"
                onClick={handleChooseFolder}
                disabled={status === 'running' || status === 'paused'}
              >
                <FolderOpen className="h-4 w-4 shrink-0 text-primary" strokeWidth={1.75} />
                <span className="truncate">
                  {folderLabel
                    ? `Folder: ${folderLabel}`
                    : hasDirPicker
                    ? 'Choose save folder'
                    : 'ZIP & direct clip downloads'}
                </span>
              </Button>
            </div>

            {/* Step 4: Cut mode */}
            <div>
              <span className="mb-2.5 inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-foreground">
                <StepNumber num={4} />
                Cut mode
              </span>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setMode('fast')}
                  className={`flex flex-col items-start rounded-control border p-3.5 text-left transition-all duration-150 ${
                    mode === 'fast'
                      ? 'border-primary bg-tint'
                      : 'border-border bg-white hover:border-border-blue hover:bg-surface'
                  }`}
                >
                  <span className="flex items-center gap-1.5 text-sm font-bold text-foreground">
                    <Zap className="h-4 w-4 text-primary" strokeWidth={1.75} />
                    Fast copy
                  </span>
                  <span className="mt-1 text-[11px] leading-snug text-secondary-foreground">
                    Instant stream copy. No re-encoding.
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    if (!effectiveLimits.modes.includes('accurate')) {
                      setLimitPrompt('Accurate cut (frame-exact re-encode) is available on Pro & Studio.');
                      return;
                    }
                    setMode('accurate');
                  }}
                  className={`flex flex-col items-start rounded-control border p-3.5 text-left transition-all duration-150 ${
                    mode === 'accurate'
                      ? 'border-primary bg-tint'
                      : 'border-border bg-white hover:border-border-blue hover:bg-surface'
                  }`}
                >
                  <span className="flex w-full items-center gap-1.5 text-sm font-bold text-foreground">
                    <Target className="h-4 w-4 text-primary" strokeWidth={1.75} />
                    Accurate
                    {!effectiveLimits.modes.includes('accurate') && (
                      <Badge variant="default" className="ml-auto px-2 py-0.5 text-[10px]">
                        Pro
                      </Badge>
                    )}
                  </span>
                  <span className="mt-1 text-[11px] leading-snug text-secondary-foreground">
                    Frame-exact H.264 timestamps.
                  </span>
                </button>
              </div>
            </div>

            {/* Filename pattern */}
            <div>
              <label
                htmlFor="cutline-filename-pattern"
                className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-secondary-foreground"
              >
                Filename pattern
              </label>
              <Input
                id="cutline-filename-pattern"
                value={namingPattern}
                onChange={(e) => setNamingPattern(e.target.value)}
                placeholder="{name}_clip_{index}"
                className="h-9 font-mono text-xs"
              />
            </div>
          </div>

          <div className="space-y-2.5 pt-2">
            {status === 'running' || status === 'paused' ? (
              <div className="grid grid-cols-2 gap-2.5">
                <Button type="button" variant="outline" size="lg" onClick={togglePause}>
                  {status === 'paused' ? (
                    <>
                      <Play className="h-4 w-4 text-primary" strokeWidth={1.75} /> Resume
                    </>
                  ) : (
                    <>
                      <Pause className="h-4 w-4 text-primary" strokeWidth={1.75} /> Pause
                    </>
                  )}
                </Button>
                <Button type="button" variant="destructive" size="lg" onClick={cancelJob}>
                  <X className="h-4 w-4" strokeWidth={1.75} /> Cancel
                </Button>
              </div>
            ) : (
              <Button
                type="button"
                size="lg"
                className="w-full"
                disabled={!file || probing}
                onClick={startSplit}
              >
                <Scissors className="h-4 w-4" strokeWidth={1.75} />
                {probing
                  ? 'Reading video…'
                  : file
                  ? `Create ${plannedClips.length || ''} clips`
                  : 'Create clips'}
              </Button>
            )}
            <p className="text-center text-xs text-secondary-foreground">
              Runs locally in WebAssembly · Zero server bandwidth
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
