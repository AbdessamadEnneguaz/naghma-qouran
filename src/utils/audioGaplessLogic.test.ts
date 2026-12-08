import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeAcousticTrimmedSeekStartSec,
  computeEffectiveVocalEndSec,
  computeRingIndices,
  makeAyahTrackKey,
  shouldPreTriggerGaplessHandoff,
  trimLruCache,
} from './audioGaplessLogic';

test('computeRingIndices rotates cleanly across the 3 audio decks', () => {
  assert.deepEqual(computeRingIndices(0), {active: 0, next1: 1, next2: 2});
  assert.deepEqual(computeRingIndices(1), {active: 1, next1: 2, next2: 0});
  assert.deepEqual(computeRingIndices(2), {active: 2, next1: 0, next2: 1});
});

test('shouldPreTriggerGaplessHandoff fires at trimmed vocal end and waits while voice is still sustained', () => {
  assert.equal(
    shouldPreTriggerGaplessHandoff({
      currentTimeSec: 3.91,
      durationSec: 4.0,
      playbackSpeed: 1,
      hasPreloadedNext: true,
      isNextAudioReady: true,
      loopAyah: false,
      talqeenEnabled: false,
      hasHifzLoop: false,
    }),
    true
  );

  // Uses effectiveDurationSec (3.55s vocal end inside 4.2s padded MP3) to eliminate trailing silence gap
  assert.equal(
    shouldPreTriggerGaplessHandoff({
      currentTimeSec: 3.46,
      durationSec: 4.2,
      effectiveDurationSec: 3.55,
      playbackSpeed: 1,
      hasPreloadedNext: true,
      isNextAudioReady: true,
      loopAyah: false,
      talqeenEnabled: false,
      hasHifzLoop: false,
      isVoiceStillSustained: false,
    }),
    true
  );

  // Never pre-triggers while reciter voice is actively sustained on a Madd
  assert.equal(
    shouldPreTriggerGaplessHandoff({
      currentTimeSec: 3.95,
      durationSec: 4.0,
      playbackSpeed: 1,
      hasPreloadedNext: true,
      isNextAudioReady: true,
      loopAyah: false,
      talqeenEnabled: false,
      hasHifzLoop: false,
      isVoiceStillSustained: true,
    }),
    false
  );

  // Too early in playback
  assert.equal(
    shouldPreTriggerGaplessHandoff({
      currentTimeSec: 2.5,
      durationSec: 4.0,
      playbackSpeed: 1,
      hasPreloadedNext: true,
      isNextAudioReady: true,
      loopAyah: false,
      talqeenEnabled: false,
      hasHifzLoop: false,
    }),
    false
  );

  // Respects loop / talqeen / hifz overrides
  assert.equal(
    shouldPreTriggerGaplessHandoff({
      currentTimeSec: 3.95,
      durationSec: 4.0,
      playbackSpeed: 1,
      hasPreloadedNext: true,
      isNextAudioReady: true,
      loopAyah: true,
      talqeenEnabled: false,
      hasHifzLoop: false,
    }),
    false
  );

  // Never pre-triggers if next ayah isn't buffered yet
  assert.equal(
    shouldPreTriggerGaplessHandoff({
      currentTimeSec: 3.95,
      durationSec: 4.0,
      playbackSpeed: 1,
      hasPreloadedNext: true,
      isNextAudioReady: false,
      loopAyah: false,
      talqeenEnabled: false,
      hasHifzLoop: false,
    }),
    false
  );
});

test('computeAcousticTrimmedSeekStartSec and computeEffectiveVocalEndSec trim silence without clipping consonants', () => {
  assert.equal(computeAcousticTrimmedSeekStartSec(40), 0);
  assert.equal(computeAcousticTrimmedSeekStartSec(365), 0.3);
  assert.equal(computeEffectiveVocalEndSec(5.0, 4400), 4.495);
  // Ignores implausibly short envelope end as safety fallback
  assert.equal(computeEffectiveVocalEndSec(5.0, 1200), 5.0);
});

test('makeAyahTrackKey and trimLruCache keep track keys and RAM cache bounded', () => {
  assert.equal(makeAyahTrackKey('hafs_alafasy', 'ayah', 2, 255), 'hafs_alafasy:2:255');
  assert.equal(makeAyahTrackKey('warsh_alkouchi', 'surah', 18, 5), 'warsh_alkouchi:S:18');

  const cache = new Map<string, string>();
  const evicted: string[] = [];
  cache.set('a', 'url-a');
  cache.set('b', 'url-b');
  cache.set('c', 'url-c');
  cache.set('d', 'url-d');
  trimLruCache(cache, 2, (val) => evicted.push(val));

  assert.deepEqual(evicted, ['url-a', 'url-b']);
  assert.deepEqual([...cache.keys()], ['c', 'd']);
});
