const path = require('node:path');
const fs = require('node:fs/promises');
const crypto = require('node:crypto');
const express = require('express');
const multer = require('multer');
const ffmpegPath = require('ffmpeg-static');
const ffprobePath = 'ffprobe';  // Use system ffprobe
const { ZipArchive } = require('archiver');
const sqlite3 = require('better-sqlite3');
const pino = require('pino');

const app = express();
const PORT = process.env.PORT ? Number(process.env.PORT) : 3000;
const MAX_UPLOAD_GB = Number(process.env.MAX_UPLOAD_GB) || 10;
const MAX_FILE_SIZE = MAX_UPLOAD_GB * 1024 ** 3;

// Paths
const UPLOAD_DIR = path.join(__dirname, '..', 'storage', 'uploads');
const OUTPUT_DIR = path.join(__dirname, '..', 'storage', 'output');
const THUMBS_DIR = path.join(__dirname, '..', 'storage', 'thumbs');
const LOGS_DIR = path.join(__dirname, '..', 'storage', 'logs');

// Ensure directories exist
async function ensureDirectories() {
  await fs.mkdir(UPLOAD_DIR, { recursive: true });
  await fs.mkdir(OUTPUT_DIR, { recursive: true });
  await fs.mkdir(THUMBS_DIR, { recursive: true });
  await fs.mkdir(LOGS_DIR, { recursive: true });
}

// Initialize SQLite database
const db = new sqlite3(path.join(__dirname, '..', 'storage', 'database.sqlite'), { readonly: false });

async function initDB() {
  await new Promise((resolve, reject) => {
    db.exec(`
      CREATE TABLE IF NOT EXISTS jobs (
        id TEXT PRIMARY KEY,
        upload_id TEXT,
        video_name TEXT,
        status TEXT,
        segment_seconds INTEGER,
        accurate INTEGER,
        keep_original INTEGER,
        output_directory TEXT,
        output_folder TEXT,
        total_clips INTEGER,
        completed_clips INTEGER,
        percent INTEGER,
        error TEXT,
        created_at TEXT,
        started_at TEXT,
        completed_at TEXT
      );

      CREATE TABLE IF NOT EXISTS clips (
        id TEXT PRIMARY KEY,
        job_id TEXT,
        filename TEXT,
        start_time REAL,
        end_time REAL,
        duration REAL,
        size INTEGER,
        FOREIGN KEY (job_id) REFERENCES jobs(id)
      );

      CREATE TABLE IF NOT EXISTS settings (
        key TEXT PRIMARY KEY,
        value TEXT
      );
    `, (err) => {
      if (err) reject(err);
      else resolve();
    });
  });
}

// Logging setup
const logger = pino({
  level: 'info',
  transport: { target: 'pino/file', options: { destination: path.join(LOGS_DIR, 'app.log') } },
  base: null
});

// Helper functions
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

// FFmpeg progress utilities
function updateFfmpegProgress(job, line) {
  const outputTime = line.match(/^out_time_(?:ms|us)=(\d+)/);
  if (!outputTime) return;

  const seconds = Number(outputTime[1]) / 1_000_000;
  const currentClip = Math.max(1, job.currentClip || 1);
  const withinClip = Math.min(seconds / job.segmentSeconds, 1);
  const progress = ((currentClip - 1 + withinClip) / job.total) * 100;
  job.percent = Math.min(99, Math.max(0, progress));
  job.message = job.completed
    ? `Clip ${job.completed} of ${job.total} created`
    : `Creating clip ${currentClip} of ${job.total}`;
}

// Read segment log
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
}

// Make FFmpeg args
function makeFfmpegArgs(job, outputPattern, mode = 'fast') {
  const common = [
    '-hide_banner',
    '-y',
    '-loglevel', 'info',
    '-i', job.upload.filePath,
    '-progress', 'pipe:1',
    '-stats_period', '0.5',
    '-nostats'
  ];

  if (mode === 'fast') {
    // Stream copy - fastest, no re-encoding
    return [
      ...common,
      '-map', '0:v:0',
      '-map', '0:a?',
      '-c', 'copy',
      '-fflags', '+genpts+igndts',
      '-segment_time', String(job.segmentSeconds),
      '-reset_timestamps', '1',
      '-segment_start_number', '1',
      '-segment_format', 'mp4',
      outputPattern
    ];
  }

  if (mode === 'accurate') {
    // Full re-encode for frame-accurate cuts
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
      '-segment_time', String(job.segmentSeconds),
      '-reset_timestamps', '1',
      '-segment_start_number', '1',
      '-segment_format', 'mp4',
      outputPattern
    ];
  }

  // SMART mode: re-encode only first/last GOP, copy middle
  // For now, fall back to accurate if smart isn't fully implemented
  return makeFfmpegArgs(job, outputPattern, 'accurate');
}

// Probe video metadata
function probeVideo(filePath) {
  return new Promise((resolve, reject) => {
    const { spawn } = require('node:child_process');
    const process = spawn(
      'ffprobe',
      [
        '-v', 'error',
        '-show_entries', 'format=duration:stream=codec_type,codec_name,resolution,fps,bitrate',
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
        const format = metadata.format;
        const streams = metadata.streams || [];

        const duration = Number(format?.duration);
        const hasVideo = streams.some((stream) => stream.codec_type === 'video');
        const resolution = streams.find((s) => s.codec_type === 'video')?.resolution;
        const fps = streams.find((s) => s.codec_type === 'video')?.r_frame_rate || streams.find((s) => s.codec_type === 'video')?.avg_frame_rate;
        const bitrate = Number(format?.bitrate) || 0;

        if (!hasVideo || !Number.isFinite(duration) || duration <= 0) {
          finish(new Error('No readable video stream or duration was found.'));
          return;
        }

        // Parse resolution
        let width, height;
        if (resolution) {
          const resMatch = resolution.match(/(\d+)x(\d+)/);
          if (resMatch) {
            width = parseInt(resMatch[1]);
            height = parseInt(resMatch[2]);
          }
        }

        // Get video codec
        const videoStream = streams.find((s) => s.codec_type === 'video');
        const codec = videoStream ? videoStream.codec_name : 'unknown';

        finish(null, {
          duration,
          width,
          height,
          fps: fps ? Number(fps) : 30,
          bitrate,
          codec,
          nb_streams: format?.nb_streams || streams.length,
          audio_tracks: streams.filter((s) => s.codec_type === 'audio').length,
          video_codec: codec
        });
      } catch (error) {
        finish(error);
      }
    });
  });
}

// Create output folder
async function createOutputFolder(videoName, durationSeconds, baseDirectory = OUTPUT_DIR, customPath = null) {
  await fs.mkdir(baseDirectory, { recursive: true });

  let folderName;
  let folderPath;

  if (customPath) {
    // Use custom output folder path
    folderPath = path.resolve(customPath);
    try {
      await fs.mkdir(folderPath, { recursive: true });
      const dateStr = new Date().toISOString().replace(/[:.]/g, '-');
      folderName = `${videoName}_${formatMinutes(durationSeconds)}min_${dateStr}`;
      const customFolderPath = path.join(folderPath, folderName);
      try {
        await fs.mkdir(customFolderPath, { recursive: true });
        return { folderName: folderName.replace(/^${path.basename(customPath)}\\?/, ''), folderPath: customFolderPath };
      } catch (error) {
        // Folder already exists or created successfully
        folderName = path.basename(folderPath);
        return { folderName, folderPath };
      }
    } catch (error) {
      throw new Error(`Could not create custom output folder: ${error.message}`);
    }
  }

  // Default folder structure
  const baseName = `${videoName}_${formatMinutes(durationSeconds)}min`;

  for (let suffix = 0; suffix < 10_000; suffix += 1) {
    const folderSuffix = suffix === 0 ? '' : `_${suffix + 1}`;
    folderName = baseName + folderSuffix;
    folderPath = path.join(baseDirectory, folderName);

    try {
      await fs.mkdir(folderPath);
      return { folderName, folderPath };
    } catch (error) {
      if (error.code !== 'EEXIST') throw error;
    }
  }

  throw new Error('Could not create a unique output folder.');
}

// Run FFmpeg job
function runFfmpeg(job, outputPattern, mode = 'fast') {
  return new Promise((resolve, reject) => {
    const { spawn } = require('node:child_process');
    const args = makeFfmpegArgs(job, outputPattern, mode);

    const process = spawn(ffmpegPath, args, {
      windowsHide: true,
      env: { ...process.env, FFMPEG_THREADS: String(job.threads || 0) }
    });

    let stderr = '';
    let stdoutBuffer = '';
    let stderrBuffer = '';
    let currentClip = 1;

    process.stdout.on('data', (chunk) => {
      stdoutBuffer += chunk.toString();
      const lines = stdoutBuffer.split(/\r?\n/);
      stdoutBuffer = lines.pop() || '';
      for (const line of lines) updateFfmpegProgress(job, line);
    });

    process.stderr.on('data', (chunk) => {
      stderrBuffer += chunk.toString();
      stderr = (stderr + chunk.toString()).slice(-20_000);
      const lines = stderrBuffer.split(/\r?\n/);
      stderrBuffer = lines.pop() || '';
      for (const line of lines) readSegmentLog(job, line);
    });

    process.on('error', (error) => {
      console.error(`FFmpeg process error for job ${job.id}:`, error);
      reject(new Error('FFmpeg process crashed.'));
    });

    process.on('close', (code) => {
      if (code === 0) {
        resolve();
      } else {
        console.error(`FFmpeg failed for job ${job.id}. Code: ${code}, stderr: ${stderr.slice(-2000)}`);
        reject(new Error(`FFmpeg could not split this video. Check the file and available disk space. FFmpeg exit code: ${code}`));
      }
    });
  });
}

// Run job process
async function runJob(job) {
  let outputPath;
  try {
    job.status = 'processing';
    job.message = 'Preparing clips';
    logger.info({ jobId: job.id, message: 'Job started' }, 'Split job started');

    // Create output folder
    const output = await createOutputFolder(
      job.upload.videoName,
      job.segmentSeconds,
      OUTPUT_DIR,
      job.outputDirectory
    );
    outputPath = output.folderPath;
    job.outputAbsolute = outputPath;
    job.outputFolder = job.outputDirectory
      ? path.join(job.outputDirectory, output.folderName)
      : `storage/output/${output.folderName}`;
    const outputPattern = path.join(outputPath, 'clip_%03d.mp4');

    // Determine mode
    const mode = job.accurate ? 'accurate' : 'fast';

    // Run FFmpeg
    await runFfmpeg(job, outputPattern, mode);

    // Read created clips
    const files = (await fs.readdir(outputPath))
      .filter((name) => /^clip_\d+\.mp4$/i.test(name))
      .sort((left, right) => Number(left.match(/\d+/)[0]) - Number(right.match(/\d+/)[0]));

    if (!files.length) {
      throw new Error('FFmpeg finished without creating any clips.');
    }

    // Get clip details
    job.clips = await Promise.all(files.map(async (filename) => {
      const details = await fs.stat(path.join(outputPath, filename));
      const filePath = path.join(outputPath, filename);

      // Get duration using ffprobe
      const duration = await new Promise((resolve, reject) => {
        const { spawn } = require('node:child_process');
        const probe = spawn('ffprobe', [
          '-v', 'error',
          '-show_entries', 'format=duration',
          '-of', 'json',
          filePath
        ], { windowsHide: true });

        let probeOutput = '';
        probe.stdout.on('data', (chunk) => { probeOutput += chunk.toString(); });
        probe.on('close', (code) => {
          if (code === 0) {
            try {
              const data = JSON.parse(probeOutput);
              const dur = Number(data.format?.duration);
              resolve(Number.isFinite(dur) ? dur : 0);
            } catch (e) {
              resolve(0);
            }
          } else {
            resolve(0);
          }
        });
        probe.stderr.on('data', () => {});
      });

      const startTime = (job.clips.length * job.segmentSeconds) - job.segmentSeconds;
      const endTime = startTime + job.segmentSeconds;
      const size = details.size;

      return {
        filename,
        size,
        startTime,
        endTime,
        duration: Math.round(duration * 100) / 100,
        outputPath
      };
    }));

    job.completed = job.clips.length;
    job.total = job.clips.length;
    job.percent = 100;
    job.status = 'complete';
    job.message = `${job.clips.length} ${job.clips.length === 1 ? 'clip' : 'clips'} ready`;
    job.originalKept = job.keepOriginal;
    job.completedAt = new Date().toISOString();

    // Store clips in database
    const stmt = db.prepare('INSERT INTO clips (id, job_id, filename, start_time, end_time, duration, size) VALUES (?, ?, ?, ?, ?, ?, ?)');
    for (const clip of job.clips) {
      const clipId = crypto.randomUUID();
      stmt.run(clipId, job.id, clip.filename, clip.startTime, clip.endTime, clip.duration, clip.size);
    }

    // Store job in database
    const jobStmt = db.prepare(`
      INSERT INTO jobs (id, upload_id, video_name, status, segment_seconds, accurate, keep_original, output_directory, output_folder, total_clips, completed_clips, percent, error, created_at, started_at, completed_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    jobStmt.run(
      job.id,
      job.upload.id,
      job.upload.videoName,
      job.status,
      job.segmentSeconds,
      job.accurate ? 1 : 0,
      job.keepOriginal ? 1 : 0,
      job.outputDirectory || null,
      job.outputFolder,
      job.total,
      job.completed,
      job.percent,
      null,
      new Date().toISOString(),
      new Date().toISOString(),
      job.completedAt
    );

    // Delete original if not keeping
    if (!job.keepOriginal) {
      try {
        await fs.rm(job.upload.filePath, { force: true });
        logger.info({ jobId: job.id }, 'Original file removed');
      } catch (error) {
        console.error(`Could not remove uploaded original for job ${job.id}:`, error);
        job.message += '. The uploaded original could not be deleted';
      }
    }

    job.completedAt = new Date().toISOString();
    sendJobUpdate(job);

    logger.info({ jobId: job.id, clips: job.clips.length }, 'Job completed');

  } catch (error) {
    // Cleanup partial output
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
    job.completed = 0;
    job.total = 0;

    // Store error in database
    try {
      const jobStmt = db.prepare(`
        UPDATE jobs SET status = ?, error = ?, completed_at = ? WHERE id = ?
      `);
      jobStmt.run(job.status, job.error, new Date().toISOString(), job.id);
    } catch (dbError) {
      console.error('Database error storing job failure:', dbError);
    }

    sendJobUpdate(job);
    logger.error({ jobId: job.id, error: error.message }, 'Job failed');
  }
}

// SSE helpers
function sendJobUpdate(job) {
  const payload = `data: ${JSON.stringify({
    id: job.id,
    status: job.status,
    percent: job.percent,
    completed: job.completed,
    total: job.total,
    message: job.message,
    error: job.error,
    outputFolder: job.outputFolder,
    clips: job.clips
  })}\n\n`;
  // In a real implementation, this would iterate over listeners
  // For now, we'll log it
  logger.debug({ jobId: job.id, payload }, 'Job update');
}

function initSse(job) {
  job.listeners = new Set();
  return {
    addListener: (listener) => job.listeners.add(listener),
    removeListener: (listener) => job.listeners.delete(listener),
    broadcast: () => {
      const payload = `data: ${JSON.stringify({
        id: job.id,
        status: job.status,
        percent: job.percent,
        completed: job.completed,
        total: job.total,
        message: job.message,
        error: job.error,
        outputFolder: job.outputFolder,
        clips: job.clips
      })}\n\n`;
      for (const listener of job.listeners) {
        if (!listener.destroyed) listener.write(payload);
      }
    }
  };
}

// API routes
app.use(express.json({ limit: '100mb' }));
app.use(express.static(path.join(__dirname, '..', 'public'), { extensions: ['html', 'js', 'css'] }));

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Get settings
app.get('/api/settings', (req, res) => {
  try {
    const stmt = db.prepare('SELECT key, value FROM settings');
    const rows = stmt.all();
    const settings = {};
    rows.forEach(row => { settings[row.key] = row.value; });
    res.json(settings);
  } catch (error) {
    res.status(500).json({ error: 'Could not load settings' });
  }
});

// Save settings
app.post('/api/settings', (req, res) => {
  const { key, value } = req.body;
  try {
    const stmt = db.prepare(`
      INSERT INTO settings (key, value) VALUES (?, ?)
      ON CONFLICT(key) DO UPDATE SET value = excluded.value
    `);
    stmt.run(key, value);
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: 'Could not save settings' });
  }
});

// Upload endpoint
app.post('/api/upload', upload.single('video'), async (req, res, next) => {
  if (!req.file) {
    res.status(400).json({ error: 'Choose a video to upload.' });
    return;
  }

  try {
    // Verify file size
    const fileSize = req.file.size;
    if (fileSize > MAX_FILE_SIZE) {
      await fs.rm(req.file.path, { force: true });
      res.status(413).json({ error: `File exceeds maximum size of ${MAX_UPLOAD_GB} GB.` });
      return;
    }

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
      width: metadata.width,
      height: metadata.height,
      audioTracks: metadata.audio_tracks,
      used: false
    };

    // Store in database
    const stmt = db.prepare(`
      INSERT INTO uploads (id, original_name, video_name, file_path, size, duration, width, height, audio_tracks, used)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    stmt.run(entry.id, entry.originalName, entry.videoName, entry.filePath, entry.size, entry.duration, entry.width, entry.height, entry.audioTracks, 0);

    uploads.set(id, entry);

    res.status(201).json({
      uploadId: id,
      filename: entry.originalName,
      size: entry.size,
      duration: entry.duration,
      formattedDuration: formatDuration(entry.duration),
      width: entry.width,
      height: entry.height,
      audioTracks: entry.audioTracks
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

// Delete upload
app.delete('/api/uploads/:id', async (req, res) => {
  const entry = uploads.get(req.params.id);
  if (!entry || entry.used) {
    res.status(404).json({ error: 'That upload is no longer available.' });
    return;
  }
  try {
    await fs.rm(entry.filePath, { force: true });
    uploads.delete(entry.id);

    // Remove from database
    const stmt = db.prepare('DELETE FROM uploads WHERE id = ?');
    stmt.run(req.params.id);

    res.status(204).end();
  } catch (error) {
    console.error('Could not remove unused upload:', error);
    res.status(500).json({ error: 'The uploaded file could not be removed.' });
  }
});

// Split endpoint
app.post('/api/split', (req, res) => {
  const {
    uploadId,
    minutes,
    accurate = false,
    keepOriginal = false,
    outputDirectory = null,
    mode = 'fast',
    customPreset = null
  } = req.body || {};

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
    if (typeof outputDirectory !== 'string' || !path.isAbsolute(outputDirectory)) {
      res.status(400).json({ error: 'Choose a valid absolute output folder.' });
      return;
    }
    resolvedOutputDirectory = path.resolve(outputDirectory);
  }

  const segmentSeconds = Math.max(1, Math.round(parsedMinutes * 60));
  const total = Math.max(1, Math.ceil(entry.duration / segmentSeconds));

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
    mode
  };

  entry.used = true;
  jobs.set(job.id, job);

  // Store job in database
  const jobStmt = db.prepare(`
    INSERT INTO jobs (id, upload_id, video_name, status, segment_seconds, accurate, keep_original, output_directory, output_folder, total_clips, completed_clips, percent, error, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  jobStmt.run(
    job.id,
    entry.id,
    entry.videoName,
    job.status,
    job.segmentSeconds,
    job.accurate ? 1 : 0,
    job.keepOriginal ? 1 : 0,
    job.outputDirectory || null,
    job.outputFolder,
    job.total,
    job.completed,
    job.percent,
    null,
    new Date().toISOString()
  );

  res.status(202).json({
    id: job.id,
    status: job.status,
    percent: job.percent,
    total: job.total,
    message: job.message,
    mode: job.mode
  });

  // Run job immediately
  setImmediate(() => runJob(job));
});

// Get job status
app.get('/api/jobs/:id', (req, res) => {
  const job = jobs.get(req.params.id);
  if (!job) {
    res.status(404).json({ error: 'Split job not found.' });
    return;
  }
  res.json({
    id: job.id,
    status: job.status,
    percent: job.percent,
    completed: job.completed,
    total: job.total,
    message: job.message,
    error: job.error,
    outputFolder: job.outputFolder,
    clips: job.clips,
    mode: job.mode
  });
});

// SSE events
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
  res.write(`data: ${JSON.stringify({
    id: job.id,
    status: job.status,
    percent: job.percent,
    completed: job.completed,
    total: job.total,
    message: job.message,
    error: job.error,
    outputFolder: job.outputFolder,
    clips: job.clips
  })}\n\n`);

  const heartbeat = setInterval(() => {
    if (!res.destroyed) res.write(': keep-alive\n\n');
  }, 15_000);
  req.on('close', () => {
    clearInterval(heartbeat);
    job.listeners.delete(res);
  });
});

// Download clip
app.get('/api/jobs/:id/clips/:filename', (req, res) => {
  const job = jobs.get(req.params.id);
  const filename = req.params.filename;
  if (!job || job.status !== 'complete' || !job.clips.some((clip) => clip.filename === filename)) {
    res.status(404).json({ error: 'Clip not found.' });
    return;
  }

  const clipPath = path.join(job.outputAbsolute || path.join(OUTPUT_DIR, path.basename(job.outputFolder)), filename);
  res.download(clipPath, filename);
});

// Download all as ZIP
app.get('/api/jobs/:id/zip', async (req, res) => {
  const job = jobs.get(req.params.id);
  if (!job || job.status !== 'complete') {
    res.status(409).json({ error: 'Clips are not ready to download yet.' });
    return;
  }

  try {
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

    const basePath = job.outputAbsolute || path.join(OUTPUT_DIR, path.basename(job.outputFolder));
    for (const clip of job.clips) {
      const clipPath = path.join(basePath, clip.filename);
      archive.file(clipPath, { name: clip.filename });
    }

    await archive.finalize();
  } catch (error) {
    console.error(`Could not start ZIP for job ${job.id}:`, error);
    if (!res.headersSent) res.status(500).json({ error: 'The ZIP archive could not be created.' });
  }
});

// Open output folder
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

// Retry failed job
app.post('/api/jobs/:id/retry', (req, res) => {
  const job = jobs.get(req.params.id);
  if (!job) {
    res.status(404).json({ error: 'Job not found.' });
    return;
  }
  if (job.status !== 'error' && job.status !== 'complete') {
    res.status(400).json({ error: 'Only failed or completed jobs can be retried.' });
    return;
  }

  // Reset job status
  job.status = 'queued';
  job.percent = 0;
  job.completed = 0;
  job.message = 'Waiting to split';
  job.error = null;
  job.clips = [];
  job.currentClip = 1;

  // Reset in database
  try {
    const stmt = db.prepare(`
      UPDATE jobs SET status = ?, percent = ?, completed_clips = ?, error = ?, started_at = NULL, completed_at = NULL WHERE id = ?
    `);
    stmt.run(job.status, job.percent, job.completed, job.error, job.id);
  } catch (error) {
    console.error('Database error resetting job:', error);
  }

  setImmediate(() => runJob(job));
  res.json({ success: true, status: 'queued' });
});

// List all jobs
app.get('/api/jobs', (req, res) => {
  const stmt = db.prepare('SELECT id, video_name, status, percent, created_at FROM jobs ORDER BY created_at DESC');
  const jobs = stmt.all();
  res.json(jobs);
});

// Get job history with clips
app.get('/api/history/:id', (req, res) => {
  const jobStmt = db.prepare(`
    SELECT j.id, j.video_name, j.status, j.percent, j.created_at, j.completed_at,
           j.segment_seconds, j.accurate, j.keep_original, j.output_folder,
           COUNT(c.id) as clip_count
    FROM jobs j
    LEFT JOIN clips c ON j.id = c.job_id
    WHERE j.id = ?
    GROUP BY j.id
  `);
  const job = jobStmt.get(req.params.id);

  if (!job) {
    res.status(404).json({ error: 'Job not found.' });
    return;
  }

  const clipStmt = db.prepare('SELECT filename, start_time, end_time, duration, size FROM clips WHERE job_id = ?');
  const clips = clipStmt.all(req.params.id);

  res.json({ ...job, clips });
});

// Get all history
app.get('/api/history', (req, res) => {
  const stmt = db.prepare(`
    SELECT j.id, j.video_name, j.status, j.percent, j.created_at, j.completed_at,
           j.segment_seconds, j.output_folder, COUNT(c.id) as clip_count
    FROM jobs j
    LEFT JOIN clips c ON j.id = c.job_id
    GROUP BY j.id
    ORDER BY j.created_at DESC
  `);
  const jobs = stmt.all();
  res.json(jobs);
});

// Start server
async function startServer() {
  await ensureDirectories();
  await initDB();
  await initSse({}); // Initialize SSE structure

  if (!ffmpegPath || !ffprobePath) {
    throw new Error('FFmpeg or FFprobe is unavailable for this platform.');
  }

  const server = app.listen(PORT, '127.0.0.1', () => {
    logger.info({ port: PORT }, `ClipForge Pro is ready at http://localhost:${PORT}`);
    console.log(`ClipForge Pro is ready at http://localhost:${PORT}`);
  });

  server.requestTimeout = 0;
  server.headersTimeout = 60_000;

  // Periodic cleanup of old completed jobs
  setInterval(async () => {
    try {
      const cutoffDate = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000); // 30 days ago
      const stmt = db.prepare('DELETE FROM jobs WHERE status = ? AND completed_at < ?');
      const result = stmt.run('complete', cutoffDate.toISOString());
      logger.info({ deleted: result.changes }, 'Cleaned up old completed jobs');
    } catch (error) {
      console.error('Cleanup error:', error);
    }
  }, 60 * 60 * 1000); // Every hour

  return server;
}

if (require.main === module) {
  startServer().catch((error) => {
    console.error('Could not start ClipForge Pro:', error);
    process.exitCode = 1;
  });
}

module.exports = { app, probeVideo, runFfmpeg, startServer, createOutputFolder, formatDuration, formatMinutes, safeVideoName };