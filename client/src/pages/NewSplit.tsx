import React, { useState, useEffect, useRef, useCallback, useReducer } from 'react';
import { motion, AnimatePresence, useTransferProps } from 'framer-motion';
import { Lucas, Scanner, Crop, Leaf, Zap, Droplets, Snowflake, Sunrise, Text, Music, Folder, Library, Play, Trash, Download, Settings, Help, Clock, Timer, Palette, Color, Box, Layer, ZoomIn, ZoomOut, Undo, Redo, ArrowUpDown, ArrowLeftRight, ShieldCheck, InfoCircle } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { useNavigate } from 'react-router-dom';
import { useDropzone } from 'react-dropzone';
import { z } from 'zod';

// Mode types
type SplitMode =
  | 'fixed-duration'
  | 'equal-parts'
  | 'custom-durations'
  | 'timestamp-list'
  | 'visual-editor'
  | 'by-file-size'
  | 'scene-detection'
  | 'silence-detection'
  | 'chapter-based'
  | 'social-media'
  | 'extract-clip';

interface ModeOption {
  value: SplitMode;
  label: string;
  description: string;
}

// State schema
const initialState = {
  video: null as File | null,
  metadata: null as VideoMetadata | null,
  mode: 'fixed-duration' as SplitMode,
  duration: 2 as number, // in minutes
  customDuration: '' as string,
  startOffset: 0 as number,
  endLimit: 0 as number,
  overlap: 0 as number,
  skipFirst: 0 as number,
  skipLast: 0 as number,
  maxClips: 0 as number, // 0 means unlimited
  accurate: false,
  keepOriginal: false,
  container: 'mp4' as string,
  videoCodec: 'copy' as string,
  resolution: 'original' as string,
  frameRate: 'original' as string,
  audio: 'keep' as string,
  audioCodec: 'aac' as string,
  crf: 20 as number,
  preset: 'ultrafast' as string,
  targetBitrate: '' as string,
  fadeIn: 0 as number,
  fadeOut: 0 as number,
  watermark: false as boolean,
  watermarkText: '' as string,
  watermarkImage: null as File | null,
  watermarkPosition: 'bottom-right' as string,
  watermarkOpacity: 1 as number,
  watermarkSize: 1 as number,
  watermarkMargin: 10 as number,
  intro: null as File | null,
  outro: null as File | null,
  subtitles: 'keep' as string,
  speed: 1 as number,
  generateThumbnail: false as boolean,
  generateContactSheet: false as boolean,
  exportAudio: false as boolean,
  exportGif: false as boolean,
  manifestFormat: 'csv' as string,
  timestampIndex: false as boolean,
  namingTemplate: '{name}_part_{index3}' as string,
  startNumbering: 1 as number,
  zeroPadding: 3 as number,
  folderStructure: 'single' as string,
  conflictHandling: 'auto-rename' as string,
  progress: 0 as number,
  currentClip: 0 as number,
  totalClips: 0 as number,
  estimatedSize: '0 B' as string,
  estimatedTime: '0s' as string,
  isProcessing: false as boolean,
  error: '' as string,
  jobId: '' as string,
};

// Video metadata type
interface VideoMetadata {
  duration: number;
  width: number;
  height: number;
  fps: number;
  bitrate: number;
  codec: string;
  resolution: string;
  rotation: number;
  aspectRatio: string;
  audioTracks: number;
  subtitleTracks: number;
  chapters: Array<{ name: string; start: number; end: number }>;
}

// Presets
const presetModes: Record<string, Partial<initialState>> = {
  'instagram-reels': {
    duration: 15 / 60, // 15 seconds
    container: 'mp4',
    videoCodec: 'H.264',
    resolution: '9:16 vertical',
    frameRate: '30',
  },
  'instagram-story': {
    duration: 15 / 60,
    container: 'mp4',
    videoCodec: 'H.264',
    resolution: '9:16 vertical',
    frameRate: '30',
  },
  'youtube-shorts': {
    duration: 60 / 60,
    container: 'mp4',
    videoCodec: 'H.264',
    resolution: '9:16 vertical',
    frameRate: '30',
  },
  'tiktok': {
    duration: 60 / 60,
    container: 'mp4',
    videoCodec: 'H.264',
    resolution: '9:16 vertical',
    frameRate: '30',
  },
  'whatsapp-status': {
    duration: 30 / 60,
    container: 'mp4',
    videoCodec: 'H.264',
    resolution: '9:16 vertical',
    frameRate: '30',
  },
  'facebook-reels': {
    duration: 15 / 60,
    container: 'mp4',
    videoCodec: 'H.264',
    resolution: '9:16 vertical',
    frameRate: '30',
  },
  'telegram': {
    duration: 60 / 60,
    container: 'mp4',
    videoCodec: 'H.264',
    resolution: '9:16 vertical',
    frameRate: '30',
  },
};

const NewSplit: React.FC = () => {
  const [state, setState] = useReducer((state: typeof initialState, action: any) => {
    switch (action.type) {
      case 'update':
        return { ...state, ...action.payload };
      case 'reset':
        return initialState;
      default:
        return state;
    }
  }, initialState);

  const { toast } = useToast();
  const navigate = useNavigate();
  const [droppedFiles, setDroppedFiles] = useState<File[]>([]);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  // Mode selection handling
  const handleModeChange = (mode: SplitMode) => {
    setState({ mode });
  };

  // File upload handlers
  const onFileDrop = useCallback((files: File[]) => {
    setDroppedFiles(files);
    // Process first file
    if (files.length > 0) {
      processFile(files[0]);
    }
  }, []);

  const onFileChange = useCallback((event: React.ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files;
    if (files && files.length > 0) {
      onFileDrop(Array.from(files));
    }
  }, [onFileDrop]);

  const processFile = useCallback(async (file: File) => {
    setState({
      video: file,
      isProcessing: true,
      error: ''
    });

    try {
      // Create preview
      const url = URL.createObjectURL(file);
      setPreviewUrl(url);

      // In a real app, we'd probe the video here
      // For now, set some mock metadata
      setState({
        metadata: {
          duration: 3600, // 1 hour
          width: 1920,
          height: 1080,
          fps: 30,
          bitrate: 5000000,
          codec: 'H.264',
          resolution: '1920x1080',
          rotation: 0,
          aspectRatio: '16:9',
          audioTracks: 2,
          subtitleTracks: 0,
          chapters: []
        },
        isProcessing: false
      });
    } catch (error) {
      console.error('Error processing file:', error);
      setState({ error: 'Could not read video file. Try another format.' });
      setState({ isProcessing: false });
    }
  }, []);

  const removeVideo = useCallback(() => {
    setState({
      ...initialState,
      video: null,
      metadata: null,
    });
    setPreviewUrl(null);
    setDroppedFiles([]);
  }, []);

  // Calculate clip count based on mode and settings
  const calculateClips = useCallback(() => {
    if (!state.metadata) return 0;

    const videoDuration = state.metadata.duration;
    const effectiveDuration = state.endLimit > 0
      ? Math.min(videoDuration, state.endLimit)
      : videoDuration;

    const startOffset = state.startOffset;
    const endLimitEffective = state.endLimit > 0 ? state.endLimit : effectiveDuration;

    const availableDuration = Math.max(0, endLimitEffective - startOffset);

    if (availableDuration <= 0) return 0;

    let clipDuration = state.duration * 60; // Convert minutes to seconds

    // Apply skip offsets
    const effectiveStart = startOffset;
    const effectiveEnd = effectiveDuration;

    // Calculate based on mode
    let totalClips = 0;

    switch (state.mode) {
      case 'fixed-duration':
        totalClips = Math.ceil(availableDuration / clipDuration);
        if (state.maxClips > 0) totalClips = Math.min(totalClips, state.maxClips);
        break;

      case 'equal-parts':
        // User specifies number of parts
        totalClips = state.customDuration || 10;
        if (state.maxClips > 0) totalClips = Math.min(totalClips, state.maxClips);
        break;

      case 'custom-durations':
        // Parse custom durations list
        if (state.customDuration) {
          const durations = state.customDuration.split(',').map(d => parseFloat(d.trim()));
          totalClips = durations.reduce((sum, d) => sum + Math.ceil(availableDuration / d), 0);
          if (state.maxClips > 0) totalClips = Math.min(totalClips, state.maxClips);
        } else {
          totalClips = 1;
        }
        break;

      case 'timestamp-list':
        // Parse timestamps
        if (state.customDuration) {
          // Parse "00:00-01:30, 01:30-04:10" format
          const segments = state.customDuration.split(',').map(s => s.trim());
          totalClips = segments.length;
          if (state.maxClips > 0) totalClips = Math.min(totalClips, state.maxClips);
        } else {
          totalClips = 1;
        }
        break;

      case 'by-file-size':
        // Calculate based on max file size
        const maxSizeMB = (state.duration || 25) as number;
        const avgBitrate = state.metadata?.bitrate || 1000000;
        const avgSizePerSecond = avgBitrate / 8 / 1024 / 1024; // MB per second
        totalClips = Math.max(1, Math.floor(availableDuration / (maxSizeMB / avgSizePerSecond)));
        if (state.maxClips > 0) totalClips = Math.min(totalClips, state.maxClips);
        break;

      case 'scene-detection':
        // Default: split into reasonable segments
        totalClips = Math.max(1, Math.floor(availableDuration / 60)); // ~1 min segments
        if (state.maxClips > 0) totalClips = Math.min(totalClips, state.maxClips);
        break;

      case 'silence-detection':
        totalClips = Math.max(1, Math.floor(availableDuration / 60));
        if (state.maxClips > 0) totalClips = Math.min(totalClips, state.maxClips);
        break;

      case 'chapter-based':
        totalClips = state.metadata?.chapters?.length || 1;
        if (state.maxClips > 0) totalClips = Math.min(totalClips, state.maxClips);
        break;

      case 'social-media':
        totalClips = 1;
        if (state.maxClips > 0) totalClips = Math.min(totalClips, state.maxClips);
        break;

      case 'extract-clip':
        totalClips = 1;
        if (state.maxClips > 0) totalClips = Math.min(totalClips, state.maxClips);
        break;
    }

    return Math.max(1, totalClips);
  }, [state]);

  // Update estimated output
  useEffect(() => {
    const clipCount = calculateClips();
    setState({ totalClips: clipCount });

    // Estimate size and time
    if (state.metadata && clipCount > 0) {
      const avgBitrate = state.metadata.bitrate || 5000000;
      const totalSeconds = state.metadata.duration;
      const estimatedBitrate = state.accurate
        ? avgBitrate * 1.3 // Re-encoding increases size
        : avgBitrate; // Stream copy

      const totalBits = estimatedBitrate * totalSeconds;
      const estimatedSize = totalBits / 8;

      setState({
        estimatedSize: `${(estimatedSize / 1024 / 1024).toFixed(1)} MB`,
        estimatedTime: `${clipCount} clips`
      });
    }
  }, [calculateClips, state.metadata, state.accurate]);

  // Handle form submission - start splitting
  const handleSubmit = useCallback(async (event: React.FormEvent) => {
    event.preventDefault();

    if (!state.video || state.isProcessing) return;

    setState({ isProcessing: true, error: '' });

    try {
      // In a real app, we'd send this to the API
      // For now, simulate the split process
      await new Promise(resolve => setTimeout(resolve, 2000)); // Simulate 2s processing

      setState({
        jobId: `job-${Date.now()}`,
        isProcessing: false,
        progress: 100,
        currentClip: 1,
        totalClips: state.totalClips || 1
      });

      toast({
        title: 'Split started!',
        description: `Creating ${state.totalClips} clips from your video.`,
      });

      // Navigate to queue or results
      setTimeout(() => {
        navigate('/queue');
      }, 1000);

    } catch (error) {
      console.error('Split error:', error);
      setState({ error: 'Failed to start split. Try again.', isProcessing: false });
      toast({
        title: 'Error',
        description: 'Failed to start the split process. Check your settings and try again.',
        variant: 'destructive',
      });
    }
  }, [state, toast, navigate]);

  // Render mode cards
  const renderModeCards = useCallback(() => {
    const modes: ModeOption[] = [
      { value: 'fixed-duration', label: 'Fixed Duration', description: 'Cut from start into consecutive clips' },
      { value: 'equal-parts', label: 'Equal Parts', description: 'Split into N equal parts' },
      { value: 'custom-durations', label: 'Custom Durations', description: 'e.g. 1m, 2m, 3m, 1m30s' },
      { value: 'timestamp-list', label: 'Timestamp List', description: 'Paste list like 00:00-01:30, 01:30-04:10' },
      { value: 'visual-editor', label: 'Visual Range Editor', description: 'Drag handles on timeline' },
      { value: 'by-file-size', label: 'By File Size', description: 'Each clip max X MB' },
      { value: 'scene-detection', label: 'Scene Detection', description: 'Auto-detect scene changes' },
      { value: 'silence-detection', label: 'Silence Detection', description: 'Split at silences' },
      { value: 'chapter-based', label: 'Chapter-based', description: 'Split using embedded chapters' },
      { value: 'social-media', label: 'Social Media Presets', description: 'Instagram, TikTok, YouTube Shorts' },
      { value: 'extract-clip', label: 'Extract Single Clip', description: 'One start/end range only' },
    ];

    return modes.map((mode) => (
      <div
        key={mode.value}
        className="rounded-xl bg-[var(--color-paper-2)] p-4 border border-[var(--color-rule)] hover:border-[var(--color-accent)] transition-colors cursor-pointer group"
        onClick={() => handleModeChange(mode.value)}
        style={{
          transition: 'all 0.2s ease',
        }}
      >
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded bg-[var(--color-paper-3)] flex items-center justify-center flex-shrink-0 group-hover:bg-[var(--color-accent)] transition-colors">
            {mode.value === 'fixed-duration' ? <Timer className="w-5 h-5" /> :
             mode.value === 'equal-parts' ? <Layers className="w-5 h-5" /> :
             mode.value === 'custom-durations' ? <Text className="w-5 h-5" /> :
             mode.value === 'timestamp-list' ? <Clock className="w-5 h-5" /> :
             mode.value === 'visual-editor' ? <Layer className="w-5 h-5" /> :
             mode.value === 'by-file-size' ? <Shield className="w-5 h-5" /> :
             mode.value === 'scene-detection' ? <Eye className="w-5 h-5" /> :
             mode.value === 'silence-detection' ? <Droplets className="w-5 h-5" /> :
             mode.value === 'chapter-based' ? <Folder className="w-5 h-5" /> :
             mode.value === 'social-media' ? <Palette className="w-5 h-5" /> :
             mode.value === 'extract-clip' ? <Play className="w-5 h-5" /> : null}
          </div>
          <div className="flex-1 min-w-0">
            <p className="font-medium truncate line-clamp-1">{mode.label}</p>
            <p className="text-xs text-muted-foreground line-clamp-1">{mode.description}</p>
          </div>
        </div>
      </div>
    ));
  }, [handleModeChange]);

  return (
    <div className="min-h-screen bg-[var(--color-paper)] text-[var(--color-ink)]">
      {/* Header */}
      <header className="border-b rounded-2xl bg-[var(--color-paper-2)]/80 backdrop-blurxl px-6 py-4">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <h1 className="text-xl font-bold tracking-tight">
              <span className="text-[var(--color-accent)]">ClipForge</span> Pro
            </h1>
            <span className="text-sm text-muted-foreground">Version 1.0</span>
          </div>

          <div className="flex items-center gap-4">
            <button
              onClick={removeVideo}
              className="rounded-md p-2 transition-colors hover:bg-muted/50"
              aria-label="Remove video"
            >
              <XCircle className="w-4 h-4" />
            </button>

            <button
              onClick={() => navigate('/')}
              className="rounded-md px-3 py-1.5 text-sm font-medium transition-colors hover:bg-muted/50"
              aria-label="Back to dashboard"
            >
              ← Back
            </button>
          </div>
        </div>
      </header>

      {/* Main content */}
      <main className="flex-1 px-6 py-6">
        {/* Video Upload Zone */}
        <section className="mb-8 rounded-2xl bg-[var(--color-paper-2)] p-8 border border-[var(--color-rule)]">
          <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
            <Plus className="w-5 h-5 text-[var(--color-accent)]" /> Upload Video
          </h2>

          <div className="dropzone relative"
               onDragOver={(e) => {
                 e.preventDefault();
                 setIsDragging(true);
               }}
               onDragLeave={(e) => {
                 e.preventDefault();
                 setIsDragging(false);
               }}
               onDrop={(e) => {
                 e.preventDefault();
                 setIsDragging(false);
                 const files = e.dataTransfer?.files;
                 if (files && files.length > 0) {
                   onFileDrop(Array.from(files));
                 }
               }}
               style={{
                 borderColor: isDragging ? 'var(--color-accent)' : 'var(--color-rule-2)',
                 background: isDragging ? 'var(--color-paper-3)' : 'var(--color-paper)',
               }}
             >
              <input
                type="file"
                accept=".mp4,.mov,.mkv,.avi,.webm"
                onChange={onFileChange}
                className="hidden"
                multiple
              />
              <div className="flex flex-col items-center justify-center h-full pointer-events-none">
                <div className="upload-mark w-20 h-20 mb-4 bg-[var(--color-paper-3)] rounded-md flex items-center justify-center">
                  {!previewUrl ? (
                    <Plus className="w-8 h-8 text-[var(--color-muted)]" />
                  ) : (
                    <img
                      src={previewUrl}
                      alt="Video preview"
                      className="w-full h-full object-cover rounded"
                    />
                  )}
                  {previewUrl && (
                    <button
                      onClick={removeVideo}
                      className="absolute top-2 right-2 rounded-md bg-[var(--color-error)] p-1 text-xs text-[var(--color-accent-ink)]"
                      aria-label="Remove video"
                    >
                      <XCircle className="w-3 h-3" />
                    </button>
                  )}
                </div>

                <p className="text-center text-muted-foreground text-sm pointer-events-auto">
                  {previewUrl ? 'Video loaded' : 'Drag & drop video here, or browse'}
                </p>

                <p className="text-center text-xs text-muted-foreground mt-2 pointer-events-auto">
                  MP4, MOV, MKV, AVI, WebM • Up to {10} GB
                </p>
              </div>
            </div>

            {/* Video summary if loaded */}
            {state.metadata && (
              <div className="mt-6 p-4 rounded-xl bg-[var(--color-paper-3)]">
                <h3 className="font-medium mb-2">Video Information</h3>
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <span className="text-muted-foreground">Duration:</span> {state.metadata.duration > 3600 ? `${Math.floor(state.metadata.duration / 3600)}h ${Math.floor((state.metadata.duration % 3600) / 60)}m` : `${state.metadata.duration}min`}
                  </div>
                  <div>
                    <span className="text-muted-foreground">Resolution:</span> {state.metadata.resolution}
                  </div>
                  <div>
                    <span className="text-muted-foreground">FPS:</span> {state.metadata.fps}
                  </div>
                  <div>
                    <span className="text-muted-foreground">Codec:</span> {state.metadata.codec}
                  </div>
                </div>
              </div>
            )}
          </section>

          {/* Split Mode Selector */}
          <section className="mb-8">
            <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
              <Layers className="w-5 h-5 text-[var(--color-accent)]" /> Split Mode
            </h2>

            <div className="grid grid-cols-2 gap-3" style={{ gridTemplateAreas: '"a a" '"b b"' }}>
              {renderModeCards()}
            </div>
          </section>

          {/* Mode-specific settings */}
          <section className="mb-8">
            <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
              <Tag className="w-5 h-5 text-[var(--color-accent)]" /> Settings
            </h2>

            <div className="space-y-4">

              {/* Duration settings */}
              {state.mode === 'fixed-duration' || state.mode === 'equal-parts' || state.mode === 'custom-durations' || state.mode === 'by-file-size' ? (
                <div>
                  <p className="text-sm text-muted-foreground mb-2">Clip Duration</p>
                  <div className="flex items-center gap-3">
                    <label>
                      <span className="text-sm">{state.duration} min</span>
                      <input
                        type="range"
                        min="0.1"
                        max="60"
                        step="0.1"
                        value={state.duration}
                        onChange={(e) => {
                          const newDuration = Number(e.target.value);
                          setState({ duration: newDuration });
                          // Also update customDuration if in custom mode
                          if (state.mode === 'custom-durations') {
                            setState({ customDuration: newDuration + ' min' });
                          }
                        }}
                        className="w-24 appearance-none rounded-full h-2 bg-[var(--color-paper-3)] cursor-pointer"
                      />
                    </label>

                    <input
                      type="number"
                      min="0.1"
                      max="1440"
                      step="0.1"
                      value={state.duration}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        if (!isNaN(val) && val >= 0.1 && val <= 1440) {
                          setState({ duration: val });
                        }
                      }}
                      className="w-24 rounded border border-[var(--color-rule-2)] p-2 text-center focus-outline"
                      inputmode="decimal"
                    />
                  </div>
                </div>
              ) : state.mode === 'timestamp-list' ? (
                <div>
                  <p className="text-sm text-muted-foreground mb-2">Timestamp List</p>
                  <textarea
                    rows={3}
                    value={state.customDuration || ''}
                    onChange={(e) => setState({ customDuration: e.target.value })}
                    className="w-full rounded border border-[var(--color-rule-2)] p-2 h-20 resize-y focus-outline"
                    placeholder="00:00-01:30, 01:30-04:10 or one per line"
                    aria-label="Timestamp list"
                  ></textarea>
                  <p className="text-xs text-muted-foreground">Format: start-end times, one per line, with optional names</p>
                </div>
              ) : state.mode === 'visual-editor' ? (
                <div>
                  <p className="text-sm text-muted-foreground mb-2">Visual Range Editor</p>
                  <p className="text-xs text-muted-foreground">
                    Drag handles on the timeline to create manual segments. Click to add split points,
                    drag to adjust, delete to remove.
                  </p>
                </div>
              ) : state.mode === 'scene-detection' ? (
                <div>
                  <p className="text-sm text-muted-foreground mb-2">Scene Detection Sensitivity</p>
                  <input
                    type="range"
                    min="0.1"
                    max="1.0"
                    step="0.1"
                    value={0.5}
                    onChange={(e) => setState({ /* sensitivity */ })}
                    className="w-24 appearance-none rounded-full h-2 bg-[var(--color-paper-3)] cursor-pointer"
                  />
                  <p className="text-xs text-muted-foreground">Lower values detect more scenes</p>
                </div>
              ) : state.mode === 'silence-detection' ? (
                <div>
                  <p className="text-sm text-muted-foreground mb-2">Silence Detection</p>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm mb-1">Threshold (dB)</label>
                      <input
                        type="number"
                        value={-40}
                        onChange={(e) => setState({ /* threshold */ })}
                        className="w-full rounded border border-[var(--color-rule-2)] p-1 focus-outline"
                      />
                    </div>
                    <div>
                      <label className="block text-sm mb-1">Min Duration</label>
                      <input
                        type="number"
                        value="1"
                        onChange={(e) => setState({ /* minDuration */ })}
                        className="w-full rounded border border-[var(--color-rule-2)] p-1 focus-outline"
                        placeholder="seconds"
                      />
                    </div>
                  </div>
                </div>
              ) : state.mode === 'chapter-based' ? (
                <div>
                  <p className="text-sm text-muted-foreground mb-2">Chapters</p>
                  <p className="text-xs text-muted-foreground">
                    Video has {state.metadata?.chapters?.length || 0} chapter(s). Click to accept/remove points.
                  </p>
                </div>
              ) : state.mode === 'social-media' ? (
                <div>
                  <p className="text-sm text-muted-foreground mb-2">Preset</p>
                  <div className="grid grid-cols-3 gap-2">
                    <button
                      onClick={() => {
                        const preset = Object.entries(presetModes).find(([key]) => key === 'instagram-reels')?.[1];
                        if (preset) {
                          const updates: Partial<typeof initialState> = {};
                          Object.assign(updates, preset);
                          setState(updates);
                        }
                      }}
                      className="rounded-xl bg-[var(--color-paper-3)] p-3 hover:bg-[var(--color-accent)] transition-colors"
                    >
                      IG Reels
                    </button>
                    <button
                      onClick={() => {
                        const preset = Object.entries(presetModes).find(([key]) => key === 'tiktok')?.[1];
                        if (preset) {
                          const updates: Partial<typeof initialState> = {};
                          Object.assign(updates, preset);
                          setState(updates);
                        }
                      }}
                      className="rounded-xl bg-[var(--color-paper-3)] p-3 hover:bg-[var(--color-accent)] transition-colors"
                    >
                      TikTok
                    </button>
                    <button
                      onClick={() => {
                        const preset = Object.entries(presetModes).find(([key]) => key === 'youtube-shorts')?.[1];
                        if (preset) {
                          const updates: Partial<typeof initialState> = {};
                          Object.assign(updates, preset);
                          setState(updates);
                        }
                      }}
                      className="rounded-xl bg-[var(--color-paper-3)] p-3 hover:bg-[var(--color-accent)] transition-colors"
                    >
                      YouTube Shorts
                    </button>
                  </div>
                </div>
              ) : (
                // Default settings visible for all modes
                <div>
                  <p className="text-sm text-muted-foreground mb-2">Extra Options</p>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={state.accurate}
                          onChange={(e) => setState({ accurate: e.target.checked })}
                          className="rounded border border-[var(--color-rule-2)] p-1 cursor-pointer"
                        />
                        <span className="text-sm">Accurate cut (re-encode)</span>
                      </label>
                    </div>
                    <div>
                      <label className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={state.keepOriginal}
                          onChange={(e) => setState({ keepOriginal: e.target.checked })}
                          className="rounded border border-[var(--color-rule-2)] p-1 cursor-pointer"
                        />
                        <span className="text-sm">Keep original</span>
                      </label>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </section>

          {/* Output & Encoding options - collapsible */}
          <details className="mt-6 rounded-2xl bg-[var(--color-paper-2)] p-6 border border-[var(--color-rule)]">
            <summary className="flex items-center justify-between py-3 px-2 text-sm font-medium cursor-pointer">
              <span>Advanced Encoding Options</span>
              <svg className="w-4 h-4 transform transition-transform duration-300" viewBox="0 0 24 24" fill="currentColor">
                <path d="M7 10l5 5 5-5"/>
              </svg>
            </summary>
            <div className="mt-4 space-y-4">

              {/* Container */}
              <div>
                <p className="text-sm text-muted-foreground mb-2">Container</p>
                <div className="space-y-2">
                  <label className="flex items-center gap-2">
                    <input type="radio" name="container" value="mp4" checked={state.container === 'mp4'} onChange={(e) => setState({ container: 'mp4' })} className="rounded border border-[var(--color-rule-2)] p-1 cursor-pointer" />
                    MP4
                  </label>
                  <label className="flex items-center gap-2">
                    <input type="radio" name="container" value="mkv" checked={state.container === 'mkv'} onChange={(e) => setState({ container: 'mkv' })} className="rounded border border-[var(--color-rule-2)] p-1 cursor-pointer" />
                    MKV
                  </label>
                  <label className="flex items-center gap-2">
                    <input type="radio" name="container" value="mov" checked={state.container === 'mov'} onChange={(e) => setState({ container: 'mov' })} className="rounded border border-[var(--color-rule-2)] p-1 cursor-pointer" />
                    MOV
                  </label>
                  <label className="flex items-center gap-2">
                    <input type="radio" name="container" value="webm" checked={state.container === 'webm'} onChange={(e) => setState({ container: 'webm' })} className="rounded border border-[var(--color-rule-2)] p-1 cursor-pointer" />
                    WebM
                  </label>
                </div>
              </div>

              {/* Video codec */}
              <div>
                <p className="text-sm text-muted-foreground mb-2">Video Codec</p>
                <div className="grid grid-cols-3 gap-2">
                  <label className="flex flex-col items-start gap-1">
                    <input type="radio" name="codec" value="copy" checked={state.videoCodec === 'copy'} onChange={(e) => setState({ videoCodec: 'copy' })} className="rounded border border-[var(--color-rule-2)] p-1 cursor-pointer text-xs" />
                    Copy
                  </label>
                  <label className="flex flex-col items-start gap-1">
                    <input type="radio" name="codec" value="H.264" checked={state.videoCodec === 'H.264'} onChange={(e) => setState({ videoCodec: 'H.264' })} className="rounded border border-[var(--color-rule-2)] p-1 cursor-pointer text-xs" />
                    H.264
                  </label>
                  <label className="flex flex-col items-start gap-1">
                    <input type="radio" name="codec" value="H.265" checked={state.videoCodec === 'H.265'} onChange={(e) => setState({ videoCodec: 'H.265' })} className="rounded border border-[var(--color-rule-2)] p-1 cursor-pointer text-xs" />
                    H.265/HEVC
                  </label>
                </div>
              </div>

              {/* Resolution */}
              <div>
                <p className="text-sm text-muted-foreground mb-2">Resolution</p>
                <div className="grid grid-cols-3 gap-2">
                  <label className="flex flex-col items-start gap-1">
                    <input type="radio" name="resolution" value="original" checked={state.resolution === 'original'} onChange={(e) => setState({ resolution: 'original' })} className="rounded border border-[var(--color-rule-2)] p-1 cursor-pointer text-xs" />
                    Original
                  </label>
                  <label className="flex flex-col items-start gap-1">
                    <input type="radio" name="resolution" value="1080p" checked={state.resolution === '1080p'} onChange={(e) => setState({ resolution: '1080p' })} className="rounded border border-[var(--color-rule-2)] p-1 cursor-pointer text-xs" />
                    1080p
                  </label>
                  <label className="flex flex-col items-start gap-1">
                    <input type="radio" name="resolution" value="720p" checked={state.resolution === '720p'} onChange={(e) => setState({ resolution: '720p' })} className="rounded border border-[var(--color-rule-2)] p-1 cursor-pointer text-xs" />
                    720p
                  </label>
                </div>
              </div>

              {/* Audio settings */}
              <div>
                <p className="text-sm text-muted-foreground mb-2">Audio</p>
                <div className="grid grid-cols-3 gap-2">
                  <label className="flex flex-col items-start gap-1">
                    <input type="radio" name="audio" value="keep" checked={state.audio === 'keep'} onChange={(e) => setState({ audio: 'keep' })} className="rounded border border-[var(--color-rule-2)] p-1 cursor-pointer text-xs" />
                    Keep
                  </label>
                  <label className="flex flex-col items-start gap-1">
                    <input type="radio" name="audio" value="AAC" checked={state.audioCodec === 'AAC'} onChange={(e) => setState({ audioCodec: 'AAC' })} className="rounded border border-[var(--color-rule-2)] p-1 cursor-pointer text-xs" />
                    AAC
                  </label>
                  <label className="flex flex-col items-start gap-1">
                    <input type="radio" name="audio" value="MP3" checked={state.audioCodec === 'MP3'} onChange={(e) => setState({ audioCodec: 'MP3' })} className="rounded border border-[var(--color-rule-2)] p-1 cursor-pointer text-xs" />
                    MP3
                  </label>
                </div>
              </div>

              {/* CRF and preset */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-sm text-muted-foreground mb-2">CRF (Quality)</p>
                  <input
                    type="range"
                    min="1"
                    max="51"
                    value={state.crf}
                    onChange={(e) => setState({ crf: Number(e.target.value) })}
                    className="w-24 appearance-none rounded-full h-2 bg-[var(--color-paper-3)] cursor-pointer"
                  />
                  <span className="text-xs">{state.crf} (lower = better quality)</span>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground mb-2">Preset</p>
                  <div className="grid grid-cols-5 gap-1">
                    <button className={`rounded px-2 py-1 text-xs ${state.preset === 'ultrafast' ? 'bg-primary-100 text-primary-800' : 'hover:bg-primary-100'}`} onClick={() => setState({ preset: 'ultrafast' })}>U</button>
                    <button className={`rounded px-2 py-1 text-xs ${state.preset === 'veryfast' ? 'bg-primary-100 text-primary-800' : 'hover:bg-primary-100'}`} onClick={() => setState({ preset: 'veryfast' })}>V</button>
                    <button className={`rounded px-2 py-1 text-xs ${state.preset === 'fast' ? 'bg-primary-100 text-primary-800' : 'hover:bg-primary-100'}`} onClick={() => setState({ preset: 'fast' })}>F</button>
                    <button className={`rounded px-2 py-1 text-xs ${state.preset === 'medium' ? 'bg-primary-100 text-primary-800' : 'hover:bg-primary-100'}`} onClick={() => setState({ preset: 'medium' })}>M</button>
                    <button className={`rounded px-2 py-1 text-xs ${state.preset === 'slow' ? 'bg-primary-100 text-primary-800' : 'hover:bg-primary-100'}`} onClick={() => setState({ preset: 'slow' })}>S</button>
                  </div>
                </div>
              </div>

              {/* Speed change */}
              <div>
                <p className="text-sm text-muted-foreground mb-2">Speed Change</p>
                <div className="flex items-center gap-4">
                  <button className="flex-1 rounded bg-[var(--color-paper-3)] p-2 text-center {state.speed === 0.5 ? 'bg-primary-100 text-primary-800' : ''}" onClick={() => setState({ speed: 0.5 })}>0.5x</button>
                  <button className="flex-1 rounded bg-[var(--color-paper-3)] p-2 text-center {state.speed === 1 ? 'bg-primary-100 text-primary-800' : ''}" onClick={() => setState({ speed: 1 })}>1x</button>
                  <button className="flex-1 rounded bg-[var(--color-paper-3)] p-2 text-center {state.speed === 1.5 ? 'bg-primary-100 text-primary-800' : ''}" onClick={() => setState({ speed: 1.5 })}>1.5x</button>
                  <button className="flex-1 rounded bg-[var(--color-paper-3)] p-2 text-center {state.speed === 2 ? 'bg-primary-100 text-primary-800' : ''}" onClick={() => setState({ speed: 2 })}>2x</button>
                </div>
              </div>

              {/* Fade in/out */}
              <div>
                <p className="text-sm text-muted-foreground mb-2">Fade In/Out</p>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm mb-1">Fade In</label>
                    <input
                      type="range"
                      min="0"
                      max="5"
                      value={state.fadeIn}
                      onChange={(e) => setState({ fadeIn: Number(e.target.value) })}
                      className="w-full appearance-none rounded-full h-2 bg-[var(--color-paper-3)] cursor-pointer"
                    />
                    <span className="text-xs">{state.fadeIn}s</span>
                  </div>
                  <div>
                    <label className="block text-sm mb-1">Fade Out</label>
                    <input
                      type="range"
                      min="0"
                      max="5"
                      value={state.fadeOut}
                      onChange={(e) => setState({ fadeOut: Number(e.target.value) })}
                      className="w-full appearance-none rounded-full h-2 bg-[var(--color-paper-3)] cursor-pointer"
                    />
                    <span className="text-xs">{state.fadeOut}s</span>
                  </div>
                </div>
              </div>

              {/* Naming template */}
              <div>
                <p className="text-sm text-muted-foreground mb-2">Naming Template</p>
                <input
                  type="text"
                  value={state.namingTemplate}
      onChange={(e) => setState({ namingTemplate: e.target.value })}
      className="w-full rounded border border-[var(--color-rule-2)] p-2 h-16 resize-y focus-outline"
      placeholder="{name}_part_{index3}"
      aria-label="Naming template"
                />
                <p className="text-xs text-muted-foreground mt-1">
                  Variables: {name}, {index}, {index3}, {start}, {end}, {duration}, {date}, {time}, {resolution}
                </p>
                <p className="text-xs text-muted-foreground mt-1">
                  Default: {name}_part_{index3}
                </p>
              </div>

              {/* Folder structure */}
              <div>
                <p className="text-sm text-muted-foreground mb-2">Folder Structure</p>
                <div className="grid grid-cols-3 gap-2">
                  <label className="flex flex-col items-start gap-1">
                    <input type="radio" name="folder" value="single" checked={state.folderStructure === 'single'} onChange={(e) => setState({ folderStructure: 'single' })} className="rounded border border-[var(--color-rule-2)] p-1 cursor-pointer text-xs" />
                    Single folder
                  </label>
                  <label className="flex flex-col items-start gap-1">
                    <input type="radio" name="folder" value="subfolders" checked={state.folderStructure === 'subfolders'} onChange={(e) => setState({ folderStructure: 'subfolders' })} className="rounded border border-[var(--color-rule-2)] p-1 cursor-pointer text-xs" />
                    Subfolders per N
                  </label>
                </div>
                <input
                  type="number"
                  min="1"
                  max="100"
                  value={state.zeroPadding}
      onChange={(e) => setState({ zeroPadding: Number(e.target.value) })}
      className="w-24 rounded border border-[var(--color-rule-2)] p-1 text-center focus-outline"
      placeholder="3"
      aria-label="Zero padding"
                />
              </div>

              {/* Conflict handling */}
              <div>
                <p className="text-sm text-muted-foreground mb-2">Conflict Handling</p>
                <div className="grid grid-cols-3 gap-2">
                  <label className="flex flex-col items-start gap-1">
                    <input type="radio" name="conflict" value="auto-rename" checked={state.conflictHandling === 'auto-rename'} onChange={(e) => setState({ conflictHandling: 'auto-rename' })} className="rounded border border-[var(--color-rule-2)] p-1 cursor-pointer text-xs" />
                    Auto-rename
                  </label>
                  <label className="flex flex-col items-start gap-1">
                    <input type="radio" name="conflict" value="overwrite" checked={state.conflictHandling === 'overwrite'} onChange={(e) => setState({ conflictHandling: 'overwrite' })} className="rounded border border-[var(--color-rule-2)] p-1 cursor-pointer text-xs" />
                    Overwrite
                  </label>
                  <label className="flex flex-col items-start gap-1">
                    <input type="radio" name="conflict" value="skip" checked={state.conflictHandling === 'skip'} onChange={(e) => setState({ conflictHandling: 'skip' })} className="rounded border border-[var(--color-rule-2)] p-1 cursor-pointer text-xs" />
                    Skip
                  </label>
                </div>
              </div>

              {/* Extra outputs */}
              <div>
                <p className="text-sm text-muted-foreground mb-2">Extra Outputs</p>
                <div className="grid grid-cols-2 gap-2">
                  <label className="flex flex-col items-start gap-1">
                    <input
                      type="checkbox"
                      checked={state.generateThumbnail}
                      onChange={(e) => setState({ generateThumbnail: e.target.checked })}
                      className="rounded border border-[var(--color-rule-2)] p-1 cursor-pointer"
                    />
                    <span className="text-xs ml-2">Thumbnail</span>
                  </label>
                  <label className="flex flex-col items-start gap-1">
                    <input
                      type="checkbox"
                      checked={state.generateContactSheet}
                      onChange={(e) => setState({ generateContactSheet: e.target.checked })}
                      className="rounded border border-[var(--color-rule-2)] p-1 cursor-pointer"
                    />
                    <span className="text-xs ml-2">Contact sheet</span>
                  </label>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <label className="flex flex-col items-start gap-1">
                    <input
                      type="checkbox"
                      checked={state.exportAudio}
                      onChange={(e) => setState({ exportAudio: e.target.checked })}
                      className="rounded border border-[var(--color-rule-2)] p-1 cursor-pointer"
                    />
                    <span className="text-xs ml-2">Export audio</span>
                  </label>
                  <label className="flex flex-col items-start gap-1">
                    <input
                      type="checkbox"
                      checked={state.exportGif}
                      onChange={(e) => setState({ exportGif: e.target.checked })}
                      className="rounded border border-[var(--color-rule-2)] p-1 cursor-pointer"
                    />
                    <span className="text-xs ml-2">Export GIF</span>
                  </label>
                </div>
              </div>

              {/* Manifest and timestamp index */}
              <div className="grid grid-cols-2 gap-2">
                <label className="flex flex-col items-start gap-1">
                  <input
                    type="checkbox"
                    checked={state.manifestFormat === 'csv'}
                    onChange={() => setState({ manifestFormat: 'csv' })}
                    className="rounded border border-[var(--color-rule-2)] p-1 cursor-pointer"
                  />
                  <span className="text-xs ml-2">CSV manifest</span>
                </label>
                <label className="flex flex-col items-start gap-1">
                  <input
                    type="checkbox"
                    checked={state.manifestFormat === 'json'}
                    onChange={() => setState({ manifestFormat: 'json' })}
                    className="rounded border border-[var(--color-rule-2)] p-1 cursor-pointer"
                  />
                  <span className="text-xs ml-2">JSON manifest</span>
                </label>
              </div>
              <div>
                <label className="flex flex-col items-start gap-1">
                  <input
                    type="checkbox"
                    checked={state.timestampIndex}
                    onChange={() => setState({ timestampIndex: true })}
                    className="rounded border border-[var(--color-rule-2)] p-1 cursor-pointer"
                  />
                  <span className="text-xs ml-2">Timestamp index (.srt/.txt)</span>
                </label>
              </div>
            </div>
          </details>

          {/* Summary panel */}
          <section className="mt-8 rounded-2xl bg-[var(--color-paper-2)] p-6 border border-[var(--color-rule)]">
            <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
              <Eye className="w-5 h-5 text-[var(--color-accent)]" /> Summary
            </h2>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <p className="text-sm text-muted-foreground mb-2">Clips</p>
                <p className="text-3xl font-bold text-[var(--color-accent)]">{state.totalClips}</p>
                <p className="text-xs text-muted-foreground">Estimated</p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground mb-2">Estimated Size</p>
                <p className="text-3xl font-bold">{state.estimatedSize}</p>
                <p className="text-xs text-muted-foreground">(may vary with encoding)</p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground mb-2">Estimated Time</p>
                <p className="text-3xl font-bold">{state.estimatedTime}</p>
                <p className="text-xs text-muted-foreground">per clip</p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground mb-2">Engine</p>
                <p className="text-3xl font-bold">{state.accurate ? 'Accurate' : 'Fast (stream copy)'}</p>
              </div>
            </div>

            {/* Output folder preview */}
            <div className="mt-4 p-3 rounded bg-[var(--color-paper-3)]">
              <p className="text-sm text-muted-foreground mb-2">Output Folder</p>
              <p className="font-mono text-sm break-all">{state.outputFolder || 'Not set'}</p>
              <button
                onClick={() => {/* Open folder picker */}
                className="mt-2 text-[var(--color-accent)] text-sm hover:underline"
                aria-label="Choose output folder"
              >
                Change
              </button>
            </div>

            {/* Action buttons */}
            <div className="mt-6 pt-4 border-t">
              <button
                onClick={handleSubmit}
                disabled={state.isProcessing}
                className={`w-full rounded-2xl px-6 py-3 text-lg font-medium transition-colors ${state.isProcessing ? 'opacity-50 cursor-not-allowed' : 'bg-[var(--color-accent)] text-[var(--color-accent-ink)] hover:bg-[var(--color-focus)]'}`}
                aria-label="Start splitting"
              >
                {state.isProcessing ? 'Processing...' : 'Start Splitting'}
              </button>
            </div>
          </section>
        </section>
      </main>
    </div>
  );
};

export default NewSplit;