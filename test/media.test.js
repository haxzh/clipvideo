const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const { once } = require('node:events');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');
const ffmpegPath = require('ffmpeg-static');
const { probeVideo, runFfmpeg } = require('../server');

test('probes a video, creates segments in both modes, and archives the clips', async () => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'cutline-media-'));
  const inputPath = path.join(directory, 'source.mp4');

  try {
    const generated = spawnSync(ffmpegPath, [
      '-hide_banner', '-loglevel', 'error',
      '-f', 'lavfi', '-i', 'color=c=black:s=320x240:r=25:d=8',
      '-f', 'lavfi', '-i', 'sine=frequency=1000:sample_rate=48000:duration=8',
      '-c:v', 'libx264', '-preset', 'ultrafast',
      '-g', '25', '-keyint_min', '25', '-sc_threshold', '0',
      '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-shortest',
      inputPath
    ], { windowsHide: true, encoding: 'utf8', timeout: 60_000 });

    assert.equal(generated.status, 0, generated.stderr);
    const metadata = await probeVideo(inputPath);
    assert.ok(Math.abs(metadata.duration - 8) < 0.2);
    assert.equal(metadata.width, 320);
    assert.equal(metadata.height, 240);
    assert.equal(metadata.videoCodec, 'h264');
    assert.equal(metadata.audioTracks, 1);
    assert.ok(metadata.frameRate > 24 && metadata.frameRate < 26);

    const results = [];
    for (const accurate of [false, true]) {
      const outputDirectory = path.join(directory, accurate ? 'accurate' : 'fast');
      await fs.mkdir(outputDirectory);
      const job = {
        upload: { filePath: inputPath },
        segmentSeconds: 6,
        accurate,
        total: 2,
        completed: 0,
        currentClip: 1,
        percent: 0,
        listeners: new Set()
      };

      await runFfmpeg(job, path.join(outputDirectory, 'clip_%03d.mp4'));
      const filenames = (await fs.readdir(outputDirectory)).sort();
      assert.deepEqual(filenames, ['clip_001.mp4', 'clip_002.mp4']);

      const durations = await Promise.all(
        filenames.map(async (filename) => {
          const clip = await probeVideo(path.join(outputDirectory, filename));
          return clip.duration;
        })
      );
      assert.ok(durations[0] >= 5.5 && durations[0] <= 6.5);
      assert.ok(durations[1] >= 1.5 && durations[1] <= 2.5);
      results.push({ outputDirectory, filenames });
    }

    const zipPath = path.join(directory, 'clips.zip');
    const { ZipArchive } = await import('archiver');
    const archive = new ZipArchive({ zlib: { level: 0 } });
    const destination = require('node:fs').createWriteStream(zipPath);
    const closed = once(destination, 'close');
    archive.on('error', (error) => destination.destroy(error));
    archive.pipe(destination);
    for (const filename of results[0].filenames) {
      archive.file(path.join(results[0].outputDirectory, filename), { name: filename });
    }
    await archive.finalize();
    await closed;
    const zipHeader = await fs.readFile(zipPath);
    assert.equal(zipHeader.subarray(0, 4).toString(), 'PK\u0003\u0004');
  } finally {
    await fs.rm(directory, { recursive: true, force: true });
  }
});
