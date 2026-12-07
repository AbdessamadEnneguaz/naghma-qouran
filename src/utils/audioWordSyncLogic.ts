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
   * Stays flat during breath pauses/waqf stops so text tracking waits with the reciter.
   */
  cumulativeEnergy: Float32Array;
  source: 'pcm' | 'segments';
}

const ARABIC_DIACRITICS_FOR_WEIGHT = /[\u064E\u064F\u0650\u0651\u0652\u064B-\u064D\u0670]/g;

/**
 * Estimates relative acoustic vocal duration weight for each space-separated Arabic word
 * (accounts for consonant/vowel syllable length + Madd elongation + Shaddah + Waqf marks).
 */
export function computeWordPhoneticWeights(words: string[]): number[] {
  if (words.length === 0) return [];
  return words.map((word) => {
    const clean = stripTashkeel(word).replace(/[^\u0621-\u064A\u0671]/g, '');
    const baseLetters = Math.max(1, clean.length);
    const maddCount = (word.match(/[آٱاويىٰ]/g) || []).length;
    const shaddahCount = (word.match(/\u0651/g) || []).length;
    const harakatCount = (word.match(ARABIC_DIACRITICS_FOR_WEIGHT) || []).length;
    const hasWaqfSign = /[\u06D6-\u06DC]/.test(word) ? 1.4 : 0;
    // Short particles like "و" / "في" take shorter duration; long words + madd take longer
    return Math.max(
      1.2,
      baseLetters * 0.85 + maddCount * 0.65 + shaddahCount * 0.45 + harakatCount * 0.12 + hasWaqfSign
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
 * Detects exact vocal onset (skipping leading MP3 silence), exact vocal offset,
 * and zeros out mid-ayah breath pauses so the highlight waits while the reciter pauses.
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
  const voiceThreshold = noiseFloor + dynamicRange * 0.14;

  let firstVoiceFrame = 0;
  while (firstVoiceFrame < frameCount - 1 && rms[firstVoiceFrame] < voiceThreshold) {
    firstVoiceFrame++;
  }
  let lastVoiceFrame = frameCount - 1;
  while (lastVoiceFrame > firstVoiceFrame && rms[lastVoiceFrame] < voiceThreshold) {
    lastVoiceFrame--;
  }

  const durationMs = Math.round((pcmSamples.length / sampleRate) * 1000);
  const speechStartMs = firstVoiceFrame * frameMs;
  const speechEndMs = Math.min(durationMs, Math.max(speechStartMs + frameMs, (lastVoiceFrame + 1) * frameMs));

  const cumulative = new Float32Array(frameCount);
  let totalEnergy = 0;
  for (let f = 0; f < frameCount; f++) {
    // Only accumulate frames where vocal energy rises above noise floor -> pauses hold flat!
    const activeLevel = rms[f] > voiceThreshold ? Math.pow((rms[f] - noiseFloor) / dynamicRange, 0.72) : 0;
    const capped = Math.min(1.85, Math.max(0, activeLevel));
    totalEnergy += capped;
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
    source: 'pcm',
  };
}

/**
 * Parses Quran.com v4 timestamp `segments` arrays (`[wordPos, startMs, endMs]` or
 * 4-element `[wordPos, ?, startMs, endMs]`) relative to `verseStartMs` and clamps
 * into `[0, verseEndMs - verseStartMs]` or keeps absolute track ms cleanly.
 */
export function parseQuranComWordSegments(
  rawSegments: unknown,
  verseStartMs = 0,
  totalWordsHint?: number
): WordTimingSegment[] {
  if (!Array.isArray(rawSegments) || rawSegments.length === 0) return [];
  const parsed: WordTimingSegment[] = [];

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

    // Normalize onto 0-based word index and verse-local milliseconds if timestamps were chapter-absolute
    const localStart = startMs >= verseStartMs ? startMs - verseStartMs : startMs;
    const localEnd = endMs >= verseStartMs ? endMs - verseStartMs : endMs;
    const wordIndex = rawWordPos - 1;
    if (totalWordsHint !== undefined && wordIndex >= totalWordsHint) continue;

    parsed.push({
      wordIndex,
      startMs: Math.max(0, Math.round(localStart)),
      endMs: Math.max(Math.round(localStart) + 1, Math.round(localEnd)),
    });
  }

  parsed.sort((a, b) => a.startMs - b.startMs || a.wordIndex - b.wordIndex);
  return parsed;
}

/**
 * Resolves the exact 0-based active word index inside the displayed Ayah text
 * for a given playback time inside that Ayah (`elapsedInAyahMs`).
 *
 * Priority:
 * 1. Exact upstream word segments mapped cleanly across the actual audio window.
 * 2. Acoustic PCM vocal-energy curve (`SpeechEnvelopeProfile`) paired with phonetic word weights
 *    (pauses cleanly during silence/breath and speeds/slows with the reciter's voice).
 * 3. Deterministic phonetic-Madd word weight timing (trimmed for standard ~140ms lead-in/out).
 */
export function resolveActiveWordIndexForAyah(params: {
  verseText: string;
  elapsedInAyahMs: number;
  ayahDurationMs: number;
  wordSegments?: WordTimingSegment[] | null;
  speechEnvelope?: SpeechEnvelopeProfile | null;
}): number | null {
  const {verseText, elapsedInAyahMs, ayahDurationMs, wordSegments, speechEnvelope} = params;
  const words = tokenizeVerseWords(verseText);
  if (words.length === 0) return null;
  if (!Number.isFinite(elapsedInAyahMs) || elapsedInAyahMs < 0) return 0;

  // 1. Exact upstream word segments (if covering at least a meaningful portion of the ayah)
  if (wordSegments && wordSegments.length > 0) {
    const maxSegEnd = wordSegments[wordSegments.length - 1].endMs || ayahDurationMs;
    // Scale normalized segment time if actual audio duration differs slightly from segment span
    const scale =
      ayahDurationMs > 0 && maxSegEnd > 0 && Math.abs(ayahDurationMs - maxSegEnd) > 250
        ? maxSegEnd / ayahDurationMs
        : 1;
    const effectiveMs = elapsedInAyahMs * scale;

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
        // Holding during pause between words -> stay cleanly on the word just recited until next starts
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

  // 2. Real acoustic PCM speech envelope tracking
  if (speechEnvelope && speechEnvelope.cumulativeEnergy.length > 0) {
    if (elapsedInAyahMs <= speechEnvelope.speechStartMs) return 0;
    if (elapsedInAyahMs >= speechEnvelope.speechEndMs) return words.length - 1;

    const frameIdx = Math.min(
      speechEnvelope.cumulativeEnergy.length - 1,
      Math.max(0, Math.floor(elapsedInAyahMs / speechEnvelope.frameMs))
    );
    const progress = speechEnvelope.cumulativeEnergy[frameIdx];

    for (let i = 0; i < boundaries.length; i++) {
      if (progress <= boundaries[i]) return i;
    }
    return words.length - 1;
  }

  // 3. Phonetic + Madd weight deterministic timeline (with slight start/end silence margin)
  if (!Number.isFinite(ayahDurationMs) || ayahDurationMs <= 0) return 0;
  const leadPad = Math.min(220, ayahDurationMs * 0.05);
  const tailPad = Math.min(260, ayahDurationMs * 0.06);
  const activeSpan = Math.max(200, ayahDurationMs - leadPad - tailPad);
  const progress = Math.max(0, Math.min(1, (elapsedInAyahMs - leadPad) / activeSpan));

  for (let i = 0; i < boundaries.length; i++) {
    if (progress <= boundaries[i]) return i;
  }
  return words.length - 1;
}
