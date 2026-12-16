const assert = require('node:assert/strict');
const test = require('node:test');

test('creates consecutive clips with a shorter final segment', async () => {
  const { createSegments } = await import('../public/split-utils.mjs');
  assert.deepEqual(createSegments(125, 60), [
    { startSeconds: 0, durationSeconds: 60 },
    { startSeconds: 60, durationSeconds: 60 },
    { startSeconds: 120, durationSeconds: 5 }
  ]);
  assert.throws(() => createSegments(0, 60), RangeError);
});

test('uses stream copy by default and codecs for accurate cuts', async () => {
  const { createSplitArguments } = await import('../public/split-utils.mjs');
  const fast = createSplitArguments('/source/input.mp4', '/clips/clip_001.mp4', 0, 60, false);
  const accurate = createSplitArguments('/source/input.mp4', '/clips/clip_001.mp4', 0, 60, true);

  assert.ok(fast.includes('copy'));
  assert.equal(fast.includes('libx264'), false);
  assert.ok(accurate.includes('libx264'));
  assert.ok(accurate.includes('aac'));
});
