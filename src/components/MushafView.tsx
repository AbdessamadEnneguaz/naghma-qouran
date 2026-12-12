import React, {useEffect, useMemo, useRef, useState} from 'react';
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
import {
  IslamicGeometricWatermarkSvg,
  MushafCornerOrnament,
  SurahCartoucheBanner,
} from './OrnamentalSvg';
import {MushafSettingsSheet} from './MushafSettingsSheet';
import {
  MihrabBookmarkIcon,
  MihrabCheckIcon,
  MihrabChevronLeftIcon,
  MihrabChevronRightIcon,
  MihrabCloseIcon,
  MihrabDownloadIcon,
  MihrabEyeIcon,
  MihrabEyeOffIcon,
  MihrabLoaderIcon,
  MihrabMaximizeIcon,
  MihrabPlayIcon,
  MihrabSearchIcon,
  MihrabShareIcon,
  MihrabSlidersIcon,
} from './MihrabIcons';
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
        <span className="text-[0.72em] text-[#0B5D3E] dark:text-[#E8C66B] me-0.5 leading-none">
          ۩
        </span>
      )}
      <svg
        viewBox="0 0 36 36"
        className="w-[1.28em] h-[1.28em] shrink-0 overflow-visible text-[#0B5D3E] dark:text-[#E8C66B]"
      >
        <rect
          x="6.5"
          y="6.5"
          width="23"
          height="23"
          rx="4"
          fill="currentColor"
          fillOpacity={isBookmarked ? '0.24' : '0.1'}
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
          strokeOpacity="0.6"
        />
        <text
          x="18"
          y="19"
          textAnchor="middle"
          dominantBaseline="central"
          fill="currentColor"
          className={
            isBookmarked
              ? 'text-[#0B5D3E] dark:text-[#FFEFA8]'
              : 'text-[#0D1914] dark:text-[#F5DA8B]'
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
  onToggleHifzMode?: () => void;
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
  onToggleHifzMode,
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
  const [pageTurnAnim, setPageTurnAnim] = useState<'next' | 'prev' | null>(null);
  const prevPageRef = useRef(currentPage);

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

    const prev = prevPageRef.current;
    if (prev !== currentPage) {
      const dir = currentPage > prev ? 'next' : 'prev';
      prevPageRef.current = currentPage;
      setPageTurnAnim(dir);
      const timer = window.setTimeout(() => {
        setPageTurnAnim(null);
      }, 420);
      return () => window.clearTimeout(timer);
    }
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
            className="inline-flex items-center rounded-xl bg-[#E7EFEA] dark:bg-[#0E1713] border border-[#CFE0D6] dark:border-[#1F352B] p-1 backdrop-blur-md"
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
                    ? 'btn-3d-emerald text-[#F3F6F4] shadow-sm'
                    : 'text-[#4A6257] dark:text-[#94ADA2] hover:text-[#0D1914] dark:hover:text-[#F3F6F4]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Right Decluttered Controls */}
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
                  ? 'btn-3d-emerald text-[#F3F6F4]'
                  : 'led-icon-tile text-[#0B5D3E] dark:text-[#E8C66B]'
              }`}
            >
              <MihrabSearchIcon className="h-[17px] w-[17px]" strokeWidth={1.9} />
              <span className="hidden sm:inline">{t.modeSurah}</span>
            </button>

            {onToggleHifzMode && (
              <button
                type="button"
                data-testid="mushaf-hifz-toggle"
                onClick={() => {
                  triggerHaptic('light');
                  onToggleHifzMode();
                }}
                aria-pressed={hifzMode}
                aria-label={t.hifzMode}
                title={t.hifzMode}
                className={`h-11 w-11 flex items-center justify-center rounded-2xl tactile-press transition-all ${
                  hifzMode
                    ? 'btn-3d-emerald led-backdrop text-[#E8C66B]'
                    : 'led-icon-tile text-[#0B5D3E] dark:text-[#E8C66B]'
                }`}
              >
                {hifzMode ? (
                  <MihrabEyeOffIcon className="h-[18px] w-[18px]" strokeWidth={1.85} />
                ) : (
                  <MihrabEyeIcon className="h-[18px] w-[18px]" strokeWidth={1.85} />
                )}
              </button>
            )}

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
                    ? 'btn-3d-emerald led-backdrop text-[#E8C66B]'
                    : 'led-icon-tile text-[#0B5D3E] dark:text-[#E8C66B]'
                }`}
              >
                {isDownloadingThisSurah ? (
                  <MihrabLoaderIcon className="h-[18px] w-[18px] animate-spin" strokeWidth={1.85} />
                ) : isSurahDownloaded ? (
                  <MihrabCheckIcon className="h-[18px] w-[18px]" strokeWidth={2} />
                ) : (
                  <MihrabDownloadIcon className="h-[18px] w-[18px]" strokeWidth={1.85} />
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
              className="relative h-11 w-11 flex items-center justify-center rounded-2xl led-icon-tile text-[#0B5D3E] dark:text-[#E8C66B] tactile-press"
            >
              <MihrabSlidersIcon className="h-[19px] w-[19px]" strokeWidth={1.9} />
            </button>
          </div>
        </div>

        {/* Hifz Mode Active Strip */}
        {hifzMode && browseTab === 'quran' && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#0B5D3E]/28 dark:border-[#E8C66B]/28 bg-white/90 dark:bg-[#0E1713]/85 backdrop-blur-md px-3.5 py-2 text-xs">
            <span className="font-semibold text-[#0B5D3E] dark:text-[#E8C66B]">
              {t.hifzActiveBanner}
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={onToggleFirstWordHint}
                className={`px-2.5 py-1 rounded-lg font-semibold transition-colors ${
                  hifzFirstWordHint
                    ? 'btn-3d-emerald text-[#F3F6F4]'
                    : 'bg-[#E7EFEA] dark:bg-[#13211C] text-[#0D1914] dark:text-[#F3F6F4]'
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
                className="px-2.5 py-1 rounded-lg bg-[#E7EFEA] dark:bg-[#13211C] font-semibold text-[#0D1914] dark:text-[#F3F6F4]"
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
            <MihrabSearchIcon
              strokeWidth={1.75}
              className="pointer-events-none absolute start-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#0B5D3E] dark:text-[#E8C66B]"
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
              className="w-full rounded-xl border border-[#CFE0D6] dark:border-[#1F352B] bg-white dark:bg-[#0E1713] ps-10 pe-10 py-3 text-sm font-medium text-[#0D1914] dark:text-[#F3F6F4] focus:outline-none focus:ring-2 focus:ring-[#0B5D3E]/35 dark:focus:ring-[#E8C66B]/35"
            />
            {surahQuery && (
              <button
                type="button"
                onClick={() => setSurahQuery('')}
                aria-label={t.clear}
                className="absolute end-2.5 top-1/2 -translate-y-1/2 h-7 w-7 rounded-lg flex items-center justify-center text-[#4A6257] dark:text-[#94ADA2] hover:text-[#0D1914] dark:hover:text-[#F3F6F4]"
              >
                <MihrabCloseIcon className="h-4 w-4" strokeWidth={1.75} />
              </button>
            )}
          </div>
          <div className="rounded-2xl border border-[#CFE0D6] dark:border-[#1F352B] bg-white/95 dark:bg-[#0E1713]/90 backdrop-blur-md divide-y divide-[#E7EFEA] dark:divide-[#1F352B] overflow-hidden">
            {filteredSurahs.map((s) => (
              <div
                key={s.id}
                className="w-full px-4 py-3 hover:bg-[#F3F7F4] dark:hover:bg-[#13211C] transition-colors flex items-center justify-between gap-3"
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
                    <span className="h-8 w-8 rounded-lg border border-[#CFE0D6] dark:border-[#1F352B] bg-[#E7EFEA] dark:bg-[#13211C] text-xs font-semibold text-[#0B5D3E] dark:text-[#E8C66B] flex items-center justify-center tabular-nums shrink-0">
                      {String(s.id).padStart(2, '0')}
                    </span>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-[#0D1914] dark:text-[#F3F6F4] truncate">
                        {lang === 'ar' ? s.nameAr : s.nameEn}
                      </div>
                      <div className="text-xs text-[#4A6257] dark:text-[#94ADA2] tabular-nums">
                        {numFmt(s.totalAyahs)} {t.ayahsWord} · {t.pageShort} {numFmt(s.startPage)}
                      </div>
                    </div>
                  </div>
                  <span
                    dir="rtl"
                    className="font-quran-scheherazade text-lg text-[#0D1914] dark:text-[#F2D584] shrink-0"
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
                  className="h-8 w-8 rounded-full border border-[#CFE0D6] dark:border-[#1F352B] bg-[#E7EFEA] dark:bg-[#13211C] text-[#0B5D3E] dark:text-[#E8C66B] hover:bg-[#0B5D3E] hover:text-white dark:hover:bg-[#E8C66B] dark:hover:text-[#080C0A] flex items-center justify-center transition-colors shrink-0"
                >
                  <MihrabPlayIcon className="h-3.5 w-3.5 ms-0.5" strokeWidth={1.75} />
                </button>
              </div>
            ))}
            {filteredSurahs.length === 0 && (
              <div className="py-10 text-center text-sm text-[#4A6257] dark:text-[#94ADA2]">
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
                  className="rounded-xl surface-3d surface-3d-interactive p-3.5 text-start space-y-1"
                >
                  <div className="text-xs font-semibold text-[#4A6257] dark:text-[#94ADA2] tabular-nums">
                    {t.juzWord} {numFmt(juzNum)}
                  </div>
                  <div className="font-quran-scheherazade text-base font-bold text-[#0D1914] dark:text-[#F2D584]">
                    الجزء {toArabicDigits(juzNum)}
                  </div>
                  <div className="text-xs text-[#0B5D3E] dark:text-[#34D399] tabular-nums">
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
          <div className="rounded-2xl surface-3d p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-[#0D1914] dark:text-[#F3F6F4]">
                  {t.jumpToPageLabel}
                </h2>
                <p className="text-xs text-[#4A6257] dark:text-[#94ADA2] tabular-nums">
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
                  className="w-20 rounded-xl border border-[#CFE0D6] dark:border-[#1F352B] bg-[#F3F7F4] dark:bg-[#080C0A] px-3 py-1.5 text-xs font-semibold text-[#0D1914] dark:text-[#F3F6F4] tabular-nums"
                />
                <button
                  type="submit"
                  className="rounded-xl btn-3d-emerald px-4 py-1.5 text-xs font-semibold text-[#F3F6F4]"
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
              className="w-full accent-[#0B5D3E] dark:accent-[#E8C66B] cursor-pointer"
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
                  className="rounded-xl border border-[#CFE0D6] dark:border-[#1F352B] bg-[#F3F7F4] dark:bg-[#080C0A] px-3.5 py-1.5 text-xs font-medium text-[#0D1914] dark:text-[#F3F6F4] hover:border-[#0B5D3E] dark:hover:border-[#E8C66B]"
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Main Framed ("Cadre") & Page-Turn Animated Mushaf Canvas */}
      {browseTab === 'quran' && (
        <div className="relative mx-auto max-w-4xl lg:px-14 pb-6" dir="ltr">
          {!focusMode && (
            <>
              <button
                type="button"
                data-testid="mushaf-desktop-next-btn"
                onClick={() => {
                  triggerHaptic('light');
                  onChangePage(Math.min(604, currentPage + 1));
                }}
                disabled={currentPage >= 604}
                aria-label={`${t.nextPage} (${Math.min(604, currentPage + 1)})`}
                className="hidden lg:flex absolute left-1 top-1/2 -translate-y-1/2 h-11 w-11 items-center justify-center rounded-full led-icon-tile text-[#0B5D3E] dark:text-[#E8C66B] disabled:opacity-25 tactile-press"
              >
                <MihrabChevronLeftIcon className="h-5 w-5" strokeWidth={1.85} />
              </button>
              <button
                type="button"
                data-testid="mushaf-desktop-prev-btn"
                onClick={() => {
                  triggerHaptic('light');
                  onChangePage(Math.max(1, currentPage - 1));
                }}
                disabled={currentPage <= 1}
                aria-label={`${t.prevPage} (${Math.max(1, currentPage - 1)})`}
                className="hidden lg:flex absolute right-1 top-1/2 -translate-y-1/2 h-11 w-11 items-center justify-center rounded-full led-icon-tile text-[#0B5D3E] dark:text-[#E8C66B] disabled:opacity-25 tactile-press"
              >
                <MihrabChevronRightIcon className="h-5 w-5" strokeWidth={1.85} />
              </button>
            </>
          )}

          {/* Live Finger-Drag Directional Page Flip Indicator */}
          {Math.abs(swipeDragX) > 16 && (
            <div
              aria-hidden="true"
              className={`pointer-events-none absolute top-1/2 -translate-y-1/2 z-20 flex items-center gap-1.5 rounded-full btn-3d-emerald px-3.5 py-2 text-xs font-bold text-[#E8C66B] shadow-lg ${
                swipeDragX > 0 ? 'left-4' : 'right-4'
              }`}
            >
              {swipeDragX > 0 ? (
                <>
                  <MihrabChevronLeftIcon className="h-4 w-4" />
                  <span>{numFmt(Math.min(604, currentPage + 1))}</span>
                </>
              ) : (
                <>
                  <span>{numFmt(Math.max(1, currentPage - 1))}</span>
                  <MihrabChevronRightIcon className="h-4 w-4" />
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
            style={
              swipeDragX !== 0
                ? {
                    transform: `translate3d(${swipeDragX}px, 0, 0) rotate(${(swipeDragX * 0.014).toFixed(2)}deg)`,
                    transition: 'none',
                  }
                : undefined
            }
            className={`touch-pan-y relative mx-2.5 my-1 sm:mx-auto max-w-3xl rounded-3xl mushaf-cadre-paper p-5 sm:p-10 overflow-hidden will-change-transform ${
              swipeDragX === 0 && pageTurnAnim === 'next'
                ? 'animate-page-turn-next'
                : swipeDragX === 0 && pageTurnAnim === 'prev'
                  ? 'animate-page-turn-prev'
                  : ''
            }`}
          >
            {/* Subtle High-End Islamic Geometric Lattice Watermark */}
            <IslamicGeometricWatermarkSvg
              patternId={`mushafGeo-${currentPage}`}
              className="pointer-events-none absolute inset-0 w-full h-full text-[#0B5D3E]/[0.04] dark:text-[#E8C66B]/[0.045]"
            />

            {/* Ornamental 4-Corner Arabesque Cadre Overlay */}
            <div
              data-testid="mushaf-ornamental-cadre"
              aria-hidden="true"
              className="pointer-events-none absolute inset-2.5 sm:inset-3.5 rounded-2xl border border-[#0B5D3E]/25 dark:border-[#E8C66B]/22"
            >
              <MushafCornerOrnament
                position="top-left"
                className="absolute -top-1 -left-1 w-9 h-9 sm:w-12 sm:h-12 text-[#0B5D3E]/60 dark:text-[#E8C66B]/65"
              />
              <MushafCornerOrnament
                position="top-right"
                className="absolute -top-1 -right-1 w-9 h-9 sm:w-12 sm:h-12 text-[#0B5D3E]/60 dark:text-[#E8C66B]/65"
              />
              <MushafCornerOrnament
                position="bottom-left"
                className="absolute -bottom-1 -left-1 w-9 h-9 sm:w-12 sm:h-12 text-[#0B5D3E]/60 dark:text-[#E8C66B]/65"
              />
              <MushafCornerOrnament
                position="bottom-right"
                className="absolute -bottom-1 -right-1 w-9 h-9 sm:w-12 sm:h-12 text-[#0B5D3E]/60 dark:text-[#E8C66B]/65"
              />
            </div>

            <div className="relative z-10 px-2 sm:px-4 py-1.5">
              {/* Quiet Framed Madani Mushaf Page Header */}
              <div
                dir="rtl"
                data-testid="mushaf-top-header"
                className="flex items-center justify-between gap-2 text-xs font-medium text-[#4A6257] dark:text-[#94ADA2] px-2 sm:px-4 pt-1 pb-3 mb-4 sm:mb-6 border-b border-[#0B5D3E]/20 dark:border-[#E8C66B]/20 tabular-nums"
              >
                <span className="font-quran-scheherazade text-sm sm:text-base whitespace-nowrap truncate text-[#0D1914] dark:text-[#E8C66B]">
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
                          className={`${fontClass} tracking-normal text-center text-[21px] sm:text-[26px] leading-[2.05] text-[#0D1914] dark:text-[#F2D584] quran-gold-glow py-0.5`}
                        >
                          بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ
                        </div>
                      )}

                      {settings.showTranslation ? (
                        <div className="divide-y divide-[#CFE0D6]/80 dark:divide-[#1F352B]">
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
                                    ? 'bg-[#0B5D3E]/10 dark:bg-[#10B981]/14 ring-1 ring-[#0B5D3E]/20 dark:ring-[#E8C66B]/22'
                                    : 'hover:bg-[#E7EFEA]/60 dark:hover:bg-[#13211C]/70'
                                }`}
                              >
                                <div className="flex items-center justify-between gap-2 mb-2.5">
                                  <span className="text-xs font-semibold text-[#0B5D3E] dark:text-[#E8C66B] tabular-nums">
                                    {verse.surah}:{verse.ayah}
                                    {verse.sajda && (
                                      <span className="ms-1.5">· Sajdah ۩</span>
                                    )}
                                  </span>

                                  <button
                                    type="button"
                                    onClick={() => onOpenTafsir(verse)}
                                    className="text-xs font-medium text-[#4A6257] dark:text-[#94ADA2] hover:text-[#0B5D3E] dark:hover:text-[#E8C66B]"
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
                                  className={`w-full text-right ${fontClass} mushaf-script-flow tracking-normal text-[#0D1914] dark:text-[#F2D584] quran-gold-glow cursor-pointer`}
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
                                                ? 'bg-rose-500/20 text-rose-700 dark:text-rose-300 underline decoration-rose-400 underline-offset-8 animate-pulse'
                                                : isWordMatched
                                                  ? 'text-[#0B5D3E] dark:text-[#FFEFA8]'
                                                  : ''
                                          }`}
                                        >
                                          {word}
                                        </span>{' '}
                                      </React.Fragment>
                                    );
                                  })}
                                  <span className="inline-block whitespace-nowrap align-baseline mx-1 text-[0.8em] leading-none text-[#0B5D3E] dark:text-[#E8C66B]">
                                    ﴿{toArabicDigits(verse.ayah)}﴾
                                  </span>
                                </div>

                                {translations && translations[verse.index] && (
                                  <p
                                    dir="ltr"
                                    className={`mt-2.5 text-sm leading-relaxed text-[#4A6257] dark:text-[#CFE0D7] text-left transition-all duration-300 ${
                                      !isRevealed ? 'blur-[4px] opacity-25 select-none' : ''
                                    }`}
                                  >
                                    {translations[verse.index]}
                                  </p>
                                )}

                                <div className="mt-3.5 flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => onPlayAyah(verse.surah, verse.ayah)}
                                    aria-label={`Play Ayah ${verse.surah}:${verse.ayah}`}
                                    className="h-9 w-9 flex items-center justify-center rounded-xl text-[#4A6257] dark:text-[#94ADA2] hover:bg-[#E7EFEA] dark:hover:bg-[#13211C] hover:text-[#0B5D3E] dark:hover:text-[#E8C66B] transition-colors"
                                  >
                                    <MihrabPlayIcon className="h-4 w-4 ms-0.5" strokeWidth={1.6} />
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => onToggleBookmark(verse)}
                                    aria-label={`Bookmark Ayah ${verse.surah}:${verse.ayah}`}
                                    className={`h-9 w-9 flex items-center justify-center rounded-xl transition-colors ${
                                      isBookmarked
                                        ? 'btn-3d-emerald text-[#E8C66B]'
                                        : 'text-[#4A6257] dark:text-[#94ADA2] hover:bg-[#E7EFEA] dark:hover:bg-[#13211C] hover:text-[#0B5D3E] dark:hover:text-[#E8C66B]'
                                    }`}
                                  >
                                    <MihrabBookmarkIcon className="h-4 w-4" strokeWidth={1.6} />
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => void handleShareVerse(verse)}
                                    aria-label={`Share Ayah ${verse.surah}:${verse.ayah}`}
                                    className="h-9 w-9 flex items-center justify-center rounded-xl text-[#4A6257] dark:text-[#94ADA2] hover:bg-[#E7EFEA] dark:hover:bg-[#13211C] hover:text-[#0B5D3E] dark:hover:text-[#E8C66B] transition-colors"
                                  >
                                    {sharedKey === ayahKey ? (
                                      <MihrabCheckIcon className="h-4 w-4 text-[#0B5D3E] dark:text-[#34D399]" strokeWidth={1.75} />
                                    ) : (
                                      <MihrabShareIcon className="h-4 w-4" strokeWidth={1.6} />
                                    )}
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      ) : (
                        /* Authentic Continuous Justified Framed Madani Mushaf RTL Block (Glowing Gold on Emerald/Obsidian) */
                        <div
                          dir="rtl"
                          data-testid={`mushaf-justified-block-${surah.id}`}
                          className={`${fontClass} mushaf-script-flow mushaf-justified px-3 sm:px-6 text-[#0D1914] dark:text-[#F2D584] quran-gold-glow`}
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
                                className={`inline px-0.5 [box-decoration-break:clone] tracking-normal rounded transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#0B5D3E] dark:focus-visible:ring-[#E8C66B] ${
                                  isSelected
                                    ? 'bg-[#0B5D3E]/12 dark:bg-[#10B981]/16'
                                    : '[@media(hover:hover)]:hover:bg-[#0B5D3E]/8 dark:[@media(hover:hover)]:hover:bg-[#E8C66B]/10'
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
                                              ? 'bg-rose-500/20 text-rose-700 dark:text-rose-300 underline decoration-rose-400 underline-offset-8 animate-pulse'
                                              : isWordMatched
                                                ? 'text-[#0B5D3E] dark:text-[#FFEFA8]'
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
                className={`mt-6 sm:mt-8 pt-3.5 sm:pt-4 px-2 sm:px-4 pb-1 border-t border-[#0B5D3E]/20 dark:border-[#E8C66B]/20 flex items-center justify-between gap-2 sm:gap-4 transition-opacity duration-300 ${
                  focusMode ? 'opacity-30 hover:opacity-100' : 'opacity-100'
                }`}
              >
                <button
                  type="button"
                  data-testid="mushaf-next-page-btn"
                  onClick={() => {
                    triggerHaptic('light');
                    onChangePage(Math.min(604, currentPage + 1));
                  }}
                  disabled={currentPage >= 604}
                  className="min-h-[42px] inline-flex items-center gap-1 sm:gap-1.5 rounded-xl surface-3d tactile-press px-3.5 sm:px-4 py-1.5 text-xs sm:text-sm font-semibold text-[#0D1914] dark:text-[#F3F6F4] disabled:opacity-35 hover:border-[#0B5D3E] dark:hover:border-[#E8C66B] whitespace-nowrap"
                >
                  <MihrabChevronLeftIcon className="h-4 w-4" strokeWidth={1.75} />
                  <span>{t.nextPage}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('light');
                    setBrowseTab('page');
                  }}
                  className="min-h-[40px] inline-flex items-center justify-center gap-1.5 px-4 py-1 rounded-xl led-icon-tile text-[#0B5D3E] dark:text-[#E8C66B] tabular-nums tactile-press whitespace-nowrap"
                >
                  <span className="font-quran-scheherazade text-base sm:text-lg leading-none">
                    {toArabicDigits(currentPage)} / ٦٠٤
                  </span>
                </button>

                <button
                  type="button"
                  data-testid="mushaf-prev-page-btn"
                  onClick={() => {
                    triggerHaptic('light');
                    onChangePage(Math.max(1, currentPage - 1));
                  }}
                  disabled={currentPage <= 1}
                  className="min-h-[42px] inline-flex items-center gap-1 sm:gap-1.5 rounded-xl surface-3d tactile-press px-3.5 sm:px-4 py-1.5 text-xs sm:text-sm font-semibold text-[#0D1914] dark:text-[#F3F6F4] disabled:opacity-35 hover:border-[#0B5D3E] dark:hover:border-[#E8C66B] whitespace-nowrap"
                >
                  <span>{t.prevPage}</span>
                  <MihrabChevronRightIcon className="h-4 w-4" strokeWidth={1.75} />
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
          className="fixed bottom-5 right-5 z-40 inline-flex items-center gap-1.5 rounded-full border border-[#CFE0D6] dark:border-[#1F352B] bg-white dark:bg-[#0E1713] px-3.5 py-2 text-xs font-semibold text-[#0D1914] dark:text-[#F3F6F4] shadow-lg"
        >
          <MihrabMaximizeIcon className="h-3.5 w-3.5 text-[#0B5D3E] dark:text-[#E8C66B]" strokeWidth={1.5} />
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
