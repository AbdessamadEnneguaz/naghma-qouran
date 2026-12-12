import React, {useMemo, useState} from 'react';
import {
  MihrabBookmarkIcon,
  MihrabCheckCircleIcon,
  MihrabDownloadIcon,
  MihrabHardDriveIcon,
  MihrabLoaderIcon,
  MihrabSmartphoneIcon,
  MihrabTrashIcon,
} from './MihrabIcons';
import type {
  BookmarkCategory,
  BookmarkEntry,
  OfflineSurahRecord,
  Reciter,
  SurahMeta,
} from '../types/quran';
import {RECITERS} from '../data/reciters';
import {formatBytes, getBookmarkCategory, toArabicDigits} from '../utils/quranLogic';
import type {AppLang, Translations} from '../i18n/translations';

interface VaultViewProps {
  lang: AppLang;
  t: Translations;
  surahs: SurahMeta[];
  bookmarks: BookmarkEntry[];
  activeReciter: Reciter;
  offlineRecords: OfflineSurahRecord[];
  vaultKeys: string[];
  storageEstimate: {usage: number; quota: number};
  downloadProgress: {surah: number; completed: number; total: number} | null;
  isInstallable: boolean;
  isInstalled: boolean;
  onOpenSurah: (surahId: number, ayah?: number) => void;
  onRemoveBookmark: (id: string) => void;
  onDownloadSurah: (surahMeta: SurahMeta) => void;
  onDeleteOfflineRecord: (reciter: Reciter, surahMeta: SurahMeta) => void;
  onClearAudioCache: () => void;
  onOpenInstall: () => void;
}

const RECOMMENDED_SURAH_IDS = [1, 18, 36, 55, 67, 112, 113, 114];

const BOOKMARK_CAT_STYLES: Record<
  BookmarkCategory,
  {dotClass: string; badgeClass: string}
> = {
  wird: {
    dotClass: 'bg-[#0B5D3E] dark:bg-[#34D399]',
    badgeClass: 'text-[#0B5D3E] dark:text-[#34D399]',
  },
  memorization: {
    dotClass: 'bg-[#B68928] dark:bg-[#E8C66B]',
    badgeClass: 'text-[#8E6A1A] dark:text-[#E8C66B]',
  },
  favorites: {
    dotClass: 'bg-[#0D1914] dark:bg-[#94ADA2]',
    badgeClass: 'text-[#4A6257] dark:text-[#94ADA2]',
  },
};

export const VaultView: React.FC<VaultViewProps> = ({
  lang,
  t,
  surahs,
  bookmarks,
  activeReciter,
  offlineRecords,
  vaultKeys,
  storageEstimate,
  downloadProgress,
  isInstalled,
  onOpenSurah,
  onRemoveBookmark,
  onDownloadSurah,
  onDeleteOfflineRecord,
  onClearAudioCache,
  onOpenInstall,
}) => {
  const [bmFilter, setBmFilter] = useState<'all' | BookmarkCategory>('all');
  const totalAudioBytes = offlineRecords.reduce((acc, r) => acc + r.bytes, 0);

  const filteredBookmarks = useMemo(() => {
    if (bmFilter === 'all') return bookmarks;
    return bookmarks.filter((bm) => getBookmarkCategory(bm) === bmFilter);
  }, [bookmarks, bmFilter]);

  const getCategoryLabel = (cat: BookmarkCategory) =>
    cat === 'wird'
      ? t.catWird
      : cat === 'memorization'
        ? t.catMemorization
        : t.catFavorites;

  return (
    <div className="mx-auto max-w-5xl px-4 sm:px-6 pt-6 pb-8 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#CFE0D6] dark:border-[#E8C66B]/16 pb-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-semibold text-[#0D1914] dark:text-[#F3F6F4]">
            {t.vaultTitle}
          </h1>
          <p className="text-xs sm:text-sm text-[#4A6257] dark:text-[#94ADA2] mt-0.5">
            {t.vaultSubtitle}
          </p>
        </div>

        <div className="flex items-center gap-4 text-xs text-[#4A6257] dark:text-[#94ADA2] tabular-nums">
          <span>
            {t.audioCachedLabel}: <strong className="text-[#0D1914] dark:text-[#F3F6F4]">{formatBytes(totalAudioBytes)}</strong>
          </span>
          <span>
            {t.totalStorageLabel}: <strong className="text-[#0D1914] dark:text-[#F3F6F4]">{formatBytes(storageEstimate.usage)}</strong>
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="rounded-2xl border border-[#0B5D3E]/25 dark:border-[#E8C66B]/25 bg-white dark:bg-[#0E1713] p-5 space-y-1.5">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#0B5D3E] dark:text-[#E8C66B]">
            <MihrabCheckCircleIcon className="h-4.5 w-4.5 shrink-0" strokeWidth={1.6} />
            <span>{t.quranTextStoredTitle}</span>
          </div>
          <p className="text-xs text-[#4A6257] dark:text-[#94ADA2] tabular-nums">
            {t.quranTextStoredDesc} ({lang === 'ar' ? toArabicDigits(vaultKeys.length) : vaultKeys.length})
          </p>
        </div>

        <div className="rounded-2xl border border-[#CFE0D6] dark:border-[#E8C66B]/18 bg-white dark:bg-[#0E1713] p-5 flex items-center justify-between gap-4">
          <div className="space-y-1 min-w-0">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#0D1914] dark:text-[#F3F6F4]">
              <MihrabSmartphoneIcon className="h-4 w-4 text-[#0B5D3E] dark:text-[#E8C66B] shrink-0" strokeWidth={1.6} />
              <span className="truncate">{t.installAppTitle}</span>
            </div>
            <p className="text-xs text-[#4A6257] dark:text-[#94ADA2]">
              {isInstalled ? t.installedStandalone : t.installAppDesc}
            </p>
          </div>
          {!isInstalled && (
            <button
              type="button"
              onClick={onOpenInstall}
              className="shrink-0 rounded-xl btn-3d-emerald px-4 py-2 text-xs font-semibold text-white transition-opacity whitespace-nowrap"
            >
              {t.installNowBtn}
            </button>
          )}
        </div>
      </div>

      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-[#0D1914] dark:text-[#F3F6F4] flex items-center gap-2 tabular-nums">
            <MihrabBookmarkIcon className="h-4 w-4 text-[#0B5D3E] dark:text-[#E8C66B]" strokeWidth={1.6} />
            <span>
              {t.tabBookmarks} ({bookmarks.length})
            </span>
          </h2>

          {bookmarks.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setBmFilter('all')}
                className={`px-3 py-1 rounded-xl text-xs font-semibold border transition-colors ${
                  bmFilter === 'all'
                    ? 'border-[#0B5D3E] dark:border-[#34D399]/40 btn-3d-emerald text-white'
                    : 'border-[#CFE0D6] dark:border-[#E8C66B]/18 bg-white dark:bg-[#0E1713] text-[#4A6257] dark:text-[#94ADA2]'
                }`}
              >
                {t.filterAll}
              </button>
              {(['wird', 'memorization', 'favorites'] as const).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setBmFilter(cat)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-xl text-xs font-semibold border transition-colors ${
                    bmFilter === cat
                      ? 'border-[#0B5D3E] dark:border-[#E8C66B] bg-[#0B5D3E]/10 dark:bg-[#0D563D]/35 text-[#0B5D3E] dark:text-[#E8C66B]'
                      : 'border-[#CFE0D6] dark:border-[#E8C66B]/18 bg-white dark:bg-[#0E1713] text-[#4A6257] dark:text-[#94ADA2]'
                  }`}
                >
                  <span className={`h-2 w-2 rounded-full ${BOOKMARK_CAT_STYLES[cat].dotClass}`} />
                  <span>{getCategoryLabel(cat)}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        {filteredBookmarks.length === 0 ? (
          <div className="rounded-2xl border border-[#CFE0D6] dark:border-[#E8C66B]/18 bg-white dark:bg-[#0E1713] p-8 text-center space-y-1.5">
            <p className="text-sm font-medium text-[#0D1914] dark:text-[#F3F6F4]">
              {t.noBookmarksTitle}
            </p>
            <p className="text-xs text-[#4A6257] dark:text-[#94ADA2]">
              {t.noBookmarksDesc}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {filteredBookmarks.map((bm) => {
              const cat = getBookmarkCategory(bm);
              const style = BOOKMARK_CAT_STYLES[cat];
              return (
                <div
                  key={bm.id}
                  data-testid={`vault-bookmark-${bm.id}`}
                  className="rounded-2xl border border-[#CFE0D6] dark:border-[#E8C66B]/18 bg-white dark:bg-[#0E1713] p-4 flex items-start justify-between gap-3"
                >
                  <button
                    type="button"
                    onClick={() => onOpenSurah(bm.surah, bm.ayah)}
                    className="text-start flex-1 min-w-0 space-y-1.5"
                  >
                    <div className="flex flex-wrap items-center gap-2 text-xs font-semibold tabular-nums">
                      <span className={`inline-flex items-center gap-1.5 ${style.badgeClass}`}>
                        <span className={`h-2 w-2 rounded-full shrink-0 ${style.dotClass}`} />
                        <span>{getCategoryLabel(cat)}</span>
                      </span>
                      <span aria-hidden="true" className="text-[#4A6257]/50 dark:text-[#94ADA2]/50">·</span>
                      <span className="text-[#0B5D3E] dark:text-[#E8C66B]">
                        {lang === 'ar' ? bm.surahNameAr : bm.surahNameEn} ·{' '}
                        {lang === 'ar'
                          ? `${toArabicDigits(bm.surah)}:${toArabicDigits(bm.ayah)}`
                          : `${bm.surah}:${bm.ayah}`}{' '}
                        · {t.pageWord} {lang === 'ar' ? toArabicDigits(bm.page) : bm.page}
                      </span>
                    </div>
                    <p
                      dir="rtl"
                      className="font-quran-amiri text-xl leading-[2.1] text-[#0D1914] dark:text-[#F2D584] line-clamp-2"
                    >
                      {bm.snippet}
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => onRemoveBookmark(bm.id)}
                    aria-label={`Remove bookmark ${bm.surah}:${bm.ayah}`}
                    className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-full text-[#4A6257] dark:text-[#94ADA2] hover:text-rose-600"
                  >
                    <MihrabTrashIcon className="h-4 w-4" strokeWidth={1.6} />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="text-sm font-semibold text-[#0D1914] dark:text-[#F3F6F4] flex items-center gap-2">
          <MihrabHardDriveIcon className="h-4 w-4 text-[#0B5D3E] dark:text-[#E8C66B]" strokeWidth={1.6} />
          <span>
            {t.quickDownloadFor} {lang === 'ar' ? activeReciter.nameAr : activeReciter.nameEn}
          </span>
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          {RECOMMENDED_SURAH_IDS.map((id) => {
            const sMeta = surahs.find((s) => s.id === id);
            if (!sMeta) return null;
            const isCached = offlineRecords.some(
              (r) => r.surah === id && r.reciterId === activeReciter.id
            );
            const isDownloading = downloadProgress?.surah === id;
            return (
              <div
                key={id}
                className="rounded-xl border border-[#CFE0D6] dark:border-[#E8C66B]/18 bg-white dark:bg-[#0E1713] px-3.5 py-2.5 flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <div
                    className={`font-semibold text-[#0D1914] dark:text-[#F3F6F4] truncate ${
                      lang === 'ar' ? 'font-quran-scheherazade text-base leading-normal' : 'text-xs'
                    }`}
                  >
                    {lang === 'ar'
                      ? `${toArabicDigits(sMeta.id)}. ${sMeta.nameAr}`
                      : `${sMeta.id}. ${sMeta.nameEn}`}
                  </div>
                  <div className="text-[11px] text-[#4A6257] dark:text-[#94ADA2] tabular-nums">
                    {lang === 'ar' ? toArabicDigits(sMeta.totalAyahs) : sMeta.totalAyahs} {t.ayahsWord}
                  </div>
                </div>

                {isDownloading ? (
                  <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0B5D3E] dark:text-[#E8C66B] tabular-nums">
                    <MihrabLoaderIcon className="h-3.5 w-3.5 animate-spin" strokeWidth={1.75} />
                    <span>
                      {downloadProgress.completed}/{downloadProgress.total}
                    </span>
                  </div>
                ) : isCached ? (
                  <span className="text-xs font-semibold text-[#0B5D3E] dark:text-[#34D399]">
                    {t.savedBtn}
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => onDownloadSurah(sMeta)}
                    className="inline-flex items-center gap-1 rounded-xl border border-[#CFE0D6] dark:border-[#E8C66B]/18 px-2.5 py-1.5 text-xs font-semibold text-[#0D1914] dark:text-[#F3F6F4] hover:border-[#0B5D3E] dark:hover:border-[#E8C66B]"
                  >
                    <MihrabDownloadIcon className="h-3.5 w-3.5" strokeWidth={1.6} />
                    <span>{t.saveBtn}</span>
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </section>

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-[#0D1914] dark:text-[#F3F6F4] tabular-nums">
            {t.savedAudioTitle} ({offlineRecords.length})
          </h2>
          {offlineRecords.length > 0 && (
            <button
              type="button"
              onClick={onClearAudioCache}
              className="text-xs font-semibold text-rose-600 hover:underline"
            >
              {t.clearAllAudio}
            </button>
          )}
        </div>

        {offlineRecords.length === 0 ? (
          <p className="text-xs text-[#4A6257] dark:text-[#94ADA2] py-2">
            {t.noAudioSavedDesc}
          </p>
        ) : (
          <div className="divide-y divide-[#CFE0D6] dark:divide-[#E8C66B]/14 rounded-2xl border border-[#CFE0D6] dark:border-[#E8C66B]/18 overflow-hidden">
            {offlineRecords.map((rec) => {
              const sMeta = surahs.find((s) => s.id === rec.surah);
              const rMeta = RECITERS.find((r) => r.id === rec.reciterId);
              if (!sMeta || !rMeta) return null;
              return (
                <div
                  key={rec.key}
                  className="px-4 py-3 bg-white dark:bg-[#0E1713] flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div
                      className={`font-semibold text-[#0D1914] dark:text-[#F3F6F4] truncate ${
                        lang === 'ar' ? 'font-quran-scheherazade text-base leading-normal' : 'text-xs'
                      }`}
                    >
                      {lang === 'ar'
                        ? `${toArabicDigits(sMeta.id)}. ${sMeta.nameAr} · ${rMeta.nameAr}`
                        : `${sMeta.id}. ${sMeta.nameEn} · ${rMeta.nameEn}`}
                    </div>
                    <div className="text-[11px] text-[#4A6257] dark:text-[#94ADA2] tabular-nums">
                      {rec.totalFiles} MP3 · {formatBytes(rec.bytes)}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onDeleteOfflineRecord(rMeta, sMeta)}
                    aria-label={`Delete offline audio for ${sMeta.nameEn}`}
                    className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-full text-[#4A6257] dark:text-[#94ADA2] hover:text-rose-600"
                  >
                    <MihrabTrashIcon className="h-4 w-4" strokeWidth={1.6} />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
