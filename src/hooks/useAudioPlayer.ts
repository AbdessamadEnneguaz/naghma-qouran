import {useCallback, useEffect, useRef, useState} from 'react';
import type {
  HifzRepeatCount,
  LoopMode,
  QuranVerse,
  Reciter,
  SurahMeta,
  TalqeenConfig,
} from '../types/quran';
import {
  advanceAyahLoop,
  createAyahLoopState,
  type AyahLoopState,
} from '../utils/audioLoopLogic';
import {
  getAyahAudioCandidates,
  getGlobalAyahNumber,
  getNextSurahAyah,
  getPrevSurahAyah,
  getUpcomingSurahAyahTargets,
  getUpcomingSurahs,
  stripLeadingBismillah,
} from '../utils/quranLogic';
import {
  findAyahAtTimeMs,
  findAyahAtTimeWithTransitionGuard,
  findSegmentAtTimeMs,
  getFallbackAyahReciterId,
  shouldFallbackToAyahDeck,
  type AyahTimingSegment,
} from '../utils/surahTimingLogic';
import {
  analyzeAyahSpeechEnvelope,
  getCachedAyahSpeechEnvelopeSync,
  getCachedAyahWordSegmentsSync,
  getCachedSurahTimingSync,
  getSurahAyatTiming,
  prefetchSurahWordSegments,
  updateCachedSurahTimingDuration,
} from '../services/surahTimingService';
import {getCachedAudioBlob} from '../services/indexedDbVault';
import {findVerseAndPage, loadSurahVerses} from '../services/quranLoader';
import {
  syncActiveVerseDomHighlight,
  syncActiveWordDomHighlight,
} from '../utils/verseHighlightDom';
import {
  isVoiceActivelySustained,
  resolveActiveWordIndexForAyah,
} from '../utils/audioWordSyncLogic';
import {
  buildMediaSessionMetadataPayload,
  computeSafePositionState,
} from '../utils/mediaSessionLogic';
import {
  disposeAudioKeepAlive,
  startAudioKeepAlive,
  stopAudioKeepAlive,
} from '../utils/backgroundAudioKeepAlive';
import {
  computeAcousticTrimmedSeekStartSec,
  computeEffectiveVocalEndSec,
  computeRingIndices,
  makeAyahTrackKey,
  shouldPreTriggerGaplessHandoff,
  trimLruCache,
  type DeckIndex,
} from '../utils/audioGaplessLogic';
import {
  buildMediaNotificationMetadata,
  startOrUpdateNativeMediaService,
  stopNativeMediaService,
  subscribeNativeMediaActions,
} from '../utils/nativeAndroidBridge';
import type {AppLang} from '../i18n/translations';

export type SleepTimerOption = 0 | 15 | 30 | 45 | 60 | -1; // -1 = end of surah
export type ProgressListener = (currentTimeSec: number, durationSec: number) => void;

function getPlaybackErrorMessage(curLang: AppLang): string {
  const isOffline = typeof navigator !== 'undefined' && !navigator.onLine;
  if (isOffline) {
    if (curLang === 'ar') {
      return 'أنت غير متصل بالإنترنت. نص المصحف متاح كاملاً للقراءة، وللاستماع دون اتصال احفظ السورة من المحفوظات.';
    }
    if (curLang === 'fr') {
      return 'Vous êtes hors ligne. Les 604 pages du Moushaf restent lisibles et les sourates enregistrées fonctionnent hors connexion.';
    }
    return 'You are offline. All 604 Mushaf pages remain readable, and any Surah downloaded in the Vault plays offline.';
  }
  if (curLang === 'ar') {
    return 'تعذر تشغيل الصوت حالياً. تحقق من الاتصال أو استخدم التلاوات المحفوظة.';
  }
  if (curLang === 'fr') {
    return 'Lecture audio impossible pour le moment. Vérifiez la connexion ou utilisez une sourate hors ligne.';
  }
  return 'Unable to stream audio. Check connection or use a downloaded Surah.';
}

interface UseAudioPlayerArgs {
  verses: QuranVerse[];
  surahs: SurahMeta[];
  reciter: Reciter;
  playbackSpeed: number;
  audioSyncOffsetSec?: number;
  lang?: AppLang;
  viewSurah?: number;
  viewAyah?: number;
  onActiveVerseChange?: (verse: QuranVerse) => void;
  onFallbackReciter?: (reciterId: string) => void;
}

interface DeckSlot {
  reciterId: string;
  mode: Reciter['mode'];
  surah: number;
  ayah: number;
  candidates: string[];
  candidateIdx: number;
  objectUrl: string | null;
  ownsObjectUrl: boolean;
  ready: boolean;
}

function matchesSlot(
  slot: DeckSlot | null,
  reciter: Reciter,
  surah: number,
  ayah: number
): boolean {
  if (!slot) return false;
  if (slot.reciterId !== reciter.id || slot.mode !== reciter.mode) return false;
  if (slot.surah !== surah) return false;
  return reciter.mode === 'surah' ? true : slot.ayah === ayah;
}

export function useAudioPlayer({
  verses,
  surahs,
  reciter,
  playbackSpeed,
  audioSyncOffsetSec = 0,
  lang = 'en',
  viewSurah = 1,
  viewAyah = 1,
  onActiveVerseChange,
  onFallbackReciter,
}: UseAudioPlayerArgs) {
  const decksRef = useRef<[HTMLAudioElement, HTMLAudioElement, HTMLAudioElement] | null>(null);
  const activeDeckIdxRef = useRef<DeckIndex>(0);
  const deckSlotsRef = useRef<[DeckSlot | null, DeckSlot | null, DeckSlot | null]>([
    null,
    null,
    null,
  ]);
  const ramBlobCacheRef = useRef<Map<string, string>>(new Map());
  const ramPrefetchInFlightRef = useRef<Set<string>>(new Set());
  const handoffCompletedKeyRef = useRef<string | null>(null);

  const exactTimingCacheRef = useRef<Map<string, AyahTimingSegment[] | null>>(new Map());
  const verseTextCacheRef = useRef<Map<string, string>>(new Map());
  const calibratedDurationKeysRef = useRef<Set<string>>(new Set());
  const mismatchFallbackKeysRef = useRef<Set<string>>(new Set());
  const lastWordSyncCheckMsRef = useRef<number>(0);
  const lastHighlightedWordKeyRef = useRef<string | null>(null);
  const pendingSurahSeekAyahRef = useRef<{surah: number; ayah: number} | null>(null);
  const loadedTrackRef = useRef<{surah: number; ayah: number; reciterId: string} | null>(null);
  const progressListenersRef = useRef<Set<ProgressListener>>(new Set());

  const playEpochRef = useRef<number>(0);
  const preloadEpochRef = useRef<number>(0);
  const autoplayIntendedRef = useRef<boolean>(false);
  const talqeenTimerRef = useRef<number | null>(null);
  const lastPositionSyncMsRef = useRef<number>(0);
  const lastUiClockCommitMsRef = useRef<number>(0);

  const [activeSurah, setActiveSurah] = useState<number>(viewSurah);
  const [activeAyah, setActiveAyah] = useState<number>(viewAyah);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [isBuffering, setIsBuffering] = useState<boolean>(false);
  const [audioError, setAudioError] = useState<string | null>(null);
  const [loopMode, setLoopMode] = useState<LoopMode>('none');
  const [sleepTimer, setSleepTimer] = useState<SleepTimerOption>(0);
  const [sleepSecondsLeft, setSleepSecondsLeft] = useState<number>(0);
  const [currentTime, setCurrentTime] = useState<number>(0);
  const [duration, setDuration] = useState<number>(0);
  const [hasStarted, setHasStarted] = useState<boolean>(false);

  const [talqeen, setTalqeen] = useState<TalqeenConfig>({
    enabled: false,
    startAyah: 1,
    endAyah: 7,
    pauseSeconds: 5,
  });
  const [talqeenCountdown, setTalqeenCountdown] = useState<number | null>(null);
  const [hifzRepeatTarget, setHifzRepeatTargetState] = useState<HifzRepeatCount>(1);
  const [hifzRepeatDone, setHifzRepeatDone] = useState<number>(0);
  const hifzLoopRef = useRef<AyahLoopState | null>(null);

  const clearTalqeenTimer = useCallback(() => {
    if (talqeenTimerRef.current !== null) {
      window.clearInterval(talqeenTimerRef.current);
      talqeenTimerRef.current = null;
    }
    setTalqeenCountdown(null);
  }, []);

  const stateRef = useRef({
    activeSurah,
    activeAyah,
    hasStarted,
    isPlaying,
    loopMode,
    sleepTimer,
    reciter,
    verses,
    surahs,
    playbackSpeed,
    audioSyncOffsetSec,
    lang,
    talqeen,
    hifzRepeatTarget,
  });
  stateRef.current = {
    activeSurah,
    activeAyah,
    hasStarted,
    isPlaying,
    loopMode,
    sleepTimer,
    reciter,
    verses,
    surahs,
    playbackSpeed,
    audioSyncOffsetSec,
    lang,
    talqeen,
    hifzRepeatTarget,
  };

  const subscribeProgress = useCallback((listener: ProgressListener) => {
    progressListenersRef.current.add(listener);
    const activeAudio = decksRef.current?.[activeDeckIdxRef.current];
    if (activeAudio) {
      const dur = Number.isFinite(activeAudio.duration) ? activeAudio.duration : 0;
      listener(activeAudio.currentTime || 0, dur);
    }
    return () => {
      progressListenersRef.current.delete(listener);
    };
  }, []);

  const emitProgress = useCallback((curSec: number, durSec: number, forceUiState = false) => {
    for (const listener of progressListenersRef.current) {
      listener(curSec, durSec);
    }
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (forceUiState || now - lastUiClockCommitMsRef.current >= 480) {
      lastUiClockCommitMsRef.current = now;
      setCurrentTime(curSec);
      if (durSec > 0) setDuration(durSec);
    }
  }, []);

  const notifyActiveVerseChange = useCallback(
    async (surah: number, ayah: number) => {
      syncActiveVerseDomHighlight(surah, ayah, true);
      const localMatch = stateRef.current.verses.find(
        (item) => item.surah === surah && item.ayah === ayah
      );
      if (localMatch) {
        onActiveVerseChange?.(localMatch);
        return;
      }
      const located = await findVerseAndPage(surah, ayah);
      if (located && stateRef.current.activeSurah === surah && stateRef.current.activeAyah === ayah) {
        onActiveVerseChange?.(located.verse);
      }
    },
    [onActiveVerseChange]
  );

  const hydrateSurahVerseTexts = useCallback(async (surah: number) => {
    if (surah < 1 || surah > 114) return;
    if (verseTextCacheRef.current.has(`${surah}:1`)) return;
    try {
      const fullVerses = await loadSurahVerses(surah);
      for (const v of fullVerses) {
        const display =
          v.surah !== 1 && v.surah !== 9 && v.ayah === 1
            ? stripLeadingBismillah(v.text, v.surah, v.ayah)
            : v.text;
        verseTextCacheRef.current.set(`${v.surah}:${v.ayah}`, display);
      }
    } catch {
      // ignore offline loader failure
    }
  }, []);

  const updateActiveWordHighlight = useCallback(
    (
      reciterObj: Reciter,
      surah: number,
      ayah: number,
      curSec: number,
      durSec: number,
      offsetSec: number,
      segments?: AyahTimingSegment[]
    ) => {
      const cacheKey = `${surah}:${ayah}`;
      let verseText = verseTextCacheRef.current.get(cacheKey);
      if (!verseText) {
        const localVerse = stateRef.current.verses.find(
          (v) => v.surah === surah && v.ayah === ayah
        );
        if (localVerse) {
          verseText =
            surah !== 1 && surah !== 9 && ayah === 1
              ? stripLeadingBismillah(localVerse.text, surah, ayah)
              : localVerse.text;
          verseTextCacheRef.current.set(cacheKey, verseText);
        } else {
          void hydrateSurahVerseTexts(surah);
          return;
        }
      }

      let elapsedInAyahMs = 0;
      let ayahDurationMs = 0;
      let wordSegments = getCachedAyahWordSegmentsSync(reciterObj, surah, ayah);
      let speechEnvelope = null;

      if (reciterObj.mode === 'ayah') {
        elapsedInAyahMs = Math.max(0, (curSec + offsetSec) * 1000);
        ayahDurationMs = durSec > 0 ? durSec * 1000 : 0;
        speechEnvelope = getCachedAyahSpeechEnvelopeSync(reciterObj.id, surah, ayah);
      } else {
        const activeSegs =
          segments && segments.length > 0
            ? segments
            : exactTimingCacheRef.current.get(`${reciterObj.id}:${surah}`) ?? [];
        const seg =
          activeSegs.find((item) => item.ayah === ayah) ??
          findSegmentAtTimeMs(activeSegs, curSec * 1000, offsetSec);
        if (seg) {
          elapsedInAyahMs = Math.max(0, (curSec + offsetSec) * 1000 - seg.startMs);
          ayahDurationMs = Math.max(250, seg.endMs - seg.startMs);
          if (seg.words && seg.words.length > 0) {
            wordSegments = seg.words;
          } else {
            speechEnvelope = getCachedAyahSpeechEnvelopeSync(reciterObj.id, surah, ayah);
          }
        }
      }

      if (ayahDurationMs <= 0) return;

      const wordIndex = resolveActiveWordIndexForAyah({
        verseText,
        elapsedInAyahMs,
        ayahDurationMs,
        wordSegments,
        speechEnvelope,
      });
      if (wordIndex === null) return;

      const nextWordKey = `${surah}:${ayah}:${wordIndex}`;
      if (lastHighlightedWordKeyRef.current === nextWordKey) return;
      lastHighlightedWordKeyRef.current = nextWordKey;

      const matchedEl = syncActiveWordDomHighlight(surah, ayah, wordIndex, true);
      if (typeof window !== 'undefined') {
        window.dispatchEvent(
          new CustomEvent('mihrab:active-word-changed', {
            detail: {surah, ayah, wordIndex, hasElement: Boolean(matchedEl)},
          })
        );
      }
    },
    [hydrateSurahVerseTexts]
  );

  // Sync direct DOM highlight whenever play state or active coordinates change
  useEffect(() => {
    syncActiveVerseDomHighlight(activeSurah, activeAyah, isPlaying);
    if (!isPlaying) {
      lastHighlightedWordKeyRef.current = null;
      syncActiveWordDomHighlight(0, 0, null, false);
    }
  }, [activeSurah, activeAyah, isPlaying]);

  const syncMediaSessionPosition = useCallback(
    (audioDuration: number, audioCurrentTime: number, speed: number, force = false) => {
      if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
      const ms = navigator.mediaSession as MediaSession & {
        setPositionState?: (state?: MediaPositionState) => void;
      };
      if (typeof ms.setPositionState !== 'function') return;

      const now = Date.now();
      if (!force && now - lastPositionSyncMsRef.current < 900) return;

      const posState = computeSafePositionState(audioDuration, audioCurrentTime, speed);
      if (!posState) return;
      lastPositionSyncMsRef.current = now;
      try {
        ms.setPositionState(posState);
      } catch {
        // Some WebViews throw on partial metadata duration
      }
    },
    []
  );

  const getVerifiedTimingSegments = useCallback(
    (targetReciter: Reciter, surah: number): AyahTimingSegment[] => {
      const exactKey = `${targetReciter.id}:${surah}`;
      if (exactTimingCacheRef.current.has(exactKey)) {
        return exactTimingCacheRef.current.get(exactKey) ?? [];
      }
      const syncCached = getCachedSurahTimingSync(
        targetReciter.id,
        surah,
        targetReciter.riwayat
      );
      if (syncCached && syncCached.length > 0) {
        exactTimingCacheRef.current.set(exactKey, syncCached);
        return syncCached;
      }
      return [];
    },
    []
  );

  const ensureSurahTiming = useCallback(
    async (targetReciter: Reciter, surah: number, triggeredByPlayback = false) => {
      if (targetReciter.mode !== 'surah') return;
      const key = `${targetReciter.id}:${surah}`;
      const existing = exactTimingCacheRef.current.get(key);
      if (existing && existing.length > 0) return;

      const surahVerses = stateRef.current.verses.filter((v) => v.surah === surah);
      void hydrateSurahVerseTexts(surah);
      const [segments, cachedChapter] = await Promise.all([
        getSurahAyatTiming(targetReciter, surah, surahVerses),
        getCachedAudioBlob(targetReciter, surah),
      ]);

      if (
        (!segments || segments.length === 0) &&
        triggeredByPlayback &&
        shouldFallbackToAyahDeck({
          reciterMode: targetReciter.mode,
          timingResolved: true,
          hasSegments: false,
          hasOfflineChapter: Boolean(cachedChapter),
        }) &&
        onFallbackReciter &&
        stateRef.current.reciter.id === targetReciter.id &&
        stateRef.current.activeSurah === surah
      ) {
        onFallbackReciter(getFallbackAyahReciterId(targetReciter.riwayat));
        return;
      }

      if (!segments || segments.length === 0) return;

      // Calibrate timing against already-loaded audio duration if ready
      const activeDeckForCal = decksRef.current?.[activeDeckIdxRef.current];
      const loadedDurMs =
        activeDeckForCal &&
        Number.isFinite(activeDeckForCal.duration) &&
        activeDeckForCal.duration > 0 &&
        stateRef.current.reciter.id === targetReciter.id &&
        stateRef.current.activeSurah === surah
          ? activeDeckForCal.duration * 1000
          : 0;

      let resolvedSegments = segments;
      if (loadedDurMs > 0) {
        const cal = updateCachedSurahTimingDuration(
          targetReciter.id,
          surah,
          loadedDurMs,
          targetReciter.riwayat
        );
        if (
          cal.mismatchTooLarge &&
          triggeredByPlayback &&
          !cachedChapter &&
          onFallbackReciter
        ) {
          onFallbackReciter(getFallbackAyahReciterId(targetReciter.riwayat));
          return;
        }
        if (cal.segments && cal.segments.length > 0) {
          resolvedSegments = cal.segments;
        }
      }

      exactTimingCacheRef.current.set(key, resolvedSegments);

      const activeAudio = decksRef.current?.[activeDeckIdxRef.current];
      if (
        !activeAudio ||
        stateRef.current.reciter.id !== targetReciter.id ||
        stateRef.current.activeSurah !== surah
      ) {
        return;
      }

      const pending = pendingSurahSeekAyahRef.current;
      if (pending && pending.surah === surah && pending.ayah > 1) {
        const seg = segments.find((s) => s.ayah === pending.ayah);
        if (seg && Number.isFinite(activeAudio.duration) && activeAudio.duration > 0) {
          activeAudio.currentTime = Math.min(
            Math.max(0, activeAudio.duration - 0.5),
            seg.startMs / 1000
          );
          pendingSurahSeekAyahRef.current = null;
        }
      }

      if (!activeAudio.paused) {
        const matchedAyah = findAyahAtTimeMs(
          segments,
          activeAudio.currentTime * 1000,
          stateRef.current.audioSyncOffsetSec
        );
        if (matchedAyah !== null && matchedAyah !== stateRef.current.activeAyah) {
          stateRef.current.activeAyah = matchedAyah;
          loadedTrackRef.current = {
            surah,
            ayah: matchedAyah,
            reciterId: targetReciter.id,
          };
          setActiveAyah(matchedAyah);
          void notifyActiveVerseChange(surah, matchedAyah);
        }
      }
    },
    [notifyActiveVerseChange, onFallbackReciter]
  );

  // Sync displayed Surah/Ayah immediately when navigating Surahs/Mushaf pages while idle/paused
  useEffect(() => {
    if (isPlaying || talqeenCountdown !== null) return;
    if (viewSurah < 1 || viewSurah > 114 || viewAyah < 1) return;

    setActiveSurah(viewSurah);
    setActiveAyah(viewAyah);
    stateRef.current.activeSurah = viewSurah;
    stateRef.current.activeAyah = viewAyah;

    const loaded = loadedTrackRef.current;
    if (loaded && (loaded.surah !== viewSurah || loaded.ayah !== viewAyah)) {
      emitProgress(0, 0, true);
      setDuration(0);
    }

    if (reciter.mode === 'surah') {
      void ensureSurahTiming(reciter, viewSurah, false);
    }
  }, [
    viewSurah,
    viewAyah,
    isPlaying,
    talqeenCountdown,
    reciter,
    ensureSurahTiming,
    emitProgress,
  ]);

  // Keep Talqeen ayah bounds synced with active Surah total ayahs
  useEffect(() => {
    const meta = surahs.find((s) => s.id === activeSurah);
    if (!meta) return;
    setTalqeen((prev) => {
      const clampedStart = Math.max(1, Math.min(meta.totalAyahs, prev.startAyah));
      const clampedEnd = Math.max(clampedStart, Math.min(meta.totalAyahs, prev.endAyah));
      if (clampedStart === prev.startAyah && clampedEnd === prev.endAyah) return prev;
      return {...prev, startAyah: clampedStart, endAyah: clampedEnd};
    });
  }, [activeSurah, surahs]);

  const releaseSlot = useCallback(
    (audio: HTMLAudioElement | null, slot: DeckSlot | null) => {
      if (audio) {
        audio.pause();
        audio.removeAttribute('src');
        audio.load();
      }
      if (slot?.objectUrl && slot.ownsObjectUrl) {
        URL.revokeObjectURL(slot.objectUrl);
      }
    },
    []
  );

  const storeRamCachedUrl = useCallback((trackKey: string, objUrl: string) => {
    const cache = ramBlobCacheRef.current;
    const prev = cache.get(trackKey);
    if (prev && prev !== objUrl) {
      URL.revokeObjectURL(prev);
    }
    cache.delete(trackKey);
    cache.set(trackKey, objUrl);
    trimLruCache(cache, 24, (evictedUrl) => {
      // Only revoke if not actively attached to any of the 3 playing/standby decks
      const isAttached = deckSlotsRef.current.some((s) => s?.objectUrl === evictedUrl);
      if (!isAttached) {
        URL.revokeObjectURL(evictedUrl);
      }
    });
  }, []);

  const resolveAudioSource = useCallback(
    async (
      targetReciter: Reciter,
      surah: number,
      ayah: number
    ): Promise<{candidates: string[]; objectUrl: string | null; ownsObjectUrl: boolean}> => {
      const globalAyah = getGlobalAyahNumber(surah, ayah);
      const remoteCandidates = getAyahAudioCandidates(targetReciter, surah, ayah, globalAyah);
      const trackKey = makeAyahTrackKey(targetReciter.id, targetReciter.mode, surah, ayah);

      const ramHit = ramBlobCacheRef.current.get(trackKey);
      if (ramHit) {
        ramBlobCacheRef.current.delete(trackKey);
        ramBlobCacheRef.current.set(trackKey, ramHit);
        if (targetReciter.mode === 'ayah') {
          void analyzeAyahSpeechEnvelope(targetReciter.id, surah, ayah, ramHit);
        }
        return {
          candidates: [ramHit, ...remoteCandidates],
          objectUrl: ramHit,
          ownsObjectUrl: false,
        };
      }

      const cachedBlob = await getCachedAudioBlob(
        targetReciter,
        surah,
        targetReciter.mode === 'ayah' ? ayah : undefined
      );
      if (cachedBlob) {
        const objUrl = URL.createObjectURL(cachedBlob);
        if (targetReciter.mode === 'ayah') {
          storeRamCachedUrl(trackKey, objUrl);
          void analyzeAyahSpeechEnvelope(targetReciter.id, surah, ayah, cachedBlob);
          return {
            candidates: [objUrl, ...remoteCandidates],
            objectUrl: objUrl,
            ownsObjectUrl: false,
          };
        }
        return {
          candidates: [objUrl, ...remoteCandidates],
          objectUrl: objUrl,
          ownsObjectUrl: true,
        };
      }
      return {
        candidates: remoteCandidates,
        objectUrl: null,
        ownsObjectUrl: false,
      };
    },
    [storeRamCachedUrl]
  );

  const warmPrefetchAyahBlob = useCallback(
    async (targetReciter: Reciter, surah: number, ayah: number) => {
      if (targetReciter.mode !== 'ayah') return;
      const trackKey = makeAyahTrackKey(targetReciter.id, targetReciter.mode, surah, ayah);
      if (ramBlobCacheRef.current.has(trackKey) || ramPrefetchInFlightRef.current.has(trackKey)) {
        return;
      }
      ramPrefetchInFlightRef.current.add(trackKey);
      try {
        const cachedBlob = await getCachedAudioBlob(targetReciter, surah, ayah);
        if (cachedBlob) {
          const objUrl = URL.createObjectURL(cachedBlob);
          storeRamCachedUrl(trackKey, objUrl);
          void analyzeAyahSpeechEnvelope(targetReciter.id, surah, ayah, cachedBlob);
          return;
        }
        if (typeof fetch !== 'function' || (typeof navigator !== 'undefined' && !navigator.onLine)) {
          return;
        }
        const globalAyah = getGlobalAyahNumber(surah, ayah);
        const candidates = getAyahAudioCandidates(targetReciter, surah, ayah, globalAyah);
        for (const url of candidates) {
          try {
            const res = await fetch(url, {mode: 'cors'});
            if (!res.ok) continue;
            const blob = await res.blob();
            if (blob.size < 512) continue;
            const objUrl = URL.createObjectURL(blob);
            storeRamCachedUrl(trackKey, objUrl);
            void analyzeAyahSpeechEnvelope(targetReciter.id, surah, ayah, blob);
            return;
          } catch {
            // Try next mirror candidate
          }
        }
      } finally {
        ramPrefetchInFlightRef.current.delete(trackKey);
      }
    },
    [storeRamCachedUrl]
  );

  const assignTargetToBuffer = useCallback(
    async (
      audio: HTMLAudioElement,
      getSlot: () => DeckSlot | null,
      setSlot: (next: DeckSlot | null) => void,
      targetReciter: Reciter,
      surah: number,
      ayah: number,
      isCurrentEpoch: () => boolean
    ) => {
      const existing = getSlot();
      if (matchesSlot(existing, targetReciter, surah, ayah) && audio.src && audio.error === null) {
        return;
      }

      const resolved = await resolveAudioSource(targetReciter, surah, ayah);
      if (!isCurrentEpoch()) {
        if (resolved.objectUrl && resolved.ownsObjectUrl) {
          URL.revokeObjectURL(resolved.objectUrl);
        }
        return;
      }

      releaseSlot(audio, getSlot());
      const nextSlot: DeckSlot = {
        reciterId: targetReciter.id,
        mode: targetReciter.mode,
        surah,
        ayah,
        candidates: resolved.candidates,
        candidateIdx: 0,
        objectUrl: resolved.objectUrl,
        ownsObjectUrl: resolved.ownsObjectUrl,
        ready: false,
      };
      setSlot(nextSlot);
      audio.preload = 'auto';
      audio.src = resolved.candidates[0];
      audio.load();
    },
    [releaseSlot, resolveAudioSource]
  );

  /**
   * Symmetric 3-deck O(1) ring buffer:
   * - activeDeckIdx plays N
   * - next1 holds N+1 decoded & untouched across transitions
   * - next2 holds N+2 decoded & untouched across transitions
   * - Plus N+3 warmed into RAM blob cache for zero-gap continuous Ayah reading
   */
  const preloadUpcoming = useCallback(
    async (curSurah: number, curAyah: number) => {
      const decks = decksRef.current;
      if (!decks) return;

      const epoch = ++preloadEpochRef.current;
      const isCurrent = () => preloadEpochRef.current === epoch;
      const {reciter: curReciter} = stateRef.current;
      const {next1, next2} = computeRingIndices(activeDeckIdxRef.current);

      const targets: Array<{surah: number; ayah: number}> =
        curReciter.mode === 'ayah'
          ? getUpcomingSurahAyahTargets(curSurah, curAyah, 6)
          : getUpcomingSurahs(curSurah, 2).map((s) => ({surah: s, ayah: 1}));

      // Bounded 2-worker background queue: keeps next 6 ayahs pre-fetched & envelope-analyzed without CPU spikes
      if (curReciter.mode === 'ayah' && targets.length > 0) {
        const bgTargets = [...targets];
        const worker = async () => {
          while (bgTargets.length > 0) {
            if (!isCurrent()) return;
            const nextT = bgTargets.shift();
            if (!nextT) return;
            await warmPrefetchAyahBlob(curReciter, nextT.surah, nextT.ayah);
          }
        };
        void worker();
        if (targets.length > 1) {
          void worker();
        }
      }

      if (targets[0]) {
        const t1 = targets[0];
        await assignTargetToBuffer(
          decks[next1],
          () => deckSlotsRef.current[next1],
          (next) => {
            deckSlotsRef.current[next1] = next;
          },
          curReciter,
          t1.surah,
          t1.ayah,
          isCurrent
        );
      } else {
        releaseSlot(decks[next1], deckSlotsRef.current[next1]);
        deckSlotsRef.current[next1] = null;
      }

      if (!isCurrent()) return;

      if (targets[1]) {
        const t2 = targets[1];
        await assignTargetToBuffer(
          decks[next2],
          () => deckSlotsRef.current[next2],
          (next) => {
            deckSlotsRef.current[next2] = next;
          },
          curReciter,
          t2.surah,
          t2.ayah,
          isCurrent
        );
      } else {
        releaseSlot(decks[next2], deckSlotsRef.current[next2]);
        deckSlotsRef.current[next2] = null;
      }
    },
    [assignTargetToBuffer, releaseSlot, warmPrefetchAyahBlob]
  );

  const loadAndPlay = useCallback(
    async (surah: number, ayah: number, autoplay = true) => {
      const decks = decksRef.current;
      if (!decks) return;

      clearTalqeenTimer();
      handoffCompletedKeyRef.current = null;

      const epoch = ++playEpochRef.current;
      const curReciter = stateRef.current.reciter;
      autoplayIntendedRef.current = autoplay;
      pendingSurahSeekAyahRef.current =
        curReciter.mode === 'surah' && ayah > 1 ? {surah, ayah} : null;

      if (curReciter.mode === 'surah') {
        void ensureSurahTiming(curReciter, surah, autoplay);
      } else if (curReciter.quranComReciterId) {
        void prefetchSurahWordSegments(curReciter, surah);
      }
      void hydrateSurahVerseTexts(surah);
      lastHighlightedWordKeyRef.current = null;

      setActiveSurah(surah);
      setActiveAyah(ayah);
      stateRef.current.activeSurah = surah;
      stateRef.current.activeAyah = ayah;
      setHasStarted(true);
      setAudioError(null);
      emitProgress(0, 0, true);
      setDuration(0);

      syncActiveVerseDomHighlight(surah, ayah, autoplay);
      void notifyActiveVerseChange(surah, ayah);

      if (autoplay) {
        startAudioKeepAlive();
      }

      const curIdx = activeDeckIdxRef.current;
      const matchingDeckIdx = ([0, 1, 2] as DeckIndex[]).find((idx) => {
        const slot = deckSlotsRef.current[idx];
        const deck = decks[idx];
        return (
          matchesSlot(slot, curReciter, surah, ayah) &&
          Boolean(deck.src) &&
          deck.error === null
        );
      });

      if (matchingDeckIdx !== undefined) {
        const targetDeck = decks[matchingDeckIdx];
        if (matchingDeckIdx !== curIdx) {
          decks[curIdx].pause();
          decks[curIdx].currentTime = 0;
          activeDeckIdxRef.current = matchingDeckIdx;
        }
        targetDeck.currentTime = 0;
        targetDeck.playbackRate = stateRef.current.playbackSpeed;
        const dur = Number.isFinite(targetDeck.duration) ? targetDeck.duration : 0;
        setDuration(dur);
        emitProgress(0, dur, true);
        setIsBuffering(targetDeck.readyState < 3);

        try {
          if (autoplay) {
            await targetDeck.play();
            if (playEpochRef.current !== epoch) return;
            loadedTrackRef.current = {surah, ayah, reciterId: curReciter.id};
            setIsPlaying(true);
          } else {
            targetDeck.pause();
            loadedTrackRef.current = {surah, ayah, reciterId: curReciter.id};
            setIsPlaying(false);
          }
          setIsBuffering(false);
          if (autoplay && curReciter.mode === 'ayah') {
            void warmPrefetchAyahBlob(curReciter, surah, ayah);
          }
          void preloadUpcoming(surah, ayah);
          return;
        } catch (err) {
          if (playEpochRef.current !== epoch) return;
          if (err instanceof DOMException && err.name === 'AbortError') return;
        }
      }

      const activeDeck = decks[activeDeckIdxRef.current];
      const activeIdx = activeDeckIdxRef.current;
      activeDeck.pause();
      setIsBuffering(true);

      try {
        const resolved = await resolveAudioSource(curReciter, surah, ayah);
        if (playEpochRef.current !== epoch) {
          if (resolved.objectUrl && resolved.ownsObjectUrl) {
            URL.revokeObjectURL(resolved.objectUrl);
          }
          return;
        }

        releaseSlot(activeDeck, deckSlotsRef.current[activeIdx]);
        const nextSlot: DeckSlot = {
          reciterId: curReciter.id,
          mode: curReciter.mode,
          surah,
          ayah,
          candidates: resolved.candidates,
          candidateIdx: 0,
          objectUrl: resolved.objectUrl,
          ownsObjectUrl: resolved.ownsObjectUrl,
          ready: false,
        };
        deckSlotsRef.current[activeIdx] = nextSlot;
        activeDeck.preload = 'auto';
        activeDeck.src = resolved.candidates[0];
        activeDeck.playbackRate = stateRef.current.playbackSpeed;

        if (autoplay) {
          await activeDeck.play();
          if (playEpochRef.current !== epoch) return;
          loadedTrackRef.current = {surah, ayah, reciterId: curReciter.id};
          setIsPlaying(true);
        } else {
          loadedTrackRef.current = {surah, ayah, reciterId: curReciter.id};
          setIsPlaying(false);
        }
        setIsBuffering(false);
        if (autoplay && curReciter.mode === 'ayah') {
          void warmPrefetchAyahBlob(curReciter, surah, ayah);
        }
        void preloadUpcoming(surah, ayah);
      } catch (err) {
        if (playEpochRef.current !== epoch) return;
        setIsBuffering(false);
        setIsPlaying(false);
        stopAudioKeepAlive();
        syncActiveVerseDomHighlight(surah, ayah, false);
        syncActiveWordDomHighlight(0, 0, null, false);
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setAudioError(getPlaybackErrorMessage(stateRef.current.lang));
      }
    },
    [
      clearTalqeenTimer,
      emitProgress,
      ensureSurahTiming,
      hydrateSurahVerseTexts,
      notifyActiveVerseChange,
      preloadUpcoming,
      releaseSlot,
      resolveAudioSource,
      warmPrefetchAyahBlob,
    ]
  );

  const computeNextSequentialTarget = useCallback(
    (
      s: number,
      a: number,
      loop: LoopMode,
      sleep: SleepTimerOption,
      r: Reciter
    ): {surah: number; ayah: number; stopPlayback?: boolean; clearSleep?: boolean} | null => {
      if (r.mode === 'surah') {
        if (sleep === -1) return {surah: s, ayah: a, stopPlayback: true, clearSleep: true};
        if (s < 114) return {surah: s + 1, ayah: 1};
        return {surah: s, ayah: a, stopPlayback: true};
      }
      const next = getNextSurahAyah(s, a);
      if (!next) {
        if (loop === 'surah') return {surah: s, ayah: 1};
        return {surah: s, ayah: a, stopPlayback: true};
      }
      if (next.surah !== s) {
        if (loop === 'surah') return {surah: s, ayah: 1};
        if (sleep === -1) return {surah: s, ayah: a, stopPlayback: true, clearSleep: true};
      }
      return next;
    },
    []
  );

  const promotePreloadedNext = useCallback(
    (
      fromIdx: DeckIndex,
      fromTrackKey: string,
      nextTarget: {surah: number; ayah: number},
      r: Reciter,
      speed: number
    ): boolean => {
      const decks = decksRef.current;
      if (!decks) return false;
      const {next1} = computeRingIndices(fromIdx);
      const nextDeck = decks[next1];
      const nextSlot = deckSlotsRef.current[next1];

      if (
        !matchesSlot(nextSlot, r, nextTarget.surah, nextTarget.ayah) ||
        !nextDeck.src ||
        nextDeck.error !== null
      ) {
        return false;
      }

      handoffCompletedKeyRef.current = fromTrackKey;
      activeDeckIdxRef.current = next1;
      autoplayIntendedRef.current = true;
      playEpochRef.current += 1;

      const nextEnv =
        r.mode === 'ayah'
          ? getCachedAyahSpeechEnvelopeSync(r.id, nextTarget.surah, nextTarget.ayah)
          : null;
      const trimStartSec =
        r.mode === 'ayah' ? computeAcousticTrimmedSeekStartSec(nextEnv?.speechStartMs) : 0;

      nextDeck.playbackRate = speed;
      if (Math.abs(nextDeck.currentTime - trimStartSec) > 0.04) {
        nextDeck.currentTime = trimStartSec;
      }

      // Start incoming deck cleanly BEFORE stopping outgoing deck for zero audible gap
      nextDeck.play().catch((err) => {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        void loadAndPlay(nextTarget.surah, nextTarget.ayah, true);
      });

      const prevDeck = decks[fromIdx];
      window.setTimeout(() => {
        if (activeDeckIdxRef.current !== fromIdx && !prevDeck.paused) {
          prevDeck.pause();
          prevDeck.currentTime = 0;
        }
      }, 24);

      if (typeof navigator !== 'undefined' && 'mediaSession' in navigator) {
        try {
          navigator.mediaSession.playbackState = 'playing';
        } catch {
          // ignore WebView mediaSession quirk
        }
      }

      stateRef.current.activeSurah = nextTarget.surah;
      stateRef.current.activeAyah = nextTarget.ayah;
      loadedTrackRef.current = {
        surah: nextTarget.surah,
        ayah: nextTarget.ayah,
        reciterId: r.id,
      };
      setActiveSurah(nextTarget.surah);
      setActiveAyah(nextTarget.ayah);
      const dur = Number.isFinite(nextDeck.duration) ? nextDeck.duration : 0;
      setDuration(dur);
      emitProgress(0, dur, true);
      setIsPlaying(true);
      startAudioKeepAlive();
      setIsBuffering(nextDeck.readyState < 3);

      lastHighlightedWordKeyRef.current = null;
      void hydrateSurahVerseTexts(nextTarget.surah);
      void notifyActiveVerseChange(nextTarget.surah, nextTarget.ayah);

      if (r.mode === 'surah') {
        void ensureSurahTiming(r, nextTarget.surah, true);
      } else {
        if (r.quranComReciterId) {
          void prefetchSurahWordSegments(r, nextTarget.surah);
        }
        void warmPrefetchAyahBlob(r, nextTarget.surah, nextTarget.ayah);
      }

      void preloadUpcoming(nextTarget.surah, nextTarget.ayah);
      return true;
    },
    [
      emitProgress,
      ensureSurahTiming,
      hydrateSurahVerseTexts,
      loadAndPlay,
      notifyActiveVerseChange,
      preloadUpcoming,
      warmPrefetchAyahBlob,
    ]
  );

  // Initialize Symmetric 3-Deck Rotating Audio Ring once
  useEffect(() => {
    const deck0 = new Audio();
    const deck1 = new Audio();
    const deck2 = new Audio();
    deck0.preload = 'auto';
    deck1.preload = 'auto';
    deck2.preload = 'auto';

    decksRef.current = [deck0, deck1, deck2];
    activeDeckIdxRef.current = 0;

    const attachDeckListeners = (deckIdx: DeckIndex, audio: HTMLAudioElement) => {
      const handleTimeUpdate = () => {
        if (deckIdx !== activeDeckIdxRef.current) return;
        const curSec = audio.currentTime || 0;
        const durSec = Number.isFinite(audio.duration) ? audio.duration : 0;
        const isBackground =
          typeof document !== 'undefined' && document.visibilityState === 'hidden';

        if (audio.paused || isBackground) {
          emitProgress(curSec, durSec, true);
        }
        if (durSec > 0 && !audio.paused) {
          syncMediaSessionPosition(durSec, curSec, stateRef.current.playbackSpeed);
        }

        const pending = pendingSurahSeekAyahRef.current;
        const {
          reciter: r,
          activeSurah: s,
          audioSyncOffsetSec: offsetSec,
        } = stateRef.current;

        if (pending && r.mode === 'surah' && pending.surah === s && durSec > 0) {
          const seekSegs = getVerifiedTimingSegments(r, s);
          if (seekSegs.length > 0) {
            const targetSeg = seekSegs.find((seg) => seg.ayah === pending.ayah);
            pendingSurahSeekAyahRef.current = null;
            if (targetSeg) {
              audio.currentTime = Math.min(
                Math.max(0, durSec - 0.5),
                targetSeg.startMs / 1000
              );
            }
          }
        } else if (isBackground && !audio.paused && r.mode === 'surah' && durSec > 0) {
          const segments = getVerifiedTimingSegments(r, s);
          if (segments.length > 0) {
            const matchedAyah = findAyahAtTimeWithTransitionGuard({
              timings: segments,
              currentTimeMs: curSec * 1000,
              syncOffsetSec: offsetSec,
              previousAyah: stateRef.current.activeAyah,
            });
            if (matchedAyah !== null && matchedAyah !== stateRef.current.activeAyah) {
              stateRef.current.activeAyah = matchedAyah;
              loadedTrackRef.current = {
                surah: s,
                ayah: matchedAyah,
                reciterId: r.id,
              };
              setActiveAyah(matchedAyah);
              void notifyActiveVerseChange(s, matchedAyah);
            }
          }
        }
      };

      const handleEnded = () => {
        if (deckIdx !== activeDeckIdxRef.current) return;

        const {
          activeSurah: s,
          activeAyah: a,
          loopMode: loop,
          sleepTimer: sleep,
          reciter: r,
          surahs: allSurahs,
          talqeen: tq,
          playbackSpeed: speed,
        } = stateRef.current;

        const currentTrackKey = makeAyahTrackKey(r.id, r.mode, s, a);
        if (handoffCompletedKeyRef.current === currentTrackKey) {
          return;
        }

        if (tq.enabled && r.mode === 'ayah') {
          const meta = allSurahs.find((item) => item.id === s);
          const maxSurahAyah = meta?.totalAyahs || a;
          const rangeStart = Math.max(1, Math.min(maxSurahAyah, tq.startAyah));
          const rangeEnd = Math.max(rangeStart, Math.min(maxSurahAyah, tq.endAyah));
          const nextAyahInRange = a >= rangeEnd || a < rangeStart ? rangeStart : a + 1;

          autoplayIntendedRef.current = false;
          setIsPlaying(false);
          let remaining = tq.pauseSeconds;
          clearTalqeenTimer();
          setTalqeenCountdown(remaining);

          talqeenTimerRef.current = window.setInterval(() => {
            remaining -= 1;
            if (remaining <= 0) {
              clearTalqeenTimer();
              void loadAndPlay(s, nextAyahInRange, true);
            } else {
              setTalqeenCountdown(remaining);
            }
          }, 1000);
          return;
        }

        const activeLoop = hifzLoopRef.current;
        if (
          activeLoop &&
          activeLoop.target !== 1 &&
          activeLoop.surah === s &&
          activeLoop.ayah === a &&
          r.mode === 'ayah'
        ) {
          const {shouldRepeat, nextState} = advanceAyahLoop(activeLoop);
          hifzLoopRef.current = nextState;
          setHifzRepeatDone(nextState.completedLoops);
          if (shouldRepeat) {
            audio.currentTime = 0;
            audio.playbackRate = speed;
            autoplayIntendedRef.current = true;
            void audio.play().catch(() => {
              void loadAndPlay(s, a, true);
            });
            return;
          }
          hifzLoopRef.current = null;
          setHifzRepeatDone(0);
          autoplayIntendedRef.current = false;
          stopAudioKeepAlive();
          setIsPlaying(false);
          emitProgress(0, Number.isFinite(audio.duration) ? audio.duration : 0, true);
          return;
        }

        if (loop === 'ayah' && r.mode === 'ayah') {
          audio.currentTime = 0;
          audio.playbackRate = speed;
          autoplayIntendedRef.current = true;
          void audio.play().catch(() => {
            void loadAndPlay(s, a, true);
          });
          return;
        }

        if (r.mode === 'surah' && loop === 'surah') {
          audio.currentTime = 0;
          audio.playbackRate = speed;
          autoplayIntendedRef.current = true;
          void audio.play().catch(() => {
            void loadAndPlay(s, 1, true);
          });
          return;
        }

        const nextTarget = computeNextSequentialTarget(s, a, loop, sleep, r);
        if (!nextTarget) return;
        if (nextTarget.stopPlayback) {
          autoplayIntendedRef.current = false;
          setIsPlaying(false);
          if (nextTarget.clearSleep) setSleepTimer(0);
          return;
        }

        if (promotePreloadedNext(deckIdx, currentTrackKey, nextTarget, r, speed)) {
          return;
        }

        void loadAndPlay(nextTarget.surah, nextTarget.ayah, true);
      };

      const handlePlay = () => {
        if (deckIdx !== activeDeckIdxRef.current) return;
        startAudioKeepAlive();
        setIsPlaying(true);
      };

      const handlePause = () => {
        if (deckIdx !== activeDeckIdxRef.current) return;
        if (audio.ended) return;
        stopAudioKeepAlive();
        setIsPlaying(false);
        const durSec = Number.isFinite(audio.duration) ? audio.duration : 0;
        emitProgress(audio.currentTime || 0, durSec, true);
      };

      const handleWaiting = () => {
        if (deckIdx !== activeDeckIdxRef.current) return;
        setIsBuffering(true);
      };

      const handleCanPlay = () => {
        const slot = deckSlotsRef.current[deckIdx];
        if (slot) slot.ready = true;
        if (deckIdx !== activeDeckIdxRef.current) {
          // Pre-park standby deck right at the start of the reciter's voice so transition is instantaneous
          if (slot && slot.mode === 'ayah' && audio.paused) {
            const env = getCachedAyahSpeechEnvelopeSync(slot.reciterId, slot.surah, slot.ayah);
            const trimStartSec = computeAcousticTrimmedSeekStartSec(env?.speechStartMs);
            if (trimStartSec > 0.03 && Math.abs(audio.currentTime - trimStartSec) > 0.04) {
              try {
                audio.currentTime = trimStartSec;
              } catch {
                // ignore partial metadata seek lock
              }
            }
          }
          return;
        }
        setIsBuffering(false);
        const durSec = Number.isFinite(audio.duration) ? audio.duration : 0;
        if (durSec > 0) {
          setDuration(durSec);
          emitProgress(audio.currentTime || 0, durSec, false);
        }
      };

      const handleError = () => {
        const slot = deckSlotsRef.current[deckIdx];
        if (slot && slot.candidateIdx + 1 < slot.candidates.length) {
          slot.candidateIdx += 1;
          slot.ready = false;
          audio.src = slot.candidates[slot.candidateIdx];
          if (deckIdx === activeDeckIdxRef.current && autoplayIntendedRef.current) {
            audio.playbackRate = stateRef.current.playbackSpeed;
            void audio.play().catch(() => {
              // Handled on subsequent error
            });
          } else {
            audio.load();
          }
          return;
        }

        if (deckIdx !== activeDeckIdxRef.current) return;
        stopAudioKeepAlive();
        setIsBuffering(false);
        setIsPlaying(false);
        setAudioError(getPlaybackErrorMessage(stateRef.current.lang));
      };

      audio.addEventListener('timeupdate', handleTimeUpdate);
      audio.addEventListener('ended', handleEnded);
      audio.addEventListener('play', handlePlay);
      audio.addEventListener('pause', handlePause);
      audio.addEventListener('waiting', handleWaiting);
      audio.addEventListener('canplay', handleCanPlay);
      audio.addEventListener('canplaythrough', handleCanPlay);
      audio.addEventListener('error', handleError);

      return () => {
        audio.removeEventListener('timeupdate', handleTimeUpdate);
        audio.removeEventListener('ended', handleEnded);
        audio.removeEventListener('play', handlePlay);
        audio.removeEventListener('pause', handlePause);
        audio.removeEventListener('waiting', handleWaiting);
        audio.removeEventListener('canplay', handleCanPlay);
        audio.removeEventListener('canplaythrough', handleCanPlay);
        audio.removeEventListener('error', handleError);
      };
    };

    const detach0 = attachDeckListeners(0, deck0);
    const detach1 = attachDeckListeners(1, deck1);
    const detach2 = attachDeckListeners(2, deck2);

    return () => {
      clearTalqeenTimer();
      disposeAudioKeepAlive();
      void stopNativeMediaService();
      detach0();
      detach1();
      detach2();
      releaseSlot(deck0, deckSlotsRef.current[0]);
      releaseSlot(deck1, deckSlotsRef.current[1]);
      releaseSlot(deck2, deckSlotsRef.current[2]);
      deckSlotsRef.current = [null, null, null];
      for (const objUrl of ramBlobCacheRef.current.values()) {
        URL.revokeObjectURL(objUrl);
      }
      ramBlobCacheRef.current.clear();
    };
  }, [
    clearTalqeenTimer,
    computeNextSequentialTarget,
    emitProgress,
    ensureSurahTiming,
    getVerifiedTimingSegments,
    loadAndPlay,
    notifyActiveVerseChange,
    preloadUpcoming,
    promotePreloadedNext,
    releaseSlot,
    syncMediaSessionPosition,
  ]);

  // 60fps zero-re-render pub-sub loop for waveform bar + DOM verse highlight (throttles React clock to ~2Hz)
  // Includes a 1s interval fallback when tab/screen is backgrounded so Surah verse sync & MediaSession stay current.
  useEffect(() => {
    if (!isPlaying) return;
    let rafId = 0;

    const runSyncFrame = () => {
      const audio = decksRef.current?.[activeDeckIdxRef.current];
      if (!audio || audio.paused) return;

      const curSec = audio.currentTime || 0;
      const durSec = Number.isFinite(audio.duration) ? audio.duration : 0;

      emitProgress(curSec, durSec, false);

      const {
        reciter: r,
        activeSurah: s,
        activeAyah: a,
        audioSyncOffsetSec: offsetSec,
        playbackSpeed: speed,
        loopMode: loop,
        sleepTimer: sleep,
        talqeen: tq,
      } = stateRef.current;

      if (durSec > 0) {
        syncMediaSessionPosition(durSec, curSec, speed);
      }

      // Gapless early handoff right after reciter finishes vocal reverb tail (never mid-Madd!)
      if (r.mode === 'ayah' && durSec >= 0.7) {
        const curIdx = activeDeckIdxRef.current;
        const {next1} = computeRingIndices(curIdx);
        const nextDeck = decksRef.current?.[next1];
        const nextSlot = deckSlotsRef.current[next1];
        const nextTarget = computeNextSequentialTarget(s, a, loop, sleep, r);
        const currentTrackKey = makeAyahTrackKey(r.id, r.mode, s, a);
        const canPreTrigger =
          handoffCompletedKeyRef.current !== currentTrackKey &&
          nextTarget !== null &&
          !nextTarget.stopPlayback &&
          matchesSlot(nextSlot, r, nextTarget.surah, nextTarget.ayah) &&
          Boolean(nextDeck?.src) &&
          nextDeck?.error === null;

        const curEnvelope = getCachedAyahSpeechEnvelopeSync(r.id, s, a);
        const effectiveDurSec = computeEffectiveVocalEndSec(durSec, curEnvelope?.speechEndMs);
        const isSustained = isVoiceActivelySustained(curEnvelope, curSec * 1000);

        if (
          shouldPreTriggerGaplessHandoff({
            currentTimeSec: curSec,
            durationSec: durSec,
            effectiveDurationSec: effectiveDurSec,
            playbackSpeed: speed,
            hasPreloadedNext: canPreTrigger,
            isNextAudioReady: (nextDeck?.readyState ?? 0) >= 3,
            loopAyah: loop === 'ayah',
            talqeenEnabled: tq.enabled,
            hasHifzLoop: Boolean(hifzLoopRef.current && hifzLoopRef.current.target !== 1),
            isVoiceStillSustained: isSustained,
          }) &&
          nextTarget
        ) {
          promotePreloadedNext(curIdx, currentTrackKey, nextTarget, r, speed);
          return;
        }
      }

      let activeSegmentsForWordSync: AyahTimingSegment[] | undefined;
      let resolvedActiveAyah = a;

      if (r.mode === 'surah' && durSec > 0) {
        let segments = getVerifiedTimingSegments(r, s);
        if (segments.length > 0) {
          const calKey = `${r.id}:${s}:${Math.round(durSec * 10)}`;
          if (!calibratedDurationKeysRef.current.has(calKey)) {
            calibratedDurationKeysRef.current.add(calKey);
            const cal = updateCachedSurahTimingDuration(r.id, s, durSec * 1000, r.riwayat);
            if (cal.mismatchTooLarge) {
              const fbKey = `${r.id}:${s}`;
              if (onFallbackReciter && !mismatchFallbackKeysRef.current.has(fbKey)) {
                mismatchFallbackKeysRef.current.add(fbKey);
                void getCachedAudioBlob(r, s).then((cachedChapter) => {
                  if (
                    !cachedChapter &&
                    stateRef.current.reciter.id === r.id &&
                    stateRef.current.activeSurah === s
                  ) {
                    onFallbackReciter(getFallbackAyahReciterId(r.riwayat));
                  }
                });
              }
            } else if (cal.segments && cal.segments.length > 0) {
              segments = cal.segments;
              exactTimingCacheRef.current.set(`${r.id}:${s}`, cal.segments);
            }
          }
          activeSegmentsForWordSync = segments;
        }

        const pending = pendingSurahSeekAyahRef.current;
        if (pending && pending.surah === s && pending.ayah > 1 && segments.length > 0) {
          const targetSeg = segments.find((seg) => seg.ayah === pending.ayah);
          pendingSurahSeekAyahRef.current = null;
          if (targetSeg) {
            audio.currentTime = Math.min(
              Math.max(0, durSec - 0.5),
              targetSeg.startMs / 1000
            );
          }
        } else if (segments.length > 0) {
          const matchedAyah = findAyahAtTimeWithTransitionGuard({
            timings: segments,
            currentTimeMs: curSec * 1000,
            syncOffsetSec: offsetSec,
            previousAyah: stateRef.current.activeAyah,
          });
          if (matchedAyah !== null) {
            resolvedActiveAyah = matchedAyah;
            if (matchedAyah !== stateRef.current.activeAyah) {
              stateRef.current.activeAyah = matchedAyah;
              loadedTrackRef.current = {
                surah: s,
                ayah: matchedAyah,
                reciterId: r.id,
              };
              setActiveAyah(matchedAyah);
              void notifyActiveVerseChange(s, matchedAyah);
            }
          }
        }
      }

      const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
      if (durSec > 0 && nowMs - lastWordSyncCheckMsRef.current >= 45) {
        lastWordSyncCheckMsRef.current = nowMs;
        updateActiveWordHighlight(
          r,
          s,
          resolvedActiveAyah,
          curSec,
          durSec,
          offsetSec,
          activeSegmentsForWordSync
        );
      }
    };

    const tick = () => {
      runSyncFrame();
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    const bgInterval = window.setInterval(() => {
      if (document.hidden) {
        runSyncFrame();
      }
    }, 80);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearInterval(bgInterval);
    };
  }, [
    isPlaying,
    computeNextSequentialTarget,
    emitProgress,
    getVerifiedTimingSegments,
    notifyActiveVerseChange,
    promotePreloadedNext,
    syncMediaSessionPosition,
    updateActiveWordHighlight,
  ]);

  // Update playback speed immediately across all 3 decks
  useEffect(() => {
    const decks = decksRef.current;
    if (decks) {
      decks[0].playbackRate = playbackSpeed;
      decks[1].playbackRate = playbackSpeed;
      decks[2].playbackRate = playbackSpeed;
    }
  }, [playbackSpeed]);

  // Reload current verse/surah & clear stale standby buffers when switching reciter
  const prevReciterIdRef = useRef(reciter.id);
  useEffect(() => {
    if (prevReciterIdRef.current !== reciter.id) {
      prevReciterIdRef.current = reciter.id;
      const decks = decksRef.current;
      if (decks) {
        const {next1, next2} = computeRingIndices(activeDeckIdxRef.current);
        releaseSlot(decks[next1], deckSlotsRef.current[next1]);
        releaseSlot(decks[next2], deckSlotsRef.current[next2]);
        deckSlotsRef.current[next1] = null;
        deckSlotsRef.current[next2] = null;
      }
      if (hasStarted) {
        void loadAndPlay(activeSurah, activeAyah, isPlaying);
      }
    }
  }, [
    reciter.id,
    hasStarted,
    activeSurah,
    activeAyah,
    isPlaying,
    loadAndPlay,
    releaseSlot,
  ]);

  // Countdown sleep timer
  useEffect(() => {
    if (sleepTimer <= 0) {
      setSleepSecondsLeft(0);
      return;
    }
    setSleepSecondsLeft(sleepTimer * 60);
    const id = window.setInterval(() => {
      setSleepSecondsLeft((prev) => {
        if (prev <= 1) {
          const decks = decksRef.current;
          decks?.[activeDeckIdxRef.current]?.pause();
          stopAudioKeepAlive();
          autoplayIntendedRef.current = false;
          setIsPlaying(false);
          setSleepTimer(0);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [sleepTimer]);

  const togglePlayPause = useCallback(async () => {
    const decks = decksRef.current;
    if (!decks) return;
    const activeDeck = decks[activeDeckIdxRef.current];

    if (talqeenCountdown !== null) {
      clearTalqeenTimer();
      stopAudioKeepAlive();
      autoplayIntendedRef.current = false;
      setIsPlaying(false);
      return;
    }

    const targetSurah = stateRef.current.activeSurah;
    const targetAyah = stateRef.current.talqeen.enabled
      ? stateRef.current.talqeen.startAyah
      : stateRef.current.activeAyah;
    const loaded = loadedTrackRef.current;
    const matchesCurrentContext =
      loaded !== null &&
      loaded.surah === targetSurah &&
      loaded.ayah === targetAyah &&
      loaded.reciterId === stateRef.current.reciter.id &&
      Boolean(activeDeck.src);

    if (!hasStarted || !activeDeck.src || (activeDeck.paused && !matchesCurrentContext)) {
      await loadAndPlay(targetSurah, targetAyah, true);
      return;
    }

    if (activeDeck.paused) {
      startAudioKeepAlive();
      autoplayIntendedRef.current = true;
      try {
        await activeDeck.play();
        void preloadUpcoming(targetSurah, targetAyah);
      } catch {
        await loadAndPlay(targetSurah, targetAyah, true);
      }
    } else {
      autoplayIntendedRef.current = false;
      stopAudioKeepAlive();
      activeDeck.pause();
    }
  }, [
    hasStarted,
    loadAndPlay,
    preloadUpcoming,
    talqeenCountdown,
    clearTalqeenTimer,
  ]);

  const playNext = useCallback(() => {
    clearTalqeenTimer();
    if (reciter.mode === 'surah') {
      if (activeSurah < 114) {
        void loadAndPlay(activeSurah + 1, 1, true);
      }
      return;
    }
    const next = getNextSurahAyah(activeSurah, activeAyah);
    if (next) void loadAndPlay(next.surah, next.ayah, true);
  }, [reciter.mode, activeSurah, activeAyah, loadAndPlay, clearTalqeenTimer]);

  const playPrev = useCallback(() => {
    clearTalqeenTimer();
    if (reciter.mode === 'surah') {
      if (activeSurah > 1) {
        void loadAndPlay(activeSurah - 1, 1, true);
      }
      return;
    }
    const prev = getPrevSurahAyah(activeSurah, activeAyah);
    if (prev) void loadAndPlay(prev.surah, prev.ayah, true);
  }, [reciter.mode, activeSurah, activeAyah, loadAndPlay, clearTalqeenTimer]);

  const seekTo = useCallback(
    (seconds: number) => {
      const activeDeck = decksRef.current?.[activeDeckIdxRef.current];
      if (activeDeck && Number.isFinite(seconds)) {
        const durSec = Number.isFinite(activeDeck.duration) ? activeDeck.duration : 0;
        const clamped = durSec > 0 ? Math.max(0, Math.min(durSec, seconds)) : Math.max(0, seconds);
        activeDeck.currentTime = clamped;
        emitProgress(clamped, durSec, true);
        if (durSec > 0) {
          syncMediaSessionPosition(durSec, clamped, stateRef.current.playbackSpeed, true);
        }

        const {
          reciter: r,
          activeSurah: s,
          activeAyah: a,
          audioSyncOffsetSec: offsetSec,
        } = stateRef.current;
        let nextAyahForWord = a;
        let activeSegsForWord: AyahTimingSegment[] | undefined;
        if (r.mode === 'surah') {
          const segments = getVerifiedTimingSegments(r, s);
          if (segments.length > 0) {
            activeSegsForWord = segments;
            const matchedAyah = findAyahAtTimeMs(segments, clamped * 1000, offsetSec);
            if (matchedAyah !== null) {
              nextAyahForWord = matchedAyah;
              if (matchedAyah !== stateRef.current.activeAyah) {
                stateRef.current.activeAyah = matchedAyah;
                setActiveAyah(matchedAyah);
                void notifyActiveVerseChange(s, matchedAyah);
              }
            }
          }
        }
        lastHighlightedWordKeyRef.current = null;
        if (durSec > 0) {
          updateActiveWordHighlight(
            r,
            s,
            nextAyahForWord,
            clamped,
            durSec,
            offsetSec,
            activeSegsForWord
          );
        }
      }
    },
    [
      emitProgress,
      getVerifiedTimingSegments,
      notifyActiveVerseChange,
      syncMediaSessionPosition,
      updateActiveWordHighlight,
    ]
  );

  const cycleLoopMode = useCallback(() => {
    setLoopMode((prev) => {
      if (prev === 'none') return 'ayah';
      if (prev === 'ayah') return 'surah';
      return 'none';
    });
  }, []);

  const updateTalqeen = useCallback(
    (patch: Partial<TalqeenConfig>) => {
      setTalqeen((prev) => {
        const next = {...prev, ...patch};
        if (next.endAyah < next.startAyah) next.endAyah = next.startAyah;
        if (!next.enabled) {
          clearTalqeenTimer();
        }
        return next;
      });
    },
    [clearTalqeenTimer]
  );

  const skipTalqeenPause = useCallback(() => {
    if (talqeenCountdown === null) return;
    clearTalqeenTimer();
    const {activeSurah: s, activeAyah: a, talqeen: tq, surahs: allSurahs} =
      stateRef.current;
    const meta = allSurahs.find((item) => item.id === s);
    const maxSurahAyah = meta?.totalAyahs || a;
    const rangeStart = Math.max(1, Math.min(maxSurahAyah, tq.startAyah));
    const rangeEnd = Math.max(rangeStart, Math.min(maxSurahAyah, tq.endAyah));
    const nextAyahInRange = a >= rangeEnd || a < rangeStart ? rangeStart : a + 1;
    void loadAndPlay(s, nextAyahInRange, true);
  }, [talqeenCountdown, clearTalqeenTimer, loadAndPlay]);

  const startTalqeenSession = useCallback(
    (surah: number, startAyah: number, endAyah: number, pauseSeconds: 3 | 5 | 8 = 5) => {
      setTalqeen({
        enabled: true,
        startAyah,
        endAyah: Math.max(startAyah, endAyah),
        pauseSeconds,
      });
      void loadAndPlay(surah, startAyah, true);
    },
    [loadAndPlay]
  );

  // Sync Media Session metadata & native Android foreground audio service
  useEffect(() => {
    const surahMeta = surahs.find((s) => s.id === activeSurah);

    if (typeof navigator !== 'undefined' && 'mediaSession' in navigator) {
      if (!hasStarted && !isPlaying) {
        try {
          navigator.mediaSession.playbackState = 'none';
        } catch {
          // ignore unsupported browser
        }
      } else {
        const payload = buildMediaSessionMetadataPayload({
          surah: activeSurah,
          ayah: activeAyah,
          surahMeta,
          reciter,
          lang,
        });

        try {
          if (typeof MediaMetadata !== 'undefined') {
            navigator.mediaSession.metadata = new MediaMetadata({
              title: payload.title,
              artist: payload.artist,
              album: payload.album,
              artwork: payload.artwork,
            });
          }
          navigator.mediaSession.playbackState = isPlaying ? 'playing' : 'paused';
        } catch {
          // Ignore MediaMetadata errors on partial WebViews
        }

        const activeAudio = decksRef.current?.[activeDeckIdxRef.current];
        if (activeAudio && Number.isFinite(activeAudio.duration) && activeAudio.duration > 0) {
          syncMediaSessionPosition(
            activeAudio.duration,
            activeAudio.currentTime || 0,
            playbackSpeed,
            true
          );
        }
      }
    }

    if (!hasStarted && !isPlaying) {
      void stopNativeMediaService();
      return;
    }

    const surahLabel =
      lang === 'ar'
        ? surahMeta?.nameAr || `سورة ${activeSurah}`
        : surahMeta?.nameEn || `Surah ${activeSurah}`;
    const reciterLabel = lang === 'ar' ? reciter.nameAr : reciter.nameEn;
    const nativeMeta = buildMediaNotificationMetadata(
      surahLabel,
      activeSurah,
      activeAyah,
      reciterLabel,
      lang
    );

    void startOrUpdateNativeMediaService({
      title: nativeMeta.title,
      body: nativeMeta.body,
      isPlaying,
      surah: activeSurah,
      ayah: activeAyah,
    });
  }, [
    hasStarted,
    isPlaying,
    activeSurah,
    activeAyah,
    reciter,
    surahs,
    lang,
    playbackSpeed,
    syncMediaSessionPosition,
  ]);

  // Wire lock-screen & notification bar action handlers
  useEffect(() => {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    const ms = navigator.mediaSession;
    if (typeof ms.setActionHandler !== 'function') return;

    const safeSetHandler = (
      action: MediaSessionAction,
      handler: MediaSessionActionHandler | null
    ) => {
      try {
        ms.setActionHandler(action, handler);
      } catch {
        // Action may be unsupported on older Android WebViews
      }
    };

    safeSetHandler('play', () => {
      const decks = decksRef.current;
      const activeDeck = decks?.[activeDeckIdxRef.current];
      const {
        activeSurah: s,
        activeAyah: a,
        hasStarted: started,
        reciter: r,
      } = stateRef.current;
      const loaded = loadedTrackRef.current;
      const matchesContext =
        loaded !== null &&
        loaded.surah === s &&
        loaded.ayah === a &&
        loaded.reciterId === r.id &&
        Boolean(activeDeck?.src);

      if (!activeDeck || !started || !activeDeck.src || !matchesContext) {
        void loadAndPlay(s, a, true);
        return;
      }
      startAudioKeepAlive();
      autoplayIntendedRef.current = true;
      void activeDeck
        .play()
        .then(() => {
          setIsPlaying(true);
          void preloadUpcoming(s, a);
        })
        .catch(() => {
          void loadAndPlay(s, a, true);
        });
    });

    safeSetHandler('pause', () => {
      clearTalqeenTimer();
      stopAudioKeepAlive();
      autoplayIntendedRef.current = false;
      const activeDeck = decksRef.current?.[activeDeckIdxRef.current];
      activeDeck?.pause();
      setIsPlaying(false);
    });

    safeSetHandler('previoustrack', () => {
      playPrev();
    });

    safeSetHandler('nexttrack', () => {
      playNext();
    });

    safeSetHandler('seekto', (details) => {
      if (typeof details.seekTime === 'number' && Number.isFinite(details.seekTime)) {
        seekTo(details.seekTime);
      }
    });

    safeSetHandler('stop', () => {
      clearTalqeenTimer();
      stopAudioKeepAlive();
      autoplayIntendedRef.current = false;
      const activeDeck = decksRef.current?.[activeDeckIdxRef.current];
      if (activeDeck) {
        activeDeck.pause();
        activeDeck.currentTime = 0;
      }
      setIsPlaying(false);
      emitProgress(0, 0, true);
      try {
        ms.playbackState = 'none';
      } catch {
        // ignore
      }
    });

    return () => {
      safeSetHandler('play', null);
      safeSetHandler('pause', null);
      safeSetHandler('previoustrack', null);
      safeSetHandler('nexttrack', null);
      safeSetHandler('seekto', null);
      safeSetHandler('stop', null);
    };
  }, [
    clearTalqeenTimer,
    emitProgress,
    loadAndPlay,
    playNext,
    playPrev,
    preloadUpcoming,
    seekTo,
  ]);

  // Subscribe unconditionally to native Android ForegroundService media buttons (Play/Pause/Next/Prev/Stop)
  useEffect(() => {
    let unsubscribeNative: (() => void) | null = null;
    void subscribeNativeMediaActions((action) => {
      if (action === 'play') {
        const activeDeck = decksRef.current?.[activeDeckIdxRef.current];
        const {activeSurah: s, activeAyah: a, hasStarted: started} = stateRef.current;
        if (!activeDeck || !started || !activeDeck.src) {
          void loadAndPlay(s, a, true);
          return;
        }
        startAudioKeepAlive();
        autoplayIntendedRef.current = true;
        void activeDeck
          .play()
          .then(() => {
            setIsPlaying(true);
            void preloadUpcoming(s, a);
          })
          .catch(() => {
            void loadAndPlay(s, a, true);
          });
      } else if (action === 'pause') {
        clearTalqeenTimer();
        stopAudioKeepAlive();
        autoplayIntendedRef.current = false;
        decksRef.current?.[activeDeckIdxRef.current]?.pause();
        setIsPlaying(false);
      } else if (action === 'next') {
        playNext();
      } else if (action === 'previous') {
        playPrev();
      } else if (action === 'stop') {
        clearTalqeenTimer();
        stopAudioKeepAlive();
        autoplayIntendedRef.current = false;
        const activeDeck = decksRef.current?.[activeDeckIdxRef.current];
        if (activeDeck) {
          activeDeck.pause();
          activeDeck.currentTime = 0;
        }
        setIsPlaying(false);
        emitProgress(0, 0, true);
        void stopNativeMediaService();
      }
    }).then((unsub) => {
      unsubscribeNative = unsub;
    });

    return () => {
      unsubscribeNative?.();
    };
  }, [clearTalqeenTimer, emitProgress, loadAndPlay, playNext, playPrev, preloadUpcoming]);

  const setHifzRepeatTarget = useCallback((repeat: HifzRepeatCount) => {
    setHifzRepeatTargetState(repeat);
    setHifzRepeatDone(0);
    if (repeat === 1) {
      hifzLoopRef.current = null;
    } else if (hifzLoopRef.current) {
      hifzLoopRef.current = createAyahLoopState(
        hifzLoopRef.current.surah,
        hifzLoopRef.current.ayah,
        repeat
      );
    }
  }, []);

  const playVerse = useCallback(
    (surah: number, ayah: number) => {
      hifzLoopRef.current = null;
      setHifzRepeatDone(0);
      return loadAndPlay(surah, ayah, true);
    },
    [loadAndPlay]
  );

  const playVerseWithRepeat = useCallback(
    (surah: number, ayah: number, repeat?: HifzRepeatCount) => {
      const effectiveTarget = repeat ?? stateRef.current.hifzRepeatTarget;
      setHifzRepeatTargetState(effectiveTarget);
      setHifzRepeatDone(0);
      if (effectiveTarget !== 1) {
        hifzLoopRef.current = createAyahLoopState(surah, ayah, effectiveTarget);
        if (stateRef.current.reciter.mode !== 'ayah' && onFallbackReciter) {
          onFallbackReciter(getFallbackAyahReciterId(stateRef.current.reciter.riwayat));
        }
      } else {
        hifzLoopRef.current = null;
      }
      return loadAndPlay(surah, ayah, true);
    },
    [loadAndPlay, onFallbackReciter]
  );

  return {
    activeSurah,
    activeAyah,
    isPlaying,
    isBuffering,
    audioError,
    hasStarted,
    loopMode,
    sleepTimer,
    sleepSecondsLeft,
    currentTime,
    duration,
    talqeen,
    talqeenCountdown,
    hifzRepeatTarget,
    hifzRepeatDone,
    subscribeProgress,
    playVerse,
    playVerseWithRepeat,
    setHifzRepeatTarget,
    togglePlayPause,
    playNext,
    playPrev,
    seekTo,
    cycleLoopMode,
    setSleepTimer,
    updateTalqeen,
    skipTalqeenPause,
    startTalqeenSession,
  };
}
