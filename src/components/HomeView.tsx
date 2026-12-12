import React, {useCallback, useEffect, useMemo, useState} from 'react';
import type {
  BookmarkEntry,
  LastReadState,
  OfflineSurahRecord,
  ReadingStats,
  Riwayat,
  SurahMeta,
} from '../types/quran';
import type {KhatmaScheduleSummary} from '../utils/khatmaLogic';
import {getEffectiveReadingStats} from '../utils/readingStreakLogic';
import {
  buildLiveRemainingCountdown,
  computeDailyPrayerSchedule,
  fetchOfficialPrayerEntries,
  PRAYER_METHODS,
  type DailyPrayerSchedule,
  type PrayerTimeEntry,
} from '../utils/prayerTimes';
import {
  LOCATION_UPDATED_EVENT,
  QIBLA_CITIES,
  loadActiveLocation,
  saveGpsLocation,
  saveSelectedCity,
  type ActiveLocationState,
} from '../utils/qiblaLogic';
import {filterSurahsByQuery, toArabicDigits} from '../utils/quranLogic';
import {triggerHaptic} from '../utils/haptics';
import type {AppLang, Translations} from '../i18n/translations';
import {
  HeroMosqueWatermarkSvg,
  IslamicGeometricWatermarkSvg,
  Quran3DStandSvg,
  SurahRosetteSvg,
} from './OrnamentalSvg';
import {
  MihrabBellIcon,
  MihrabBookIcon,
  MihrabBookmarkIcon,
  MihrabCalendarIcon,
  MihrabCheckIcon,
  MihrabChevronRightIcon,
  MihrabCloseIcon,
  MihrabCompassIcon,
  MihrabCopyIcon,
  MihrabCrescentIcon,
  MihrabDownloadIcon,
  MihrabHeadphonesIcon,
  MihrabLocateIcon,
  MihrabMapPinIcon,
  MihrabPlayIcon,
  MihrabSearchIcon,
  MihrabShareIcon,
} from './MihrabIcons';

interface HomeViewProps {
  lang: AppLang;
  t: Translations;
  surahs: SurahMeta[];
  lastRead: LastReadState | null;
  bookmarks: BookmarkEntry[];
  offlineRecords: OfflineSurahRecord[];
  riwayat: Riwayat;
  khatmaSchedule: KhatmaScheduleSummary;
  readingStats: ReadingStats;
  talqeenPauseSeconds?: 3 | 5 | 8;
  isInstalled: boolean;
  hasActiveNotifications?: boolean;
  onChangeRiwayat: (riwayat: Riwayat) => void;
  onOpenSurah: (surahId: number, ayah?: number) => void;
  onPlaySurah?: (surahId: number) => void;
  onOpenPage: (page: number) => void;
  onOpenSearch: () => void;
  onOpenNotifications?: () => void;
  onOpenAllSurahs: () => void;
  onOpenVault: () => void;
  onOpenKhatma: () => void;
  onOpenAdhkar: () => void;
  onOpenQibla: () => void;
  onOpenDownloadApk: () => void;
  onLaunchTalqeen?: () => void;
  onOpenHeartGuide?: () => void;
  onRemoveBookmark?: (id: string) => void;
}

const FREQUENT_READINGS = [
  {id: 36, rosetteAr: 'سورة يس', nameEn: 'Surah Yaseen', nameFr: 'Sourate Yâ-Sîn', nameAr: 'سورة يس'},
  {id: 55, rosetteAr: 'الرحمن', nameEn: 'Surah Rehman', nameFr: 'Sourate Ar-Rahmân', nameAr: 'سورة الرحمن'},
  {id: 56, rosetteAr: 'الواقعة', nameEn: "Surah Waqi'ah", nameFr: 'Sourate Al-Wâqi‘ah', nameAr: 'سورة الواقعة'},
  {id: 67, rosetteAr: 'الملك', nameEn: 'Surah Mulk', nameFr: 'Sourate Al-Mulk', nameAr: 'سورة الملك'},
] as const;

const DAILY_VERSES = [
  {
    surah: 2,
    ayah: 286,
    refEn: 'Al-Baqarah · 2:286',
    refAr: 'البقرة · ٢٨٦',
    ar: 'لَا يُكَلِّفُ ٱللَّهُ نَفْسًا إِلَّا وُسْعَهَا ۚ لَهَا مَا كَسَبَتْ وَعَلَيْهَا مَا ٱكْتَسَبَتْ',
    en: 'Allah does not burden a soul beyond that it can bear.',
    fr: 'Allah n’impose à aucune âme une charge supérieure à sa capacité.',
  },
  {
    surah: 94,
    ayah: 6,
    refEn: 'Ash-Sharh · 94:6',
    refAr: 'الشرح · ٦',
    ar: 'فَإِنَّ مَعَ ٱلْعُسْرِ يُسْرًا ۝ إِنَّ مَعَ ٱلْعُسْرِ يُسْرًا',
    en: 'For indeed, with hardship will be ease. Indeed, with hardship will be ease.',
    fr: 'À côté de la difficulté est, certes, une facilité.',
  },
  {
    surah: 13,
    ayah: 28,
    refEn: "Ar-Ra'd · 13:28",
    refAr: 'الرعد · ٢٨',
    ar: 'أَلَا بِذِكْرِ ٱللَّهِ تَطْمَئِنُّ ٱلْقُلُوبُ',
    en: 'Unquestionably, by the remembrance of Allah hearts are assured.',
    fr: 'N’est-ce point par l’évocation d’Allah que se tranquillisent les cœurs ?',
  },
  {
    surah: 2,
    ayah: 152,
    refEn: 'Al-Baqarah · 2:152',
    refAr: 'البقرة · ١٥٢',
    ar: 'فَٱذْكُرُونِىٓ أَذْكُرْكُمْ وَٱشْكُرُوا۟ لِى وَلَا تَكْفُرُونِ',
    en: 'So remember Me; I will remember you. And be grateful to Me and do not deny Me.',
    fr: 'Souvenez-vous de Moi donc, Je Me souviendrai de vous. Remerciez-Moi.',
  },
  {
    surah: 39,
    ayah: 53,
    refEn: 'Az-Zumar · 39:53',
    refAr: 'الزمر · ٥٣',
    ar: 'لَا تَقْنَطُوا۟ مِن رَّحْمَةِ ٱللَّهِ ۚ إِنَّ ٱللَّهَ يَغْفِرُ ٱلذُّنُوبَ جَمِيعًا',
    en: 'Do not despair of the mercy of Allah. Indeed, Allah forgives all sins.',
    fr: 'Ne désespérez pas de la miséricorde d’Allah. Car Allah pardonne tous les péchés.',
  },
  {
    surah: 65,
    ayah: 3,
    refEn: 'At-Talaq · 65:3',
    refAr: 'الطلاق · ٣',
    ar: 'وَمَن يَتَوَكَّلْ عَلَى ٱللَّهِ فَهُوَ حَسْبُهُۥٓ ۚ إِنَّ ٱللَّهَ بَٰلِغُ أَمْرِهِۦ',
    en: 'And whoever relies upon Allah – then He is sufficient for him.',
    fr: 'Et quiconque place sa confiance en Allah, Il lui suffit.',
  },
] as const;

function formatHeroDate(d: Date, lang: AppLang): string {
  try {
    return new Intl.DateTimeFormat(
      lang === 'ar' ? 'ar-MA' : lang === 'fr' ? 'fr-FR' : 'en-GB',
      {weekday: 'short', day: '2-digit', month: '2-digit', year: 'numeric'}
    ).format(d);
  } catch {
    return d.toDateString();
  }
}

const HeroPrayerStatus: React.FC<{
  schedule: DailyPrayerSchedule;
  lang: AppLang;
}> = React.memo(({schedule, lang}) => {
  const [tick, setTick] = useState<number>(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => setTick(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const live = useMemo(
    () => buildLiveRemainingCountdown(new Date(tick), schedule),
    [tick, schedule]
  );

  return (
    <div className="space-y-0.5">
      <div className="text-xl sm:text-2xl font-bold tracking-tight">
        {lang === 'ar' ? live.nextPrayer.nameAr : live.nextPrayer.nameEn}
      </div>
      <div className="flex items-center gap-2 text-xs sm:text-sm font-medium text-[#F3F6F4]/88 tabular-nums">
        <span className="font-semibold text-[#E8C66B]">{live.nextPrayer.formatted24}</span>
        <span aria-hidden="true">·</span>
        <span>{live.remainingFormatted}</span>
      </div>
    </div>
  );
});

const HomeViewInner: React.FC<HomeViewProps> = ({
  lang,
  t,
  surahs,
  lastRead,
  bookmarks,
  offlineRecords,
  riwayat,
  khatmaSchedule,
  readingStats,
  isInstalled,
  hasActiveNotifications = false,
  onChangeRiwayat,
  onOpenSurah,
  onPlaySurah,
  onOpenPage,
  onOpenSearch,
  onOpenNotifications,
  onOpenAllSurahs,
  onOpenVault,
  onOpenKhatma,
  onOpenAdhkar,
  onOpenQibla,
  onOpenDownloadApk,
}) => {
  const [activeLoc, setActiveLoc] = useState<ActiveLocationState>(() => loadActiveLocation());
  const [officialEntries, setOfficialEntries] = useState<PrayerTimeEntry[] | null>(null);
  const [gpsLoading, setGpsLoading] = useState(false);
  const [surahQuery, setSurahQuery] = useState('');
  const [copiedVerse, setCopiedVerse] = useState(false);

  const matchedSurahs = useMemo(
    () => (surahQuery.trim() ? filterSurahsByQuery(surahs, surahQuery).slice(0, 8) : []),
    [surahs, surahQuery]
  );

  const todayDate = useMemo(() => new Date(), []);
  const dateKey = `${todayDate.getFullYear()}-${todayDate.getMonth()}-${todayDate.getDate()}`;

  useEffect(() => {
    const syncLoc = () => setActiveLoc(loadActiveLocation(new Date()));
    window.addEventListener(LOCATION_UPDATED_EVENT, syncLoc);
    return () => window.removeEventListener(LOCATION_UPDATED_EVENT, syncLoc);
  }, []);

  useEffect(() => {
    let active = true;
    setOfficialEntries(null);
    void fetchOfficialPrayerEntries(
      new Date(),
      activeLoc.lat,
      activeLoc.lng,
      activeLoc.method,
      activeLoc.ianaTz
    ).then((entries) => {
      if (active && entries) {
        setOfficialEntries(entries);
      }
    });
    return () => {
      active = false;
    };
  }, [activeLoc.lat, activeLoc.lng, activeLoc.method, activeLoc.ianaTz, dateKey]);

  const prayerSchedule = useMemo(
    () =>
      computeDailyPrayerSchedule(
        new Date(),
        activeLoc.lat,
        activeLoc.lng,
        activeLoc.tzOffsetHours,
        {
          method: activeLoc.method,
          officialEntries,
        }
      ),
    [activeLoc, officialEntries, dateKey]
  );

  const nextPrayerIdx = useMemo(() => {
    const idx = prayerSchedule.entries.findIndex(
      (e) => e.id === prayerSchedule.nextPrayer.id
    );
    return idx >= 0 ? idx : 0;
  }, [prayerSchedule]);

  const effectiveStats = useMemo(
    () => getEffectiveReadingStats(readingStats),
    [readingStats]
  );

  const lastReadSurah = useMemo(
    () => surahs.find((s) => s.id === (lastRead?.surah || 1)) || surahs[0],
    [surahs, lastRead]
  );

  const dailyVerse = useMemo(() => {
    const dayIdx = Math.floor(Date.now() / 86_400_000) % DAILY_VERSES.length;
    return DAILY_VERSES[dayIdx];
  }, [dateKey]);

  const handleCityChange = useCallback((cityId: string) => {
    setActiveLoc(saveSelectedCity(cityId));
  }, []);

  const handleUseGps = useCallback(() => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) return;
    setGpsLoading(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setActiveLoc(saveGpsLocation(pos.coords.latitude, pos.coords.longitude));
        setGpsLoading(false);
      },
      () => {
        setGpsLoading(false);
      },
      {enableHighAccuracy: true, timeout: 7000}
    );
  }, []);

  const handleCopyDailyVerse = async () => {
    const text = `${dailyVerse.ar}\n\n${
      lang === 'fr' ? dailyVerse.fr : dailyVerse.en
    } (${dailyVerse.refEn}) — Mihrab Noor`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedVerse(true);
      window.setTimeout(() => setCopiedVerse(false), 1800);
    } catch {
      // ignore clipboard restriction
    }
  };

  const handleShareDailyVerse = async () => {
    const text = `${dailyVerse.ar}\n\n${
      lang === 'fr' ? dailyVerse.fr : dailyVerse.en
    } (${dailyVerse.refEn})`;
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({title: 'Mihrab Noor', text});
        return;
      } catch {
        // fallback to copy
      }
    }
    await handleCopyDailyVerse();
  };

  const numFmt = (n: number) => (lang === 'ar' ? toArabicDigits(n) : String(n));
  const currentReadingPage = Math.max(1, Math.min(604, lastRead?.page || 1));
  const pageProgressPct = Math.max(2, Math.round((currentReadingPage / 604) * 100));
  const activeMethodCfg = PRAYER_METHODS[activeLoc.method] || PRAYER_METHODS.mwl;

  return (
    <div className="mx-auto max-w-5xl px-4 sm:px-6 pt-5 sm:pt-7 pb-40 md:pb-28 space-y-8 sm:space-y-9">
      {/* 1. Calm Location, GPS & Riwayat Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center justify-between gap-2 min-w-0">
          <div className="flex items-center gap-2 min-w-0">
            <div className="inline-flex items-center gap-1.5 rounded-xl surface-3d px-3 h-10 min-w-0">
              <MihrabMapPinIcon
                className="h-4 w-4 text-[#0B5D3E] dark:text-[#E8C66B] shrink-0"
                strokeWidth={2}
              />
              <select
                aria-label={t.selectCityLabel}
                value={activeLoc.cityId}
                onChange={(e) => handleCityChange(e.target.value)}
                className="bg-transparent text-xs sm:text-sm font-semibold text-[#0D1914] dark:text-[#F3F6F4] pe-1 py-1 focus:outline-none cursor-pointer truncate max-w-[230px] sm:max-w-none"
              >
                {QIBLA_CITIES.map((c) => (
                  <option
                    key={c.id}
                    value={c.id}
                    className="bg-white dark:bg-[#0E1713] text-[#0D1914] dark:text-[#F3F6F4]"
                  >
                    {lang === 'ar' ? c.nameAr : c.nameEn}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="button"
              data-testid="home-gps-btn"
              onClick={() => {
                triggerHaptic('light');
                handleUseGps();
              }}
              aria-label={t.useGpsBtn}
              title={t.useGpsBtn}
              className={`h-10 px-3.5 rounded-xl surface-3d tactile-press inline-flex items-center gap-1.5 text-xs font-semibold shrink-0 whitespace-nowrap ${
                activeLoc.mode === 'gps'
                  ? 'text-[#0B5D3E] dark:text-[#E8C66B] border-[#0B5D3E]/40 dark:border-[#E8C66B]/40'
                  : 'text-[#4A6257] dark:text-[#94ADA2]'
              }`}
            >
              <MihrabLocateIcon className={`h-3.5 w-3.5 ${gpsLoading ? 'animate-spin' : ''}`} strokeWidth={1.85} />
              <span>{lang === 'ar' ? 'موقعي' : 'GPS'}</span>
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <div className="inline-flex rounded-xl surface-3d p-0.5 w-full sm:w-auto">
            <button
              type="button"
              onClick={() => onChangeRiwayat('hafs')}
              className={`flex-1 sm:flex-none px-4 py-2 sm:py-1.5 rounded-lg text-xs font-semibold transition-all whitespace-nowrap ${
                riwayat === 'hafs'
                  ? 'btn-3d-emerald text-[#F3F6F4]'
                  : 'text-[#4A6257] dark:text-[#94ADA2] hover:text-[#0D1914] dark:hover:text-[#F3F6F4]'
              }`}
            >
              {t.hafsLabel}
            </button>
            <button
              type="button"
              onClick={() => onChangeRiwayat('warsh')}
              className={`flex-1 sm:flex-none px-4 py-2 sm:py-1.5 rounded-lg text-xs font-semibold transition-all whitespace-nowrap ${
                riwayat === 'warsh'
                  ? 'btn-3d-emerald text-[#F3F6F4]'
                  : 'text-[#4A6257] dark:text-[#94ADA2] hover:text-[#0D1914] dark:hover:text-[#F3F6F4]'
              }`}
            >
              {t.warshLabel}
            </button>
          </div>

          {!isInstalled && (
            <button
              type="button"
              data-testid="hero-apk-btn"
              onClick={onOpenDownloadApk}
              className="hidden sm:inline-flex items-center gap-1.5 rounded-xl surface-3d px-3.5 h-10 text-xs font-semibold text-[#0B5D3E] dark:text-[#E8C66B] hover:border-[#0B5D3E]/35 dark:hover:border-[#E8C66B]/35 whitespace-nowrap"
            >
              <MihrabDownloadIcon className="h-3.5 w-3.5" strokeWidth={1.75} />
              <span>{t.downloadApkBtn}</span>
            </button>
          )}
        </div>
      </div>

      {/* 1.5 Prominent Direct Surah Search Bar */}
      <section aria-label={t.homeSurahSearchLabel} className="relative z-20 space-y-2">
        <div className="flex items-center gap-2 rounded-2xl surface-3d px-3 sm:px-4 h-12 sm:h-13 border border-[#CFE0D6] dark:border-[#E8C66B]/18 shadow-sm focus-within:ring-2 focus-within:ring-[#0B5D3E]/35 dark:focus-within:ring-[#E8C66B]/45 focus-within:border-[#0B5D3E] dark:focus-within:border-[#E8C66B] transition-all">
          <MihrabSearchIcon
            className="h-4 w-4 sm:h-5 sm:w-5 text-[#0B5D3E] dark:text-[#E8C66B] shrink-0"
            strokeWidth={2}
          />
          <input
            type="search"
            enterKeyHint="search"
            data-testid="home-surah-search-input"
            value={surahQuery}
            onChange={(e) => setSurahQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && matchedSurahs.length > 0) {
                e.preventDefault();
                const first = matchedSurahs[0];
                setSurahQuery('');
                onOpenSurah(first.id, 1);
              } else if (e.key === 'Escape' && surahQuery) {
                e.preventDefault();
                setSurahQuery('');
              }
            }}
            placeholder={t.homeSurahSearchPlaceholder}
            aria-label={t.homeSurahSearchLabel}
            className="flex-1 min-w-0 bg-transparent text-sm sm:text-base font-medium text-[#0D1914] dark:text-[#F3F6F4] placeholder:text-[#4A6257]/75 dark:placeholder:text-[#94ADA2]/70 focus:outline-none"
          />
          {surahQuery.trim().length > 0 && (
            <button
              type="button"
              data-testid="home-surah-search-clear"
              onClick={() => setSurahQuery('')}
              aria-label={t.clear}
              className="h-8 w-8 rounded-xl flex items-center justify-center text-[#4A6257] dark:text-[#94ADA2] hover:bg-[#E7EFEA] dark:hover:bg-[#14231C] hover:text-[#0D1914] dark:hover:text-[#F3F6F4] transition-colors shrink-0"
            >
              <MihrabCloseIcon className="h-4 w-4" strokeWidth={2} />
            </button>
          )}
          <button
            type="button"
            data-testid="home-ayah-search-btn"
            onClick={onOpenSearch}
            className="hidden xs:inline-flex sm:inline-flex items-center gap-1.5 rounded-xl bg-[#E7EFEA] dark:bg-[#0D2118] hover:bg-[#D8E7DF] dark:hover:bg-[#133224] px-3 h-8 text-xs font-semibold text-[#0B5D3E] dark:text-[#E8C66B] transition-colors shrink-0 whitespace-nowrap"
          >
            <span>{t.searchAyahsShortcut}</span>
          </button>
        </div>

        {surahQuery.trim().length > 0 && (
          <div
            data-testid="home-surah-search-results"
            className="rounded-2xl border border-[#CFE0D6] dark:border-[#E8C66B]/22 bg-white/95 dark:bg-[#0E1713]/95 backdrop-blur-xl shadow-xl overflow-hidden divide-y divide-[#E7EFEA] dark:divide-[#1A2D23]"
          >
            {matchedSurahs.length === 0 ? (
              <div className="px-4 py-5 text-center text-sm text-[#4A6257] dark:text-[#94ADA2]">
                {t.noSurahMatch}
              </div>
            ) : (
              matchedSurahs.map((surah) => (
                <div
                  key={surah.id}
                  data-testid={`home-surah-result-${surah.id}`}
                  role="button"
                  tabIndex={0}
                  onClick={() => {
                    setSurahQuery('');
                    onOpenSurah(surah.id, 1);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setSurahQuery('');
                      onOpenSurah(surah.id, 1);
                    }
                  }}
                  className="flex items-center justify-between gap-3 px-4 py-2.5 hover:bg-[#F3F7F4] dark:hover:bg-[#14231C] transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="h-8 w-8 rounded-lg bg-[#E7EFEA] dark:bg-[#0B231A] flex items-center justify-center text-xs font-bold text-[#0B5D3E] dark:text-[#E8C66B] tabular-nums shrink-0">
                      {numFmt(surah.id)}
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-[#0D1914] dark:text-[#F3F6F4] truncate">
                          {lang === 'ar' ? surah.nameAr : surah.nameEn}
                        </span>
                        <span className="text-xs text-[#4A6257] dark:text-[#94ADA2] truncate hidden sm:inline">
                          {lang === 'ar' ? surah.nameEn : surah.meaningEn}
                        </span>
                      </div>
                      <div className="text-[11px] text-[#4A6257] dark:text-[#94ADA2] tabular-nums">
                        {numFmt(surah.totalAyahs)} {t.ayahsWord} · {t.pageShort} {numFmt(surah.startPage)}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2.5 shrink-0">
                    <span
                      dir="rtl"
                      className="font-quran-scheherazade text-xl font-semibold text-[#0D1914] dark:text-[#F2D584] leading-none"
                    >
                      {surah.nameAr.replace('سُورَةُ ', '')}
                    </span>
                    {onPlaySurah && (
                      <button
                        type="button"
                        data-testid={`home-surah-play-${surah.id}`}
                        aria-label={`${t.playSurah} ${lang === 'ar' ? surah.nameAr : surah.nameEn}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          setSurahQuery('');
                          onPlaySurah(surah.id);
                        }}
                        className="h-8 w-8 rounded-full border border-[#CFE0D6] dark:border-[#E8C66B]/22 bg-[#F3F7F4] dark:bg-[#14231C] text-[#0B5D3E] dark:text-[#E8C66B] hover:bg-[#0B5D3E] hover:text-[#F3F6F4] dark:hover:bg-[#E8C66B] dark:hover:text-[#08120D] flex items-center justify-center transition-colors shrink-0"
                      >
                        <MihrabPlayIcon className="h-3.5 w-3.5 ms-0.5" strokeWidth={1.8} />
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </section>

      {/* 2. Signature Deep Emerald & Matte Obsidian Hero Prayer Timeline Card */}
      <section
        aria-label={t.prayerTimesTitle}
        data-testid="home-prayer-times"
        className="relative overflow-hidden rounded-[24px] sm:rounded-[28px] emerald-3d-hero led-backdrop p-6 sm:p-8 text-[#F3F6F4]"
      >
        <div className="pointer-events-none absolute inset-0 gloss-sheen" />
        <IslamicGeometricWatermarkSvg
          patternId="homeHeroGeo"
          className="pointer-events-none absolute inset-0 w-full h-full text-[#E8C66B]/[0.065]"
        />
        <div className="pointer-events-none absolute -bottom-2 end-2 text-[#E8C66B]/[0.14]">
          <HeroMosqueWatermarkSvg className="w-48 h-28 sm:w-64 sm:h-36" />
        </div>

        <div className="relative z-10 space-y-6">
          {/* Top Row */}
          <div className="flex flex-wrap items-start justify-between gap-3">
            <HeroPrayerStatus schedule={prayerSchedule} lang={lang} />

            <div
              dir="rtl"
              className="hidden sm:block font-quran-scheherazade text-2xl text-[#F2D584] quran-gold-glow leading-none pt-1"
            >
              بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ
            </div>

            <div className="text-end space-y-0.5">
              <div className="text-xs font-medium text-[#F3F6F4]/90 tabular-nums">
                {formatHeroDate(todayDate, lang)}
              </div>
              <div className="text-[11px] font-medium text-[#E8C66B]/90 truncate">
                {lang === 'ar' ? activeMethodCfg.nameAr : activeMethodCfg.nameEn}
              </div>
              <div
                data-testid="home-reading-streak"
                className="text-xs font-medium text-[#F3F6F4]/85 tabular-nums"
              >
                {t.readingStreakTitle}: {numFmt(effectiveStats.currentStreakDays)}{' '}
                {t.streakDaysUnit} · {t.pageShort} {numFmt(currentReadingPage)}/
                {numFmt(604)}
              </div>
            </div>
          </div>

          {/* 5-Prayer Connected Timeline Nodes */}
          <div className="relative pt-1 pb-1">
            <div
              aria-hidden="true"
              className="absolute top-[11px] inset-x-[10%] h-[1.5px] bg-[#E8C66B]/30"
            />
            <div className="relative grid grid-cols-5 gap-1">
              {prayerSchedule.entries.map((entry, idx) => {
                const isNext = entry.id === prayerSchedule.nextPrayer.id;
                const isReached = idx <= nextPrayerIdx;
                return (
                  <div
                    key={entry.id}
                    className="flex flex-col items-center text-center gap-1.5"
                  >
                    <span
                      className={`relative z-10 h-3.5 w-3.5 rounded-full transition-all ${
                        isNext
                          ? 'bg-[#FFEFA8] ring-4 ring-[#E8C66B]/38 shadow-[0_0_14px_rgba(232,198,107,0.95)]'
                          : isReached
                            ? 'bg-[#34D399] shadow-[0_0_8px_rgba(52,211,153,0.65)]'
                            : 'bg-[#081510] border-2 border-[#E8C66B]/75'
                      }`}
                    />
                    <span className="text-xs font-medium text-[#F3F6F4]/95 truncate max-w-full">
                      {lang === 'ar' ? entry.nameAr : entry.nameEn}
                    </span>
                    <span className="text-[11px] sm:text-xs text-[#E8C66B] font-semibold tabular-nums">
                      {entry.formatted24}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Bottom Row */}
          <div className="flex items-center justify-between gap-4 pt-1">
            <div className="flex-1 max-w-xs space-y-1">
              <div className="h-[3.5px] w-full rounded-full bg-[#F3F6F4]/18 overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#E8C66B] shadow-[0_0_8px_rgba(232,198,107,0.85)] transition-all duration-300"
                  style={{width: `${pageProgressPct}%`}}
                />
              </div>
            </div>

            <button
              type="button"
              onClick={onOpenQibla}
              className="btn-3d-gold inline-flex items-center gap-1 rounded-full px-4 py-2 text-xs font-bold shadow-[0_6px_16px_rgba(0,0,0,0.32)] active:scale-[0.98] transition-all whitespace-nowrap shrink-0"
            >
              <span>{lang === 'ar' ? 'القبلة والمواقيت' : lang === 'fr' ? 'Qibla & Prières' : 'Qibla & Prayers'}</span>
              <MihrabChevronRightIcon className="h-3.5 w-3.5 rtl:rotate-180" strokeWidth={2.2} />
            </button>
          </div>
        </div>
      </section>

      {/* 3. Main Quick-Access 2x2 Grid + Quiet Tools Strip */}
      <section
        aria-label={t.featuresShowcaseTitle}
        data-testid="home-features-showcase"
        className="space-y-4 sm:space-y-5"
      >
        <div className="flex items-center justify-between px-0.5">
          <h2 className="text-base sm:text-lg font-bold tracking-tight text-[#0D1914] dark:text-[#F3F6F4]">
            {t.featuresShowcaseTitle}
          </h2>
          {onOpenNotifications && (
            <button
              type="button"
              data-testid="home-notifications-pill"
              onClick={() => {
                triggerHaptic('light');
                onOpenNotifications();
              }}
              className="inline-flex items-center gap-1.5 rounded-xl surface-3d px-3 py-1.5 text-xs font-semibold text-[#0B5D3E] dark:text-[#E8C66B] tactile-press"
            >
              <MihrabBellIcon className="h-3.5 w-3.5" strokeWidth={1.85} />
              <span>{lang === 'ar' ? 'الإشعارات' : lang === 'fr' ? 'Rappels' : 'Reminders'}</span>
              {hasActiveNotifications && (
                <span className="h-2 w-2 rounded-full bg-[#10B981] dark:bg-[#E8C66B]" />
              )}
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 gap-3.5 sm:gap-5">
          <button
            type="button"
            onClick={() => {
              triggerHaptic('medium');
              onOpenPage(currentReadingPage);
            }}
            className="relative overflow-hidden rounded-2xl emerald-3d-hero p-5 sm:p-6 text-[#F3F6F4] text-start flex flex-col justify-between gap-3 min-h-[136px] hover:-translate-y-0.5 tactile-press"
          >
            <div className="pointer-events-none absolute inset-0 gloss-sheen" />
            <div className="relative z-10 flex items-start justify-between gap-2">
              <Quran3DStandSvg className="h-10 w-10 sm:h-12 sm:w-12 shrink-0 drop-shadow-[0_4px_10px_rgba(0,0,0,0.3)]" />
              <span className="text-xs font-semibold text-[#E8C66B] tabular-nums whitespace-nowrap">
                {numFmt(currentReadingPage)}/{numFmt(604)}
              </span>
            </div>

            <div className="relative z-10 flex items-end justify-between gap-2">
              <div className="min-w-0">
                <div className="text-sm sm:text-base font-bold leading-tight truncate">
                  {lang === 'ar'
                    ? 'قراءة القرآن'
                    : lang === 'fr'
                      ? 'Lire le Coran'
                      : 'Read Quran'}
                </div>
                <p className="text-xs text-[#F3F6F4]/85 truncate mt-0.5 tabular-nums">
                  {lang === 'ar'
                    ? `صفحة ${numFmt(currentReadingPage)} من ${numFmt(604)}`
                    : lang === 'fr'
                      ? `Page ${currentReadingPage} sur 604`
                      : `Page ${currentReadingPage} of 604`}
                </p>
              </div>
              <MihrabChevronRightIcon className="h-4 w-4 text-[#E8C66B] rtl:rotate-180 shrink-0" strokeWidth={2.2} />
            </div>
          </button>

          <button
            type="button"
            data-testid="showcase-card-mushaf"
            onClick={() => {
              triggerHaptic('light');
              if (lastRead) onOpenPage(lastRead.page);
              else onOpenPage(1);
            }}
            className="rounded-2xl surface-3d surface-3d-interactive tactile-press p-5 sm:p-6 text-start flex flex-col justify-between gap-3 min-h-[136px]"
          >
            <div className="flex items-start justify-between gap-2">
              <span className="h-10 w-10 rounded-xl bg-[#E7EFEA] dark:bg-[#0D2118] text-[#0B5D3E] dark:text-[#E8C66B] flex items-center justify-center shrink-0">
                <MihrabBookIcon className="h-5 w-5" strokeWidth={1.75} />
              </span>
              <span className="text-xs font-semibold text-[#4A6257] dark:text-[#94ADA2] tabular-nums">
                {t.pageShort} {numFmt(currentReadingPage)}
              </span>
            </div>

            <div className="flex items-end justify-between gap-2">
              <div className="min-w-0">
                <div className="text-sm sm:text-base font-bold text-[#0D1914] dark:text-[#F3F6F4] truncate">
                  {t.lastReadLabel}
                </div>
                <div className="text-xs text-[#4A6257] dark:text-[#94ADA2] truncate mt-0.5">
                  {lang === 'ar'
                    ? lastReadSurah?.nameAr || 'سُورَةُ ٱلْفَاتِحَةِ'
                    : lastReadSurah?.nameEn || 'Al-Fatihah'}
                </div>
              </div>
              <MihrabChevronRightIcon className="h-4 w-4 text-[#0B5D3E] dark:text-[#E8C66B] rtl:rotate-180 shrink-0" strokeWidth={2} />
            </div>
          </button>

          <button
            type="button"
            data-testid="home-browse-surahs-btn"
            onClick={() => {
              triggerHaptic('light');
              onOpenAllSurahs();
            }}
            className="rounded-2xl surface-3d surface-3d-interactive tactile-press p-5 sm:p-6 text-start flex flex-col justify-between gap-3 min-h-[132px]"
          >
            <span className="h-10 w-10 rounded-xl bg-[#E7EFEA] dark:bg-[#0D2118] text-[#0B5D3E] dark:text-[#E8C66B] flex items-center justify-center shrink-0">
              <MihrabHeadphonesIcon className="h-5 w-5" strokeWidth={1.75} />
            </span>

            <div className="flex items-end justify-between gap-2">
              <div className="min-w-0">
                <div className="text-sm sm:text-base font-bold text-[#0D1914] dark:text-[#F3F6F4] truncate">
                  {lang === 'ar'
                    ? 'السور والاستماع'
                    : lang === 'fr'
                      ? 'Sourates & Audio'
                      : 'Surahs & Audio'}
                </div>
                <div className="text-xs text-[#4A6257] dark:text-[#94ADA2] truncate mt-0.5">
                  {lang === 'ar'
                    ? '١١٤ سورة · تلاوة واضحة'
                    : lang === 'fr'
                      ? '114 sourates · Récitation'
                      : '114 Surahs · Reciters'}
                </div>
              </div>
              <MihrabChevronRightIcon className="h-4 w-4 text-[#0B5D3E] dark:text-[#E8C66B] rtl:rotate-180 shrink-0" strokeWidth={2} />
            </div>
          </button>

          <button
            type="button"
            data-testid="showcase-card-vault"
            onClick={() => {
              triggerHaptic('light');
              onOpenVault();
            }}
            className="rounded-2xl surface-3d surface-3d-interactive tactile-press p-5 sm:p-6 text-start flex flex-col justify-between gap-3 min-h-[132px]"
          >
            <div className="flex items-start justify-between gap-2">
              <span className="h-10 w-10 rounded-xl bg-[#E7EFEA] dark:bg-[#0D2118] text-[#0B5D3E] dark:text-[#E8C66B] flex items-center justify-center shrink-0">
                <MihrabBookmarkIcon className="h-5 w-5" strokeWidth={1.75} />
              </span>
              <span className="text-xs font-semibold text-[#0B5D3E] dark:text-[#E8C66B]">
                {lang === 'ar' ? 'فتح' : 'Open'}
              </span>
            </div>

            <div className="flex items-end justify-between gap-2">
              <div className="min-w-0">
                <div className="text-sm sm:text-base font-bold text-[#0D1914] dark:text-[#F3F6F4] truncate">
                  {t.tabBookmarks}
                </div>
                <div className="text-xs text-[#4A6257] dark:text-[#94ADA2] truncate tabular-nums mt-0.5">
                  {numFmt(bookmarks.length)} · {numFmt(offlineRecords.length)} {t.surahsCached}
                </div>
              </div>
              <MihrabChevronRightIcon className="h-4 w-4 text-[#0B5D3E] dark:text-[#E8C66B] rtl:rotate-180 shrink-0" strokeWidth={2} />
            </div>
          </button>
        </div>

        {/* Quiet Daily Worship Tools Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4 pt-1">
          {(
            [
              {
                id: 'qibla',
                Icon: MihrabCompassIcon,
                title: t.qiblaTitle,
                meta: lang === 'ar' ? 'بوصلة مكة' : lang === 'fr' ? 'Direction' : 'Makkah Finder',
                onClick: onOpenQibla,
              },
              {
                id: 'daily',
                Icon: MihrabCrescentIcon,
                title: t.navAdhkar,
                meta: lang === 'ar' ? 'أذكار وتسبيح' : 'Adhkar & Tasbih',
                onClick: onOpenAdhkar,
              },
              {
                id: 'khatma',
                Icon: MihrabCalendarIcon,
                title: t.navKhatma,
                meta: `${numFmt(khatmaSchedule.percentComplete)}%`,
                onClick: onOpenKhatma,
              },
              {
                id: 'search',
                Icon: MihrabSearchIcon,
                title: t.searchBtn,
                meta: lang === 'ar' ? 'بحث في الآيات' : lang === 'fr' ? 'Chercher un verset' : 'Search Ayahs',
                onClick: onOpenSearch,
              },
            ] as const
          ).map(({id, Icon, title, meta, onClick}) => (
            <button
              key={id}
              type="button"
              data-testid={`showcase-card-${id}`}
              onClick={() => {
                triggerHaptic('light');
                onClick();
              }}
              className="rounded-2xl bg-white/90 dark:bg-[#0E1713]/85 border border-[#CFE0D6]/90 dark:border-[#E8C66B]/14 hover:bg-white dark:hover:bg-[#13221B] hover:border-[#0B5D3E]/35 dark:hover:border-[#E8C66B]/35 tactile-press px-4 py-3.5 text-start flex items-center gap-3 min-h-[64px] transition-colors backdrop-blur-md"
            >
              <span className="h-9 w-9 rounded-xl bg-[#E7EFEA] dark:bg-[#0D2118] text-[#0B5D3E] dark:text-[#E8C66B] flex items-center justify-center shrink-0">
                <Icon className="h-4 w-4" strokeWidth={1.85} />
              </span>
              <div className="min-w-0">
                <div className="text-xs sm:text-sm font-semibold text-[#0D1914] dark:text-[#F3F6F4] truncate">
                  {title}
                </div>
                <div className="text-xs text-[#4A6257] dark:text-[#94ADA2] truncate tabular-nums">
                  {meta}
                </div>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* 4. Frequent Readings Row */}
      <section className="space-y-4">
        <div className="flex items-center justify-between px-0.5">
          <h2 className="text-base sm:text-lg font-bold tracking-tight text-[#0D1914] dark:text-[#F3F6F4]">
            {lang === 'ar'
              ? 'قراءات متكررة'
              : lang === 'fr'
                ? 'Lectures fréquentes'
                : 'Frequent Readings'}
          </h2>
          <button
            type="button"
            onClick={onOpenAllSurahs}
            className="text-xs font-semibold text-[#0B5D3E] dark:text-[#E8C66B] hover:underline"
          >
            {t.browseAllSurahsBtn}
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5 sm:gap-4">
          {FREQUENT_READINGS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onOpenSurah(item.id)}
              className="rounded-2xl surface-3d surface-3d-interactive py-5 px-4 flex flex-col items-center justify-center gap-3 text-center"
            >
              <SurahRosetteSvg
                arabicTitle={item.rosetteAr}
                className="w-20 h-20 sm:w-24 sm:h-24 shrink-0"
              />
              <span className="text-xs sm:text-sm font-semibold text-[#0D1914] dark:text-[#F3F6F4] leading-tight">
                {lang === 'ar'
                  ? item.nameAr
                  : lang === 'fr'
                    ? item.nameFr
                    : item.nameEn}
              </span>
            </button>
          ))}
        </div>
      </section>

      {/* 5. Calm Verse of the Day Card with Glowing Gold Calligraphy */}
      <section
        aria-label={lang === 'ar' ? 'آية اليوم' : 'Verse of the Day'}
        className="relative overflow-hidden rounded-2xl surface-3d p-6 sm:p-8 space-y-5"
      >
        <IslamicGeometricWatermarkSvg
          patternId="homeVerseGeo"
          className="pointer-events-none absolute inset-0 w-full h-full text-[#0B5D3E]/[0.04] dark:text-[#E8C66B]/[0.05]"
        />
        <div className="relative z-10 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => void handleShareDailyVerse()}
            aria-label={lang === 'ar' ? 'مشاركة الآية' : 'Share verse'}
            className="h-9 w-9 rounded-xl hover:bg-[#0B5D3E]/[0.08] dark:hover:bg-[#F3F6F4]/[0.06] text-[#4A6257] dark:text-[#94ADA2] hover:text-[#0B5D3E] dark:hover:text-[#E8C66B] flex items-center justify-center transition-colors"
          >
            <MihrabShareIcon className="h-4 w-4" strokeWidth={1.6} />
          </button>

          <span className="text-xs sm:text-sm font-bold text-[#0B5D3E] dark:text-[#E8C66B]">
            {lang === 'ar'
              ? 'آية اليوم'
              : lang === 'fr'
                ? 'Verset du jour'
                : 'Verse of the Day'}
          </span>

          <button
            type="button"
            onClick={() => void handleCopyDailyVerse()}
            aria-label={lang === 'ar' ? 'نسخ الآية' : 'Copy verse'}
            className="h-9 w-9 rounded-xl hover:bg-[#0B5D3E]/[0.08] dark:hover:bg-[#F3F6F4]/[0.06] text-[#4A6257] dark:text-[#94ADA2] hover:text-[#0B5D3E] dark:hover:text-[#E8C66B] flex items-center justify-center transition-colors"
          >
            {copiedVerse ? (
              <MihrabCheckIcon className="h-4 w-4 text-[#0B5D3E] dark:text-[#34D399]" strokeWidth={2} />
            ) : (
              <MihrabCopyIcon className="h-4 w-4" strokeWidth={1.6} />
            )}
          </button>
        </div>

        <div className="relative z-10 text-center space-y-3 px-1 sm:px-8">
          <p
            dir="rtl"
            className="font-quran-amiri text-2xl sm:text-[28px] leading-[2.25] text-[#0D1914] dark:text-[#F2D584] quran-gold-glow"
          >
            {dailyVerse.ar}
          </p>
          <p className="text-xs sm:text-sm text-[#4A6257] dark:text-[#94ADA2] max-w-2xl mx-auto leading-relaxed">
            {lang === 'fr' ? dailyVerse.fr : dailyVerse.en}
          </p>
          <div className="pt-1">
            <button
              type="button"
              onClick={() => onOpenSurah(dailyVerse.surah, dailyVerse.ayah)}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#0B5D3E] dark:text-[#E8C66B] hover:underline"
            >
              <span>{lang === 'ar' ? dailyVerse.refAr : dailyVerse.refEn}</span>
              <MihrabChevronRightIcon className="h-3.5 w-3.5 rtl:rotate-180" strokeWidth={2} />
            </button>
          </div>
        </div>
      </section>
    </div>
  );
};

export const HomeView = React.memo(HomeViewInner);
