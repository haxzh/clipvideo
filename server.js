const crypto = require('node:crypto');
const fsSync = require('node:fs');
const fs = require('node:fs/promises');
const path = require('node:path');
const { spawn } = require('node:child_process');
const { pipeline } = require('node:stream/promises');
const express = require('express');
const multer = require('multer');
const {
  AbortMultipartUploadCommand,
  CompleteMultipartUploadCommand,
  CreateMultipartUploadCommand,
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  S3Client,
  UploadPartCommand
} = require('@aws-sdk/client-s3');
const { getSignedUrl } = require('@aws-sdk/s3-request-presigner');
const ffmpegPath = require('ffmpeg-static');
const ffprobePath = require('ffprobe-static').path;

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const MAX_FILE_SIZE = 5 * 1024 ** 3;
const MAX_PART_SIZE = 64 * 1024 ** 2;
const MAX_MULTIPART_PARTS = Math.ceil(MAX_FILE_SIZE / MAX_PART_SIZE);
const DOWNLOAD_LINK_TTL_SECONDS = 60 * 60;
const WORK_DIR = path.resolve(process.env.CUTLINE_DATA_DIR || __dirname);
const UPLOAD_DIR = path.join(WORK_DIR, 'uploads');
const OUTPUT_DIR = path.join(WORK_DIR, 'output');
const PUBLIC_DIR = path.join(__dirname, 'public');
const ACCESS_KEY = process.env.CUTLINE_ACCESS_KEY || '';
const CORS_ORIGINS = new Set(
  (process.env.CORS_ORIGINS || 'http://localhost:3000,http://127.0.0.1:3000')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean)
);
const ALLOWED_EXTENSIONS = new Set(['.mp4', '.mov', '.mkv', '.avi', '.webm', '.flv', '.wmv', '.m4v', '.ts', '.mts', '.3gp']);
const uploads = new Map();
const jobs = new Map();
const s3Config = {
  endpoint: process.env.S3_ENDPOINT,
  bucket: process.env.S3_BUCKET,
  accessKeyId: process.env.S3_ACCESS_KEY_ID,
  secretAccessKey: process.env.S3_SECRET_ACCESS_KEY,
  region: process.env.S3_REGION || 'auto'
};
const s3Enabled = Object.values(s3Config).every(Boolean);
const s3 = s3Enabled
  ? new S3Client({
      endpoint: s3Config.endpoint,
      region: s3Config.region,
      credentials: {
        accessKeyId: s3Config.accessKeyId,
        secretAccessKey: s3Config.secretAccessKey
      },
      forcePathStyle: true
    })
  : null;

class HttpError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

function safeEqual(left, right) {
  const leftBuffer = Buffer.from(String(left));
  const rightBuffer = Buffer.from(String(right));
  return leftBuffer.length === rightBuffer.length && crypto.timingSafeEqual(leftBuffer, rightBuffer);
}

function isAuthorized(req) {
  if (!ACCESS_KEY) return true;
  const match = String(req.get('authorization') || '').match(/^Bearer (.+)$/i);
  return Boolean(match && safeEqual(match[1], ACCESS_KEY));
}

function isAllowedOrigin(origin) {
  return !origin || CORS_ORIGINS.has(origin);
}

function isSignedDownload(req) {
  if (req.method !== 'GET' || !ACCESS_KEY) return false;
  const match = req.path.match(/^\/jobs\/([^/]+)\/(zip|clips\/([^/]+))$/);
  if (!match) return false;

  const jobId = match[1];
  const kind = match[2] === 'zip' ? 'zip' : 'clip';
  const filename = kind === 'clip' ? decodeURIComponent(match[3]) : '';
  const expires = Number(req.query.expires);
  const signature = String(req.query.signature || '');
  const now = Math.floor(Date.now() / 1000);
  if (!Number.isSafeInteger(expires) || expires < now || expires > now + DOWNLOAD_LINK_TTL_SECONDS + 30) {
    return false;
  }
  const payload = `${jobId}\n${kind}\n${filename}\n${expires}`;
  const expected = crypto.createHmac('sha256', ACCESS_KEY).update(payload).digest('hex');
  return safeEqual(signature, expected);
}

function signedDownloadPath(jobId, kind, filename = '') {
  const expires = Math.floor(Date.now() / 1000) + DOWNLOAD_LINK_TTL_SECONDS;
  const payload = `${jobId}\n${kind}\n${filename}\n${expires}`;
  const signature = crypto.createHmac('sha256', ACCESS_KEY).update(payload).digest('hex');
  const basePath = kind === 'zip'
    ? `/api/jobs/${encodeURIComponent(jobId)}/zip`
    : `/api/jobs/${encodeURIComponent(jobId)}/clips/${encodeURIComponent(filename)}`;
  return `${basePath}?expires=${expires}&signature=${signature}`;
}

function validateUploadDetails(filename, size) {
  if (typeof filename !== 'string' || !filename.trim() || !ALLOWED_EXTENSIONS.has(getExtension(filename))) {
    throw new HttpError('Choose an MP4, MOV, MKV, AVI, or WebM video.');
  }
  if (!Number.isSafeInteger(size) || size <= 0 || size > MAX_FILE_SIZE) {
    throw new HttpError('This video must be larger than 0 bytes and no larger than 5 GB.');
  }
}

function getExtension(filename) {
  return path.extname(path.win32.basename(filename)).toLowerCase();
}

function safeVideoName(filename) {
  const stem = path.win32
    .parse(path.win32.basename(filename))
    .name.replace(/[<>:"/\\|?*\x00-\x1f]/g, '_')
    .replace(/\s+/g, ' ')
    .replace(/[. ]+$/g, '')
    .trim()
    .slice(0, 100);

  return stem || 'video';
}

function formatDuration(seconds) {
  const wholeSeconds = Math.max(0, Math.floor(seconds));
  const hours = Math.floor(wholeSeconds / 3600);
  const minutes = Math.floor((wholeSeconds % 3600) / 60);
  const remainder = wholeSeconds % 60;

  if (hours) return `${hours}h ${minutes}m ${remainder}s`;
  if (minutes) return `${minutes}m ${remainder}s`;
  return `${remainder}s`;
}

function formatMinutes(seconds) {
  return String(Number((seconds / 60).toFixed(2)));
}

function createUploadStorage() {
  return multer.diskStorage({
    destination: (_req, _file, callback) => callback(null, UPLOAD_DIR),
    filename: (_req, file, callback) => {
      callback(null, `${crypto.randomUUID()}${getExtension(file.originalname)}`);
    }
  });
}

const upload = multer({
  storage: createUploadStorage(),
  limits: { fileSize: MAX_FILE_SIZE, files: 1, fields: 0 },
  fileFilter: (_req, file, callback) => {
    if (!ALLOWED_EXTENSIONS.has(getExtension(file.originalname))) {
      callback(new HttpError('Choose an MP4, MOV, MKV, AVI, WebM, FLV, WMV, M4V, TS, or 3GP video.'));
      return;
    }
    callback(null, true);
  }
});

function probeVideo(filePath) {
  return new Promise((resolve, reject) => {
    const process = spawn(
      ffprobePath,
      [
        '-v', 'error',
        '-show_entries', 'format=duration:stream=codec_type,codec_name,width,height,avg_frame_rate,r_frame_rate',
        '-of', 'json',
        filePath
      ],
      { windowsHide: true }
    );
    let stdout = '';
    let stderr = '';
    let settled = false;
    const timeout = setTimeout(() => {
      process.kill();
      finish(new Error('Video metadata check timed out.'));
    }, 60_000);

    function finish(error, result) {
      if (settled) return;
      settled = true;
      clearTimeout(timeout);
      if (error) reject(error);
      else resolve(result);
    }

    process.stdout.on('data', (chunk) => {
      stdout += chunk.toString();
      if (stdout.length > 1024 * 1024) {
        process.kill();
        finish(new Error('Video metadata response was too large.'));
      }
    });
    process.stderr.on('data', (chunk) => {
      stderr = (stderr + chunk.toString()).slice(-4000);
    });
    process.on('error', (error) => finish(error));
    process.on('close', (code) => {
      if (settled) return;
      if (code !== 0) {
        finish(new Error(stderr || 'FFprobe could not read this video.'));
        return;
      }

      try {
        const metadata = JSON.parse(stdout);
        const duration = Number(metadata.format?.duration);
        const streams = metadata.streams || [];
        const videoStream = streams.find((stream) => stream.codec_type === 'video');
        const audioTracks = streams.filter((stream) => stream.codec_type === 'audio').length;
        if (!videoStream || !Number.isFinite(duration) || duration <= 0) {
          finish(new Error('No readable video stream or duration was found.'));
          return;
        }
        const frameRateParts = String(videoStream.avg_frame_rate || videoStream.r_frame_rate || '0/1')
          .split('/')
          .map(Number);
        const frameRate = frameRateParts[1] > 0
          ? frameRateParts[0] / frameRateParts[1]
          : frameRateParts[0];
        finish(null, {
          duration,
          width: Number(videoStream.width) || 0,
          height: Number(videoStream.height) || 0,
          frameRate: Number.isFinite(frameRate) ? frameRate : 0,
          videoCodec: videoStream.codec_name || 'unknown',
          audioTracks
        });
      } catch (error) {
        finish(error);
      }
    });
  });
}

function publicJob(job) {
  return {
    id: job.id,
    status: job.status,
    percent: job.percent,
    completed: job.completed,
    total: job.total,
    message: job.message,
    error: job.error,
    outputFolder: job.outputFolder,
    originalKept: job.originalKept,
    clips: job.clips
  };
}

function sendJobUpdate(job) {
  const payload = `data: ${JSON.stringify(publicJob(job))}\n\n`;
  for (const response of job.listeners) {
    if (!response.destroyed) response.write(payload);
  }
}

async function createOutputFolder(videoName, durationSeconds, baseDirectory = OUTPUT_DIR) {
  await fs.mkdir(baseDirectory, { recursive: true });
  const baseName = `${videoName}_${formatMinutes(durationSeconds)}min`;

  for (let suffix = 0; suffix < 10_000; suffix += 1) {
    const folderName = suffix === 0 ? baseName : `${baseName}_${suffix + 1}`;
    const folderPath = path.join(baseDirectory, folderName);
    try {
      await fs.mkdir(folderPath);
      return { folderName, folderPath };
    } catch (error) {
      if (error.code !== 'EEXIST') throw error;
    }
  }

  throw new Error('Could not create a unique output folder.');
}

async function downloadStoredUpload(upload, destination) {
  const result = await s3.send(new GetObjectCommand({
    Bucket: s3Config.bucket,
    Key: upload.objectKey
  }));
  await pipeline(result.Body, fsSync.createWriteStream(destination, { flags: 'wx' }));
}

function makeFfmpegArgs(job, outputPattern) {
  const common = [
    '-hide_banner',
    '-y',
    '-loglevel', 'info',
    '-i', job.upload.filePath,
    '-progress', 'pipe:1',
    '-stats_period', '0.5',
    '-nostats'
  ];
  const segmentOptions = [
    '-f', 'segment',
    '-segment_time', String(job.segmentSeconds),
    '-reset_timestamps', '1',
    '-segment_start_number', '1',
    '-segment_format', 'mp4',
    outputPattern
  ];

  if (job.accurate) {
    return [
      ...common,
      '-map', '0:v:0',
      '-map', '0:a?',
      '-c:v', 'libx264',
      '-preset', 'veryfast',
      '-crf', '20',
      '-c:a', 'aac',
      '-b:a', '192k',
      '-force_key_frames', `expr:gte(t,n_forced*${job.segmentSeconds})`,
      ...segmentOptions
    ];
  }

  return [
    ...common,
    '-map', '0',
    '-c', 'copy',
    ...segmentOptions
  ];
}

function clamp(value, minimum, maximum) {
  return Math.min(maximum, Math.max(minimum, value));
}

function updateFfmpegProgress(job, line) {
  const outputTime = line.match(/^out_time_(?:ms|us)=(\d+)/);
  if (!outputTime) return;

  const seconds = Number(outputTime[1]) / 1_000_000;
  const currentClip = Math.max(1, job.currentClip || 1);
  const withinClip = clamp(seconds / job.segmentSeconds, 0, 1);
  const progress = ((currentClip - 1 + withinClip) / job.total) * 100;
  job.percent = Math.min(99, Math.max(job.percent, progress));
  job.message = job.completed
    ? `Clip ${job.completed} of ${job.total} created`
    : `Creating clip ${currentClip} of ${job.total}`;
  sendJobUpdate(job);
}

function readSegmentLog(job, line) {
  if (!line.includes('Opening') || !line.includes('for writing')) return;
  const match = line.match(/clip_(\d+)\.mp4/i);
  if (!match) return;

  const currentClip = Number(match[1]);
  if (!Number.isSafeInteger(currentClip)) return;
  job.currentClip = currentClip;
  job.completed = Math.max(job.completed, currentClip - 1);
  job.percent = Math.max(job.percent, (job.completed / job.total) * 100);
  job.message = job.completed
    ? `Clip ${job.completed} of ${job.total} created`
    : `Creating clip ${currentClip} of ${job.total}`;
  sendJobUpdate(job);
}

function runFfmpeg(job, outputPattern) {
  return new Promise((resolve, reject) => {
    const process = spawn(ffmpegPath, makeFfmpegArgs(job, outputPattern), {
      windowsHide: true
    });
    let stderr = '';
    let stdoutBuffer = '';
    let stderrBuffer = '';

    process.stdout.on('data', (chunk) => {
      stdoutBuffer += chunk.toString();
      const lines = stdoutBuffer.split(/\r?\n/);
      stdoutBuffer = lines.pop() || '';
      for (const line of lines) updateFfmpegProgress(job, line);
    });
    process.stderr.on('data', (chunk) => {
      stderrBuffer += chunk.toString();
      stderr = (stderr + chunk.toString()).slice(-12_000);
      const lines = stderrBuffer.split(/\r?\n/);
      stderrBuffer = lines.pop() || '';
      for (const line of lines) readSegmentLog(job, line);
      stderr = (stderr + chunk.toString()).slice(-12_000);
    });
    process.on('error', reject);
    process.on('close', (code) => {
      if (code === 0) resolve();
      else {
        console.error(`FFmpeg failed for job ${job.id}:`, stderr.slice(-2_000));
        reject(new Error('FFmpeg could not split this video. Check the file and available disk space.'));
      }
    });
  });
}

async function runJob(job) {
  let outputPath;
  try {
    job.status = 'processing';
    job.message = 'Preparing clips';
    sendJobUpdate(job);

    if (!job.upload.filePath && job.upload.objectKey) {
      job.message = 'Downloading source video from storage';
      sendJobUpdate(job);
      job.upload.filePath = path.join(UPLOAD_DIR, `${job.upload.id}${getExtension(job.upload.originalName)}`);
      await downloadStoredUpload(job.upload, job.upload.filePath);
    }

    const output = await createOutputFolder(
      job.upload.videoName,
      job.segmentSeconds,
      job.outputDirectory || OUTPUT_DIR
    );
    outputPath = output.folderPath;
    job.outputAbsolute = outputPath;
    job.outputFolder = job.outputDirectory
      ? path.join(job.outputDirectory, output.folderName)
      : `output/${output.folderName}`;
    const outputPattern = path.join(outputPath, 'clip_%03d.mp4');

    await runFfmpeg(job, outputPattern);

    const files = (await fs.readdir(outputPath))
      .filter((name) => /^clip_\d+\.mp4$/i.test(name))
      .sort((left, right) => Number(left.match(/\d+/)[0]) - Number(right.match(/\d+/)[0]));

    if (!files.length) {
      throw new Error('FFmpeg finished without creating any clips.');
    }

    job.clips = await Promise.all(files.map(async (filename) => {
      const details = await fs.stat(path.join(outputPath, filename));
      return { filename, size: details.size };
    }));
    job.completed = job.clips.length;
    job.total = job.clips.length;
    job.percent = 100;
    job.status = 'complete';
    job.message = `${job.clips.length} ${job.clips.length === 1 ? 'clip' : 'clips'} ready`;
    job.originalKept = job.keepOriginal;

    if (job.upload.objectKey) {
      try {
        await fs.rm(job.upload.filePath, { force: true });
        if (!job.keepOriginal) {
          await s3.send(new DeleteObjectCommand({ Bucket: s3Config.bucket, Key: job.upload.objectKey }));
        }
        uploads.delete(job.upload.id);
      } catch (error) {
        console.error(`Could not clean up uploaded original for job ${job.id}:`, error);
        job.message += '. The uploaded original could not be fully removed';
      }
    } else if (!job.keepOriginal) {
      try {
        await fs.rm(job.upload.filePath, { force: true });
        uploads.delete(job.upload.id);
      } catch (error) {
        console.error(`Could not remove uploaded original for job ${job.id}:`, error);
        job.message += '. The uploaded original could not be deleted';
      }
    }
    sendJobUpdate(job);
  } catch (error) {
    if (outputPath) {
      try {
        await fs.rm(outputPath, { recursive: true, force: true });
      } catch (cleanupError) {
        console.error(`Could not remove partial output for job ${job.id}:`, cleanupError);
      }
    }
    job.status = 'error';
    job.error = error.message || 'The video could not be split.';
    job.message = job.error;
    job.percent = 0;
    job.upload.used = false;
    sendJobUpdate(job);
  }
}

app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use('/api', (req, res, next) => {
  const origin = req.get('origin');
  if (origin && CORS_ORIGINS.has(origin)) {
    res.set('Access-Control-Allow-Origin', origin);
    res.set('Vary', 'Origin');
    res.set('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
    res.set('Access-Control-Allow-Headers', 'Authorization, Content-Type');
  }
  if (req.method === 'OPTIONS') {
    if (!isAllowedOrigin(origin)) {
      res.status(403).end();
      return;
    }
    res.status(204).end();
    return;
  }
  next();
});
app.use(express.json({ limit: '1mb' }));
app.use('/api', (req, res, next) => {
  if (req.path === '/health' || isSignedDownload(req)) {
    next();
    return;
  }
  if (process.env.NODE_ENV === 'production' && !ACCESS_KEY) {
    res.status(503).json({ error: 'The service access key has not been configured.' });
    return;
  }
  if (!isAuthorized(req)) {
    res.status(401).json({ error: 'Enter the service access key to continue.' });
    return;
  }
  next();
});
app.use(express.static(PUBLIC_DIR, { extensions: ['html'] }));

app.get('/api/health', (req, res) => res.json({
  status: 'ok',
  authRequired: Boolean(ACCESS_KEY),
  authorized: isAuthorized(req),
  directUploads: s3Enabled,
  remote: process.env.NODE_ENV === 'production'
}));

app.post('/api/upload/multipart', async (req, res, next) => {
  try {
    if (!s3) throw new HttpError('Direct uploads are not configured on this service.', 503);
    const { filename, size } = req.body || {};
    validateUploadDetails(filename, size);
    const id = crypto.randomUUID();
    const objectKey = `uploads/${id}${getExtension(filename)}`;
    const result = await s3.send(new CreateMultipartUploadCommand({
      Bucket: s3Config.bucket,
      Key: objectKey,
      ContentType: 'application/octet-stream'
    }));
    if (!result.UploadId) throw new Error('Storage did not create a multipart upload.');

    uploads.set(id, {
      id,
      filePath: null,
      objectKey,
      multipartUploadId: result.UploadId,
      originalName: path.win32.basename(filename),
      videoName: safeVideoName(filename),
      size,
      duration: null,
      used: false
    });
    res.status(201).json({
      uploadId: id,
      partSize: MAX_PART_SIZE,
      totalParts: Math.ceil(size / MAX_PART_SIZE)
    });
  } catch (error) {
    next(error);
  }
});

app.post('/api/uploads/:id/presign', async (req, res, next) => {
  try {
    const entry = uploads.get(req.params.id);
    if (!s3 || !entry || entry.used || !entry.multipartUploadId) {
      throw new HttpError('That upload is no longer available.', 404);
    }
    const partNumbers = req.body?.partNumbers;
    if (!Array.isArray(partNumbers) || partNumbers.length < 1 || partNumbers.length > MAX_MULTIPART_PARTS) {
      throw new HttpError('Request a valid set of upload parts.');
    }
    const uniqueParts = [...new Set(partNumbers)];
    if (uniqueParts.length !== partNumbers.length || uniqueParts.some(
      (part) => !Number.isInteger(part) || part < 1 || part > Math.ceil(entry.size / MAX_PART_SIZE)
    )) {
      throw new HttpError('The upload contains an invalid part number.');
    }
    const parts = await Promise.all(uniqueParts.map(async (partNumber) => ({
      partNumber,
      url: await getSignedUrl(s3, new UploadPartCommand({
        Bucket: s3Config.bucket,
        Key: entry.objectKey,
        UploadId: entry.multipartUploadId,
        PartNumber: partNumber
      }), { expiresIn: 15 * 60 })
    })));
    res.json({ parts });
  } catch (error) {
    next(error);
  }
});

app.post('/api/uploads/:id/complete', async (req, res, next) => {
  const entry = uploads.get(req.params.id);
  try {
    if (!s3 || !entry || entry.used || !entry.multipartUploadId) {
      throw new HttpError('That upload is no longer available.', 404);
    }
    const expectedParts = Math.ceil(entry.size / MAX_PART_SIZE);
    const suppliedParts = req.body?.parts;
    if (!Array.isArray(suppliedParts) || suppliedParts.length !== expectedParts) {
      throw new HttpError('The video upload is incomplete. Retry the upload.');
    }
    const parts = suppliedParts.map((part, index) => {
      if (
        !part ||
        part.partNumber !== index + 1 ||
        typeof part.etag !== 'string' ||
        !/^"[^"]+"$/.test(part.etag)
      ) {
        throw new HttpError('The video upload has an invalid part. Retry the upload.');
      }
      return { PartNumber: part.partNumber, ETag: part.etag };
    });

    await s3.send(new CompleteMultipartUploadCommand({
      Bucket: s3Config.bucket,
      Key: entry.objectKey,
      UploadId: entry.multipartUploadId,
      MultipartUpload: { Parts: parts }
    }));
    entry.multipartUploadId = null;
    const head = await s3.send(new HeadObjectCommand({ Bucket: s3Config.bucket, Key: entry.objectKey }));
    if (head.ContentLength !== entry.size) {
      throw new HttpError('The uploaded file size did not match the selected video.');
    }
    entry.filePath = path.join(UPLOAD_DIR, `${entry.id}${getExtension(entry.originalName)}`);
    await downloadStoredUpload(entry, entry.filePath);
    const metadata = await probeVideo(entry.filePath);
    entry.duration = metadata.duration;
    res.status(201).json({
      uploadId: entry.id,
      filename: entry.originalName,
      size: entry.size,
      duration: entry.duration,
      width: metadata.width,
      height: metadata.height,
      frameRate: metadata.frameRate,
      videoCodec: metadata.videoCodec,
      audioTracks: metadata.audioTracks,
      formattedDuration: formatDuration(entry.duration)
    });
  } catch (error) {
    if (entry?.filePath) {
      await fs.rm(entry.filePath, { force: true }).catch((cleanupError) => {
        console.error('Could not remove invalid cloud upload:', cleanupError);
      });
      entry.filePath = null;
    }
    if (entry?.objectKey && !entry.multipartUploadId) {
      await s3.send(new DeleteObjectCommand({ Bucket: s3Config.bucket, Key: entry.objectKey }))
        .catch((cleanupError) => console.error('Could not remove failed stored video:', cleanupError));
      uploads.delete(entry.id);
    }
    next(error);
  }
});

app.post('/api/upload', (req, res, next) => {
  if (process.env.NODE_ENV === 'production') {
    res.status(410).json({ error: 'Use direct storage upload on the hosted service.' });
    return;
  }
  next();
}, upload.single('video'), async (req, res, next) => {
  if (!req.file) {
    res.status(400).json({ error: 'Choose a video to upload.' });
    return;
  }

  try {
    const metadata = await probeVideo(req.file.path);
    if (res.destroyed) {
      await fs.rm(req.file.path, { force: true });
      return;
    }
    const id = crypto.randomUUID();
    const entry = {
      id,
      filePath: req.file.path,
      originalName: req.file.originalname,
      videoName: safeVideoName(req.file.originalname),
      size: req.file.size,
      duration: metadata.duration,
      used: false
    };
    uploads.set(id, entry);
    res.status(201).json({
      uploadId: id,
      filename: entry.originalName,
      size: entry.size,
      duration: entry.duration,
      width: metadata.width,
      height: metadata.height,
      frameRate: metadata.frameRate,
      videoCodec: metadata.videoCodec,
      audioTracks: metadata.audioTracks,
      formattedDuration: formatDuration(entry.duration)
    });
  } catch (error) {
    try {
      await fs.rm(req.file.path, { force: true });
    } catch (cleanupError) {
      console.error('Could not remove invalid upload:', cleanupError);
    }
    console.error('Video metadata check failed:', error);
    res.status(422).json({ error: 'This file could not be read as a video. Try another supported file.' });
  }
});

app.delete('/api/uploads/:id', async (req, res) => {
  const entry = uploads.get(req.params.id);
  if (!entry || entry.used) {
    res.status(404).json({ error: 'That upload is no longer available.' });
    return;
  }
  try {
    if (entry.filePath) await fs.rm(entry.filePath, { force: true });
    if (entry.objectKey) {
      if (entry.multipartUploadId) {
        await s3.send(new AbortMultipartUploadCommand({
          Bucket: s3Config.bucket,
          Key: entry.objectKey,
          UploadId: entry.multipartUploadId
        }));
      } else {
        await s3.send(new DeleteObjectCommand({ Bucket: s3Config.bucket, Key: entry.objectKey }));
      }
    }
    uploads.delete(entry.id);
    res.status(204).end();
  } catch (error) {
    console.error('Could not remove unused upload:', error);
    res.status(500).json({ error: 'The uploaded file could not be removed.' });
  }
});

app.post('/api/split', (req, res) => {
  const { uploadId, minutes, accurate = false, keepOriginal = false, outputDirectory = null } = req.body || {};
  const entry = uploads.get(uploadId);
  const parsedMinutes = Number(minutes);

  if (!entry || entry.used) {
    res.status(404).json({ error: 'Upload a video before splitting.' });
    return;
  }
  if (!Number.isFinite(parsedMinutes) || parsedMinutes < 0.1 || parsedMinutes > 1440) {
    res.status(400).json({ error: 'Clip duration must be between 0.1 and 1440 minutes.' });
    return;
  }
  if (typeof accurate !== 'boolean' || typeof keepOriginal !== 'boolean') {
    res.status(400).json({ error: 'Check the split options and try again.' });
    return;
  }
  let resolvedOutputDirectory = null;
  if (outputDirectory !== null) {
    if (process.env.NODE_ENV === 'production') {
      res.status(400).json({ error: 'Hosted output folders are managed by the service.' });
      return;
    }
    if (typeof outputDirectory !== 'string' || !path.isAbsolute(outputDirectory)) {
      res.status(400).json({ error: 'Choose a valid absolute output folder.' });
      return;
    }
    resolvedOutputDirectory = path.resolve(outputDirectory);
  }

  const segmentSeconds = Math.max(1, Math.round(parsedMinutes * 60));
  const total = Math.ceil(entry.duration / segmentSeconds);
  const job = {
    id: crypto.randomUUID(),
    upload: entry,
    segmentSeconds,
    accurate,
    keepOriginal,
    outputDirectory: resolvedOutputDirectory,
    status: 'queued',
    percent: 0,
    completed: 0,
    total,
    currentClip: 1,
    message: 'Waiting to split',
    error: null,
    outputFolder: null,
    originalKept: false,
    clips: [],
    listeners: new Set()
  };
  entry.used = true;
  jobs.set(job.id, job);
  res.status(202).json(publicJob(job));
  setImmediate(() => runJob(job));
});

app.post('/api/output-folder/pick', (_req, res) => {
  if (process.platform !== 'win32') {
    res.status(501).json({
      error: 'Native folder selection is available only on Windows. Enter or set the folder server-side.'
    });
    return;
  }

  const script = [
    'Add-Type -AssemblyName System.Windows.Forms',
    '$dialog = New-Object System.Windows.Forms.FolderBrowserDialog',
    '$dialog.Description = "Choose where Cutline should save split clips"',
    '$dialog.ShowNewFolderButton = $true',
    '$result = $dialog.ShowDialog()',
    'if ($result -eq [System.Windows.Forms.DialogResult]::OK) { [Console]::Out.Write($dialog.SelectedPath) }'
  ].join('; ');
  const picker = spawn('powershell.exe', [
    '-NoProfile',
    '-STA',
    '-NonInteractive',
    '-Command',
    script
  ], { windowsHide: true });
  let stdout = '';
  let stderr = '';
  let timeout = setTimeout(() => {
    picker.kill();
    if (!res.headersSent) {
      res.status(504).json({ error: 'The folder dialog timed out.' });
    }
  }, 5 * 60_000);

  picker.stdout.on('data', (chunk) => {
    stdout = (stdout + chunk.toString()).slice(0, 32_768);
  });
  picker.stderr.on('data', (chunk) => {
    stderr = (stderr + chunk.toString()).slice(-4000);
  });
  picker.on('error', (error) => {
    clearTimeout(timeout);
    if (!res.headersSent) {
      res.status(500).json({ error: 'The Windows folder dialog could not start.' });
    }
  });
  picker.on('close', async (code) => {
    clearTimeout(timeout);
    if (res.headersSent) return;
    const selected = stdout.trim();
    if (!selected) {
      res.json({ folder: null });
      return;
    }
    if (code !== 0) {
      res.status(500).json({ error: stderr || 'The Windows folder dialog failed.' });
      return;
    }
    try {
      await fs.mkdir(selected, { recursive: true });
      await fs.access(selected, fs.constants.W_OK);
      res.json({ folder: path.resolve(selected) });
    } catch (error) {
      res.status(400).json({ error: 'That folder is not writable.' });
    }
  });
});

app.get('/api/jobs/:id', (req, res) => {
  const job = jobs.get(req.params.id);
  if (!job) {
    res.status(404).json({ error: 'Split job not found.' });
    return;
  }
  res.json(publicJob(job));
});

app.get('/api/jobs/:id/download-links', (req, res) => {
  const job = jobs.get(req.params.id);
  if (!job || job.status !== 'complete') {
    res.status(409).json({ error: 'Clips are not ready to download yet.' });
    return;
  }
  const publicBase = (process.env.PUBLIC_API_URL || `${req.protocol}://${req.get('host')}`)
    .replace(/\/+$/, '');
  res.json({
    zip: `${publicBase}${signedDownloadPath(job.id, 'zip')}`,
    clips: Object.fromEntries(job.clips.map((clip) => [
      clip.filename,
      `${publicBase}${signedDownloadPath(job.id, 'clip', clip.filename)}`
    ]))
  });
});

app.get('/api/jobs/:id/events', (req, res) => {
  const job = jobs.get(req.params.id);
  if (!job) {
    res.status(404).end();
    return;
  }

  res.status(200);
  res.set({
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive'
  });
  res.flushHeaders();
  job.listeners.add(res);
  res.write(`data: ${JSON.stringify(publicJob(job))}\n\n`);

  const heartbeat = setInterval(() => {
    if (!res.destroyed) res.write(': keep-alive\n\n');
  }, 15_000);
  req.on('close', () => {
    clearInterval(heartbeat);
    job.listeners.delete(res);
  });
});

app.get('/api/jobs/:id/clips/:filename', (req, res) => {
  const job = jobs.get(req.params.id);
  const filename = req.params.filename;
  if (!job || job.status !== 'complete' || !job.clips.some((clip) => clip.filename === filename)) {
    res.status(404).json({ error: 'Clip not found.' });
    return;
  }
  res.download(path.join(job.outputAbsolute || path.join(OUTPUT_DIR, path.basename(job.outputFolder)), filename));
});

app.get('/api/jobs/:id/zip', async (req, res) => {
  const job = jobs.get(req.params.id);
  if (!job || job.status !== 'complete') {
    res.status(409).json({ error: 'Clips are not ready to download yet.' });
    return;
  }

  try {
    const { ZipArchive } = await import('archiver');
    res.attachment(`${path.basename(job.outputFolder)}.zip`);
    const archive = new ZipArchive({ zlib: { level: 0 } });
    archive.on('error', (error) => {
      console.error(`Could not create ZIP for job ${job.id}:`, error);
      if (!res.headersSent) res.status(500).json({ error: 'The ZIP archive could not be created.' });
      else res.destroy(error);
    });
    archive.on('warning', (error) => {
      console.error(`ZIP warning for job ${job.id}:`, error);
      if (error.code === 'ENOENT') archive.destroy(error);
    });
    archive.pipe(res);
    for (const clip of job.clips) {
      archive.file(path.join(job.outputAbsolute || path.join(OUTPUT_DIR, path.basename(job.outputFolder)), clip.filename), {
        name: clip.filename
      });
    }
    await archive.finalize();
  } catch (error) {
    console.error(`Could not start ZIP for job ${job.id}:`, error);
    if (!res.headersSent) res.status(500).json({ error: 'The ZIP archive could not be created.' });
  }
});

app.post('/api/jobs/:id/open-folder', async (req, res) => {
  const job = jobs.get(req.params.id);
  if (!job || job.status !== 'complete') {
    res.status(409).json({ error: 'The output folder is not ready yet.' });
    return;
  }

  try {
    const { default: open } = await import('open');
    await open(job.outputAbsolute || path.join(OUTPUT_DIR, path.basename(job.outputFolder)), { wait: false });
    res.json({ status: 'opened' });
  } catch (error) {
    console.error(`Could not open output folder for job ${job.id}:`, error);
    res.status(500).json({ error: 'The output folder could not be opened on this computer.' });
  }
});

app.use((error, _req, res, _next) => {
  if (error instanceof multer.MulterError) {
    const status = error.code === 'LIMIT_FILE_SIZE' ? 413 : 400;
    const message = error.code === 'LIMIT_FILE_SIZE'
      ? 'This video is larger than the 5 GB upload limit.'
      : 'The video upload could not be processed.';
    res.status(status).json({ error: message });
    return;
  }
  if (error instanceof HttpError) {
    res.status(error.status).json({ error: error.message });
    return;
  }
  console.error('Request failed:', error);
  res.status(500).json({ error: 'The request could not be completed. Try again.' });
});

async function startServer() {
  if (!ffmpegPath || !ffprobePath) {
    throw new Error('FFmpeg or FFprobe is unavailable for this platform.');
  }
  if (process.env.NODE_ENV === 'production') {
    if (ACCESS_KEY.length < 32) {
      throw new Error('Set CUTLINE_ACCESS_KEY to a secret of at least 32 characters before deploying.');
    }
    if (!s3Enabled) {
      throw new Error('Set S3_ENDPOINT, S3_BUCKET, S3_ACCESS_KEY_ID, and S3_SECRET_ACCESS_KEY for direct large uploads.');
    }
    if (!process.env.CUTLINE_DATA_DIR) {
      throw new Error('Set CUTLINE_DATA_DIR to the mounted persistent-disk path.');
    }
  }
  await fs.mkdir(UPLOAD_DIR, { recursive: true });
  await fs.mkdir(OUTPUT_DIR, { recursive: true });

  const host = process.env.NODE_ENV === 'production' ? '0.0.0.0' : '127.0.0.1';
  const server = app.listen(PORT, host, () => {
    console.log(`Cutline is ready on ${host}:${PORT}`);
  });
  server.requestTimeout = 0;
  server.headersTimeout = 60_000;
  return server;
}

if (require.main === module) {
  startServer().catch((error) => {
    console.error('Could not start Cutline:', error);
    process.exitCode = 1;
  });
}

module.exports = {
  app,
  isAllowedOrigin,
  isAuthorized,
  isSignedDownload,
  makeFfmpegArgs,
  probeVideo,
  runFfmpeg,
  startServer
};