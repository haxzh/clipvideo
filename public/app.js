import { FFmpeg, FFFSType } from '@ffmpeg/ffmpeg';
import coreURL from '@ffmpeg/core?url';
import wasmURL from '@ffmpeg/core/wasm?url';
import { createSegments, createSplitArguments } from './split-utils.mjs';

const elements = {
  form: document.querySelector('#splitForm'),
  file: document.querySelector('#videoFile'),
  dropzone: document.querySelector('#dropzone'),
  uploadProgress: document.querySelector('#uploadProgress'),
  uploadStatus: document.querySelector('#uploadStatus'),
  uploadPercent: document.querySelector('#uploadPercent'),
  uploadMeter: document.querySelector('#uploadMeter'),
  uploadError: document.querySelector('#uploadError'),
  videoSummary: document.querySelector('#videoSummary'),
  videoName: document.querySelector('#videoName'),
  videoSize: document.querySelector('#videoSize'),
  videoPreviewWrap: document.querySelector('#videoPreviewWrap'),
  videoPreview: document.querySelector('#videoPreview'),
  mediaDetails: document.querySelector('#mediaDetails'),
  videoResolution: document.querySelector('#videoResolution'),
  videoCodec: document.querySelector('#videoCodec'),
  videoAudio: document.querySelector('#videoAudio'),
  videoPreviewFallback: document.querySelector('#videoPreviewFallback'),
  removeVideo: document.querySelector('#removeVideo'),
  settings: document.querySelector('#settings'),
  customMinutes: document.querySelector('#customMinutes'),
  durationError: document.querySelector('#durationError'),
  accurateCut: document.querySelector('#accurateCut'),
  modeDescription: document.querySelector('#modeDescription'),
  estimate: document.querySelector('#estimate'),
  clipEstimate: document.querySelector('#clipEstimate'),
  durationEstimate: document.querySelector('#durationEstimate'),
  splitButton: document.querySelector('#splitButton'),
  splitHint: document.querySelector('#splitHint'),
  chooseFolderButton: document.querySelector('#chooseFolderButton'),
  outputFolderDescription: document.querySelector('#outputFolderDescription'),
  jobPanel: document.querySelector('#jobPanel'),
  jobTitle: document.querySelector('#jobTitle'),
  jobPercent: document.querySelector('#jobPercent'),
  jobMeter: document.querySelector('#jobMeter'),
  jobMessage: document.querySelector('#jobMessage'),
  jobError: document.querySelector('#jobError'),
  results: document.querySelector('#results'),
  outputLocation: document.querySelector('#outputLocation'),
  clipList: document.querySelector('#clipList'),
  newVideoButton: document.querySelector('#newVideoButton')
};

const MAX_FILE_SIZE = 2 * 1024 ** 3;
const ALLOWED_EXTENSIONS = /\.(mp4|mov|mkv|avi|webm)$/i;
const state = {
  file: null,
  metadata: null,
  ffmpeg: null,
  ffmpegLoad: null,
  inputMounted: false,
  inputPath: null,
  previewUrl: null,
  outputFolder: null,
  loadingFile: false,
  busy: false,
  durationTouched: false,
  currentClip: 0,
  totalClips: 0,
  completedClips: 0,
  clipProgress: 0,
  lastLog: ''
};

function formatBytes(bytes) {
  if (bytes < 1024 ** 2) return `${(bytes / 1024).toFixed(0)} KB`;
  if (bytes < 1024 ** 3) return `${(bytes / 1024 ** 2).toFixed(1)} MB`;
  return `${(bytes / 1024 ** 3).toFixed(2)} GB`;
}

function formatDuration(seconds) {
  const total = Math.max(0, Math.floor(seconds));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const remainder = total % 60;
  if (hours) return `${hours}h ${minutes}m ${remainder}s`;
  if (minutes) return `${minutes}m ${remainder}s`;
  return `${remainder}s`;
}

function setUploadError(message) {
  elements.uploadError.textContent = message;
  elements.file.setAttribute('aria-invalid', message ? 'true' : 'false');
}

function setDurationError(message) {
  elements.durationError.textContent = message;
  elements.customMinutes.setAttribute('aria-invalid', message ? 'true' : 'false');
}

function selectedMinutes() {
  const selected = document.querySelector('input[name="duration"]:checked');
  if (!selected) return null;
  if (selected.value !== 'custom') return Number(selected.value);
  const value = Number(elements.customMinutes.value);
  if (!Number.isFinite(value) || value < 0.1 || value > 1440) return null;
  return value;
}

function setBusy(isBusy) {
  state.busy = isBusy;
  elements.settings.disabled = isBusy;
  elements.file.disabled = isBusy || state.loadingFile;
  elements.removeVideo.disabled = isBusy || state.loadingFile;
  elements.chooseFolderButton.disabled = isBusy;
  elements.splitButton.disabled = isBusy || !state.metadata || !selectedMinutes();
  elements.splitButton.setAttribute('aria-busy', String(isBusy));
  elements.splitButton.querySelector('.button-label').textContent = isBusy ? 'Splitting locally...' : 'Create clips';
  elements.dropzone.setAttribute('aria-disabled', String(isBusy || state.loadingFile));
  elements.dropzone.classList.toggle('is-disabled', isBusy || state.loadingFile);
}

function updateEstimate() {
  if (!state.metadata || state.busy || state.loadingFile) return;
  const minutes = selectedMinutes();
  if (!minutes) {
    elements.estimate.hidden = true;
    elements.splitButton.disabled = true;
    elements.splitHint.textContent = 'Enter a clip length from 0.1 to 1440 minutes.';
    if (state.durationTouched && document.querySelector('input[name="duration"]:checked')?.value === 'custom') {
      setDurationError('Enter a value between 0.1 and 1440 minutes.');
    }
    return;
  }

  setDurationError('');
  const segmentSeconds = Math.max(1, Math.round(minutes * 60));
  elements.clipEstimate.textContent = String(Math.ceil(state.metadata.duration / segmentSeconds));
  elements.durationEstimate.textContent = formatDuration(state.metadata.duration);
  elements.estimate.hidden = false;
  elements.splitButton.disabled = false;
  elements.splitHint.textContent = elements.accurateCut.checked
    ? 'Accurate mode re-encodes each clip in your browser.'
    : 'Fast mode copies streams without re-encoding.';
}

async function loadFFmpeg() {
  if (state.ffmpegLoad) return state.ffmpegLoad;

  state.ffmpegLoad = (async () => {
    const ffmpeg = new FFmpeg();
    ffmpeg.on('log', ({ message }) => {
      state.lastLog = message;
    });
    ffmpeg.on('progress', ({ progress }) => {
      if (!state.busy || !Number.isFinite(progress)) return;
      state.clipProgress = Math.min(1, Math.max(0, progress));
      const percent = Math.floor(((state.completedClips + state.clipProgress) / state.totalClips) * 100);
      elements.jobMeter.value = percent;
      elements.jobPercent.textContent = `${percent}%`;
      elements.jobMessage.textContent = `Clip ${state.currentClip} of ${state.totalClips} is being processed`;
    });
    state.ffmpeg = ffmpeg;
    await ffmpeg.load({ coreURL, wasmURL });
    await ffmpeg.createDir('/source');
    await ffmpeg.createDir('/clips');
    return ffmpeg;
  })().catch((error) => {
    state.ffmpegLoad = null;
    state.ffmpeg = null;
    throw error;
  });

  return state.ffmpegLoad;
}

async function unmountInput() {
  if (state.inputMounted && state.ffmpeg) {
    await state.ffmpeg.unmount('/source');
  }
  state.inputMounted = false;
  state.inputPath = null;
}

async function mountInput(file) {
  const ffmpeg = await loadFFmpeg();
  await unmountInput();
  await ffmpeg.mount(FFFSType.WORKERFS, { files: [file] }, '/source');
  state.inputMounted = true;
  state.inputPath = `/source/${file.name}`;
  return ffmpeg;
}

async function probeVideo(file) {
  const ffmpeg = await mountInput(file);
  const outputPath = '/clips/metadata.json';
  state.lastLog = '';
  const code = await ffmpeg.ffprobe([
    '-v', 'error',
    '-show_entries', 'format=duration:stream=codec_type,codec_name,width,height,avg_frame_rate,r_frame_rate',
    '-of', 'json',
    state.inputPath,
    '-o', outputPath
  ]);
  if (code !== 0) {
    throw new Error(state.lastLog
      ? `FFprobe could not read this video: ${state.lastLog}`
      : 'FFprobe could not read this video. Try MP4 or WebM, or check that the file is not damaged.');
  }

  const report = JSON.parse(await ffmpeg.readFile(outputPath, 'utf8'));
  await ffmpeg.deleteFile(outputPath);
  const streams = report.streams || [];
  const video = streams.find((stream) => stream.codec_type === 'video');
  const duration = Number(report.format?.duration || video?.duration);
  if (!video || !Number.isFinite(duration) || duration <= 0) {
    throw new Error('No readable video stream or duration was found.');
  }
  const [numerator, denominator] = String(video.avg_frame_rate || video.r_frame_rate || '0/1')
    .split('/')
    .map(Number);
  const frameRate = denominator > 0 ? numerator / denominator : numerator;
  return {
    duration,
    width: Number(video.width) || 0,
    height: Number(video.height) || 0,
    frameRate: Number.isFinite(frameRate) ? frameRate : 0,
    videoCodec: video.codec_name || 'unknown',
    audioTracks: streams.filter((stream) => stream.codec_type === 'audio').length
  };
}

function readBrowserMetadata() {
  return new Promise((resolve) => {
    const video = elements.videoPreview;
    let timeout;
    const finish = (metadata) => {
      clearTimeout(timeout);
      video.removeEventListener('loadedmetadata', onMetadata);
      video.removeEventListener('error', onError);
      resolve(metadata);
    };
    const onMetadata = () => {
      if (!Number.isFinite(video.duration) || video.duration <= 0) {
        finish(null);
        return;
      }
      finish({
        duration: video.duration,
        width: video.videoWidth,
        height: video.videoHeight,
        frameRate: 0,
        videoCodec: 'browser-decoded',
        audioTracks: typeof video.audioTracks?.length === 'number' ? video.audioTracks.length : null
      });
    };
    const onError = () => finish(null);

    if (video.readyState >= 1) {
      onMetadata();
      return;
    }
    video.addEventListener('loadedmetadata', onMetadata, { once: true });
    video.addEventListener('error', onError, { once: true });
    timeout = setTimeout(() => finish(null), 15_000);
  });
}

function showVideo(file, metadata) {
  state.file = file;
  state.metadata = metadata;
  elements.videoName.textContent = file.name;
  elements.videoSize.textContent = `${formatDuration(metadata.duration)} · ${formatBytes(file.size)}`;
  elements.videoResolution.textContent = metadata.width && metadata.height
    ? `${metadata.width} × ${metadata.height}`
    : 'Resolution unknown';
  elements.videoCodec.textContent = metadata.videoCodec === 'browser-decoded'
    ? 'Video details read by browser'
    : `${metadata.videoCodec.toUpperCase()}${metadata.frameRate ? ` · ${Math.round(metadata.frameRate)} fps` : ''}`;
  elements.videoAudio.textContent = metadata.audioTracks === null
    ? 'Audio details unavailable'
    : metadata.audioTracks
      ? `${metadata.audioTracks} audio ${metadata.audioTracks === 1 ? 'track' : 'tracks'}`
      : 'No audio';
  elements.videoSummary.hidden = false;
  elements.mediaDetails.hidden = false;
  elements.videoPreviewWrap.hidden = false;
  updateEstimate();
}

async function resetVideo(clearPicker = true) {
  if (state.previewUrl) URL.revokeObjectURL(state.previewUrl);
  state.previewUrl = null;
  await unmountInput();
  state.file = null;
  state.metadata = null;
  elements.videoPreview.removeAttribute('src');
  elements.videoPreview.load();
  elements.videoSummary.hidden = true;
  elements.videoPreviewWrap.hidden = true;
  elements.mediaDetails.hidden = true;
  elements.videoPreviewFallback.hidden = true;
  elements.uploadProgress.hidden = true;
  elements.jobPanel.hidden = true;
  elements.results.hidden = true;
  elements.clipList.replaceChildren();
  elements.estimate.hidden = true;
  if (clearPicker) elements.file.value = '';
  elements.file.disabled = false;
  elements.removeVideo.disabled = false;
  elements.settings.disabled = false;
  elements.splitButton.disabled = true;
  elements.dropzone.classList.remove('is-dragging', 'is-disabled');
  elements.dropzone.setAttribute('aria-disabled', 'false');
  setUploadError('');
  setDurationError('');
  elements.splitHint.textContent = 'Choose a video to see its duration and clip count.';
}

async function selectVideo(file) {
  if (!file || state.busy || state.loadingFile) return;
  if (!ALLOWED_EXTENSIONS.test(file.name)) {
    setUploadError('Choose an MP4, MOV, MKV, AVI, or WebM video.');
    return;
  }
  if (file.size <= 0 || file.size > MAX_FILE_SIZE) {
    setUploadError('This browser-based FFmpeg build supports files up to 2 GB. Actual limits depend on your browser and available memory.');
    return;
  }

  state.loadingFile = true;
  await resetVideo(false);
  state.loadingFile = true;
  setUploadError('');
  elements.file.disabled = true;
  elements.removeVideo.disabled = true;
  elements.dropzone.setAttribute('aria-disabled', 'true');
  elements.dropzone.classList.add('is-disabled');
  elements.uploadProgress.hidden = false;
  elements.uploadStatus.textContent = 'Checking video details';
  elements.uploadMeter.removeAttribute('value');
  elements.uploadPercent.textContent = '...';
  state.previewUrl = URL.createObjectURL(file);
  elements.videoPreview.src = state.previewUrl;
  elements.videoPreviewWrap.hidden = false;
  elements.videoPreviewFallback.hidden = true;
  elements.videoPreview.load();

  try {
    elements.uploadStatus.textContent = 'Reading video details locally';
    let metadata = await readBrowserMetadata();
    if (!metadata) {
      elements.uploadStatus.textContent = 'Loading browser FFmpeg for this format';
      metadata = await probeVideo(file);
    }
    showVideo(file, metadata);
    elements.uploadMeter.value = 100;
    elements.uploadPercent.textContent = '100%';
  } catch (error) {
    await unmountInput().catch((cleanupError) => console.error('Could not release the video file:', cleanupError));
    setUploadError(error.message || 'This video could not be read in your browser.');
  } finally {
    state.loadingFile = false;
    elements.uploadProgress.hidden = true;
    elements.file.disabled = false;
    elements.removeVideo.disabled = false;
    elements.dropzone.setAttribute('aria-disabled', 'false');
    elements.dropzone.classList.remove('is-disabled');
    updateEstimate();
  }
}

async function chooseOutputFolder() {
  if (typeof window.showDirectoryPicker !== 'function') {
    setUploadError('Folder saving is supported in Chrome or Edge on a secure HTTPS page.');
    return;
  }

  elements.chooseFolderButton.disabled = true;
  try {
    const folder = await window.showDirectoryPicker({ mode: 'readwrite' });
    state.outputFolder = folder;
    elements.outputFolderDescription.textContent = folder.name;
    elements.chooseFolderButton.textContent = 'Change folder';
    setUploadError('');
  } catch (error) {
    if (error.name !== 'AbortError') setUploadError(error.message || 'The output folder could not be selected.');
  } finally {
    elements.chooseFolderButton.disabled = state.busy;
  }
}

async function saveClip(filename, data) {
  const fileHandle = await state.outputFolder.getFileHandle(filename, { create: true });
  const writable = await fileHandle.createWritable();
  try {
    await writable.write(data);
    await writable.close();
  } catch (error) {
    await writable.abort().catch((cleanupError) => console.error('Could not close the incomplete clip:', cleanupError));
    throw error;
  }
}

function renderClips(clips) {
  elements.clipList.replaceChildren();
  for (const clip of clips) {
    const row = document.createElement('li');
    row.className = 'clip-row';
    const name = document.createElement('span');
    name.className = 'clip-name';
    name.textContent = clip.filename;
    const size = document.createElement('span');
    size.className = 'clip-size';
    size.textContent = formatBytes(clip.size);
    row.append(name, size);
    elements.clipList.append(row);
  }
}

async function splitVideo() {
  if (!state.file || !state.metadata || state.busy) return;
  if (!state.outputFolder) {
    setUploadError('Choose a destination folder before creating clips.');
    elements.chooseFolderButton.focus();
    return;
  }
  const minutes = selectedMinutes();
  if (!minutes) {
    state.durationTouched = true;
    setDurationError('Enter a value between 0.1 and 1440 minutes.');
    elements.customMinutes.focus();
    return;
  }

  try {
    let permission = await state.outputFolder.queryPermission({ mode: 'readwrite' });
    if (permission !== 'granted') permission = await state.outputFolder.requestPermission({ mode: 'readwrite' });
    if (permission !== 'granted') throw new Error('Allow folder access to save the clips.');
  } catch (error) {
    setUploadError(error.message || 'The selected folder is no longer available.');
    return;
  }

  let ffmpeg;
  try {
    ffmpeg = await mountInput(state.file);
  } catch (error) {
    setUploadError(error.message || 'FFmpeg could not start in this browser.');
    return;
  }
  const segmentSeconds = Math.max(1, Math.round(minutes * 60));
  const segments = createSegments(state.metadata.duration, segmentSeconds);
  state.totalClips = segments.length;
  state.completedClips = 0;
  state.busy = true;
  setBusy(true);
  elements.uploadError.textContent = '';
  elements.jobError.textContent = '';
  elements.results.hidden = true;
  elements.jobPanel.hidden = false;
  elements.jobTitle.textContent = 'Splitting on this device';
  elements.jobMeter.value = 0;
  elements.jobPercent.textContent = '0%';
  elements.jobMessage.textContent = 'Preparing the first clip';

  const clips = [];
  try {
    for (let index = 0; index < state.totalClips; index += 1) {
      state.currentClip = index + 1;
      state.clipProgress = 0;
      const segment = segments[index];
      const filename = `clip_${String(index + 1).padStart(3, '0')}.mp4`;
      const outputPath = `/clips/${filename}`;
      state.lastLog = '';
      elements.jobMessage.textContent = `Clip ${index + 1} of ${state.totalClips} is being processed`;
      const code = await ffmpeg.exec(createSplitArguments(
        state.inputPath,
        outputPath,
        segment.startSeconds,
        segment.durationSeconds,
        elements.accurateCut.checked
      ));
      if (code !== 0) throw new Error(state.lastLog || `FFmpeg could not create ${filename}.`);

      const data = await ffmpeg.readFile(outputPath);
      if (!(data instanceof Uint8Array) || data.byteLength === 0) {
        throw new Error(`FFmpeg created an empty ${filename}.`);
      }
      elements.jobMessage.textContent = `Saving clip ${index + 1} of ${state.totalClips} to ${state.outputFolder.name}`;
      await saveClip(filename, data);
      clips.push({ filename, size: data.byteLength });
      await ffmpeg.deleteFile(outputPath);
      state.completedClips = index + 1;
      const percent = Math.floor((state.completedClips / state.totalClips) * 100);
      elements.jobMeter.value = percent;
      elements.jobPercent.textContent = `${percent}%`;
    }

    elements.jobTitle.textContent = 'Split complete';
    elements.jobMessage.textContent = `${clips.length} ${clips.length === 1 ? 'clip' : 'clips'} saved on this device`;
    elements.outputLocation.textContent = state.outputFolder.name;
    renderClips(clips);
    elements.results.hidden = false;
  } catch (error) {
    elements.jobTitle.textContent = 'Split stopped';
    elements.jobError.textContent = error.message || 'The video could not be split.';
    if (clips.length) {
      elements.outputLocation.textContent = `Partial clips saved in ${state.outputFolder.name}`;
      renderClips(clips);
      elements.results.hidden = false;
    }
  } finally {
    state.busy = false;
    setBusy(false);
    elements.file.disabled = false;
    elements.removeVideo.disabled = false;
    if (state.completedClips === state.totalClips) elements.splitButton.disabled = true;
  }
}

elements.file.addEventListener('change', () => {
  void selectVideo(elements.file.files?.[0]);
});

elements.dropzone.addEventListener('dragover', (event) => {
  event.preventDefault();
  if (!state.busy && !state.loadingFile) elements.dropzone.classList.add('is-dragging');
});

elements.dropzone.addEventListener('dragleave', (event) => {
  if (!elements.dropzone.contains(event.relatedTarget)) elements.dropzone.classList.remove('is-dragging');
});

elements.dropzone.addEventListener('drop', (event) => {
  event.preventDefault();
  elements.dropzone.classList.remove('is-dragging');
  if (!state.busy && !state.loadingFile) void selectVideo(event.dataTransfer?.files?.[0]);
});

document.querySelectorAll('input[name="duration"]').forEach((input) => {
  input.addEventListener('change', () => {
    if (input.value !== 'custom') {
      state.durationTouched = false;
      setDurationError('');
    }
    updateEstimate();
  });
});

elements.customMinutes.addEventListener('focus', () => {
  document.querySelector('input[name="duration"][value="custom"]').checked = true;
  updateEstimate();
});

elements.customMinutes.addEventListener('input', () => {
  state.durationTouched = true;
  document.querySelector('input[name="duration"][value="custom"]').checked = true;
  updateEstimate();
});

elements.accurateCut.addEventListener('change', () => {
  elements.modeDescription.textContent = elements.accurateCut.checked
    ? 'Re-encodes each clip for more precise boundaries.'
    : 'Fast mode copies streams without re-encoding.';
  updateEstimate();
});

elements.removeVideo.addEventListener('click', () => {
  void resetVideo();
});

elements.chooseFolderButton.addEventListener('click', () => {
  void chooseOutputFolder();
});

elements.form.addEventListener('submit', (event) => {
  event.preventDefault();
  void splitVideo();
});

elements.newVideoButton.addEventListener('click', async () => {
  await resetVideo();
  elements.file.focus();
});

elements.videoPreview.addEventListener('error', () => {
  if (state.previewUrl) elements.videoPreviewFallback.hidden = false;
});

elements.videoPreview.addEventListener('loadeddata', () => {
  const video = elements.videoPreview;
  if (!video.videoWidth || !video.videoHeight) return;
  const scale = Math.min(1, 1280 / video.videoWidth);
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(video.videoWidth * scale);
  canvas.height = Math.round(video.videoHeight * scale);
  const context = canvas.getContext('2d');
  if (!context) return;
  context.drawImage(video, 0, 0, canvas.width, canvas.height);
  video.poster = canvas.toDataURL('image/jpeg', 0.78);
});
