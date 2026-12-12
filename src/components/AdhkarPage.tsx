import React, {useEffect, useMemo, useRef, useState} from 'react';
import {
  MihrabCheckCircleIcon,
  MihrabChevronLeftIcon,
  MihrabChevronRightIcon,
  MihrabCrescentIcon,
  MihrabRotateCcwIcon,
  MihrabSparklesIcon,
} from './MihrabIcons';
import {ADHKAR_ITEMS, getDefaultAdhkarPeriod} from '../data/adhkarData';
import type {AdhkarCategory} from '../types/quran';
import type {AppLang, Translations} from '../i18n/translations';
import {toArabicDigits} from '../utils/quranLogic';
import {getLocalDateISO} from '../utils/khatmaLogic';
import {loadAdhkarProgress, saveAdhkarProgress} from '../services/indexedDbVault';

interface AdhkarPageProps {
  lang: AppLang;
  t: Translations;
}

export const AdhkarPage: React.FC<AdhkarPageProps> = ({lang, t}) => {
  const [category, setCategory] = useState<AdhkarCategory>(() => getDefaultAdhkarPeriod());
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [activeIdx, setActiveIdx] = useState(0);
  const advanceTimerRef = useRef<number | null>(null);
  const dateISO = getLocalDateISO();

  useEffect(() => {
    void loadAdhkarProgress(dateISO).then((saved) => {
      setCounts(saved);
    });
  }, [dateISO]);

  useEffect(() => {
    return () => {
      if (advanceTimerRef.current !== null) {
        window.clearTimeout(advanceTimerRef.current);
      }
    };
  }, []);

  const items = useMemo(
    () => ADHKAR_ITEMS.filter((item) => item.category === category),
    [category]
  );

  const safeIdx = Math.min(activeIdx, Math.max(0, items.length - 1));
  const currentItem = items[safeIdx];

  const completedInCategory = useMemo(
    () => items.filter((item) => (counts[item.id] || 0) >= item.targetCount).length,
    [items, counts]
  );

  if (!currentItem) return null;

  const numFmt = (n: number) => (lang === 'ar' ? toArabicDigits(n) : String(n));
  const currentCount = counts[currentItem.id] || 0;
  const isDone = currentCount >= currentItem.targetCount;
  const progressRatio = Math.min(1, currentCount / Math.max(1, currentItem.targetCount));
  const ringRadius = 38;
  const ringCirc = 2 * Math.PI * ringRadius;
  const ringOffset = ringCirc * (1 - progressRatio);

  const handleCategorySwitch = (nextCat: AdhkarCategory) => {
    if (advanceTimerRef.current !== null) {
      window.clearTimeout(advanceTimerRef.current);
      advanceTimerRef.current = null;
    }
    setCategory(nextCat);
    const nextList = ADHKAR_ITEMS.filter((i) => i.category === nextCat);
    const firstPending = nextList.findIndex((i) => (counts[i.id] || 0) < i.targetCount);
    setActiveIdx(firstPending >= 0 ? firstPending : 0);
  };

  const handleTapDhikr = () => {
    if (isDone) {
      if (safeIdx < items.length - 1) setActiveIdx(safeIdx + 1);
      return;
    }

    const nextCount = Math.min(currentItem.targetCount, currentCount + 1);
    const nextCounts = {...counts, [currentItem.id]: nextCount};
    setCounts(nextCounts);
    void saveAdhkarProgress(dateISO, nextCounts);

    if (typeof navigator !== 'undefined' && navigator.vibrate) {
      try {
        navigator.vibrate(nextCount >= currentItem.targetCount ? [18, 30, 18] : 14);
      } catch {
        // ignore vibration restriction
      }
    }

    if (nextCount >= currentItem.targetCount && safeIdx < items.length - 1) {
      if (advanceTimerRef.current !== null) {
        window.clearTimeout(advanceTimerRef.current);
      }
      advanceTimerRef.current = window.setTimeout(() => {
        setActiveIdx((prev) => Math.min(items.length - 1, prev + 1));
      }, 280);
    }
  };

  const handleResetCategory = () => {
    const nextCounts = {...counts};
    for (const item of items) {
      delete nextCounts[item.id];
    }
    setCounts(nextCounts);
    void saveAdhkarProgress(dateISO, nextCounts);
    setActiveIdx(0);
  };

  const categories: Array<{id: AdhkarCategory; label: string}> = [
    {id: 'sabah', label: t.adhkarSabah},
    {id: 'masaa', label: t.adhkarMasaa},
    {id: 'postPrayer', label: t.adhkarPostPrayer},
  ];

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6 pt-6 sm:pt-8 pb-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#CFE0D6] dark:border-[#E8C66B]/16 pb-4">
        <div className="flex items-center gap-3">
          <div className="h-11 w-11 rounded-xl border border-[#CFE0D6] dark:border-[#E8C66B]/18 bg-white dark:bg-[#0E1713] text-[#0B5D3E] dark:text-[#E8C66B] flex items-center justify-center shrink-0">
            <MihrabCrescentIcon className="h-5 w-5" strokeWidth={1.6} />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-semibold text-[#0D1914] dark:text-[#F3F6F4]">
              {t.adhkarTitle}
            </h1>
            <p className="text-xs sm:text-sm text-[#4A6257] dark:text-[#94ADA2] tabular-nums">
              {numFmt(completedInCategory)} / {numFmt(items.length)} {t.completedWord} ·{' '}
              {t.tapToCountHint}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#E7EFEA] dark:bg-[#14231C] border border-[#CFE0D6] dark:border-[#E8C66B]/18">
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => handleCategorySwitch(cat.id)}
                className={`py-1.5 px-3.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                  category === cat.id
                    ? 'btn-3d-emerald text-white'
                    : 'text-[#4A6257] dark:text-[#94ADA2] hover:text-[#0D1914] dark:hover:text-[#F3F6F4]'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handleResetCategory}
            title={t.resetAdhkarBtn}
            aria-label={t.resetAdhkarBtn}
            className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl border border-[#CFE0D6] dark:border-[#E8C66B]/18 bg-white dark:bg-[#0E1713] text-[#4A6257] dark:text-[#94ADA2] hover:text-[#0B5D3E] dark:hover:text-[#E8C66B] transition-colors"
          >
            <MihrabRotateCcwIcon className="h-4 w-4" strokeWidth={1.6} />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-8 space-y-4">
          <button
            type="button"
            data-testid="adhkar-tap-card"
            onClick={handleTapDhikr}
            className={`w-full text-start rounded-2xl border p-5 sm:p-8 transition-colors active:scale-[0.99] space-y-6 cursor-pointer select-none focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#0B5D3E] dark:focus-visible:ring-[#E8C66B] ${
              isDone
                ? 'border-[#0B5D3E]/40 dark:border-[#E8C66B]/45 bg-[#0B5D3E]/6 dark:bg-[#0D563D]/25'
                : 'border-[#CFE0D6] dark:border-[#E8C66B]/18 bg-white dark:bg-[#0E1713] hover:border-[#0B5D3E]/35 dark:hover:border-[#E8C66B]/35'
            }`}
          >
            <div className="flex items-center justify-between gap-2 text-xs font-semibold text-[#0B5D3E] dark:text-[#E8C66B] tabular-nums">
              <span>{lang === 'ar' ? currentItem.titleAr : currentItem.titleEn}</span>
              <span>
                {numFmt(safeIdx + 1)} / {numFmt(items.length)}
              </span>
            </div>

            <p
              dir="rtl"
              className="font-quran-amiri text-2xl sm:text-[32px] leading-[2.25] tracking-normal text-[#0D1914] dark:text-[#F2D584] dark:quran-gold-glow text-right whitespace-pre-line"
            >
              {currentItem.arabic}
            </p>

            {lang !== 'ar' && (
              <div className="space-y-1.5 border-t border-[#CFE0D6] dark:border-[#E8C66B]/16 pt-3.5">
                <p className="text-xs italic text-[#0B5D3E] dark:text-[#E8C66B]">
                  {currentItem.transliteration}
                </p>
                <p className="text-xs sm:text-sm leading-relaxed text-[#4A6257] dark:text-[#94ADA2]">
                  {currentItem.translation}
                </p>
              </div>
            )}

            <div className="flex items-center justify-between gap-4 pt-4 border-t border-[#CFE0D6] dark:border-[#E8C66B]/16">
              <div className="text-xs sm:text-sm text-[#4A6257] dark:text-[#94ADA2] space-y-1 min-w-0">
                <div className="font-semibold text-[#0B5D3E] dark:text-[#E8C66B]">
                  {lang === 'ar' ? currentItem.virtueAr : currentItem.virtueEn}
                </div>
                <div>{isDone ? t.dhikrCompletedHint : t.tapToCountHint}</div>
              </div>

              <div className="relative h-24 w-24 shrink-0 flex items-center justify-center">
                <svg viewBox="0 0 96 96" className="h-24 w-24 -rotate-90" aria-hidden="true">
                  <circle
                    cx="48"
                    cy="48"
                    r={ringRadius}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="5"
                    className="text-[#CFE0D6] dark:text-[#14231C]"
                  />
                  <circle
                    cx="48"
                    cy="48"
                    r={ringRadius}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="5"
                    strokeLinecap="round"
                    strokeDasharray={ringCirc}
                    strokeDashoffset={ringOffset}
                    className="transition-all duration-200 text-[#0B5D3E] dark:text-[#E8C66B]"
                  />
                </svg>
                <div
                  data-testid="adhkar-counter-value"
                  className="absolute inset-0 flex flex-col items-center justify-center tabular-nums"
                >
                  <span className="text-lg font-semibold text-[#0D1914] dark:text-[#F3F6F4]">
                    {numFmt(currentCount)}
                  </span>
                  <span className="text-[11px] text-[#4A6257] dark:text-[#94ADA2]">
                    / {numFmt(currentItem.targetCount)}
                  </span>
                </div>
              </div>
            </div>
          </button>

          <div dir="ltr" className="flex items-center justify-between gap-3">
            <button
              type="button"
              disabled={safeIdx === 0}
              onClick={() => setActiveIdx((i) => Math.max(0, i - 1))}
              className="inline-flex items-center gap-1 rounded-xl border border-[#CFE0D6] dark:border-[#E8C66B]/18 bg-white dark:bg-[#0E1713] px-4 py-2 text-xs sm:text-sm font-semibold text-[#0D1914] dark:text-[#F3F6F4] disabled:opacity-35"
            >
              <MihrabChevronLeftIcon className="h-4 w-4" strokeWidth={1.75} />
              <span>{t.prevWord}</span>
            </button>

            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#4A6257] dark:text-[#94ADA2] tabular-nums">
              <MihrabSparklesIcon className="h-3.5 w-3.5 text-[#0B5D3E] dark:text-[#E8C66B]" strokeWidth={1.6} />
              <span>
                {completedInCategory === items.length
                  ? t.allAdhkarDone
                  : `${numFmt(completedInCategory)} / ${numFmt(items.length)}`}
              </span>
            </span>

            <button
              type="button"
              disabled={safeIdx >= items.length - 1}
              onClick={() => setActiveIdx((i) => Math.min(items.length - 1, i + 1))}
              className="inline-flex items-center gap-1 rounded-xl border border-[#CFE0D6] dark:border-[#E8C66B]/18 bg-white dark:bg-[#0E1713] px-4 py-2 text-xs sm:text-sm font-semibold text-[#0D1914] dark:text-[#F3F6F4] disabled:opacity-35"
            >
              <span>{t.nextWord}</span>
              <MihrabChevronRightIcon className="h-4 w-4" strokeWidth={1.75} />
            </button>
          </div>
        </div>

        <div className="lg:col-span-4 rounded-2xl border border-[#CFE0D6] dark:border-[#E8C66B]/18 bg-white dark:bg-[#0E1713] p-3.5 space-y-1.5">
          {items.map((item, idx) => {
            const c = counts[item.id] || 0;
            const itemDone = c >= item.targetCount;
            const isSelected = idx === safeIdx;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveIdx(idx)}
                className={`w-full text-start rounded-xl px-3.5 py-2.5 border transition-colors flex items-center justify-between gap-2.5 ${
                  isSelected
                    ? 'border-[#0B5D3E] dark:border-[#E8C66B] bg-[#0B5D3E]/10 dark:bg-[#0D563D]/35 text-[#0D1914] dark:text-[#F3F6F4]'
                    : 'border-transparent hover:bg-[#F3F7F4] dark:hover:bg-[#14231C] text-[#4A6257] dark:text-[#94ADA2]'
                }`}
              >
                <div className="min-w-0">
                  <div className="text-xs font-semibold truncate text-[#0D1914] dark:text-[#F3F6F4]">
                    {numFmt(idx + 1)}. {lang === 'ar' ? item.titleAr : item.titleEn}
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0 text-xs tabular-nums">
                  {itemDone && (
                    <MihrabCheckCircleIcon className="h-3.5 w-3.5 text-[#0B5D3E] dark:text-[#E8C66B]" strokeWidth={1.75} />
                  )}
                  <span className={itemDone ? 'text-[#0B5D3E] dark:text-[#E8C66B] font-semibold' : ''}>
                    {numFmt(c)}/{numFmt(item.targetCount)}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
