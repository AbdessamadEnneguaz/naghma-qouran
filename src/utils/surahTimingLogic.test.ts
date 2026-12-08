import test from 'node:test';
import assert from 'node:assert/strict';
import {
  alignVersesToAcousticValleys,
  calibrateTimingSegmentsToAudioDuration,
  extractAcousticPauseValleys,
  findAyahAtTimeMs,
  findAyahAtTimeWithTransitionGuard,
  getFallbackAyahReciterId,
  parseMp3QuranAyatTiming,
  parseQuranComChapterTimestamps,
  shouldFallbackToAyahDeck,
  validateSurahTimingSegments,
} from './surahTimingLogic';
import type {QuranVerse} from '../types/quran';

test('parseMp3QuranAyatTiming normalizes MP3Quran millisecond rows and fills boundaries', () => {
  const raw = [
    {ayah: 0, start_time: 0, end_time: 7200},
    {ayah: 2, start_time: 16940, end_time: 21440},
    {ayah: 1, start_time: 11780, end_time: 16940},
    {ayah: 3, start_time: 21440, end_time: 25440},
  ];
  const segments = parseMp3QuranAyatTiming(raw);
  assert.deepEqual(segments, [
    {ayah: 1, startMs: 11780, endMs: 16940},
    {ayah: 2, startMs: 16940, endMs: 21440},
    {ayah: 3, startMs: 21440, endMs: 25440},
  ]);
  assert.deepEqual(parseMp3QuranAyatTiming([]), []);
});

test('parseQuranComChapterTimestamps parses Quran.com v4 timestamp_from/timestamp_to and word segments', () => {
  const payload = {
    audio_file: {
      chapter_id: 1,
      audio_url: 'https://verses.quran.com/Alafasy/001.mp3',
      timestamps: [
        {
          verse_key: '1:1',
          timestamp_from: 0,
          timestamp_to: 6090,
          segments: [[1, 0, 1200], [2, 1200, 3100]],
        },
        {verse_key: '1:2', timestamp_from: 6090, timestamp_to: 11680},
        {verse_key: '1:3', timestamp_from: 11680, timestamp_to: 16300},
      ],
    },
  };
  const parsed = parseQuranComChapterTimestamps(payload);
  assert.equal(parsed.length, 3);
  assert.equal(parsed[0].ayah, 1);
  assert.equal(parsed[0].sourceAudioUrl, 'https://verses.quran.com/Alafasy/001.mp3');
  assert.deepEqual(parsed[0].words, [
    {wordIndex: 0, startMs: 0, endMs: 1200},
    {wordIndex: 1, startMs: 1200, endMs: 3100},
  ]);
  assert.deepEqual(parseQuranComChapterTimestamps({audio_file: {timestamps: []}}), []);
});

test('validateSurahTimingSegments rejects sparse/incomplete tables and calibrateTimingSegmentsToAudioDuration scales mild drift', () => {
  const incomplete = [
    {ayah: 1, startMs: 0, endMs: 5000},
    {ayah: 3, startMs: 9000, endMs: 14000},
  ];
  assert.equal(validateSurahTimingSegments(incomplete, 3), false);

  const complete = [
    {ayah: 1, startMs: 4000, endMs: 10000},
    {ayah: 2, startMs: 10000, endMs: 18000},
    {ayah: 3, startMs: 18000, endMs: 28000},
  ];
  assert.equal(validateSurahTimingSegments(complete, 3), true);

  // Mild negative/trimmed active duration gets smoothly calibrated keeping intro offset 4000ms anchored
  const cal = calibrateTimingSegmentsToAudioDuration(complete, 26600);
  assert.equal(cal.mismatchTooLarge, false);
  assert.equal(cal.segments[0].startMs, 4000);
  assert.equal(cal.segments[2].endMs, 26600);

  // Normal 2.1s..4s trailing MP3 silence must NOT stretch valid upstream timestamps
  const trailingPad = calibrateTimingSegmentsToAudioDuration(complete, 30400);
  assert.equal(trailingPad.mismatchTooLarge, false);
  assert.deepEqual(trailingPad.segments, complete);

  // Warsh reciters can use slightly different verse numbering (e.g. 105 vs 110 in Al-Kahf)
  const warshKahf = Array.from({length: 105}, (_, idx) => ({
    ayah: idx + 1,
    startMs: idx * 2000,
    endMs: (idx + 1) * 2000,
  }));
  assert.equal(validateSurahTimingSegments(warshKahf, 110, {riwayat: 'warsh'}), true);
  assert.equal(validateSurahTimingSegments(warshKahf, 110, {riwayat: 'hafs'}), false);

  // Massive >25% & >15s discrepancy flags mismatchTooLarge
  const hugeMismatch = calibrateTimingSegmentsToAudioDuration(complete, 55000);
  assert.equal(hugeMismatch.mismatchTooLarge, true);
});

test('findAyahAtTimeMs locks playback position to exact millisecond interval and respects sync offset', () => {
  const segments = [
    {ayah: 1, startMs: 11780, endMs: 16940},
    {ayah: 2, startMs: 16940, endMs: 21440},
    {ayah: 3, startMs: 21440, endMs: 25440},
  ];

  assert.equal(findAyahAtTimeMs(segments, 4500, 0), 1);
  assert.equal(findAyahAtTimeMs(segments, 16939, 0), 1);
  assert.equal(findAyahAtTimeMs(segments, 16940, 0), 2);
  assert.equal(findAyahAtTimeMs(segments, 22000, 0), 3);

  assert.equal(findAyahAtTimeMs(segments, 16000, 1.0), 2);
  assert.equal(findAyahAtTimeMs(segments, 17500, -1.0), 1);
});

test('extractAcousticPauseValleys & alignVersesToAcousticValleys snap strictly to real silence valleys and never guess proportionally', () => {
  const verses: QuranVerse[] = [
    {index: 0, surah: 103, ayah: 1, page: 601, juz: 30, hizbQuarter: 240, sajda: false, text: 'وَٱلْعَصْرِ'},
    {index: 1, surah: 103, ayah: 2, page: 601, juz: 30, hizbQuarter: 240, sajda: false, text: 'إِنَّ ٱلْإِنسَٰنَ لَفِى خُسْرٍ'},
    {index: 2, surah: 103, ayah: 3, page: 601, juz: 30, hizbQuarter: 240, sajda: false, text: 'إِلَّا ٱلَّذِينَ ءَامَنُوا۟ وَعَمِلُوا۟ ٱلصَّٰلِحَٰتِ وَتَوَاصَوْا۟ بِٱلْحَقِّ وَتَوَاصَوْا۟ بِٱلصَّبْرِ'},
  ];

  assert.deepEqual(alignVersesToAcousticValleys(verses, 22000, 103, []), []);

  const sr = 1000;
  const totalSamples = 20 * sr;
  const pcm = new Float32Array(totalSamples);
  for (let i = 0; i < totalSamples; i++) {
    const tMs = i;
    const inInterAyahPause =
      (tMs >= 6000 && tMs <= 6400) || (tMs >= 10000 && tMs <= 10400);
    pcm[i] = inInterAyahPause ? 0.002 : 0.4 * Math.sin(i * 0.25);
  }

  const valleys = extractAcousticPauseValleys(pcm, sr, 40);
  assert.ok(valleys.length >= 2, `Expected >= 2 detected silence valleys, got ${valleys.length}`);

  const segments = alignVersesToAcousticValleys(verses, 20000, 103, valleys);
  assert.equal(segments.length, 3);
  assert.equal(segments[0].startMs, 0);
  assert.ok(segments[1].startMs >= 5600 && segments[1].startMs <= 6600, `Ayah 2 should snap near 6.2s pause, got ${segments[1].startMs}`);
  assert.ok(segments[2].startMs >= 9700 && segments[2].startMs <= 10700, `Ayah 3 should snap near 10.2s pause, got ${segments[2].startMs}`);
  assert.equal(segments[2].endMs, 20000);
});

test('getFallbackAyahReciterId & shouldFallbackToAyahDeck handle chapter timing fallback cleanly', () => {
  assert.equal(getFallbackAyahReciterId('hafs'), 'hafs_alafasy');
  assert.equal(getFallbackAyahReciterId('warsh'), 'warsh_abdulbasit');

  assert.equal(
    shouldFallbackToAyahDeck({
      reciterMode: 'surah',
      timingResolved: true,
      hasSegments: false,
      hasOfflineChapter: false,
    }),
    true
  );
  assert.equal(
    shouldFallbackToAyahDeck({
      reciterMode: 'surah',
      timingResolved: true,
      hasSegments: true,
      hasOfflineChapter: false,
    }),
    false
  );
  assert.equal(
    shouldFallbackToAyahDeck({
      reciterMode: 'surah',
      timingResolved: true,
      hasSegments: false,
      hasOfflineChapter: true,
    }),
    false
  );
  assert.equal(
    shouldFallbackToAyahDeck({
      reciterMode: 'ayah',
      timingResolved: true,
      hasSegments: false,
      hasOfflineChapter: false,
    }),
    false
  );
});

test('findAyahAtTimeWithTransitionGuard waits past output latency and boundary hold before advancing verse', () => {
  const segments = [
    {ayah: 1, startMs: 0, endMs: 5000},
    {ayah: 2, startMs: 5000, endMs: 11000},
  ];
  // At 5150ms reported time (~5040ms heard), inside 180ms hold past 5000ms -> keeps Ayah 1 cleanly
  assert.equal(
    findAyahAtTimeWithTransitionGuard({
      timings: segments,
      currentTimeMs: 5150,
      previousAyah: 1,
    }),
    1
  );
  // Once comfortably past output latency + boundary hold (5350ms), transitions to Ayah 2
  assert.equal(
    findAyahAtTimeWithTransitionGuard({
      timings: segments,
      currentTimeMs: 5350,
      previousAyah: 1,
    }),
    2
  );
});

test('alignVersesToAcousticValleys trims trailing dead silence and preserves opening Isti’adha/Basmala start anchor for Ayah 1', () => {
  const verses: QuranVerse[] = [
    {index: 0, surah: 112, ayah: 1, page: 604, juz: 30, hizbQuarter: 240, sajda: false, text: 'قُلْ هُوَ ٱللَّهُ أَحَدٌ'},
    {index: 1, surah: 112, ayah: 2, page: 604, juz: 30, hizbQuarter: 240, sajda: false, text: 'ٱللَّهُ ٱلصَّمَدُ'},
    {index: 2, surah: 112, ayah: 3, page: 604, juz: 30, hizbQuarter: 240, sajda: false, text: 'لَمْ يَلِدْ وَلَمْ يُولَدْ'},
    {index: 3, surah: 112, ayah: 4, page: 604, juz: 30, hizbQuarter: 240, sajda: false, text: 'وَلَمْ يَكُن لَّهُۥ كُفُوًا أَحَدٌۢ'},
  ];

  const valleys = [
    {midMs: 3880, ratio: 0.05},
    {midMs: 6360, ratio: 0.12},
    {midMs: 8400, ratio: 0.11},
    {midMs: 10960, ratio: 0.16},
  ];

  // Total MP3 duration 19148ms includes 4s trailing silence after speechEndMs = 15120ms
  const segs = alignVersesToAcousticValleys(verses, 19148, 112, valleys, {
    speechStartMs: 120,
    speechEndMs: 15120,
  });
  assert.equal(segs.length, 4);
  assert.equal(segs[0].startMs, 3880);
  assert.equal(segs[0].endMs, 6360);
  assert.equal(segs[1].endMs, 8400);
  assert.equal(segs[2].endMs, 10960);
  assert.ok(segs[3].endMs >= 15120 && segs[3].endMs <= 15500);
});
