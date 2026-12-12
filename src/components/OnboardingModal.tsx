import React, {useMemo, useState} from 'react';
import {
  MihrabAudioLinesIcon,
  MihrabBellIcon,
  MihrabCheckIcon,
  MihrabChevronRightIcon,
} from './MihrabIcons';
import type {Riwayat} from '../types/quran';
import {RECITERS} from '../data/reciters';
import type {AppLang, Translations} from '../i18n/translations';
import {NaghmaAppIconImg} from './OrnamentalSvg';

interface OnboardingModalProps {
  isOpen: boolean;
  lang: AppLang;
  t: Translations;
  riwayat: Riwayat;
  reciterId: string;
  notificationPermission?: NotificationPermission | 'unsupported';
  onRequestNotifications?: () => Promise<NotificationPermission | 'unsupported'>;
  onChangeLang: (lang: AppLang) => void;
  onChangeRiwayat: (riwayat: Riwayat) => void;
  onChangeReciter: (reciterId: string) => void;
  onComplete: () => void;
}

export const OnboardingModal: React.FC<OnboardingModalProps> = ({
  isOpen,
  lang,
  t,
  riwayat,
  reciterId,
  notificationPermission = 'default',
  onRequestNotifications,
  onChangeLang,
  onChangeRiwayat,
  onChangeReciter,
  onComplete,
}) => {
  const [step, setStep] = useState<1 | 2 | 3>(1);

  const recommendedReciters = useMemo(() => {
    const filtered = RECITERS.filter((r) => r.riwayat === riwayat);
    return filtered.slice(0, 6);
  }, [riwayat]);

  if (!isOpen) return null;

  const stepTitle =
    step === 1 ? t.onboardingStep1 : step === 2 ? t.onboardingStep2 : t.onboardingStep3;

  const isNotifGranted = notificationPermission === 'granted';

  return (
    <div
      role="dialog"
      aria-modal="true"
      data-testid="onboarding-modal"
      aria-label={t.onboardingTitle}
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 p-4"
    >
      <div className="w-full max-w-lg rounded-2xl border border-[#CFE0D6] dark:border-[#E8C66B]/20 bg-white dark:bg-[#0E1713] p-6 sm:p-7 shadow-2xl space-y-5">
        {/* Top Brand + Skip */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <NaghmaAppIconImg alt={t.appName} className="h-11 w-11 rounded-xl shrink-0" />
            <div className="min-w-0">
              <h2 className="text-lg font-semibold text-[#0D1914] dark:text-[#F3F6F4] truncate">
                {t.onboardingTitle}
              </h2>
              <p className="text-xs text-[#4A6257] dark:text-[#94ADA2] mt-0.5">
                {t.onboardingSubtitle}
              </p>
            </div>
          </div>

          <button
            type="button"
            data-testid="onboarding-skip-btn"
            onClick={onComplete}
            className="text-xs font-semibold text-[#4A6257] dark:text-[#94ADA2] hover:text-[#0B5D3E] dark:hover:text-[#E8C66B] px-2.5 py-1.5 rounded-lg whitespace-nowrap shrink-0"
          >
            {t.onboardingSkip}
          </button>
        </div>

        {/* 3-Step Progress Bar */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs font-semibold text-[#0B5D3E] dark:text-[#E8C66B]">
            <span>{stepTitle}</span>
            <span className="tabular-nums">{step} / 3</span>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {[1, 2, 3].map((idx) => (
              <button
                key={idx}
                type="button"
                aria-label={`Step ${idx}`}
                onClick={() => setStep(idx as 1 | 2 | 3)}
                className={`h-1 rounded-full transition-colors ${
                  idx <= step ? 'bg-[#0B5D3E] dark:bg-[#E8C66B]' : 'bg-[#CFE0D6] dark:bg-[#1F352B]'
                }`}
              />
            ))}
          </div>
        </div>

        {/* Step Content */}
        {step === 1 && (
          <div className="grid grid-cols-1 gap-2.5" data-testid="onboarding-step-1">
            {(
              [
                {id: 'ar', primary: 'العربية', secondary: 'واجهة عربية أصيلة من اليمين لليسار'},
                {id: 'en', primary: 'English', secondary: 'Clean English navigation & Sahih translation'},
                {id: 'fr', primary: 'Français', secondary: 'Interface française & traduction Hamidullah'},
              ] as const
            ).map((opt) => {
              const selected = lang === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  data-testid={`onboarding-lang-${opt.id}`}
                  onClick={() => onChangeLang(opt.id)}
                  className={`rounded-xl border p-4 text-start flex items-center justify-between gap-3 transition-colors ${
                    selected
                      ? 'border-[#0B5D3E] dark:border-[#E8C66B] bg-[#0B5D3E]/10 dark:bg-[#0D563D]/30'
                      : 'border-[#CFE0D6] dark:border-[#E8C66B]/18 bg-[#E7EFEA] dark:bg-[#14231C]'
                  }`}
                >
                  <div>
                    <div className="text-sm font-semibold text-[#0D1914] dark:text-[#F3F6F4]">
                      {opt.primary}
                    </div>
                    <div className="text-xs text-[#4A6257] dark:text-[#94ADA2] mt-0.5">
                      {opt.secondary}
                    </div>
                  </div>
                  {selected && (
                    <span className="h-6 w-6 rounded-full bg-[#0B5D3E] dark:bg-[#E8C66B] text-white dark:text-[#08120E] flex items-center justify-center shrink-0">
                      <MihrabCheckIcon className="h-3.5 w-3.5" strokeWidth={1.85} />
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}

        {step === 2 && (
          <div className="grid grid-cols-1 gap-2.5" data-testid="onboarding-step-2">
            {(
              [
                {
                  id: 'hafs',
                  title: t.hafsLabel,
                  subAr: 'رواية حفص عن عاصم · مصحف المدينة',
                  subFr: 'Lecture la plus répandue dans le monde avec récitateurs Tajwid',
                  subEn: 'Most widely read narration worldwide with Tajweed reciters',
                },
                {
                  id: 'warsh',
                  title: t.warshLabel,
                  subAr: 'رواية ورش عن نافع من طريق الأزرق',
                  subFr: 'Lecture maghrébine authentique avec Omar Al-Qazabri & Laayoune Al-Kouchi',
                  subEn: 'Beloved Maghrebi narration with Omar Al-Qazabri & Laayoune Al-Kouchi',
                },
              ] as const
            ).map((opt) => {
              const selected = riwayat === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  data-testid={`onboarding-riwayat-${opt.id}`}
                  onClick={() => {
                    onChangeRiwayat(opt.id);
                    const match = RECITERS.find((r) => r.riwayat === opt.id);
                    if (match) onChangeReciter(match.id);
                  }}
                  className={`rounded-xl border p-4 text-start flex items-center justify-between gap-3 transition-colors ${
                    selected
                      ? 'border-[#0B5D3E] dark:border-[#E8C66B] bg-[#0B5D3E]/10 dark:bg-[#0D563D]/30'
                      : 'border-[#CFE0D6] dark:border-[#E8C66B]/18 bg-[#E7EFEA] dark:bg-[#14231C]'
                  }`}
                >
                  <div className="space-y-0.5">
                    <div className="text-sm font-semibold text-[#0D1914] dark:text-[#F3F6F4]">
                      {opt.title}
                    </div>
                    <div className="text-xs text-[#4A6257] dark:text-[#94ADA2]">
                      {lang === 'ar' ? opt.subAr : lang === 'fr' ? opt.subFr : opt.subEn}
                    </div>
                  </div>
                  {selected && (
                    <span className="h-6 w-6 rounded-full bg-[#0B5D3E] dark:bg-[#E8C66B] text-white dark:text-[#08120E] flex items-center justify-center shrink-0">
                      <MihrabCheckIcon className="h-3.5 w-3.5" strokeWidth={1.85} />
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}

        {step === 3 && (
          <div className="space-y-3" data-testid="onboarding-step-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-52 overflow-y-auto pe-1">
              {recommendedReciters.map((r) => {
                const selected = reciterId === r.id;
                return (
                  <button
                    key={r.id}
                    type="button"
                    data-testid={`onboarding-reciter-${r.id}`}
                    onClick={() => onChangeReciter(r.id)}
                    className={`rounded-xl border p-3 text-start flex items-center justify-between gap-2.5 transition-colors ${
                      selected
                        ? 'border-[#0B5D3E] dark:border-[#E8C66B] bg-[#0B5D3E]/10 dark:bg-[#0D563D]/30'
                        : 'border-[#CFE0D6] dark:border-[#E8C66B]/18 bg-[#E7EFEA] dark:bg-[#14231C]'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-[#0D1914] dark:text-[#F3F6F4] truncate">
                        {lang === 'ar' ? r.nameAr : r.nameEn}
                      </div>
                      <div className="text-[11px] text-[#4A6257] dark:text-[#94ADA2] truncate">
                        {lang === 'ar' ? r.nameEn : r.nameAr}
                      </div>
                    </div>
                    <MihrabAudioLinesIcon
                      strokeWidth={1.75}
                      className={`h-4 w-4 shrink-0 ${
                        selected
                          ? 'text-[#0B5D3E] dark:text-[#E8C66B]'
                          : 'text-[#4A6257]/60 dark:text-[#94ADA2]/60'
                      }`}
                    />
                  </button>
                );
              })}
            </div>

            {onRequestNotifications && (
              <div className="rounded-xl border border-[#0B5D3E]/25 dark:border-[#E8C66B]/25 bg-[#E7EFEA] dark:bg-[#14231C] p-3 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="h-9 w-9 rounded-xl emerald-3d-hero text-[#F2D584] flex items-center justify-center shrink-0">
                    <MihrabBellIcon className="h-4 w-4" strokeWidth={1.8} />
                  </span>
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-[#0D1914] dark:text-[#F3F6F4] truncate">
                      {lang === 'ar'
                        ? 'الإشعارات اليومية للقرآن والصلاة'
                        : lang === 'fr'
                          ? 'Rappels quotidiens Coran & Prières'
                          : 'Daily Quran & Prayer Alerts'}
                    </div>
                    <p className="text-[11px] text-[#4A6257] dark:text-[#94ADA2] truncate">
                      {isNotifGranted
                        ? lang === 'ar'
                          ? 'مفعّل! ستصلك تنبيهات يومية'
                          : 'Enabled! Daily alerts active'
                        : lang === 'ar'
                          ? 'اسمح بالإشعارات ليذكرك يومياً'
                          : 'Allow permission for daily reminders'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  data-testid="onboarding-notif-btn"
                  disabled={isNotifGranted}
                  onClick={() => void onRequestNotifications()}
                  className={`shrink-0 rounded-xl px-3 py-1.5 text-xs font-bold whitespace-nowrap ${
                    isNotifGranted
                      ? 'bg-[#0B5D3E]/15 text-[#0B5D3E] dark:text-[#E8C66B]'
                      : 'btn-3d-emerald text-white'
                  }`}
                >
                  {isNotifGranted
                    ? lang === 'ar'
                      ? 'مفعّل'
                      : 'Enabled'
                    : lang === 'ar'
                      ? 'سماح'
                      : lang === 'fr'
                        ? 'Autoriser'
                        : 'Allow'}
                </button>
              </div>
            )}
          </div>
        )}

        {/* Footer Buttons */}
        <div className="flex items-center justify-between gap-3 pt-1">
          {step > 1 ? (
            <button
              type="button"
              onClick={() => setStep((s) => (s > 1 ? ((s - 1) as 1 | 2 | 3) : 1))}
              className="rounded-xl border border-[#CFE0D6] dark:border-[#E8C66B]/20 px-4 py-2.5 text-xs sm:text-sm font-semibold text-[#4A6257] dark:text-[#94ADA2]"
            >
              {t.prevWord}
            </button>
          ) : (
            <span />
          )}

          {step < 3 ? (
            <button
              type="button"
              data-testid="onboarding-next-btn"
              onClick={() => setStep((s) => (s < 3 ? ((s + 1) as 1 | 2 | 3) : 3))}
              className="inline-flex items-center gap-1.5 rounded-xl btn-3d-emerald px-6 py-2.5 text-xs sm:text-sm font-semibold text-white transition-opacity"
            >
              <span>{t.onboardingNext}</span>
              <MihrabChevronRightIcon className="h-4 w-4" strokeWidth={1.75} />
            </button>
          ) : (
            <button
              type="button"
              data-testid="onboarding-start-btn"
              onClick={onComplete}
              className="inline-flex items-center gap-1.5 rounded-xl btn-3d-emerald px-6 py-2.5 text-xs sm:text-sm font-semibold text-white transition-opacity"
            >
              <MihrabCheckIcon className="h-4 w-4" strokeWidth={1.75} />
              <span>{t.onboardingStart}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

