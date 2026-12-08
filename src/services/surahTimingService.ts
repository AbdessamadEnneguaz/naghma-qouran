import type {QuranVerse, Reciter} from '../types/quran';
import {getAyahAudioCandidates, getSurahAyahCount} from '../utils/quranLogic';
import {
  buildSpeechEnvelopeForSlice,
  buildSpeechEnvelopeFromPcm,
  type SpeechEnvelopeProfile,
  type WordTimingSegment,
} from '../utils/audioWordSyncLogic';
import {
  alignVersesToAcousticValleys,
  calibrateTimingSegmentsToAudioDuration,
  extractAcousticPauseValleys,
  parseMp3QuranAyatTiming,
  parseQuranComChapterTimestamps,
  validateSurahTimingSegments,
  type AyahTimingSegment,
} from '../utils/surahTimingLogic';
import {getCachedAudioBlob, getCachedQuranAsset, setCachedQuranAsset} from './indexedDbVault';
import {loadSurahVerses} from './quranLoader';

const LS_TIMING_PREFIX = 'naghma_timing_v5:';
const MAX_ACOUSTIC_DECODE_BYTES = 36 * 1024 * 1024;
const API_TIMEOUT_MS = 5500;
const ACOUSTIC_FETCH_TIMEOUT_MS = 30000;
const memoryCache = new Map<string, AyahTimingSegment[] | null>();
const inFlightRequests = new Map<string, Promise<AyahTimingSegment[] | null>>();
const resolvedEmptySet = new Set<string>();

const quranComWordMapCache = new Map<string, Map<number, WordTimingSegment[]>>();
const quranComWordInFlight = new Map<string, Promise<Map<number, WordTimingSegment[]> | null>>();

const ayahEnvelopeCache = new Map<string, SpeechEnvelopeProfile>();

function storeAyahEnvelopeInCache(key: string, profile: SpeechEnvelopeProfile): void {
  if (ayahEnvelopeCache.size > 180) {
    const oldest = ayahEnvelopeCache.keys().next().value;
    if (oldest) ayahEnvelopeCache.delete(oldest);
  }
  ayahEnvelopeCache.set(key, profile);
}

function getCacheKey(reciterId: string, surah: number): string {
  return `timing_v5:${reciterId}:${surah}`;
}

function createTimeoutSignal(ms: number): AbortSignal | undefined {
  if (typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function') {
    return AbortSignal.timeout(ms);
  }
  if (typeof AbortController !== 'undefined') {
    const controller = new AbortController();
    setTimeout(() => controller.abort(), ms);
    return controller.signal;
  }
  return undefined;
}

function readFromLocalStorage(
  key: string,
  expectedAyahs: number,
  riwayat?: 'hafs' | 'warsh'
): AyahTimingSegment[] | null {
  try {
    const raw = localStorage.getItem(`${LS_TIMING_PREFIX}${key}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AyahTimingSegment[];
    return validateSurahTimingSegments(parsed, expectedAyahs, {riwayat}) ? parsed : null;
  } catch {
    return null;
  }
}

function writeToLocalStorage(key: string, segments: AyahTimingSegment[]): void {
  try {
    localStorage.setItem(`${LS_TIMING_PREFIX}${key}`, JSON.stringify(segments));
  } catch {
    // Ignore localStorage quota limits; IndexedDB holds full permanent cache
  }
}

export function getCachedSurahTimingSync(
  reciterId: string,
  surah: number,
  riwayat?: 'hafs' | 'warsh'
): AyahTimingSegment[] | null {
  const key = getCacheKey(reciterId, surah);
  if (memoryCache.has(key)) {
    return memoryCache.get(key) ?? null;
  }
  const expectedAyahs = getSurahAyahCount(surah);
  const lsCached = readFromLocalStorage(key, expectedAyahs, riwayat);
  if (lsCached) {
    memoryCache.set(key, lsCached);
    return lsCached;
  }
  return null;
}

export function updateCachedSurahTimingDuration(
  reciterId: string,
  surah: number,
  actualDurationMs: number,
  riwayat?: 'hafs' | 'warsh'
): {segments: AyahTimingSegment[] | null; mismatchTooLarge: boolean} {
  const current = getCachedSurahTimingSync(reciterId, surah, riwayat);
  if (!current || current.length === 0) {
    return {segments: null, mismatchTooLarge: false};
  }
  const calibrated = calibrateTimingSegmentsToAudioDuration(current, actualDurationMs);
  if (calibrated.mismatchTooLarge) {
    return {segments: current, mismatchTooLarge: true};
  }
  if (calibrated.segments !== current) {
    const key = getCacheKey(reciterId, surah);
    memoryCache.set(key, calibrated.segments);
    writeToLocalStorage(key, calibrated.segments);
    void setCachedQuranAsset(key, calibrated.segments);
  }
  return {segments: calibrated.segments, mismatchTooLarge: false};
}

export function isSurahTimingUnavailable(reciterId: string, surah: number): boolean {
  return resolvedEmptySet.has(getCacheKey(reciterId, surah));
}

async function fetchQuranComTimings(
  quranComReciterId: number,
  surah: number,
  expectedAyahs: number
): Promise<AyahTimingSegment[] | null> {
  try {
    const url = `https://api.quran.com/api/v4/chapter_recitations/${quranComReciterId}/${surah}?segments=true`;
    const res = await fetch(url, {signal: createTimeoutSignal(API_TIMEOUT_MS)});
    if (!res.ok) return null;
    const data: unknown = await res.json();
    const segments = parseQuranComChapterTimestamps(data);
    return validateSurahTimingSegments(segments, expectedAyahs) ? segments : null;
  } catch {
    return null;
  }
}

async function fetchMp3QuranTimings(
  mp3quranReadId: number,
  surah: number,
  expectedAyahs: number,
  riwayat?: 'hafs' | 'warsh'
): Promise<AyahTimingSegment[] | null> {
  try {
    const url = `https://www.mp3quran.net/api/v3/ayat_timing?surah=${surah}&read=${mp3quranReadId}`;
    const res = await fetch(url, {signal: createTimeoutSignal(API_TIMEOUT_MS)});
    if (!res.ok) return null;
    const data: unknown = await res.json();
    const segments = parseMp3QuranAyatTiming(data);
    return validateSurahTimingSegments(segments, expectedAyahs, {riwayat}) ? segments : null;
  } catch {
    return null;
  }
}

/**
 * Fetches & caches Quran.com word-by-word segments per Ayah for compatible reciters
 * (works even in `ayah` EveryAyah mode so word highlighting matches the exact recitation).
 */
export function getCachedAyahWordSegmentsSync(
  reciter: Reciter,
  surah: number,
  ayah: number
): WordTimingSegment[] | null {
  if (!reciter.quranComReciterId) return null;
  const map = quranComWordMapCache.get(`${reciter.quranComReciterId}:${surah}`);
  return map?.get(ayah) ?? null;
}

export async function prefetchSurahWordSegments(
  reciter: Reciter,
  surah: number
): Promise<Map<number, WordTimingSegment[]> | null> {
  if (!reciter.quranComReciterId || surah < 1 || surah > 114) return null;
  const key = `${reciter.quranComReciterId}:${surah}`;
  const cached = quranComWordMapCache.get(key);
  if (cached) return cached;

  const existing = quranComWordInFlight.get(key);
  if (existing) return existing;

  const req = (async () => {
    try {
      const storageKey = `word_segs_v2:${key}`;
      const idbStored = await getCachedQuranAsset<Array<[number, WordTimingSegment[]]>>(storageKey);
      if (Array.isArray(idbStored) && idbStored.length > 0) {
        const restored = new Map<number, WordTimingSegment[]>(idbStored);
        quranComWordMapCache.set(key, restored);
        return restored;
      }

      const expected = getSurahAyahCount(surah);
      const segments = await fetchQuranComTimings(reciter.quranComReciterId!, surah, expected);
      if (!segments || segments.length === 0) return null;

      const map = new Map<number, WordTimingSegment[]>();
      for (const seg of segments) {
        if (seg.words && seg.words.length > 0) {
          map.set(seg.ayah, seg.words);
        }
      }
      if (map.size === 0) return null;
      quranComWordMapCache.set(key, map);
      void setCachedQuranAsset(storageKey, Array.from(map.entries()));
      return map;
    } catch {
      return null;
    } finally {
      quranComWordInFlight.delete(key);
    }
  })();

  quranComWordInFlight.set(key, req);
  return req;
}

export function getCachedAyahSpeechEnvelopeSync(
  reciterId: string,
  surah: number,
  ayah: number
): SpeechEnvelopeProfile | null {
  return ayahEnvelopeCache.get(`${reciterId}:${surah}:${ayah}`) ?? null;
}

/**
 * Decodes a single fetched Ayah audio blob/buffer into a vocal speech-energy profile
 * (`speechStartMs`, `speechEndMs`, and silence-paused `cumulativeEnergy`) in < 3ms.
 */
export async function analyzeAyahSpeechEnvelope(
  reciterId: string,
  surah: number,
  ayah: number,
  blobOrUrl: Blob | string
): Promise<SpeechEnvelopeProfile | null> {
  const key = `${reciterId}:${surah}:${ayah}`;
  const existing = ayahEnvelopeCache.get(key);
  if (existing) return existing;
  if (typeof window === 'undefined') return null;

  const AudioCtx =
    window.AudioContext ||
    (window as Window & {webkitAudioContext?: typeof AudioContext}).webkitAudioContext;
  if (!AudioCtx) return null;

  let arrayBuffer: ArrayBuffer | null = null;
  try {
    if (blobOrUrl instanceof Blob) {
      if (blobOrUrl.size < 512 || blobOrUrl.size > 4 * 1024 * 1024) return null;
      arrayBuffer = await blobOrUrl.arrayBuffer();
    } else if (blobOrUrl.startsWith('blob:')) {
      const res = await fetch(blobOrUrl);
      if (!res.ok) return null;
      arrayBuffer = await res.arrayBuffer();
    } else {
      return null;
    }
  } catch {
    return null;
  }

  if (!arrayBuffer || arrayBuffer.byteLength === 0) return null;

  const ctx = new AudioCtx();
  try {
    const decoded = await ctx.decodeAudioData(arrayBuffer.slice(0));
    const pcm = decoded.getChannelData(0);
    const profile = buildSpeechEnvelopeFromPcm(pcm, decoded.sampleRate, 30);
    if (profile) {
      storeAyahEnvelopeInCache(key, profile);
    }
    return profile;
  } catch {
    return null;
  } finally {
    void ctx.close().catch(() => {});
  }
}

async function analyzeSurahAcousticTimings(
  reciter: Reciter,
  surah: number,
  passedVerses: QuranVerse[]
): Promise<AyahTimingSegment[] | null> {
  if (typeof window === 'undefined') return null;

  const expectedAyahs = getSurahAyahCount(surah);
  let surahVerses = passedVerses.filter((v) => v.surah === surah);
  if (surahVerses.length < expectedAyahs) {
    surahVerses = await loadSurahVerses(surah);
  }
  if (surahVerses.length === 0) return null;

  const AudioCtx =
    window.AudioContext ||
    (window as Window & {webkitAudioContext?: typeof AudioContext}).webkitAudioContext;
  if (!AudioCtx) return null;

  let arrayBuffer: ArrayBuffer | null = null;

  const cachedBlob = await getCachedAudioBlob(reciter, surah);
  if (cachedBlob && cachedBlob.size > 0 && cachedBlob.size <= MAX_ACOUSTIC_DECODE_BYTES) {
    arrayBuffer = await cachedBlob.arrayBuffer();
  } else {
    const candidates = getAyahAudioCandidates(reciter, surah, 1);
    for (const url of candidates) {
      try {
        const res = await fetch(url, {
          mode: 'cors',
          signal: createTimeoutSignal(ACOUSTIC_FETCH_TIMEOUT_MS),
        });
        if (!res.ok) continue;
        const contentLen = Number(res.headers.get('content-length') || '0');
        if (contentLen > MAX_ACOUSTIC_DECODE_BYTES) {
          continue;
        }
        const buf = await res.arrayBuffer();
        if (buf.byteLength > 0 && buf.byteLength <= MAX_ACOUSTIC_DECODE_BYTES) {
          arrayBuffer = buf;
          break;
        }
      } catch {
        // Try next CORS mirror
      }
    }
  }

  if (!arrayBuffer) return null;

  const ctx = new AudioCtx();
  try {
    const decoded = await ctx.decodeAudioData(arrayBuffer.slice(0));
    const pcm = decoded.getChannelData(0);
    const durationMs = Math.round(decoded.duration * 1000);
    const chapterEnv = buildSpeechEnvelopeFromPcm(pcm, decoded.sampleRate, 40);
    const valleys = extractAcousticPauseValleys(pcm, decoded.sampleRate);
    const segments = alignVersesToAcousticValleys(
      surahVerses,
      durationMs,
      surah,
      valleys,
      chapterEnv
        ? {speechStartMs: chapterEnv.speechStartMs, speechEndMs: chapterEnv.speechEndMs}
        : undefined
    );
    if (!validateSurahTimingSegments(segments, expectedAyahs)) return null;

    // Populate per-ayah PCM vocal envelopes immediately so Surah-mode reciters get
    // real speech-energy word tracking with anti-Madd plateau resistance
    for (const seg of segments) {
      const env = buildSpeechEnvelopeForSlice(pcm, decoded.sampleRate, seg.startMs, seg.endMs, 30);
      if (env) {
        storeAyahEnvelopeInCache(`${reciter.id}:${surah}:${seg.ayah}`, env);
      }
    }
    return segments;
  } catch {
    return null;
  } finally {
    void ctx.close().catch(() => {});
  }
}

/**
 * Resolves exact verse timestamps for a full-Surah reciter with strict source-matching:
 * 1. Permanent cache lookup (Memory -> localStorage -> IndexedDB), strictly validated against total Ayahs
 * 2. Source-matched lookup: MP3Quran API first for MP3Quran audio; Quran.com v4 only if missing/primary
 * 3. Full-Surah acoustic DP pause-valley alignment up to 36 MB + per-ayah PCM vocal envelopes
 */
export async function getSurahAyatTiming(
  reciter: Reciter,
  surah: number,
  surahVerses: QuranVerse[] = []
): Promise<AyahTimingSegment[] | null> {
  if (surah < 1 || surah > 114) {
    return null;
  }

  const expectedAyahs = getSurahAyahCount(surah);
  const key = getCacheKey(reciter.id, surah);
  if (memoryCache.has(key)) {
    return memoryCache.get(key) ?? null;
  }
  if (resolvedEmptySet.has(key)) {
    return null;
  }

  const lsCached = readFromLocalStorage(key, expectedAyahs, reciter.riwayat);
  if (lsCached) {
    memoryCache.set(key, lsCached);
    return lsCached;
  }

  const existingReq = inFlightRequests.get(key);
  if (existingReq) return existingReq;

  const reqPromise = (async (): Promise<AyahTimingSegment[] | null> => {
    try {
      const idbCached = await getCachedQuranAsset<AyahTimingSegment[]>(key);
      if (
        Array.isArray(idbCached) &&
        validateSurahTimingSegments(idbCached, expectedAyahs, {riwayat: reciter.riwayat})
      ) {
        memoryCache.set(key, idbCached);
        writeToLocalStorage(key, idbCached);
        return idbCached;
      }

      let segments: AyahTimingSegment[] | null = null;
      const isMp3QuranPrimary = reciter.baseUrl.includes('mp3quran.net');

      if (isMp3QuranPrimary && reciter.mp3quranReadId) {
        // Strictly check MP3Quran timing first so we never pair a Quran.com recording's timestamps
        // onto an incompatible MP3Quran recording!
        segments = await fetchMp3QuranTimings(
          reciter.mp3quranReadId,
          surah,
          expectedAyahs,
          reciter.riwayat
        );
        if (!segments && reciter.quranComReciterId) {
          segments = await fetchQuranComTimings(reciter.quranComReciterId, surah, expectedAyahs);
        }
      } else {
        if (reciter.quranComReciterId) {
          segments = await fetchQuranComTimings(reciter.quranComReciterId, surah, expectedAyahs);
        }
        if (!segments && reciter.mp3quranReadId) {
          segments = await fetchMp3QuranTimings(
            reciter.mp3quranReadId,
            surah,
            expectedAyahs,
            reciter.riwayat
          );
        }
      }

      if (!segments) {
        segments = await analyzeSurahAcousticTimings(reciter, surah, surahVerses);
      }

      if (
        !segments ||
        !validateSurahTimingSegments(segments, expectedAyahs, {riwayat: reciter.riwayat})
      ) {
        resolvedEmptySet.add(key);
        memoryCache.set(key, null);
        return null;
      }

      resolvedEmptySet.delete(key);
      memoryCache.set(key, segments);
      writeToLocalStorage(key, segments);
      await setCachedQuranAsset(key, segments);
      return segments;
    } catch {
      resolvedEmptySet.add(key);
      return null;
    } finally {
      inFlightRequests.delete(key);
    }
  })();

  inFlightRequests.set(key, reqPromise);
  return reqPromise;
}
