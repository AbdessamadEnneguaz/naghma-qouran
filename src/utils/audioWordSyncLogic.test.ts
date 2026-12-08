import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildSpeechEnvelopeForSlice,
  buildSpeechEnvelopeFromPcm,
  computeWordCumulativeBoundaries,
  computeWordPhoneticWeights,
  isVoiceActivelySustained,
  parseQuranComWordSegments,
  resolveActiveWordIndexForAyah,
} from './audioWordSyncLogic';

test('buildSpeechEnvelopeFromPcm skips leading/trailing silence and holds flat during breath pauses', () => {
  // Synthetic PCM at 1000 Hz (4 seconds total):
  // 0..500ms silence | 500..1500ms first phrase | 1500..2500ms breath pause | 2500..3500ms second phrase | 3500..4000ms silence
  const sr = 1000;
  const total = 4000;
  const pcm = new Float32Array(total);
  for (let i = 0; i < total; i++) {
    const speaking = (i >= 500 && i < 1500) || (i >= 2500 && i < 3500);
    pcm[i] = speaking ? 0.5 * Math.sin(i * 0.3) : 0.001;
  }

  const env = buildSpeechEnvelopeFromPcm(pcm, sr, 25);
  assert.ok(env);
  assert.ok(env.speechStartMs >= 450 && env.speechStartMs <= 550);
  assert.ok(env.speechEndMs >= 3450 && env.speechEndMs <= 3550);

  // During breath pause [1600ms .. 2400ms], cumulative energy must stay practically flat (~0.5)
  const fStartPause = Math.floor(1600 / 25);
  const fEndPause = Math.floor(2400 / 25);
  assert.ok(
    Math.abs(env.cumulativeEnergy[fEndPause] - env.cumulativeEnergy[fStartPause]) < 0.03,
    'Vocal energy curve must hold flat during silence/waqf pause'
  );
  assert.ok(env.cumulativeEnergy[fStartPause] > 0.42 && env.cumulativeEnergy[fStartPause] < 0.58);
});

test('parseQuranComWordSegments normalizes 3-tuple and 4-tuple segments to 0-based verse-local intervals', () => {
  const segs3 = parseQuranComWordSegments(
    [
      [1, 11780, 12500],
      [2, 12500, 14100],
      [3, 14100, 16940],
    ],
    11780
  );
  assert.deepEqual(segs3, [
    {wordIndex: 0, startMs: 0, endMs: 720},
    {wordIndex: 1, startMs: 720, endMs: 2320},
    {wordIndex: 2, startMs: 2320, endMs: 5160},
  ]);

  // Word 1 slightly before timestamp_from (e.g. Alafasy 1:2: 6025 vs verseStartMs 6090) still shifts uniformly to verse-local 0..
  const preStartSegs = parseQuranComWordSegments(
    [
      [1, 6025, 7025],
      [2, 7025, 8100],
      [3, 8100, 9500],
    ],
    6090
  );
  assert.deepEqual(preStartSegs, [
    {wordIndex: 0, startMs: 0, endMs: 935},
    {wordIndex: 1, startMs: 935, endMs: 2010},
    {wordIndex: 2, startMs: 2010, endMs: 3410},
  ]);

  const segs4 = parseQuranComWordSegments([[1, 0, 100, 800], [2, 1, 800, 1900]], 0);
  assert.deepEqual(segs4, [
    {wordIndex: 0, startMs: 100, endMs: 800},
    {wordIndex: 1, startMs: 800, endMs: 1900},
  ]);
});

test('buildSpeechEnvelopeForSlice isolates an individual Ayah energy envelope inside full-Surah PCM', () => {
  const sr = 1000;
  const pcm = new Float32Array(10000);
  for (let i = 0; i < 10000; i++) {
    // Verse 2 sits in 4000..7500 with active speech 4300..6900
    const active = i >= 4300 && i < 6900;
    pcm[i] = active ? 0.45 * Math.sin(i * 0.25) : 0.002;
  }
  const sliceEnv = buildSpeechEnvelopeForSlice(pcm, sr, 4000, 7500, 25);
  assert.ok(sliceEnv);
  assert.ok(sliceEnv.speechStartMs >= 250 && sliceEnv.speechStartMs <= 350);
  assert.ok(sliceEnv.speechEndMs >= 2850 && sliceEnv.speechEndMs <= 2950);
});

test('resolveActiveWordIndexForAyah follows exact segments, PCM breath pauses, or phonetic Madd weights', () => {
  const verseText = 'ٱلْحَمْدُ لِلَّهِ رَبِّ ٱلْعَٰلَمِينَ';

  // 1. Word segments take top priority and hold steady across gaps
  assert.equal(
    resolveActiveWordIndexForAyah({
      verseText,
      elapsedInAyahMs: 900,
      ayahDurationMs: 4000,
      wordSegments: [
        {wordIndex: 0, startMs: 100, endMs: 800},
        {wordIndex: 1, startMs: 1100, endMs: 1900},
        {wordIndex: 2, startMs: 1900, endMs: 2600},
        {wordIndex: 3, startMs: 2600, endMs: 3900},
      ],
    }),
    0
  );
  assert.equal(
    resolveActiveWordIndexForAyah({
      verseText,
      elapsedInAyahMs: 2800,
      ayahDurationMs: 4000,
      wordSegments: [
        {wordIndex: 0, startMs: 100, endMs: 800},
        {wordIndex: 1, startMs: 1100, endMs: 1900},
        {wordIndex: 2, startMs: 1900, endMs: 2600},
        {wordIndex: 3, startMs: 2600, endMs: 3900},
      ],
    }),
    3
  );

  // 2. Phonetic weights favor longer Madd words (ٱلْعَٰلَمِينَ > رَبِّ)
  const weights = computeWordPhoneticWeights(['ٱلْحَمْدُ', 'لِلَّهِ', 'رَبِّ', 'ٱلْعَٰلَمِينَ']);
  assert.ok(weights[3] > weights[2]);
  const bounds = computeWordCumulativeBoundaries(weights);
  assert.equal(bounds[bounds.length - 1], 1);

  // 3. Deterministic fallback advances cleanly 0 -> 3 across duration
  assert.equal(
    resolveActiveWordIndexForAyah({
      verseText,
      elapsedInAyahMs: 50,
      ayahDurationMs: 4000,
    }),
    0
  );
  assert.equal(
    resolveActiveWordIndexForAyah({
      verseText,
      elapsedInAyahMs: 3800,
      ayahDurationMs: 4000,
    }),
    3
  );
});

test('computeWordPhoneticWeights gives heavy weight to Maddah signs and final Waqf elongation, and isVoiceActivelySustained detects active tail', () => {
  const weights = computeWordPhoneticWeights(['غَيْرِ', 'ٱلْمَغْضُوبِ', 'عَلَيْهِمْ', 'وَلَا', 'ٱلضَّآلِّينَ']);
  // Final word with Maddah (ٓ) + Waqf elongation outweighs middle short particle (وَلَا) by > 2.5x
  assert.ok(weights[4] > weights[3] * 2.5, `Expected heavy final Madd word weight, got ${weights.join(', ')}`);

  const sr = 1000;
  const pcm = new Float32Array(2000);
  for (let i = 0; i < 2000; i++) {
    pcm[i] = i >= 100 && i < 1600 ? 0.55 * Math.sin(i * 0.25) : 0.001;
  }
  const env = buildSpeechEnvelopeFromPcm(pcm, sr, 25);
  assert.ok(env);
  assert.equal(isVoiceActivelySustained(env, 1400), true);
  assert.equal(isVoiceActivelySustained(env, 1750), false);
});
