import type {QuranVerse} from '../types/quran';
import {stripLeadingBismillah, tokenizeVerseWords} from './quranLogic';
import {
  computeWordPhoneticWeights,
  parseQuranComWordSegments,
  type WordTimingSegment,
} from './audioWordSyncLogic';

export interface AyahTimingSegment {
  ayah: number;
  startMs: number;
  endMs: number;
  words?: WordTimingSegment[];
  sourceAudioUrl?: string;
}

export interface AcousticValley {
  midMs: number;
  ratio: number; // local silence depth ratio vs surrounding 2.4s mean (lower = deeper pause)
}

interface RawMp3QuranTimingRow {
  ayah?: number | string;
  start_time?: number | string;
  end_time?: number | string;
}

interface RawQuranComTimestampRow {
  verse_key?: string;
  ayah?: number | string;
  timestamp_from?: number | string;
  timestamp_to?: number | string;
  segments?: unknown;
}

function normalizeSegments(
  parsed: AyahTimingSegment[],
  sourceAudioUrl?: string
): AyahTimingSegment[] {
  if (parsed.length === 0) return [];
  parsed.sort((a, b) => a.ayah - b.ayah || a.startMs - b.startMs);

  const deduped: AyahTimingSegment[] = [];
  const seen = new Set<number>();
  for (const row of parsed) {
    if (seen.has(row.ayah)) continue;
    seen.add(row.ayah);
    deduped.push({...row});
  }

  for (let i = 0; i < deduped.length; i++) {
    const cur = deduped[i];
    const next = deduped[i + 1];
    if (next) {
      if (cur.endMs <= cur.startMs || cur.endMs > next.startMs) {
        cur.endMs = Math.max(cur.startMs, next.startMs);
      }
    } else if (cur.endMs <= cur.startMs) {
      cur.endMs = cur.startMs + 4000;
    }
    if (sourceAudioUrl && i === 0) {
      cur.sourceAudioUrl = sourceAudioUrl;
    }
  }

  return deduped;
}

/**
 * Validates that timing segments cover a Surah completely (all ayahs 1..totalAyahs),
 * stay strictly monotonic, and match reasonable positive boundaries.
 * Prevents half-complete or corrupted upstream tables from drifting on certain Surahs.
 */
export function validateSurahTimingSegments(
  segments: AyahTimingSegment[],
  expectedTotalAyahs?: number,
  options?: {riwayat?: 'hafs' | 'warsh'}
): boolean {
  if (!Array.isArray(segments) || segments.length === 0) return false;
  let prevStart = -1;
  for (let i = 0; i < segments.length; i++) {
    const seg = segments[i];
    if (!Number.isInteger(seg.ayah) || seg.ayah < 1) return false;
    if (!Number.isFinite(seg.startMs) || !Number.isFinite(seg.endMs)) return false;
    if (seg.startMs < 0 || seg.endMs <= seg.startMs) return false;
    if (seg.startMs < prevStart) return false;
    if (i > 0 && seg.ayah !== segments[i - 1].ayah + 1) return false;
    prevStart = seg.startMs;
  }

  if (expectedTotalAyahs && expectedTotalAyahs > 0) {
    if (segments[0].ayah !== 1) return false;
    const minRequired =
      options?.riwayat === 'warsh'
        ? Math.max(1, Math.floor(expectedTotalAyahs * 0.85))
        : expectedTotalAyahs;
    if (segments.length < minRequired) return false;
  }

  return true;
}

/**
 * Aligns/calibrates cached or API timing segments against actual loaded audio duration
 * when a mirror/file has a slight speed variance or truncated audio, WITHOUT stretching
 * valid segments into normal 0.5-5s trailing dead silence at the end of a Surah recording.
 */
export function calibrateTimingSegmentsToAudioDuration(
  segments: AyahTimingSegment[],
  actualAudioDurationMs: number
): {segments: AyahTimingSegment[]; mismatchTooLarge: boolean} {
  if (
    segments.length === 0 ||
    !Number.isFinite(actualAudioDurationMs) ||
    actualAudioDurationMs <= 0
  ) {
    return {segments, mismatchTooLarge: false};
  }

  const lastEndMs = segments[segments.length - 1].endMs;
  if (lastEndMs <= 0) return {segments, mismatchTooLarge: true};

  const signedDiffMs = actualAudioDurationMs - lastEndMs;
  const diffMs = Math.abs(signedDiffMs);
  const relDiff = diffMs / Math.max(actualAudioDurationMs, lastEndMs);

  // If timing already matches audio within 900ms or 1.5%, keep raw timestamps untouched
  if (diffMs <= 900 || relDiff <= 0.015) {
    return {segments, mismatchTooLarge: false};
  }

  // Huge discrepancy (> 20% and > 15s) -> mismatched audio vs timing edition
  if (relDiff > 0.2 && diffMs > 15000) {
    return {segments, mismatchTooLarge: true};
  }

  // Trailing silence pad at end of Surah MP3 (e.g. Qazabri +2.14s, Husary +2.22s, Luhaidan +3.8s):
  // valid timestamps end where vocal recitation ends — never stretch them into dead silence.
  if (signedDiffMs > 0 && signedDiffMs <= 5000) {
    return {segments, mismatchTooLarge: false};
  }

  // Smooth linear scale calibration keeping Ayah 1 start anchor intact if there is an intro Basmala
  const introOffsetMs = segments[0].startMs > 500 && segments[0].startMs < 15000 ? segments[0].startMs : 0;
  const segActiveSpan = Math.max(1000, lastEndMs - introOffsetMs);
  const actualActiveSpan = Math.max(1000, actualAudioDurationMs - introOffsetMs);
  const scale = actualActiveSpan / segActiveSpan;

  const calibrated = segments.map((seg) => {
    const mapTime = (t: number) =>
      t <= introOffsetMs
        ? Math.round(t)
        : Math.round(introOffsetMs + (t - introOffsetMs) * scale);
    const startMs = mapTime(seg.startMs);
    const endMs = Math.max(startMs + 1, mapTime(seg.endMs));
    return {
      ...seg,
      startMs,
      endMs,
      words: seg.words?.map((w) => ({
        ...w,
        startMs: Math.round(w.startMs * scale),
        endMs: Math.max(Math.round(w.startMs * scale) + 1, Math.round(w.endMs * scale)),
      })),
    };
  });

  return {segments: calibrated, mismatchTooLarge: false};
}

/**
 * Parses Quran.com v4 chapter_recitations JSON (`audio_file.timestamps[]`)
 * containing `verse_key`, `timestamp_from`, `timestamp_to`, and optional word `segments[]`.
 */
export function parseQuranComChapterTimestamps(raw: unknown): AyahTimingSegment[] {
  if (!raw || typeof raw !== 'object') return [];
  const record = raw as {
    audio_file?: {timestamps?: unknown; audio_url?: string};
    timestamps?: unknown;
  };
  const list = Array.isArray(raw)
    ? raw
    : Array.isArray(record.audio_file?.timestamps)
      ? record.audio_file!.timestamps
      : Array.isArray(record.timestamps)
        ? record.timestamps
        : null;

  if (!Array.isArray(list) || list.length === 0) return [];
  const sourceAudioUrl =
    typeof record.audio_file?.audio_url === 'string' ? record.audio_file.audio_url : undefined;

  const parsed: AyahTimingSegment[] = [];
  for (const item of list as RawQuranComTimestampRow[]) {
    let ayah = Number(item?.ayah);
    if (!Number.isInteger(ayah) && typeof item?.verse_key === 'string') {
      const parts = item.verse_key.split(':');
      if (parts.length === 2) {
        ayah = Number(parts[1]);
      }
    }
    const startMs = Number(item?.timestamp_from);
    const endMs = Number(item?.timestamp_to);
    if (!Number.isInteger(ayah) || ayah < 1) continue;
    if (!Number.isFinite(startMs) || startMs < 0) continue;
    const words = parseQuranComWordSegments(item?.segments, startMs);
    parsed.push({
      ayah,
      startMs,
      endMs: Number.isFinite(endMs) && endMs > startMs ? endMs : startMs,
      ...(words.length > 0 ? {words} : {}),
    });
  }

  return normalizeSegments(parsed, sourceAudioUrl);
}

/**
 * Parses and normalizes MP3Quran v3 ayat_timing JSON rows into clean,
 * monotonic millisecond intervals starting from Ayah 1.
 */
export function parseMp3QuranAyatTiming(raw: unknown): AyahTimingSegment[] {
  if (!Array.isArray(raw) || raw.length === 0) return [];

  const parsed: AyahTimingSegment[] = [];
  for (const item of raw as RawMp3QuranTimingRow[]) {
    const ayah = Number(item?.ayah);
    const startMs = Number(item?.start_time);
    const endMs = Number(item?.end_time);
    if (!Number.isInteger(ayah) || ayah < 1) continue;
    if (!Number.isFinite(startMs) || startMs < 0) continue;
    parsed.push({
      ayah,
      startMs,
      endMs: Number.isFinite(endMs) && endMs > startMs ? endMs : startMs,
    });
  }

  return normalizeSegments(parsed);
}

/**
 * Extracts real acoustic pause/waqf local minima from decoded PCM samples
 * without making character-length duration guesses.
 */
export function extractAcousticPauseValleys(
  pcmSamples: Float32Array,
  sampleRate: number,
  frameMs = 40
): AcousticValley[] {
  if (pcmSamples.length === 0 || !Number.isFinite(sampleRate) || sampleRate <= 0) {
    return [];
  }

  const hop = Math.max(1, Math.floor((sampleRate * frameMs) / 1000));
  const rms: number[] = [];
  for (let i = 0; i + hop <= pcmSamples.length; i += hop) {
    let sum = 0;
    for (let j = 0; j < hop; j++) {
      const s = pcmSamples[i + j];
      sum += s * s;
    }
    rms.push(Math.sqrt(sum / hop));
  }

  if (rms.length < 8) return [];

  const sorted = [...rms].sort((a, b) => a - b);
  const silenceFloor = sorted[Math.floor(sorted.length * 0.02)] ?? sorted[0] ?? 0;
  const p65 = sorted[Math.floor(sorted.length * 0.65)] ?? sorted[sorted.length - 1] ?? 0.05;
  const thresh = silenceFloor + Math.max(1e-5, p65 - silenceFloor) * 0.28;

  const valleys: AcousticValley[] = [];
  for (let k = 2; k < rms.length - 2; k++) {
    const wStart = Math.max(0, k - 25);
    const wEnd = Math.min(rms.length, k + 26);
    let mean = 0;
    for (let m = wStart; m < wEnd; m++) mean += rms[m];
    mean /= wEnd - wStart;

    const isLocalMin =
      rms[k] <= rms[k - 1] &&
      rms[k] <= rms[k + 1] &&
      rms[k] <= rms[k - 2] &&
      rms[k] <= rms[k + 2];

    const ratio = rms[k] / Math.max(mean, 1e-6);
    if (isLocalMin && ratio <= 0.55 && (rms[k] <= thresh || ratio <= 0.38)) {
      const midMs = k * frameMs;
      if (valleys.length === 0 || midMs - valleys[valleys.length - 1].midMs >= 750) {
        valleys.push({midMs, ratio});
      } else if (ratio < valleys[valleys.length - 1].ratio) {
        valleys[valleys.length - 1] = {midMs, ratio};
      }
    }
  }

  return valleys;
}

function estimateVerseAcousticWeights(
  ordered: QuranVerse[],
  surahId: number,
  skipOpeningBismillah: boolean
): number[] {
  return ordered.map((v, idx) => {
    const rawText =
      skipOpeningBismillah && idx === 0 && v.ayah === 1
        ? stripLeadingBismillah(v.text, surahId, v.ayah)
        : v.text;
    const words = tokenizeVerseWords(rawText);
    const wordWeights = computeWordPhoneticWeights(words);
    const wordSum = wordWeights.reduce((acc, w) => acc + w, 0);
    // Include inter-word breathing / waqf articulation baseline (~2.2 weight per verse)
    return Math.max(3, wordSum + 2.2);
  });
}

/**
 * Aligns `N` verses onto actual detected acoustic silence/waqf pause valleys via
 * Dynamic Programming. Trims dead trailing silence via `speechBounds`, supports opening
 * Isti'adha / Basmala lead-ins preserving Ayah 1 vocal start anchor, and never fabricates
 * proportional boundaries when acoustic valleys are absent.
 */
export function alignVersesToAcousticValleys(
  surahVerses: QuranVerse[],
  durationMs: number,
  surahId: number,
  valleys: AcousticValley[],
  speechBounds?: {speechStartMs?: number; speechEndMs?: number}
): AyahTimingSegment[] {
  if (
    surahVerses.length === 0 ||
    !Number.isFinite(durationMs) ||
    durationMs <= 0 ||
    valleys.length === 0
  ) {
    return [];
  }

  const ordered = [...surahVerses].sort((a, b) => a.ayah - b.ayah);
  const V = ordered.length;

  const effectiveEndMs =
    speechBounds?.speechEndMs &&
    Number.isFinite(speechBounds.speechEndMs) &&
    speechBounds.speechEndMs > 1000 &&
    speechBounds.speechEndMs < durationMs
      ? Math.min(durationMs, Math.round(speechBounds.speechEndMs + 220))
      : durationMs;

  // Filter interior valleys inside (400ms .. effectiveEndMs - 450ms)
  let candidates = valleys
    .filter((v) => v.midMs >= 400 && v.midMs <= effectiveEndMs - 450)
    .sort((a, b) => a.midMs - b.midMs);

  if (candidates.length === 0) return [];

  // Keep deepest pauses bounded so DP runs in < 10ms even on long Surahs
  const maxValleys = Math.max(260, V * 3);
  if (candidates.length > maxValleys) {
    candidates = [...candidates]
      .sort((a, b) => a.ratio - b.ratio)
      .slice(0, maxValleys)
      .sort((a, b) => a.midMs - b.midMs);
  }

  const initialAnchorMs =
    speechBounds?.speechStartMs &&
    Number.isFinite(speechBounds.speechStartMs) &&
    speechBounds.speechStartMs > 80 &&
    speechBounds.speechStartMs < 1200
      ? Math.round(speechBounds.speechStartMs)
      : 0;

  // Boundary time list B: [initialAnchorMs, ...valleyMidMs, effectiveEndMs]
  const B: Array<{ms: number; ratio: number}> = [
    {ms: initialAnchorMs, ratio: 0.25},
    ...candidates.map((c) => ({ms: c.midMs, ratio: c.ratio})),
    {ms: effectiveEndMs, ratio: 0.1},
  ];
  const M = B.length;

  // Need at least V distinct intervals if possible; otherwise cannot place acoustic boundaries without guessing
  if (M - 1 < V) {
    return [];
  }

  const weightsWithoutIntro = estimateVerseAcousticWeights(ordered, surahId, false);
  const totalWithoutIntro = weightsWithoutIntro.reduce((acc, w) => acc + w, 0) || 1;
  const fracsWithoutIntro = weightsWithoutIntro.map((w) => w / totalWithoutIntro);

  const weightsWithIntroSkipped = estimateVerseAcousticWeights(ordered, surahId, true);
  const totalWithIntroSkipped = weightsWithIntroSkipped.reduce((acc, w) => acc + w, 0) || 1;
  const fracsWithIntroSkipped = weightsWithIntroSkipped.map((w) => w / totalWithIntroSkipped);

  // Possible start boundaries: 0, plus early deep pause representing Isti'adha (Surah 1)
  // or Isti'adha/Basmala (Surah 2..114 except 9)
  const startIndices: number[] = [0];
  if (surahId === 1) {
    for (let idx = 1; idx < M - V; idx++) {
      if (B[idx].ms >= 1500 && B[idx].ms <= 7000 && B[idx].ratio <= 0.25) {
        startIndices.push(idx);
      }
    }
  } else if (surahId !== 9) {
    for (let idx = 1; idx < M - V; idx++) {
      if (B[idx].ms >= 1500 && B[idx].ms <= 11500 && B[idx].ratio <= 0.3) {
        startIndices.push(idx);
      }
    }
  }

  let bestCost = Number.POSITIVE_INFINITY;
  let bestBoundaries: number[] | null = null;

  for (const startIdx of startIndices) {
    const activeDur = effectiveEndMs - B[startIdx].ms;
    if (activeDur < V * 600) continue;
    const expectedFracs = startIdx > 0 ? fracsWithIntroSkipped : fracsWithoutIntro;

    const dp = Array.from({length: V + 1}, () =>
      new Float64Array(M).fill(Number.POSITIVE_INFINITY)
    );
    const parent = Array.from({length: V + 1}, () => new Int32Array(M).fill(-1));

    // Prefer skipping clean deep opening pause (Isti'adha / Basmala) when available
    const introBonus = startIdx > 0 ? -0.9 * (1 - Math.min(1, B[startIdx].ratio)) : 0;
    dp[0][startIdx] = introBonus;

    for (let v = 1; v <= V; v++) {
      const expMs = activeDur * expectedFracs[v - 1];
      const minPrev = startIdx + (v - 1);
      const maxEnd = v === V ? M - 1 : M - 1 - (V - v);
      const minEnd = v === V ? M - 1 : minPrev + 1;

      for (let j = minEnd; j <= maxEnd; j++) {
        const depth = Math.max(0, 1 - Math.min(1, B[j].ratio));
        const deepPauseBoost =
          B[j].ratio <= 0.2
            ? 0.75 * Math.pow(Math.max(0, 1 - B[j].ratio / 0.2), 0.65)
            : 0;
        const valleyReward = v === V ? 0 : -(1.35 * depth + deepPauseBoost);

        let localBest = Number.POSITIVE_INFINITY;
        let localPrev = -1;

        for (let i = minPrev; i < j; i++) {
          const prevCost = dp[v - 1][i];
          if (!Number.isFinite(prevCost)) continue;
          const segMs = B[j].ms - B[i].ms;
          if (segMs < 450) continue;

          const relDiff = (segMs - expMs) / Math.max(expMs, 800);
          const durPenalty = relDiff * relDiff;
          const total = prevCost + durPenalty + valleyReward;
          if (total < localBest) {
            localBest = total;
            localPrev = i;
          }
        }

        dp[v][j] = localBest;
        parent[v][j] = localPrev;
      }
    }

    const finalCost = dp[V][M - 1];
    if (finalCost < bestCost) {
      bestCost = finalCost;
      const indices: number[] = new Array(V + 1);
      let cur = M - 1;
      for (let v = V; v >= 0; v--) {
        indices[v] = cur;
        cur = parent[v][cur];
      }
      bestBoundaries = indices;
    }
  }

  if (!bestBoundaries) return [];

  const segments: AyahTimingSegment[] = [];
  for (let v = 0; v < V; v++) {
    const startMs = Math.round(B[bestBoundaries[v]].ms);
    const endMs = Math.round(B[bestBoundaries[v + 1]].ms);
    segments.push({
      ayah: ordered[v].ayah,
      startMs,
      endMs: Math.max(startMs + 1, endMs),
    });
  }

  return segments;
}

/**
 * Matches playback position (audio.currentTime * 1000) + manual syncOffsetSec
 * against sorted AyahTimingSegment intervals to return the exact active Ayah.
 */
export function findAyahAtTimeMs(
  timings: AyahTimingSegment[],
  currentTimeMs: number,
  syncOffsetSec = 0
): number | null {
  if (timings.length === 0 || !Number.isFinite(currentTimeMs)) return null;

  const effectiveMs = Math.max(0, currentTimeMs + syncOffsetSec * 1000);

  if (effectiveMs < timings[0].startMs) {
    return timings[0].ayah;
  }

  const last = timings[timings.length - 1];
  if (effectiveMs >= last.endMs) {
    return last.ayah;
  }

  let lo = 0;
  let hi = timings.length - 1;
  let candidate = timings[0].ayah;

  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    const seg = timings[mid];
    if (effectiveMs >= seg.startMs && effectiveMs < seg.endMs) {
      return seg.ayah;
    }
    if (effectiveMs >= seg.startMs) {
      candidate = seg.ayah;
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }

  return candidate;
}

export function findSegmentAtTimeMs(
  timings: AyahTimingSegment[],
  currentTimeMs: number,
  syncOffsetSec = 0
): AyahTimingSegment | null {
  if (timings.length === 0 || !Number.isFinite(currentTimeMs)) return null;
  const ayah = findAyahAtTimeMs(timings, currentTimeMs, syncOffsetSec);
  if (ayah === null) return null;
  return timings.find((t) => t.ayah === ayah) ?? null;
}

/**
 * Live-playback full-Surah Ayah matcher that prevents highlighting from jumping early
 * before speaker output latency or while the reciter finishes a closing Madd elongation.
 */
export function findAyahAtTimeWithTransitionGuard(params: {
  timings: AyahTimingSegment[];
  currentTimeMs: number;
  syncOffsetSec?: number;
  previousAyah?: number | null;
  outputLatencyMs?: number;
  boundaryHoldMs?: number;
}): number | null {
  const {
    timings,
    currentTimeMs,
    syncOffsetSec = 0,
    previousAyah = null,
    outputLatencyMs = 110,
    boundaryHoldMs = 180,
  } = params;
  if (timings.length === 0 || !Number.isFinite(currentTimeMs)) return null;

  const adjustedMs =
    currentTimeMs <= 40 ? currentTimeMs : Math.max(0, currentTimeMs - Math.max(0, outputLatencyMs));
  const candidate = findAyahAtTimeMs(timings, adjustedMs, syncOffsetSec);
  if (candidate === null) return null;

  if (previousAyah !== null && candidate === previousAyah + 1) {
    const prevSeg = timings.find((t) => t.ayah === previousAyah);
    const effectiveMs = Math.max(0, adjustedMs + syncOffsetSec * 1000);
    if (prevSeg && effectiveMs < prevSeg.endMs + Math.max(0, boundaryHoldMs)) {
      return previousAyah;
    }
  }
  return candidate;
}

export function getFallbackAyahReciterId(riwayat: 'hafs' | 'warsh'): string {
  return riwayat === 'warsh' ? 'warsh_abdulbasit' : 'hafs_alafasy';
}

export function shouldFallbackToAyahDeck(params: {
  reciterMode: 'ayah' | 'surah';
  timingResolved: boolean;
  hasSegments: boolean;
  hasOfflineChapter: boolean;
}): boolean {
  if (params.reciterMode !== 'surah') return false;
  if (params.hasOfflineChapter) return false;
  if (!params.timingResolved) return false;
  return !params.hasSegments;
}
