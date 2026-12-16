const elements = {
  workspace: document.querySelector('.workspace'),
  accessPanel: document.querySelector('#accessPanel'),
  accessTitle: document.querySelector('#accessTitle'),
  accessForm: document.querySelector('#accessForm'),
  accessKey: document.querySelector('#accessKey'),
  accessError: document.querySelector('#accessError'),
  localNote: document.querySelector('#localNote'),
  heroNoteTitle: document.querySelector('#heroNoteTitle'),
  heroNoteText: document.querySelector('#heroNoteText'),
  privacyNote: document.querySelector('#privacyNote'),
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
  keepOriginal: document.querySelector('#keepOriginal'),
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
  retryButton: document.querySelector('#retryButton'),
  results: document.querySelector('#results'),
  outputLocation: document.querySelector('#outputLocation'),
  zipButton: document.querySelector('#zipButton'),
  openFolderButton: document.querySelector('#openFolderButton'),
  clipList: document.querySelector('#clipList'),
  newVideoButton: document.querySelector('#newVideoButton')
};

const state = {
  upload: null,
  uploadRequest: null,
  uploadRequests: new Set(),
  pendingUploadId: null,
  job: null,
  progressTimer: null,
  busy: false,
  durationTouched: false,
  outputDirectory: null,
  previewUrl: null,
  apiBase: String(window.CUTLINE_API_URL || '').trim().replace(/\/+$/, ''),
  api: null,
  resultsLoadedJobId: null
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

function formatClipSize(bytes) {
  if (bytes < 1024 ** 2) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / 1024 ** 2).toFixed(1)} MB`;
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

function updateEstimate() {
  if (!state.upload || state.busy) return;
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
  const seconds = Math.round(minutes * 60);
  const count = Math.ceil(state.upload.duration / seconds);
  elements.clipEstimate.textContent = String(count);
  elements.durationEstimate.textContent = formatDuration(state.upload.duration);
  elements.estimate.hidden = false;
  elements.splitButton.disabled = false;
  elements.splitHint.textContent = elements.accurateCut.checked
    ? 'Accurate mode re-encodes clips for precise boundaries.'
    : 'Fast mode copies the original streams without re-encoding.';
}

function setBusy(isBusy) {
  state.busy = isBusy;
  elements.settings.disabled = isBusy;
  elements.file.disabled = isBusy;
  elements.removeVideo.disabled = isBusy;
  elements.splitButton.disabled = isBusy || !state.upload || !selectedMinutes();
  elements.splitButton.setAttribute('aria-busy', String(isBusy));
  elements.splitButton.querySelector('.button-label').textContent = isBusy ? 'Splitting…' : 'Split video';
  elements.dropzone.setAttribute('aria-disabled', String(isBusy));
  if (isBusy) elements.dropzone.classList.add('is-disabled');
  else elements.dropzone.classList.remove('is-disabled');
}

async function requestJson(url, options = {}) {
  const headers = new Headers(options.headers || {});
  const accessKey = sessionStorage.getItem('cutline.accessKey');
  if (accessKey) headers.set('Authorization', `Bearer ${accessKey}`);
  const response = await fetch(`${state.apiBase}${url}`, { ...options, headers });
  const contentType = response.headers.get('content-type') || '';
  const result = contentType.includes('application/json') ? await response.json() : {};
  if (!response.ok) throw new Error(result.error || 'The request could not be completed.');
  return result;
}

function clearJobConnection() {
  if (state.progressTimer) {
    clearInterval(state.progressTimer);
    state.progressTimer = null;
  }
}

function updateHostedCopy() {
  if (!state.api?.remote) return;
  elements.localNote.textContent = 'Private cloud processing';
  elements.heroNoteTitle.textContent = 'Hosted processing';
  elements.heroNoteText.textContent = 'Upload directly to private object storage. Clips are served from the processing service.';
  elements.privacyNote.textContent = 'Videos are sent directly to the configured storage and Render processing service.';
  elements.outputFolderDescription.textContent = 'Saved to the Render service storage';
  elements.chooseFolderButton.hidden = true;
  elements.openFolderButton.hidden = true;
}

function setWorkspaceLocked(locked) {
  elements.accessPanel.hidden = !locked;
  elements.workspace.inert = locked;
  elements.workspace.setAttribute('aria-hidden', String(locked));
  if (locked) elements.accessKey.focus();
}

async function initializeApi() {
  try {
    const config = await requestJson('/api/health');
    state.api = config;
    updateHostedCopy();
    if (config.authRequired && !config.authorized) {
      setWorkspaceLocked(true);
      return;
    }
    setWorkspaceLocked(false);
    if (config.remote && !config.directUploads) {
      setUploadError('This hosted service is missing direct storage upload configuration.');
      elements.file.disabled = true;
    }
  } catch (error) {
    setWorkspaceLocked(true);
    elements.accessTitle.textContent = 'Processing service unavailable';
    elements.accessError.textContent = state.apiBase
      ? `Could not connect to the configured processing service: ${error.message}`
      : 'Configure the Render API URL in public/config.js before using the Vercel deployment.';
    elements.accessForm.hidden = true;
  }
}

async function discardCurrentUpload() {
  if (state.uploadRequest) {
    state.uploadRequest.abort();
    state.uploadRequest = null;
  }
  for (const request of state.uploadRequests) request.abort();
  state.uploadRequests.clear();
  clearJobConnection();
  if (state.previewUrl) {
    URL.revokeObjectURL(state.previewUrl);
    state.previewUrl = null;
  }
  const uploadId = state.pendingUploadId || (state.job?.status === 'complete' ? null : state.upload?.uploadId);
  if (uploadId) {
    try {
      await requestJson(`/api/uploads/${encodeURIComponent(uploadId)}`, { method: 'DELETE' });
    } catch (error) {
      console.error('Could not remove the previous upload:', error);
    }
  }
  state.pendingUploadId = null;
  state.upload = null;
  state.job = null;
  state.busy = false;
  state.durationTouched = false;
  state.resultsLoadedJobId = null;
  elements.videoSummary.hidden = true;
  elements.videoPreviewWrap.hidden = true;
  elements.videoPreview.removeAttribute('src');
  elements.videoPreview.load();
  elements.mediaDetails.hidden = true;
  elements.videoPreviewFallback.hidden = true;
  elements.uploadProgress.hidden = true;
  elements.jobPanel.hidden = true;
  elements.results.hidden = true;
  elements.clipList.replaceChildren();
  elements.estimate.hidden = true;
  elements.splitButton.disabled = true;
  elements.splitButton.setAttribute('aria-busy', 'false');
  elements.splitButton.querySelector('.button-label').textContent = 'Split video';
  elements.file.value = '';
  elements.file.disabled = false;
  elements.removeVideo.disabled = false;
  elements.settings.disabled = false;
  elements.dropzone.classList.remove('is-dragging', 'is-disabled');
  elements.dropzone.setAttribute('aria-disabled', 'false');
  elements.uploadMeter.value = 0;
  elements.uploadPercent.textContent = '0%';
  setUploadError('');
  setDurationError('');
  elements.splitHint.textContent = 'Choose a video to see its duration and clip count.';
  updateEstimate();
}

function uploadFile(file) {
  if (!file) return;
  const allowed = /\.(mp4|mov|mkv|avi|webm)$/i.test(file.name);
  if (!allowed) {
    setUploadError('Choose an MP4, MOV, MKV, AVI, or WebM video.');
    elements.file.focus();
    return;
  }
  if (file.size > 5 * 1024 ** 3) {
    setUploadError('This video is larger than the 5 GB upload limit.');
    elements.file.focus();
    return;
  }

  void (async () => {
    await discardCurrentUpload();
    setUploadError('');
    state.previewUrl = URL.createObjectURL(file);
    elements.videoPreview.src = state.previewUrl;
    elements.videoPreviewWrap.hidden = false;
    elements.videoPreviewFallback.hidden = true;
    elements.videoPreview.load();
    elements.uploadProgress.hidden = false;
    elements.uploadStatus.textContent = 'Uploading video';
    elements.uploadMeter.value = 0;

    const request = new XMLHttpRequest();
    state.uploadRequest = request;
    request.open('POST', '/api/upload');
    request.responseType = 'json';
    request.upload.addEventListener('progress', (event) => {
      if (!event.lengthComputable) return;
      const percent = Math.round((event.loaded / event.total) * 100);
      elements.uploadMeter.value = percent;
      elements.uploadPercent.textContent = `${percent}%`;
      if (percent === 100) elements.uploadStatus.textContent = 'Checking video';
    });
    request.addEventListener('load', () => {
      if (state.uploadRequest !== request) return;
      state.uploadRequest = null;
      if (request.status >= 200 && request.status < 300 && !request.response?.uploadId) {
        elements.uploadProgress.hidden = true;
        setUploadError('The upload response was incomplete. Try again.');
        return;
      }
      if (request.status < 200 || request.status >= 300) {
        elements.uploadProgress.hidden = true;
        setUploadError(request.response?.error || 'The video could not be uploaded.');
        return;
      }
      state.upload = request.response;
      elements.uploadProgress.hidden = true;
      elements.videoName.textContent = request.response.filename;
      elements.videoSize.textContent = `${request.response.formattedDuration} · ${formatBytes(request.response.size)}`;
      const { width, height, frameRate, videoCodec, audioTracks } = request.response;
      elements.videoResolution.textContent = width && height ? `${width} × ${height}` : 'Resolution unknown';
      elements.videoCodec.textContent = videoCodec
        ? `${videoCodec.toUpperCase()}${frameRate ? ` · ${Math.round(frameRate)} fps` : ''}`
        : 'Codec unknown';
      elements.videoAudio.textContent = audioTracks
        ? `${audioTracks} audio ${audioTracks === 1 ? 'track' : 'tracks'}`
        : 'No audio';
      elements.mediaDetails.hidden = false;
      elements.videoSummary.hidden = false;
      updateEstimate();
    });
    request.addEventListener('error', () => {
      if (state.uploadRequest !== request) return;
      state.uploadRequest = null;
      elements.uploadProgress.hidden = true;
      setUploadError('The upload connection failed. Check that Cutline is still running and try again.');
    });
    request.addEventListener('abort', () => {
      if (state.uploadRequest !== request) return;
      state.uploadRequest = null;
      elements.uploadProgress.hidden = true;
    });

    const data = new FormData();
    data.append('video', file);
    request.send(data);
  })();
}

function renderJob(job) {
  state.job = job;
  elements.jobPanel.hidden = false;
  elements.jobMeter.value = job.percent || 0;
  elements.jobPercent.textContent = `${Math.round(job.percent || 0)}%`;
  elements.jobMessage.textContent = job.message || 'Preparing clips';

  if (job.status === 'complete') {
    clearJobConnection();
    setBusy(false);
    elements.settings.disabled = true;
    elements.file.disabled = true;
    elements.removeVideo.disabled = true;
    elements.splitButton.disabled = true;
    elements.jobTitle.textContent = 'Split complete';
    elements.jobPanel.hidden = true;
    showResults(job);
    return;
  }

  if (job.status === 'error') {
    clearJobConnection();
    setBusy(false);
    elements.jobTitle.textContent = 'Split stopped';
    elements.jobError.textContent = job.error || 'The video could not be split.';
    elements.retryButton.hidden = false;
    return;
  }

  elements.jobTitle.textContent = job.status === 'queued' ? 'Preparing split' : 'Splitting video';
  elements.jobError.textContent = '';
  elements.retryButton.hidden = true;
}

function startJobUpdates(job) {
  clearJobConnection();
  const events = new EventSource(`/api/jobs/${encodeURIComponent(job.id)}/events`);
  state.eventSource = events;
  events.onmessage = (event) => {
    try {
      renderJob(JSON.parse(event.data));
    } catch (error) {
      console.error('Could not read split progress:', error);
    }
  };
  events.onerror = () => {
    if (state.job?.status === 'complete' || state.job?.status === 'error') {
      clearJobConnection();
      return;
    }
    elements.jobMessage.textContent = 'Reconnecting to split progress…';
  };
}

function showResults(job) {
  elements.results.hidden = false;
  elements.outputLocation.textContent = job.outputFolder;
  elements.zipButton.href = `/api/jobs/${encodeURIComponent(job.id)}/zip`;
  elements.clipList.replaceChildren();

  for (const clip of job.clips) {
    const row = document.createElement('li');
    row.className = 'clip-row';
    const name = document.createElement('span');
    name.className = 'clip-name';
    name.textContent = clip.filename;
    const meta = document.createElement('span');
    meta.className = 'clip-meta';
    const size = document.createElement('span');
    size.className = 'clip-size';
    size.textContent = formatClipSize(clip.size);
    const download = document.createElement('a');
    download.className = 'clip-download';
    download.href = `/api/jobs/${encodeURIComponent(job.id)}/clips/${encodeURIComponent(clip.filename)}`;
    download.textContent = 'Download';
    download.setAttribute('aria-label', `Download ${clip.filename}`);
    meta.append(size, download);
    row.append(name, meta);
    elements.clipList.append(row);
  }
}

elements.file.addEventListener('change', () => uploadFile(elements.file.files?.[0]));

elements.dropzone.addEventListener('dragover', (event) => {
  event.preventDefault();
  if (!state.busy) elements.dropzone.classList.add('is-dragging');
});

elements.dropzone.addEventListener('dragleave', (event) => {
  if (!elements.dropzone.contains(event.relatedTarget)) elements.dropzone.classList.remove('is-dragging');
});

elements.dropzone.addEventListener('drop', (event) => {
  event.preventDefault();
  elements.dropzone.classList.remove('is-dragging');
  if (!state.busy) uploadFile(event.dataTransfer?.files?.[0]);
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
    ? 'Re-encodes video and audio for precise clip boundaries.'
    : 'Fast mode is on. Copies streams without re-encoding.';
  updateEstimate();
});

elements.removeVideo.addEventListener('click', () => {
  void discardCurrentUpload();
});

elements.chooseFolderButton.addEventListener('click', async () => {
  elements.chooseFolderButton.disabled = true;
  elements.chooseFolderButton.textContent = 'Opening…';
  try {
    const result = await requestJson('/api/output-folder/pick', { method: 'POST' });
    if (result.folder) {
      state.outputDirectory = result.folder;
      elements.outputFolderDescription.textContent = result.folder;
      elements.chooseFolderButton.textContent = 'Change folder';
      try {
        localStorage.setItem('cutline.outputDirectory', result.folder);
      } catch (error) {
        console.error('Could not save the output folder preference:', error);
      }
    } else {
      elements.chooseFolderButton.textContent = 'Choose folder';
    }
  } catch (error) {
    setUploadError(error.message);
  } finally {
    elements.chooseFolderButton.disabled = false;
  }
});

elements.newVideoButton.addEventListener('click', async () => {
  await discardCurrentUpload();
  elements.file.focus();
});

elements.retryButton.addEventListener('click', () => {
  if (!state.upload) {
    elements.file.focus();
    return;
  }
  elements.jobPanel.hidden = true;
  elements.jobError.textContent = '';
  elements.results.hidden = true;
  elements.splitButton.disabled = false;
  elements.splitButton.focus();
});

elements.form.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (!state.upload || state.busy) return;
  const minutes = selectedMinutes();
  if (!minutes) {
    state.durationTouched = true;
    setDurationError('Enter a value between 0.1 and 1440 minutes.');
    elements.customMinutes.focus();
    return;
  }

  setDurationError('');
  elements.uploadError.textContent = '';
  elements.jobError.textContent = '';
  elements.results.hidden = true;
  elements.jobPanel.hidden = false;
  elements.jobTitle.textContent = 'Preparing split';
  elements.jobMeter.value = 0;
  elements.jobPercent.textContent = '0%';
  elements.jobMessage.textContent = 'Starting FFmpeg';
  setBusy(true);

  try {
    const job = await requestJson('/api/split', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        uploadId: state.upload.uploadId,
        minutes,
        accurate: elements.accurateCut.checked,
        keepOriginal: elements.keepOriginal.checked,
        outputDirectory: state.outputDirectory
      })
    });
    startJobUpdates(job);
  } catch (error) {
    setBusy(false);
    elements.jobError.textContent = error.message;
    elements.jobTitle.textContent = 'Could not start split';
    elements.retryButton.hidden = false;
  }
});

elements.openFolderButton.addEventListener('click', async () => {
  if (!state.job) return;
  elements.openFolderButton.disabled = true;
  try {
    await requestJson(`/api/jobs/${encodeURIComponent(state.job.id)}/open-folder`, {
      method: 'POST'
    });
  } catch (error) {
    elements.jobError.textContent = error.message;
    elements.jobPanel.hidden = false;
  } finally {
    elements.openFolderButton.disabled = false;
  }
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

try {
  const savedOutputDirectory = localStorage.getItem('cutline.outputDirectory');
  if (savedOutputDirectory) {
    state.outputDirectory = savedOutputDirectory;
    elements.outputFolderDescription.textContent = savedOutputDirectory;
    elements.chooseFolderButton.textContent = 'Change folder';
  }
} catch (error) {
  console.error('Could not restore the saved output folder:', error);
}

updateEstimate();
