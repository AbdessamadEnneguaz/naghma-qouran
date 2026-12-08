import React, {useEffect, useMemo, useRef, useState} from 'react';
import {
  Bookmark,
  Check,
  ChevronLeft,
  ChevronRight,
  Download,
  Loader2,
  Maximize2,
  Play,
  Search,
  Share2,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import type {
  BookmarkEntry,
  OfflineSurahRecord,
  QuranVerse,
  ReaderSettings,
  Reciter,
  SurahMeta,
} from '../types/quran';
import {
  filterSurahsByQuery,
  formatHizbLabel,
  stripLeadingBismillah,
  toArabicDigits,
  tokenizeVerseWords,
} from '../utils/quranLogic';
import {getVerseTextByRiwayat} from '../services/quranLoader';
import {
  ACTIVE_VERSE_ATTR,
  ACTIVE_WORD_ATTR,
  VERSE_KEY_ATTR,
  WORD_KEY_ATTR,
  isRectComfortablyInView,
  shouldAutoScrollToVerse,
  syncActiveVerseDomHighlight,
} from '../utils/verseHighlightDom';
import {computePageSwipeDrag, evaluatePageSwipeTurn} from '../utils/swipeSheetLogic';
import {triggerHaptic} from '../utils/haptics';
import {SurahCartoucheBanner} from './OrnamentalSvg';
import {MushafSettingsSheet} from './MushafSettingsSheet';
import type {AppLang, Translations} from '../i18n/translations';

const AyahMedallion: React.FC<{
  ayah: number;
  isBookmarked: boolean;
  isSajda?: boolean;
}> = ({ayah, isBookmarked, isSajda}) => {
  const digits = toArabicDigits(ayah);
  const svgFontSize = ayah >= 100 ? '9.5' : ayah >= 10 ? '11' : '13';

  return (
    <span
      className="inline-flex items-center justify-center align-baseline mx-1 whitespace-nowrap select-none"
      style={{verticalAlign: '-0.22em'}}
      aria-hidden="true"
    >
      {isSajda && (
        <span className="text-[0.72em] text-[#27784C] dark:text-[#52B77F] me-0.5 leading-none">
          ۩
        </span>
      )}
      <svg
        viewBox="0 0 36 36"
        className={`w-[1.28em] h-[1.28em] shrink-0 overflow-visible ${
          isBookmarked
            ? 'text-[#27784C] dark:text-[#52B77F]'
            : 'text-[#27784C] dark:text-[#52B77F]'
        }`}
      >
        <rect
          x="6.5"
          y="6.5"
          width="23"
          height="23"
          rx="4"
          fill="currentColor"
          fillOpacity={isBookmarked ? '0.14' : '0.07'}
          stroke="currentColor"
          strokeWidth="1.2"
        />
        <rect
          x="6.5"
          y="6.5"
          width="23"
          height="23"
          rx="4"
          fill="none"
          stroke="currentColor"
          strokeWidth="1"
          transform="rotate(45 18 18)"
        />
        <circle
          cx="18"
          cy="18"
          r="9.8"
          fill="none"
          stroke="currentColor"
          strokeWidth="0.7"
          strokeOpacity="0.5"
        />
        <text
          x="18"
          y="19"
          textAnchor="middle"
          dominantBaseline="central"
          fill="currentColor"
          className={
            isBookmarked
              ? 'text-[#27784C] dark:text-[#52B77F]'
              : 'text-[#142019] dark:text-[#F1F5F3]'
          }
          style={{
            fontFamily: 'var(--font-quran-scheherazade)',
            fontSize: `${svgFontSize}px`,
            fontWeight: 700,
          }}
        >
          {digits}
        </text>
      </svg>
    </span>
  );
};

const JUZ_START_PAGES = [
  1, 22, 42, 62, 82, 102, 121, 142, 162, 182, 201, 222, 242, 262, 282, 302, 322,
  342, 362, 382, 402, 422, 442, 462, 482, 502, 522, 542, 562, 582,
];

interface MushafViewProps {
  lang: AppLang;
  t: Translations;
  surahs: SurahMeta[];
  verses: QuranVerse[];
  warshTexts: string[] | null;
  translations: string[] | null;
  currentPage: number;
  currentSurahId: number;
  selectedAyahKey: string | null;
  playingSurah: number;
  playingAyah: number;
  isPlaying: boolean;
  settings: ReaderSettings;
  activeReciter: Reciter;
  bookmarks: BookmarkEntry[];
  offlineRecords: OfflineSurahRecord[];
  downloadProgress: {surah: number; completed: number; total: number} | null;
  focusMode: boolean;
  hifzMode: boolean;
  hifzFirstWordHint: boolean;
  revealedAyahKeys: Set<string>;
  matchedWordKeys: Set<string>;
  missedWordKeys: Set<string>;
  mistakePulseKey: string | null;
  onToggleFocusMode: () => void;
  onToggleFirstWordHint: () => void;
  onToggleRevealAyah: (ayahKey: string) => void;
  onRevealAllOnPage: (keys: string[]) => void;
  onMaskAllOnPage: () => void;
  onUpdateSettings: (patch: Partial<ReaderSettings>) => void;
  onChangePage: (page: number) => void;
  onChangeSurah: (surahId: number) => void;
  onOpenTafsir: (verse: QuranVerse) => void;
  onPlayAyah: (surah: number, ayah: number) => void;
  onToggleBookmark: (verse: QuranVerse) => void;
  onDownloadSurah: (surahMeta: SurahMeta) => void;
}

type ReaderBrowseTab = 'quran' | 'surah' | 'juz' | 'page';

const MushafViewInner: React.FC<MushafViewProps> = ({
  lang,
  t,
  surahs,
  verses,
  warshTexts,
  translations,
  currentPage,
  currentSurahId,
  selectedAyahKey,
  playingSurah,
  playingAyah,
  isPlaying,
  settings,
  activeReciter,
  bookmarks,
  offlineRecords,
  downloadProgress,
  focusMode,
  hifzMode,
  hifzFirstWordHint,
  revealedAyahKeys,
  matchedWordKeys,
  missedWordKeys,
  mistakePulseKey,
  onToggleFocusMode,
  onToggleFirstWordHint,
  onToggleRevealAyah,
  onRevealAllOnPage,
  onMaskAllOnPage,
  onUpdateSettings,
  onChangePage,
  onChangeSurah,
  onOpenTafsir,
  onPlayAyah,
  onToggleBookmark,
  onDownloadSurah,
}) => {
  const [browseTab, setBrowseTab] = useState<ReaderBrowseTab>('quran');
  const [settingsSheetOpen, setSettingsSheetOpen] = useState(false);
  const [surahQuery, setSurahQuery] = useState('');
  const [sharedKey, setSharedKey] = useState<string | null>(null);
  const [pageJumpInput, setPageJumpInput] = useState(String(currentPage));
  const [swipeDragX, setSwipeDragX] = useState(0);
  const swipeGestureRef = useRef<{
    active: boolean;
    pointerId: number | null;
    startX: number;
    startY: number;
    startMs: number;
    axisLocked: 'x' | 'y' | null;
    lastDx: number;
  }>({
    active: false,
    pointerId: null,
    startX: 0,
    startY: 0,
    startMs: 0,
    axisLocked: null,
    lastDx: 0,
  });
  const containerRef = useRef<HTMLDivElement | null>(null);
  const pageFrameRef = useRef<HTMLElement | null>(null);
  const surahSearchInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setPageJumpInput(String(currentPage));
    setSwipeDragX(0);
  }, [currentPage]);

  const surahMap = useMemo(() => {
    const map = new Map<number, SurahMeta>();
    for (const s of surahs) map.set(s.id, s);
    return map;
  }, [surahs]);

  const bookmarkIds = useMemo(
    () => new Set(bookmarks.map((b) => b.id)),
    [bookmarks]
  );

  const displayVerses = useMemo(
    () => verses.filter((v) => v.page === currentPage),
    [verses, currentPage]
  );

  const pageAyahKeys = useMemo(
    () => displayVerses.map((v) => `${v.surah}:${v.ayah}`),
    [displayVerses]
  );

  const primaryVerse = displayVerses[0];
  const headerSurahMeta = useMemo(() => {
    const surahStartingHere = displayVerses.find((v) => v.ayah === 1)?.surah;
    const idOnPage =
      surahStartingHere ||
      (displayVerses.some((v) => v.surah === currentSurahId)
        ? currentSurahId
        : primaryVerse?.surah || currentSurahId);
    return surahMap.get(idOnPage);
  }, [displayVerses, currentSurahId, primaryVerse?.surah, surahMap]);

  const isSurahDownloaded = useMemo(
    () =>
      !!headerSurahMeta &&
      offlineRecords.some(
        (r) => r.surah === headerSurahMeta.id && r.reciterId === activeReciter.id
      ),
    [headerSurahMeta, offlineRecords, activeReciter.id]
  );

  const isDownloadingThisSurah =
    !!headerSurahMeta && downloadProgress?.surah === headerSurahMeta.id;

  const hizbInfo = primaryVerse
    ? formatHizbLabel(primaryVerse.hizbQuarter)
    : {hizb: 1, quarter: 1};

  const surahGroups = useMemo(() => {
    const groups: Array<{surah: SurahMeta; items: QuranVerse[]}> = [];
    for (const v of displayVerses) {
      const last = groups[groups.length - 1];
      if (!last || last.surah.id !== v.surah) {
        const meta = surahMap.get(v.surah);
        if (meta) groups.push({surah: meta, items: [v]});
      } else {
        last.items.push(v);
      }
    }
    return groups;
  }, [displayVerses, surahMap]);

  const filteredSurahs = useMemo(
    () => filterSurahsByQuery(surahs, surahQuery),
    [surahs, surahQuery]
  );

  useEffect(() => {
    if (browseTab === 'surah') {
      const raf = requestAnimationFrame(() => {
        surahSearchInputRef.current?.focus();
      });
      return () => cancelAnimationFrame(raf);
    }
  }, [browseTab]);

  const fontClass =
    settings.font === 'amiri' ? 'font-quran-amiri' : 'font-quran-scheherazade';

  const lastScrolledPlayingRef = useRef<string | null>(null);
  const lastWordScrollMsRef = useRef<number>(0);
  const lastUserScrollMsRef = useRef<number>(0);

  useEffect(() => {
    const markUserScroll = () => {
      lastUserScrollMsRef.current = Date.now();
    };
    window.addEventListener('wheel', markUserScroll, {passive: true});
    window.addEventListener('touchmove', markUserScroll, {passive: true});
    return () => {
      window.removeEventListener('wheel', markUserScroll);
      window.removeEventListener('touchmove', markUserScroll);
    };
  }, []);

  useEffect(() => {
    if (!containerRef.current) return;
    syncActiveVerseDomHighlight(playingSurah, playingAyah, isPlaying, containerRef.current);

    if (!isPlaying) {
      lastScrolledPlayingRef.current = null;
      return;
    }
    const key = `${playingSurah}:${playingAyah}@${currentPage}`;
    if (lastScrolledPlayingRef.current === key) return;
    const el = containerRef.current.querySelector<HTMLElement>(
      `[${VERSE_KEY_ATTR}="${playingSurah}:${playingAyah}"]`
    );
    if (el) {
      lastScrolledPlayingRef.current = key;
      if (shouldAutoScrollToVerse(lastUserScrollMsRef.current, Date.now(), 3200)) {
        el.scrollIntoView({behavior: 'smooth', block: 'center'});
      }
    }
  }, [isPlaying, playingSurah, playingAyah, currentPage, displayVerses]);

  // Smoothly auto-scroll active word/line as reciter progresses ("ytla3 lktaba m3ah m3ah")
  useEffect(() => {
    if (!isPlaying || browseTab !== 'quran') return;
    const onActiveWordChanged = () => {
      if (!containerRef.current || typeof window === 'undefined') return;
      const now = Date.now();
      if (now - lastWordScrollMsRef.current < 550) return;
      if (!shouldAutoScrollToVerse(lastUserScrollMsRef.current, now, 3200)) return;

      const activeWordEl =
        containerRef.current.querySelector<HTMLElement>(`[${ACTIVE_WORD_ATTR}="true"]`) ??
        containerRef.current.querySelector<HTMLElement>(`[${ACTIVE_VERSE_ATTR}="true"]`);
      if (!activeWordEl) return;

      const rect = activeWordEl.getBoundingClientRect();
      if (
        !isRectComfortablyInView({
          top: rect.top,
          bottom: rect.bottom,
          viewportHeight: window.innerHeight,
          topMarginPx: 88,
          bottomReservedPx: 185,
        })
      ) {
        lastWordScrollMsRef.current = now;
        activeWordEl.scrollIntoView({behavior: 'smooth', block: 'center'});
      }
    };

    window.addEventListener('mihrab:active-word-changed', onActiveWordChanged);
    return () => {
      window.removeEventListener('mihrab:active-word-changed', onActiveWordChanged);
    };
  }, [isPlaying, browseTab]);

  useEffect(() => {
    if (!selectedAyahKey || !containerRef.current) return;
    const idx = displayVerses.findIndex(
      (v) => `${v.surah}:${v.ayah}` === selectedAyahKey
    );
    if (idx > 0 && shouldAutoScrollToVerse(lastUserScrollMsRef.current, Date.now(), 2500)) {
      const raf = requestAnimationFrame(() => {
        const el = containerRef.current?.querySelector<HTMLElement>(
          `[${VERSE_KEY_ATTR}="${selectedAyahKey}"]`
        );
        el?.scrollIntoView({behavior: 'smooth', block: 'center'});
      });
      return () => cancelAnimationFrame(raf);
    }
  }, [selectedAyahKey, displayVerses]);

  const handlePagePointerDown = (e: React.PointerEvent<HTMLElement>) => {
    if (browseTab !== 'quran' || settingsSheetOpen) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const target = e.target as HTMLElement;
    if (target.closest('button, input, select, a')) return;
    swipeGestureRef.current = {
      active: true,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      startMs: performance.now(),
      axisLocked: null,
      lastDx: 0,
    };
  };

  const handlePagePointerMove = (e: React.PointerEvent<HTMLElement>) => {
    const g = swipeGestureRef.current;
    if (!g.active || g.pointerId !== e.pointerId) return;
    const dx = e.clientX - g.startX;
    const dy = e.clientY - g.startY;
    if (!g.axisLocked) {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      g.axisLocked = Math.abs(dx) > Math.abs(dy) * 1.1 ? 'x' : 'y';
    }
    if (g.axisLocked !== 'x') return;
    g.lastDx = dx;
    setSwipeDragX(computePageSwipeDrag(dx, currentPage, 1, 604));
  };

  const finishPageSwipe = (e: React.PointerEvent<HTMLElement>) => {
    const g = swipeGestureRef.current;
    if (!g.active || g.pointerId !== e.pointerId) return;
    g.active = false;
    g.pointerId = null;
    if (g.axisLocked === 'x') {
      const elapsedMs = performance.now() - g.startMs;
      const result = evaluatePageSwipeTurn(g.lastDx, elapsedMs, currentPage, 1, 604);
      setSwipeDragX(0);
      if (result.direction) {
        triggerHaptic('light');
        onChangePage(result.targetPage);
      }
    } else {
      setSwipeDragX(0);
    }
    g.axisLocked = null;
    g.lastDx = 0;
  };

  const handleCanvasTap = (e: React.MouseEvent<HTMLDivElement>) => {
    if (browseTab !== 'quran' || settingsSheetOpen) return;
    const target = e.target as HTMLElement;
    if (
      target.closest(
        'button, [role="button"], select, input, a, [role="region"], [role="dialog"]'
      )
    ) {
      return;
    }
    onToggleFocusMode();
  };

  const handleVerseInteraction = (verse: QuranVerse) => {
    const ayahKey = `${verse.surah}:${verse.ayah}`;
    if (hifzMode && !revealedAyahKeys.has(ayahKey)) {
      onToggleRevealAyah(ayahKey);
      return;
    }
    onOpenTafsir(verse);
  };

  const formatVersePayload = (verse: QuranVerse) => {
    const text = getVerseTextByRiwayat(verse, settings.riwayat, warshTexts);
    const sMeta = surahMap.get(verse.surah);
    const tr = translations?.[verse.index];
    return `${text} ﴿${toArabicDigits(verse.ayah)}﴾${tr ? `\n"${tr}"` : ''}\n[${sMeta?.nameEn || verse.surah} ${verse.surah}:${verse.ayah} · Mihrab Noor]`;
  };

  const handleShareVerse = async (verse: QuranVerse) => {
    const key = `${verse.surah}:${verse.ayah}`;
    const payload = formatVersePayload(verse);
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
        await navigator.share({
          title: `Mihrab Noor ${verse.surah}:${verse.ayah}`,
          text: payload,
        });
      } else {
        await navigator.clipboard.writeText(payload);
      }
      setSharedKey(key);
      setTimeout(() => setSharedKey(null), 1800);
    } catch {
      try {
        await navigator.clipboard.writeText(payload);
        setSharedKey(key);
        setTimeout(() => setSharedKey(null), 1800);
      } catch {
        // ignore clipboard failure
      }
    }
  };

  const numFmt = (n: number) => (lang === 'ar' ? toArabicDigits(n) : String(n));

  return (
    <div
      ref={containerRef}
      onClick={handleCanvasTap}
      className={`min-h-[calc(100vh-52px)] mushaf-frame transition-all duration-300 ${
        focusMode ? 'pt-5 pb-16' : 'pt-2 sm:pt-4 pb-44 md:pb-32'
      }`}
    >
      {/* Top Reader Bar & Interactive Quran / Surah / Juz / Page Toggle */}
      <div
        className={`mx-auto max-w-3xl px-4 sm:px-8 transition-all duration-300 ${
          focusMode
            ? 'h-0 overflow-hidden opacity-0 pointer-events-none'
            : 'opacity-100 mb-3 sm:mb-4 space-y-2.5'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          {/* Interactive Segmented Toggle: Quran | Surah | Juz | Page */}
          <div
            role="tablist"
            aria-label="Mushaf Browse Modes"
            data-testid="mushaf-browse-toggle"
            className="inline-flex items-center rounded-xl bg-[#EAF1EC] dark:bg-[#15241D] border border-[#E2EAE5] dark:border-[#1E2E26] p-1"
          >
            {(
              [
                {id: 'quran', label: t.modeQuran},
                {id: 'surah', label: t.modeSurah},
                {id: 'juz', label: t.modeJuz},
                {id: 'page', label: t.modePage},
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                data-testid={`mushaf-tab-${tab.id}`}
                aria-selected={browseTab === tab.id}
                onClick={() => setBrowseTab(tab.id)}
                className={`px-3 sm:px-4 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                  browseTab === tab.id
                    ? 'bg-white dark:bg-[#111C17] text-[#27784C] dark:text-[#52B77F] shadow-sm border border-[#E2EAE5] dark:border-[#1E2E26]'
                    : 'text-[#5A6B62] dark:text-[#92A59B] hover:text-[#142019] dark:hover:text-[#F1F5F3]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Right Decluttered Controls: Quick Surah Search, Offline & Settings Buttons */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              data-testid="mushaf-surah-search-btn"
              onClick={() => {
                triggerHaptic('light');
                setBrowseTab((prev) => (prev === 'surah' ? 'quran' : 'surah'));
              }}
              aria-label={t.filterSurahPlaceholder}
              title={t.filterSurahPlaceholder}
              className={`h-11 px-3 sm:px-3.5 inline-flex items-center gap-1.5 rounded-2xl tactile-press text-xs font-semibold transition-all ${
                browseTab === 'surah'
                  ? 'btn-3d-emerald text-white'
                  : 'led-icon-tile text-[#27784C] dark:text-[#52B77F]'
              }`}
            >
              <Search className="h-[17px] w-[17px]" strokeWidth={1.9} />
              <span className="hidden sm:inline">{t.modeSurah}</span>
            </button>

            {headerSurahMeta && (
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('light');
                  onDownloadSurah(headerSurahMeta);
                }}
                disabled={isDownloadingThisSurah}
                title={isSurahDownloaded ? t.offlineReady : t.downloadSurahOffline}
                aria-label={isSurahDownloaded ? t.offlineReady : t.downloadSurahOffline}
                className={`h-11 w-11 flex items-center justify-center rounded-2xl tactile-press transition-all ${
                  isSurahDownloaded
                    ? 'btn-3d-emerald led-backdrop text-white'
                    : 'led-icon-tile text-[#27784C] dark:text-[#52B77F]'
                }`}
              >
                {isDownloadingThisSurah ? (
                  <Loader2 className="h-[18px] w-[18px] animate-spin" strokeWidth={1.85} />
                ) : isSurahDownloaded ? (
                  <Check className="h-[18px] w-[18px]" strokeWidth={2} />
                ) : (
                  <Download className="h-[18px] w-[18px]" strokeWidth={1.85} />
                )}
              </button>
            )}

            <button
              type="button"
              data-testid="mushaf-settings-trigger"
              onClick={() => {
                triggerHaptic('medium');
                setSettingsSheetOpen(true);
              }}
              aria-label={t.settingsBtn}
              title={t.settingsBtn}
              className="relative h-11 w-11 flex items-center justify-center rounded-2xl led-icon-tile text-[#27784C] dark:text-[#52B77F] tactile-press"
            >
              <SlidersHorizontal className="h-[19px] w-[19px]" strokeWidth={1.9} />
            </button>
          </div>
        </div>

        {/* Hifz Mode Active Strip */}
        {hifzMode && browseTab === 'quran' && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#27784C]/25 dark:border-[#52B77F]/30 bg-white dark:bg-[#111C17] px-3.5 py-2 text-xs">
            <span className="font-semibold text-[#27784C] dark:text-[#52B77F]">
              {t.hifzActiveBanner}
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={onToggleFirstWordHint}
                className={`px-2.5 py-1 rounded-lg font-semibold transition-colors ${
                  hifzFirstWordHint
                    ? 'bg-[#27784C] dark:bg-[#52B77F] text-white dark:text-[#0A110E]'
                    : 'bg-[#EAF1EC] dark:bg-[#1A1A1E] text-[#142019] dark:text-[#F1F5F3]'
                }`}
              >
                {t.hifzHintLabel}
              </button>
              <button
                type="button"
                onClick={() =>
                  revealedAyahKeys.size >= pageAyahKeys.length
                    ? onMaskAllOnPage()
                    : onRevealAllOnPage(pageAyahKeys)
                }
                className="px-2.5 py-1 rounded-lg bg-[#EAF1EC] dark:bg-[#1A1A1E] font-semibold text-[#142019] dark:text-[#F1F5F3]"
              >
                {revealedAyahKeys.size >= pageAyahKeys.length ? t.hideAll : t.revealAll}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Inline Tab: SURAH LIST */}
      {browseTab === 'surah' && (
        <div className="mx-auto max-w-3xl px-4 sm:px-8 space-y-3" data-testid="mushaf-surah-panel">
          <div className="relative">
            <Search
              strokeWidth={1.75}
              className="pointer-events-none absolute start-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#27784C] dark:text-[#52B77F]"
            />
            <input
              ref={surahSearchInputRef}
              type="text"
              data-testid="mushaf-surah-search-input"
              value={surahQuery}
              onChange={(e) => setSurahQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && filteredSurahs.length > 0) {
                  e.preventDefault();
                  onChangeSurah(filteredSurahs[0].id);
                  setBrowseTab('quran');
                }
              }}
              placeholder={t.filterSurahPlaceholder}
              aria-label={t.filterSurahPlaceholder}
              className="w-full rounded-xl border border-[#27784C]/35 dark:border-[#52B77F]/35 bg-white dark:bg-[#111C17] ps-10 pe-10 py-3 text-sm font-medium text-[#142019] dark:text-[#F1F5F3] focus:outline-none focus:ring-2 focus:ring-[#27784C]/35 dark:focus:ring-[#52B77F]/35"
            />
            {surahQuery && (
              <button
                type="button"
                onClick={() => setSurahQuery('')}
                aria-label={t.clear}
                className="absolute end-2.5 top-1/2 -translate-y-1/2 h-7 w-7 rounded-lg flex items-center justify-center text-[#5A6B62] hover:text-[#142019] dark:hover:text-[#F1F5F3]"
              >
                <X className="h-4 w-4" strokeWidth={1.75} />
              </button>
            )}
          </div>
          <div className="rounded-2xl border border-[#E2EAE5] dark:border-[#1E2E26] bg-white dark:bg-[#111C17] divide-y divide-[#E2EAE5] dark:divide-[#1E2E26] overflow-hidden">
            {filteredSurahs.map((s) => (
              <div
                key={s.id}
                className="w-full px-4 py-3 hover:bg-[#F4F7F5] dark:hover:bg-[#15241D] transition-colors flex items-center justify-between gap-3"
              >
                <button
                  type="button"
                  onClick={() => {
                    onChangeSurah(s.id);
                    setBrowseTab('quran');
                  }}
                  className="flex-1 text-start flex items-center justify-between gap-3 min-w-0"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="h-8 w-8 rounded-lg border border-[#E2EAE5] dark:border-[#1E2E26] bg-[#F4F7F5] dark:bg-[#15241D] text-xs font-semibold text-[#27784C] dark:text-[#52B77F] flex items-center justify-center tabular-nums shrink-0">
                      {String(s.id).padStart(2, '0')}
                    </span>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-[#142019] dark:text-[#F1F5F3] truncate">
                        {lang === 'ar' ? s.nameAr : s.nameEn}
                      </div>
                      <div className="text-xs text-[#5A6B62] dark:text-[#92A59B] tabular-nums">
                        {numFmt(s.totalAyahs)} {t.ayahsWord} · {t.pageShort} {numFmt(s.startPage)}
                      </div>
                    </div>
                  </div>
                  <span
                    dir="rtl"
                    className="font-quran-scheherazade text-lg text-[#142019] dark:text-[#F1F5F3] shrink-0"
                  >
                    {s.nameAr.replace('سُورَةُ ', '')}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onChangeSurah(s.id);
                    onPlayAyah(s.id, 1);
                    setBrowseTab('quran');
                  }}
                  aria-label={`${t.playSurah} ${lang === 'ar' ? s.nameAr : s.nameEn}`}
                  className="h-8 w-8 rounded-full border border-[#E2EAE5] dark:border-[#1E2E26] bg-[#F4F7F5] dark:bg-[#15241D] text-[#27784C] dark:text-[#52B77F] hover:bg-[#27784C] hover:text-white dark:hover:bg-[#52B77F] dark:hover:text-[#0A110E] flex items-center justify-center transition-colors shrink-0"
                >
                  <Play className="h-3.5 w-3.5 ms-0.5" strokeWidth={1.75} />
                </button>
              </div>
            ))}
            {filteredSurahs.length === 0 && (
              <div className="py-10 text-center text-sm text-[#5A6B62] dark:text-[#92A59B]">
                {t.noSurahMatch}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Inline Tab: JUZ LIST */}
      {browseTab === 'juz' && (
        <div className="mx-auto max-w-3xl px-4 sm:px-8" data-testid="mushaf-juz-panel">
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2.5">
            {JUZ_START_PAGES.map((startPage, idx) => {
              const juzNum = idx + 1;
              return (
                <button
                  key={juzNum}
                  type="button"
                  onClick={() => {
                    onChangePage(startPage);
                    setBrowseTab('quran');
                  }}
                  className="rounded-xl border border-[#E2EAE5] dark:border-[#1E2E26] bg-white dark:bg-[#111C17] p-3.5 text-start hover:border-[#27784C]/40 dark:hover:border-[#52B77F]/40 transition-colors space-y-1"
                >
                  <div className="text-xs font-semibold text-[#5A6B62] dark:text-[#92A59B] tabular-nums">
                    {t.juzWord} {numFmt(juzNum)}
                  </div>
                  <div className="font-quran-scheherazade text-base font-bold text-[#142019] dark:text-[#F1F5F3]">
                    الجزء {toArabicDigits(juzNum)}
                  </div>
                  <div className="text-xs text-[#27784C] dark:text-[#52B77F] tabular-nums">
                    {t.pageShort} {numFmt(startPage)}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Inline Tab: PAGE JUMPER */}
      {browseTab === 'page' && (
        <div className="mx-auto max-w-3xl px-4 sm:px-8" data-testid="mushaf-page-panel">
          <div className="rounded-2xl border border-[#E2EAE5] dark:border-[#1E2E26] bg-white dark:bg-[#111C17] p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-[#142019] dark:text-[#F1F5F3]">
                  {t.jumpToPageLabel}
                </h2>
                <p className="text-xs text-[#5A6B62] dark:text-[#92A59B] tabular-nums">
                  {t.pageWord} {numFmt(currentPage)} {t.ofWord} {numFmt(604)} ·{' '}
                  {lang === 'ar' ? 'الحزب' : 'Hizb'} {numFmt(hizbInfo.hizb)}
                </p>
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const num = Number(pageJumpInput);
                  if (Number.isFinite(num) && num >= 1 && num <= 604) {
                    onChangePage(Math.round(num));
                    setBrowseTab('quran');
                  }
                }}
                className="flex items-center gap-2"
              >
                <input
                  type="number"
                  min={1}
                  max={604}
                  value={pageJumpInput}
                  onChange={(e) => setPageJumpInput(e.target.value)}
                  aria-label={t.pageWord}
                  className="w-20 rounded-xl border border-[#E2EAE5] dark:border-[#1E2E26] bg-[#F4F7F5] dark:bg-[#0A110E] px-3 py-1.5 text-xs font-semibold text-[#142019] dark:text-[#F1F5F3] tabular-nums"
                />
                <button
                  type="submit"
                  className="rounded-xl bg-[#27784C] dark:bg-[#52B77F] px-4 py-1.5 text-xs font-semibold text-white dark:text-[#0A110E]"
                >
                  {t.goBtn}
                </button>
              </form>
            </div>
            <input
              type="range"
              min={1}
              max={604}
              value={currentPage}
              onChange={(e) => onChangePage(Number(e.target.value))}
              aria-label={t.jumpToPageLabel}
              className="w-full accent-[#27784C] dark:accent-[#52B77F] cursor-pointer"
            />
            <div className="flex flex-wrap gap-2 pt-1">
              {[
                {label: lang === 'ar' ? 'الفاتحة · ص ١' : 'Al-Fatihah · p.1', p: 1},
                {label: lang === 'ar' ? 'البقرة · ص ٢' : 'Al-Baqarah · p.2', p: 2},
                {label: lang === 'ar' ? 'الكهف · ص ٢٩٣' : 'Al-Kahf · p.293', p: 293},
                {label: lang === 'ar' ? 'يس · ص ٤٤٠' : 'Ya-Sin · p.440', p: 440},
                {label: lang === 'ar' ? 'الملك · ص ٥٦٢' : 'Al-Mulk · p.562', p: 562},
              ].map((item) => (
                <button
                  key={item.p}
                  type="button"
                  onClick={() => {
                    onChangePage(item.p);
                    setBrowseTab('quran');
                  }}
                  className="rounded-xl border border-[#E2EAE5] dark:border-[#1E2E26] bg-[#F4F7F5] dark:bg-[#0A110E] px-3.5 py-1.5 text-xs font-medium text-[#142019] dark:text-[#F1F5F3] hover:border-[#27784C] dark:hover:border-[#52B77F]"
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Main Editorial Paper Mushaf Reading Canvas */}
      {browseTab === 'quran' && (
        <div className="relative mx-auto max-w-4xl lg:px-14 pb-6" dir="ltr">
          {!focusMode && (
            <>
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('light');
                  onChangePage(Math.min(604, currentPage + 1));
                }}
                disabled={currentPage >= 604}
                aria-label={`${t.nextPage} (${Math.min(604, currentPage + 1)})`}
                className="hidden lg:flex absolute left-1 top-1/2 -translate-y-1/2 h-11 w-11 items-center justify-center rounded-full led-icon-tile text-[#27784C] dark:text-[#52B77F] disabled:opacity-25 tactile-press"
              >
                <ChevronLeft className="h-5 w-5" strokeWidth={1.85} />
              </button>
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('light');
                  onChangePage(Math.max(1, currentPage - 1));
                }}
                disabled={currentPage <= 1}
                aria-label={`${t.prevPage} (${Math.max(1, currentPage - 1)})`}
                className="hidden lg:flex absolute right-1 top-1/2 -translate-y-1/2 h-11 w-11 items-center justify-center rounded-full led-icon-tile text-[#27784C] dark:text-[#52B77F] disabled:opacity-25 tactile-press"
              >
                <ChevronRight className="h-5 w-5" strokeWidth={1.85} />
              </button>
            </>
          )}

          {/* Live Finger-Drag Directional Page Flip Indicator */}
          {Math.abs(swipeDragX) > 16 && (
            <div
              aria-hidden="true"
              className={`pointer-events-none absolute top-1/2 -translate-y-1/2 z-20 flex items-center gap-1.5 rounded-full btn-3d-emerald px-3.5 py-2 text-xs font-bold text-white shadow-lg ${
                swipeDragX > 0 ? 'left-4' : 'right-4'
              }`}
            >
              {swipeDragX > 0 ? (
                <>
                  <ChevronLeft className="h-4 w-4" />
                  <span>{numFmt(Math.min(604, currentPage + 1))}</span>
                </>
              ) : (
                <>
                  <span>{numFmt(Math.max(1, currentPage - 1))}</span>
                  <ChevronRight className="h-4 w-4" />
                </>
              )}
            </div>
          )}

          <article
            ref={pageFrameRef}
            data-testid="mushaf-page-frame"
            data-page={currentPage}
            dir={lang === 'ar' ? 'rtl' : 'ltr'}
            onPointerDown={handlePagePointerDown}
            onPointerMove={handlePagePointerMove}
            onPointerUp={finishPageSwipe}
            onPointerCancel={finishPageSwipe}
            style={{
              transform: `translate3d(${swipeDragX}px, 0, 0) rotate(${(swipeDragX * 0.014).toFixed(2)}deg)`,
              transition:
                swipeDragX === 0
                  ? 'transform 260ms cubic-bezier(0.22, 1, 0.36, 1)'
                  : 'none',
            }}
            className="touch-pan-y relative mx-2.5 my-1 sm:mx-auto max-w-3xl rounded-3xl surface-3d p-5 sm:p-10 overflow-hidden will-change-transform"
          >
            <div className="relative z-10 px-1 sm:px-3 py-1">
              {/* Quiet Madani Mushaf Page Header */}
              <div
                dir="rtl"
                data-testid="mushaf-top-header"
                className="flex items-center justify-between gap-2 text-xs font-medium text-[#5A6B62] dark:text-[#92A59B] px-2 sm:px-4 pt-0.5 pb-3 mb-4 sm:mb-6 border-b border-[#E2EAE5]/80 dark:border-[#1E2E26]/80 tabular-nums"
              >
                <span className="font-quran-scheherazade text-sm sm:text-base whitespace-nowrap truncate text-[#142019] dark:text-[#F1F5F3]">
                  {lang === 'ar'
                    ? headerSurahMeta?.nameAr.replace('سُورَةُ ', '')
                    : `${headerSurahMeta?.nameAr.replace('سُورَةُ ', '') || ''} · ${
                        headerSurahMeta?.transliteration || headerSurahMeta?.nameEn || ''
                      }`}
                </span>
                <span className="whitespace-nowrap">
                  {lang === 'ar'
                    ? `الجزء ${toArabicDigits(primaryVerse?.juz || 1)}`
                    : `الجزء ${toArabicDigits(primaryVerse?.juz || 1)} · Part ${
                        primaryVerse?.juz || 1
                      }`}
                </span>
              </div>

              {/* Surah Groups */}
              <div className="space-y-4 sm:space-y-6">
                {surahGroups.map(({surah, items}) => {
                  const startsAtBeginning = items[0]?.ayah === 1;
                  const showBismillah =
                    startsAtBeginning && surah.id !== 1 && surah.id !== 9;

                  return (
                    <div key={surah.id} className="space-y-2.5 sm:space-y-3.5">
                      {startsAtBeginning && (
                        <SurahCartoucheBanner
                          surah={surah}
                          lang={lang}
                          t={t}
                          onPlaySurah={() => onPlayAyah(surah.id, 1)}
                        />
                      )}

                      {showBismillah && (
                        <div
                          dir="rtl"
                          data-testid={`surah-bismillah-${surah.id}`}
                          className={`${fontClass} tracking-normal text-center text-[21px] sm:text-[26px] leading-[2.05] text-[#142019] dark:text-[#F1F5F3] py-0.5`}
                        >
                          بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ
                        </div>
                      )}

                      {settings.showTranslation ? (
                        <div className="divide-y divide-[#E2EAE5] dark:divide-[#1E2E26]">
                          {items.map((verse) => {
                            const ayahKey = `${verse.surah}:${verse.ayah}`;
                            const isActiveAudio =
                              isPlaying &&
                              playingSurah === verse.surah &&
                              playingAyah === verse.ayah;
                            const isSelected = selectedAyahKey === ayahKey || isActiveAudio;
                            const isBookmarked = bookmarkIds.has(ayahKey);
                            const isRevealed = !hifzMode || revealedAyahKeys.has(ayahKey);
                            const rawText = getVerseTextByRiwayat(
                              verse,
                              settings.riwayat,
                              warshTexts
                            );
                            const displayText =
                              settings.riwayat === 'hafs'
                                ? stripLeadingBismillah(rawText, verse.surah, verse.ayah)
                                : rawText;
                            const words = tokenizeVerseWords(displayText);

                            return (
                              <div
                                key={ayahKey}
                                data-ayah-key={ayahKey}
                                {...{[VERSE_KEY_ATTR]: ayahKey}}
                                {...(isActiveAudio ? {[ACTIVE_VERSE_ATTR]: 'true'} : {})}
                                className={`py-4 px-2.5 sm:px-4 rounded-xl transition-colors ${
                                  isSelected
                                    ? 'bg-[#27784C]/8 dark:bg-[#52B77F]/14'
                                    : 'hover:bg-[#F4F7F5] dark:hover:bg-[#15241D]'
                                }`}
                              >
                                <div className="flex items-center justify-between gap-2 mb-2.5">
                                  <span className="text-xs font-semibold text-[#27784C] dark:text-[#52B77F] tabular-nums">
                                    {verse.surah}:{verse.ayah}
                                    {verse.sajda && (
                                      <span className="ms-1.5">· Sajdah ۩</span>
                                    )}
                                  </span>

                                  <button
                                    type="button"
                                    onClick={() => onOpenTafsir(verse)}
                                    className="text-xs font-medium text-[#5A6B62] dark:text-[#92A59B] hover:text-[#27784C] dark:hover:text-[#52B77F]"
                                  >
                                    {t.tafsir}
                                  </button>
                                </div>

                                <div
                                  role="button"
                                  tabIndex={0}
                                  onClick={() => handleVerseInteraction(verse)}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter' || e.key === ' ') {
                                      e.preventDefault();
                                      handleVerseInteraction(verse);
                                    }
                                  }}
                                  dir="rtl"
                                  className={`w-full text-right ${fontClass} mushaf-script-flow tracking-normal text-[#142019] dark:text-[#F1F5F3] cursor-pointer`}
                                  style={
                                    {
                                      '--q-size': `${settings.fontSize}px`,
                                      '--q-lh': String(settings.lineHeight),
                                    } as React.CSSProperties
                                  }
                                >
                                  {words.map((word, wIdx) => {
                                    const wKey = `${ayahKey}:${wIdx}`;
                                    const isWordMatched = matchedWordKeys.has(wKey);
                                    const isWordMissed =
                                      missedWordKeys.has(wKey) || mistakePulseKey === wKey;
                                    const isWordVisible =
                                      isRevealed ||
                                      isWordMatched ||
                                      (hifzFirstWordHint && wIdx === 0);

                                    return (
                                      <React.Fragment key={wKey}>
                                        <span
                                          {...{[WORD_KEY_ATTR]: wKey}}
                                          className={`inline tracking-normal transition-colors duration-150 rounded-sm ${
                                            !isWordVisible
                                              ? 'blur-[7px] opacity-25 select-none'
                                              : isWordMissed
                                                ? 'bg-rose-500/20 text-rose-600 dark:text-rose-300 underline decoration-rose-400 underline-offset-8 animate-pulse'
                                                : isWordMatched
                                                  ? 'text-[#27784C] dark:text-[#52B77F]'
                                                  : ''
                                          }`}
                                        >
                                          {word}
                                        </span>{' '}
                                      </React.Fragment>
                                    );
                                  })}
                                  <span className="inline-block whitespace-nowrap align-baseline mx-1 text-[0.8em] leading-none text-[#27784C] dark:text-[#52B77F]">
                                    ﴿{toArabicDigits(verse.ayah)}﴾
                                  </span>
                                </div>

                                {translations && translations[verse.index] && (
                                  <p
                                    dir="ltr"
                                    className={`mt-2.5 text-sm leading-relaxed text-[#5A6B62] dark:text-[#A1A1AA] text-left transition-all duration-300 ${
                                      !isRevealed ? 'blur-[4px] opacity-25 select-none' : ''
                                    }`}
                                  >
                                    {translations[verse.index]}
                                  </p>
                                )}

                                {/* Clean Unboxed Action Icons */}
                                <div className="mt-3.5 flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => onPlayAyah(verse.surah, verse.ayah)}
                                    aria-label={`Play Ayah ${verse.surah}:${verse.ayah}`}
                                    className="h-9 w-9 flex items-center justify-center rounded-xl text-[#5A6B62] dark:text-[#92A59B] hover:bg-[#EAF1EC] dark:hover:bg-[#192A22] hover:text-[#27784C] dark:hover:text-[#52B77F] transition-colors"
                                  >
                                    <Play className="h-4 w-4 ms-0.5" strokeWidth={1.6} />
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => onToggleBookmark(verse)}
                                    aria-label={`Bookmark Ayah ${verse.surah}:${verse.ayah}`}
                                    className={`h-9 w-9 flex items-center justify-center rounded-xl transition-colors ${
                                      isBookmarked
                                        ? 'bg-[#27784C] dark:bg-[#52B77F] text-white dark:text-[#0A110E]'
                                        : 'text-[#5A6B62] dark:text-[#92A59B] hover:bg-[#EAF1EC] dark:hover:bg-[#192A22] hover:text-[#27784C] dark:hover:text-[#52B77F]'
                                    }`}
                                  >
                                    <Bookmark className="h-4 w-4" strokeWidth={1.6} />
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => void handleShareVerse(verse)}
                                    aria-label={`Share Ayah ${verse.surah}:${verse.ayah}`}
                                    className="h-9 w-9 flex items-center justify-center rounded-xl text-[#5A6B62] dark:text-[#92A59B] hover:bg-[#EAF1EC] dark:hover:bg-[#192A22] hover:text-[#27784C] dark:hover:text-[#52B77F] transition-colors"
                                  >
                                    {sharedKey === ayahKey ? (
                                      <Check className="h-4 w-4 text-[#27784C] dark:text-[#52B77F]" strokeWidth={1.75} />
                                    ) : (
                                      <Share2 className="h-4 w-4" strokeWidth={1.6} />
                                    )}
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      ) : (
                        /* Authentic Continuous Justified Madani Mushaf RTL Block */
                        <div
                          dir="rtl"
                          data-testid={`mushaf-justified-block-${surah.id}`}
                          className={`${fontClass} mushaf-script-flow mushaf-justified px-3 sm:px-6 text-[#142019] dark:text-[#F1F5F3]`}
                          style={
                            {
                              '--q-size': `${settings.fontSize}px`,
                              '--q-lh': String(settings.lineHeight),
                            } as React.CSSProperties
                          }
                        >
                          {items.map((verse) => {
                            const ayahKey = `${verse.surah}:${verse.ayah}`;
                            const isActiveAudio =
                              playingSurah === verse.surah &&
                              playingAyah === verse.ayah &&
                              isPlaying;
                            const isSelected = selectedAyahKey === ayahKey || isActiveAudio;
                            const isBookmarked = bookmarkIds.has(ayahKey);
                            const isRevealed = !hifzMode || revealedAyahKeys.has(ayahKey);
                            const rawText = getVerseTextByRiwayat(
                              verse,
                              settings.riwayat,
                              warshTexts
                            );
                            const displayText =
                              settings.riwayat === 'hafs'
                                ? stripLeadingBismillah(rawText, verse.surah, verse.ayah)
                                : rawText;
                            const words = tokenizeVerseWords(displayText);

                            return (
                              <span
                                key={ayahKey}
                                data-ayah-key={ayahKey}
                                {...{[VERSE_KEY_ATTR]: ayahKey}}
                                {...(isActiveAudio ? {[ACTIVE_VERSE_ATTR]: 'true'} : {})}
                                role="button"
                                tabIndex={0}
                                onClick={() => handleVerseInteraction(verse)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter' || e.key === ' ') {
                                    e.preventDefault();
                                    handleVerseInteraction(verse);
                                  }
                                }}
                                aria-label={`Ayah ${verse.surah}:${verse.ayah}`}
                                className={`inline px-0.5 [box-decoration-break:clone] tracking-normal rounded transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#27784C] dark:focus-visible:ring-[#52B77F] ${
                                  isSelected
                                    ? 'bg-[#27784C]/12 dark:bg-[#52B77F]/18'
                                    : '[@media(hover:hover)]:hover:bg-[#27784C]/6 dark:[@media(hover:hover)]:hover:bg-[#52B77F]/10'
                                }`}
                              >
                                {words.map((word, wIdx) => {
                                  const wKey = `${ayahKey}:${wIdx}`;
                                  const isWordMatched = matchedWordKeys.has(wKey);
                                  const isWordMissed =
                                    missedWordKeys.has(wKey) || mistakePulseKey === wKey;
                                  const isWordVisible =
                                    isRevealed ||
                                    isWordMatched ||
                                    (hifzFirstWordHint && wIdx === 0);

                                  return (
                                    <React.Fragment key={wKey}>
                                      <span
                                        {...{[WORD_KEY_ATTR]: wKey}}
                                        className={`inline tracking-normal transition-colors duration-150 rounded-sm ${
                                          !isWordVisible
                                            ? 'blur-[7px] opacity-25 select-none'
                                            : isWordMissed
                                              ? 'bg-rose-500/20 text-rose-600 dark:text-rose-300 underline decoration-rose-400 underline-offset-8 animate-pulse'
                                              : isWordMatched
                                                ? 'text-[#27784C] dark:text-[#52B77F]'
                                                : ''
                                        }`}
                                      >
                                        {word}
                                      </span>
                                      {wIdx < words.length - 1 ? ' ' : '\u00A0'}
                                    </React.Fragment>
                                  );
                                })}
                                <AyahMedallion
                                  ayah={verse.ayah}
                                  isBookmarked={isBookmarked}
                                  isSajda={verse.sajda}
                                />{' '}
                              </span>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Bottom Page Navigation Footer */}
              <div
                dir="ltr"
                className={`mt-6 sm:mt-8 pt-3.5 sm:pt-4 px-2 sm:px-4 pb-0.5 border-t border-[#E2EAE5] dark:border-[#1E2E26] flex items-center justify-between gap-2 sm:gap-4 transition-opacity duration-300 ${
                  focusMode ? 'opacity-30 hover:opacity-100' : 'opacity-100'
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('light');
                    onChangePage(Math.min(604, currentPage + 1));
                  }}
                  disabled={currentPage >= 604}
                  className="min-h-[42px] inline-flex items-center gap-1 sm:gap-1.5 rounded-xl surface-3d tactile-press px-3.5 sm:px-4 py-1.5 text-xs sm:text-sm font-semibold text-[#142019] dark:text-[#F1F5F3] disabled:opacity-35 hover:border-[#27784C] dark:hover:border-[#52B77F] whitespace-nowrap"
                >
                  <ChevronLeft className="h-4 w-4" strokeWidth={1.75} />
                  <span>{t.nextPage}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('light');
                    setBrowseTab('page');
                  }}
                  className="min-h-[40px] inline-flex items-center justify-center gap-1.5 px-4 py-1 rounded-xl led-icon-tile text-[#27784C] dark:text-[#52B77F] tabular-nums tactile-press whitespace-nowrap"
                >
                  <span className="font-quran-scheherazade text-base sm:text-lg leading-none">
                    {toArabicDigits(currentPage)} / ٦٠٤
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('light');
                    onChangePage(Math.max(1, currentPage - 1));
                  }}
                  disabled={currentPage <= 1}
                  className="min-h-[42px] inline-flex items-center gap-1 sm:gap-1.5 rounded-xl surface-3d tactile-press px-3.5 sm:px-4 py-1.5 text-xs sm:text-sm font-semibold text-[#142019] dark:text-[#F1F5F3] disabled:opacity-35 hover:border-[#27784C] dark:hover:border-[#52B77F] whitespace-nowrap"
                >
                  <span>{t.prevPage}</span>
                  <ChevronRight className="h-4 w-4" strokeWidth={1.75} />
                </button>
              </div>
            </div>
          </article>
        </div>
      )}

      {/* Subtle Corner Chip to Exit Tap-to-Focus Mode */}
      {focusMode && (
        <button
          type="button"
          onClick={onToggleFocusMode}
          className="fixed bottom-5 right-5 z-40 inline-flex items-center gap-1.5 rounded-full border border-[#E2EAE5] dark:border-[#1E2E26] bg-white dark:bg-[#111C17] px-3.5 py-2 text-xs font-semibold text-[#142019] dark:text-[#F1F5F3] shadow-lg"
        >
          <Maximize2 className="h-3.5 w-3.5 text-[#27784C] dark:text-[#52B77F]" strokeWidth={1.5} />
          <span>{t.exitFocus}</span>
        </button>
      )}

      <MushafSettingsSheet
        isOpen={settingsSheetOpen}
        lang={lang}
        t={t}
        settings={settings}
        onUpdateSettings={onUpdateSettings}
        onClose={() => setSettingsSheetOpen(false)}
      />
    </div>
  );
};

export const MushafView = React.memo(MushafViewInner);
