import {stripTashkeel, tokenizeVerseWords} from './quranLogic';

export interface WordTimingSegment {
  wordIndex: number; // 0-based index matching tokenizeVerseWords
  startMs: number;
  endMs: number;
}

export interface SpeechEnvelopeProfile {
  durationMs: number;
  frameMs: number;
  speechStartMs: number;
  speechEndMs: number;
  /**
   * Normalized cumulative vocal energy [0..1] per frame.
   * Stays flat during breath pauses/waqf stops and resists racing ahead during sustained Madd.
   */
  cumulativeEnergy: Float32Array;
  /**
   * Normalized instantaneous RMS envelope [0..1] per frame so playback can detect
   * whether the reciter is still phonating near word/verse boundaries.
   */
  frameLevels?: Float32Array;
  source: 'pcm' | 'segments';
}

/**
 * Default browser/WebView speaker output buffer latency compensation (~110ms)
 * so text highlighting stays synchronized with what the listener hears, not ahead of it.
 */
export const AUDIO_OUTPUT_LATENCY_MS = 110;

const ARABIC_DIACRITICS_FOR_WEIGHT = /[\u064E\u064F\u0650\u0651\u0652\u064B-\u064D\u0670]/g;

/**
 * Estimates relative acoustic vocal duration weight for each space-separated Arabic word.
 * Accounts for consonant/vowel syllable length, heavy 4-6 harakat Maddah (\u0653),
 * Madd vowels, Shaddah, Waqf signs, and final-ayah Madd Arid lis-Sukun elongation.
 */
export function computeWordPhoneticWeights(words: string[]): number[] {
  if (words.length === 0) return [];
  return words.map((word, idx) => {
    const clean = stripTashkeel(word).replace(/[^\u0621-\u064A\u0671]/g, '');
    const baseLetters = Math.max(1, clean.length);
    const heavyMaddCount = (word.match(/\u0653/g) || []).length; // 4-6 beat Maddah sign (ٓ)
    const maddCount = (word.match(/[آٱاويىٰ]/g) || []).length;
    const shaddahCount = (word.match(/\u0651/g) || []).length;
    const harakatCount = (word.match(ARABIC_DIACRITICS_FOR_WEIGHT) || []).length;
    const hasWaqfSign = /[\u06D6-\u06DC]/.test(word) ? 1.5 : 0;

    // Last word of an Ayah is typically stretched with Madd Arid lis-Sukun (2-6 beats)
    const isLastWord = words.length > 1 && idx === words.length - 1;
    const finalWaqfStretch = isLastWord
      ? maddCount > 0 || heavyMaddCount > 0
        ? 1.85
        : 0.9
      : 0;

    return Math.max(
      1.2,
      baseLetters * 0.85 +
        heavyMaddCount * 2.6 +
        maddCount * 0.75 +
        shaddahCount * 0.55 +
        harakatCount * 0.12 +
        hasWaqfSign +
        finalWaqfStretch
    );
  });
}

export function computeWordCumulativeBoundaries(weights: number[]): number[] {
  if (weights.length === 0) return [];
  const total = weights.reduce((acc, w) => acc + Math.max(0.1, w), 0) || 1;
  const boundaries: number[] = new Array(weights.length);
  let acc = 0;
  for (let i = 0; i < weights.length; i++) {
    acc += Math.max(0.1, weights[i]);
    boundaries[i] = acc / total;
  }
  boundaries[boundaries.length - 1] = 1;
  return boundaries;
}

/**
 * Extracts a real vocal speech energy curve from decoded Ayah PCM audio.
 * Detects exact vocal onset (skipping leading MP3 silence), exact vocal offset
 * (preserving quiet closing consonants while trimming dead trailing silence),
 * holds flat across breath pauses, and blends syllable onset flux so sustained Madd holds don't drift early.
 */
export function buildSpeechEnvelopeFromPcm(
  pcmSamples: Float32Array,
  sampleRate: number,
  frameMs = 30
): SpeechEnvelopeProfile | null {
  if (pcmSamples.length === 0 || !Number.isFinite(sampleRate) || sampleRate <= 0) {
    return null;
  }

  const hop = Math.max(1, Math.floor((sampleRate * frameMs) / 1000));
  const frameCount = Math.floor(pcmSamples.length / hop);
  if (frameCount < 4) return null;

  const rms = new Float32Array(frameCount);
  for (let f = 0; f < frameCount; f++) {
    let sum = 0;
    const base = f * hop;
    for (let j = 0; j < hop; j++) {
      const s = pcmSamples[base + j];
      sum += s * s;
    }
    rms[f] = Math.sqrt(sum / hop);
  }

  const sorted = Array.from(rms).sort((a, b) => a - b);
  const noiseFloor = sorted[Math.floor(sorted.length * 0.08)] || 0;
  const voiceRef = sorted[Math.floor(sorted.length * 0.78)] || 0.05;
  const dynamicRange = Math.max(0.005, voiceRef - noiseFloor);
  const onsetThreshold = noiseFloor + dynamicRange * 0.14;
  // Use a softer tail threshold so whispered final consonants (تْ / هْ / سْ) are never clipped
  const tailThreshold = noiseFloor + dynamicRange * 0.08;

  let firstVoiceFrame = 0;
  while (firstVoiceFrame < frameCount - 1 && rms[firstVoiceFrame] < onsetThreshold) {
    firstVoiceFrame++;
  }
  let lastVoiceFrame = frameCount - 1;
  while (lastVoiceFrame > firstVoiceFrame && rms[lastVoiceFrame] < tailThreshold) {
    lastVoiceFrame--;
  }

  const durationMs = Math.round((pcmSamples.length / sampleRate) * 1000);
  const speechStartMs = firstVoiceFrame * frameMs;
  const speechEndMs = Math.min(
    durationMs,
    Math.max(speechStartMs + frameMs, (lastVoiceFrame + 1) * frameMs)
  );

  const cumulative = new Float32Array(frameCount);
  const frameLevels = new Float32Array(frameCount);
  let totalEnergy = 0;
  let prevRel = 0;

  for (let f = 0; f < frameCount; f++) {
    const rel = Math.max(0, (rms[f] - noiseFloor) / dynamicRange);
    frameLevels[f] = Math.min(1, rel);

    if (rms[f] > onsetThreshold) {
      const baseLevel = Math.pow(rel, 0.72);
      // Positive envelope flux highlights fresh consonant/syllable onsets;
      // steady sustained Madd holds get softly damped so highlight doesn't race ahead mid-vowel.
      const positiveFlux = Math.max(0, rel - prevRel);
      const isSteadyHold = positiveFlux < 0.04 && prevRel > 0.35 && rel > 0.35;
      const damp = isSteadyHold ? 0.82 : 1;
      const contribution = Math.min(1.85, baseLevel * damp + positiveFlux * 0.4);
      totalEnergy += contribution;
    }
    prevRel = rel;
    cumulative[f] = totalEnergy;
  }

  if (totalEnergy <= 1e-6) {
    return null;
  }

  for (let f = 0; f < frameCount; f++) {
    cumulative[f] /= totalEnergy;
  }
  cumulative[frameCount - 1] = 1;

  return {
    durationMs,
    frameMs,
    speechStartMs,
    speechEndMs,
    cumulativeEnergy: cumulative,
    frameLevels,
    source: 'pcm',
  };
}

/**
 * Extracts a vocal speech energy profile for a single `[startMs .. endMs]` Ayah slice
 * inside a full-Surah PCM buffer so Surah-mode reciters get the same acoustic word tracking
 * and anti-Madd resistance as Ayah-by-Ayah reciters.
 */
export function buildSpeechEnvelopeForSlice(
  pcmSamples: Float32Array,
  sampleRate: number,
  startMs: number,
  endMs: number,
  frameMs = 30
): SpeechEnvelopeProfile | null {
  if (pcmSamples.length === 0 || !Number.isFinite(sampleRate) || sampleRate <= 0) {
    return null;
  }
  const sIdx = Math.max(0, Math.floor((startMs * sampleRate) / 1000));
  const eIdx = Math.min(pcmSamples.length, Math.ceil((endMs * sampleRate) / 1000));
  if (eIdx - sIdx < Math.floor((sampleRate * 120) / 1000)) return null;
  return buildSpeechEnvelopeFromPcm(pcmSamples.subarray(sIdx, eIdx), sampleRate, frameMs);
}

/**
 * Checks whether the reciter's voice is still actively phonating near the end of an Ayah
 * so transition handoff never cuts off a stretched closing Madd.
 */
export function isVoiceActivelySustained(
  profile: SpeechEnvelopeProfile | null | undefined,
  elapsedMs: number
): boolean {
  if (!profile) return false;
  if (elapsedMs < profile.speechEndMs - 40) {
    if (!profile.frameLevels || profile.frameLevels.length === 0) return true;
    const f = Math.min(
      profile.frameLevels.length - 1,
      Math.max(0, Math.floor(elapsedMs / profile.frameMs))
    );
    return profile.frameLevels[f] > 0.14;
  }
  return false;
}

/**
 * Parses Quran.com v4 timestamp `segments` arrays (`[wordPos, startMs, endMs]` or
 * 4-element `[wordPos, ?, startMs, endMs]`) relative to `verseStartMs`.
 */
export function parseQuranComWordSegments(
  rawSegments: unknown,
  verseStartMs = 0,
  totalWordsHint?: number
): WordTimingSegment[] {
  if (!Array.isArray(rawSegments) || rawSegments.length === 0) return [];

  const tuples: Array<{wordPos: number; startMs: number; endMs: number}> = [];
  let maxRawEnd = 0;

  for (const tuple of rawSegments) {
    if (!Array.isArray(tuple) || tuple.length < 3) continue;
    let rawWordPos: number;
    let startMs: number;
    let endMs: number;

    if (tuple.length >= 4) {
      rawWordPos = Number(tuple[0]);
      startMs = Number(tuple[2]);
      endMs = Number(tuple[3]);
    } else {
      rawWordPos = Number(tuple[0]);
      startMs = Number(tuple[1]);
      endMs = Number(tuple[2]);
    }

    if (!Number.isInteger(rawWordPos) || rawWordPos < 1) continue;
    if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || endMs < startMs) continue;

    if (endMs > maxRawEnd) maxRawEnd = endMs;
    tuples.push({wordPos: rawWordPos, startMs, endMs});
  }

  if (tuples.length === 0) return [];

  // Quran.com chapter segments normally use chapter-global millisecond timestamps;
  // word 1 can start slightly before `timestamp_from` (e.g. Alafasy 1:2: 6025 vs 6090).
  const isChapterGlobalFrame = verseStartMs > 0 && maxRawEnd >= verseStartMs - 1500;
  const parsed: WordTimingSegment[] = [];

  for (const item of tuples) {
    const wordIndex = item.wordPos - 1;
    if (totalWordsHint !== undefined && wordIndex >= totalWordsHint) continue;

    const localStart = isChapterGlobalFrame
      ? Math.max(0, item.startMs - verseStartMs)
      : item.startMs;
    const localEnd = isChapterGlobalFrame
      ? Math.max(localStart + 1, item.endMs - verseStartMs)
      : item.endMs;

    parsed.push({
      wordIndex,
      startMs: Math.round(localStart),
      endMs: Math.max(Math.round(localStart) + 1, Math.round(localEnd)),
    });
  }

  parsed.sort((a, b) => a.startMs - b.startMs || a.wordIndex - b.wordIndex);
  return parsed;
}

/**
 * Resolves the exact 0-based active word index inside the displayed Ayah text
 * for a given playback time (`elapsedInAyahMs`), compensating for audio output latency
 * so highlights track the reciter's heard voice cleanly without jumping ahead during Madd.
 */
export function resolveActiveWordIndexForAyah(params: {
  verseText: string;
  elapsedInAyahMs: number;
  ayahDurationMs: number;
  wordSegments?: WordTimingSegment[] | null;
  speechEnvelope?: SpeechEnvelopeProfile | null;
  outputLatencyMs?: number;
}): number | null {
  const {
    verseText,
    elapsedInAyahMs,
    ayahDurationMs,
    wordSegments,
    speechEnvelope,
    outputLatencyMs,
  } = params;
  const words = tokenizeVerseWords(verseText);
  if (words.length === 0) return null;
  if (!Number.isFinite(elapsedInAyahMs) || elapsedInAyahMs < 0) return 0;

  const latencyCompMs =
    outputLatencyMs !== undefined
      ? Math.max(0, outputLatencyMs)
      : ayahDurationMs >= 900
        ? AUDIO_OUTPUT_LATENCY_MS
        : 0;
  const heardElapsedMs = Math.max(0, elapsedInAyahMs - latencyCompMs);

  // 1. Exact upstream word segments
  if (wordSegments && wordSegments.length > 0) {
    const maxSegEnd = wordSegments[wordSegments.length - 1].endMs || ayahDurationMs;
    const scale =
      ayahDurationMs > 0 && maxSegEnd > 0 && Math.abs(ayahDurationMs - maxSegEnd) > 250
        ? maxSegEnd / ayahDurationMs
        : 1;
    const effectiveMs = heardElapsedMs * scale;

    if (effectiveMs <= wordSegments[0].startMs) {
      return Math.min(words.length - 1, Math.max(0, wordSegments[0].wordIndex));
    }

    for (let i = 0; i < wordSegments.length; i++) {
      const seg = wordSegments[i];
      if (effectiveMs >= seg.startMs && effectiveMs <= seg.endMs) {
        return Math.min(words.length - 1, Math.max(0, seg.wordIndex));
      }
      const next = wordSegments[i + 1];
      if (next && effectiveMs > seg.endMs && effectiveMs < next.startMs) {
        return Math.min(words.length - 1, Math.max(0, seg.wordIndex));
      }
    }

    return Math.min(
      words.length - 1,
      Math.max(0, wordSegments[wordSegments.length - 1].wordIndex)
    );
  }

  const weights = computeWordPhoneticWeights(words);
  const boundaries = computeWordCumulativeBoundaries(weights);

  // 2. Real acoustic PCM speech envelope tracking with anti-Madd plateau resistance
  if (speechEnvelope && speechEnvelope.cumulativeEnergy.length > 0) {
    if (heardElapsedMs <= speechEnvelope.speechStartMs) return 0;
    if (heardElapsedMs >= speechEnvelope.speechEndMs) return words.length - 1;

    const frameIdx = Math.min(
      speechEnvelope.cumulativeEnergy.length - 1,
      Math.max(0, Math.floor(heardElapsedMs / speechEnvelope.frameMs))
    );
    const progress = speechEnvelope.cumulativeEnergy[frameIdx];

    for (let i = 0; i < boundaries.length; i++) {
      if (progress <= boundaries[i]) return i;
    }
    return words.length - 1;
  }

  // 3. Phonetic + Madd weight deterministic timeline (trimmed generously for opening pause & ending waqf holds)
  if (!Number.isFinite(ayahDurationMs) || ayahDurationMs <= 0) return 0;
  const leadPad = Math.min(380, ayahDurationMs * 0.07);
  const tailPad = Math.min(680, ayahDurationMs * 0.14);
  const activeSpan = Math.max(200, ayahDurationMs - leadPad - tailPad);
  const progress = Math.max(0, Math.min(1, (heardElapsedMs - leadPad) / activeSpan));

  for (let i = 0; i < boundaries.length; i++) {
    if (progress <= boundaries[i]) return i;
  }
  return words.length - 1;
}
