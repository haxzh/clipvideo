export function createSegments(durationSeconds, segmentSeconds) {
  if (!Number.isFinite(durationSeconds) || durationSeconds <= 0) {
    throw new RangeError('Video duration must be greater than zero.');
  }
  if (!Number.isFinite(segmentSeconds) || segmentSeconds <= 0) {
    throw new RangeError('Clip duration must be greater than zero.');
  }

  const count = Math.ceil(durationSeconds / segmentSeconds);
  return Array.from({ length: count }, (_unused, index) => {
    const startSeconds = index * segmentSeconds;
    return {
      startSeconds,
      durationSeconds: Math.min(segmentSeconds, durationSeconds - startSeconds)
    };
  });
}

export function createSplitArguments(inputPath, outputPath, startSeconds, durationSeconds, accurate) {
  const args = [
    '-hide_banner', '-loglevel', 'error',
    '-ss', startSeconds.toFixed(3),
    '-i', inputPath,
    '-t', durationSeconds.toFixed(3),
    '-map', '0:v:0',
    '-map', '0:a?'
  ];
  if (accurate) {
    args.push('-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '22', '-c:a', 'aac', '-b:a', '160k');
  } else {
    args.push('-c', 'copy');
  }
  args.push('-avoid_negative_ts', 'make_zero', '-movflags', '+faststart', '-f', 'mp4', outputPath);
  return args;
}
