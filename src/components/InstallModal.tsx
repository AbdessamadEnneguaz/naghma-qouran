import React from 'react';
import {
  MihrabCheckCircleIcon,
  MihrabCloseIcon,
  MihrabDownloadIcon,
  MihrabShareIcon,
  MihrabSmartphoneIcon,
} from './MihrabIcons';
import type {AppLang, Translations} from '../i18n/translations';
import {getApkDownloadUrl} from '../hooks/usePWAInstall';
import {DEFAULT_APK_FILENAME, DEFAULT_APK_SIZE_BYTES, formatApkSizeMb} from '../utils/apkHelpers';
import {NaghmaAppIconImg} from './OrnamentalSvg';

interface InstallModalProps {
  lang: AppLang;
  t: Translations;
  isOpen: boolean;
  isInstallable: boolean;
  isInstalled: boolean;
  isIOS: boolean;
  onClose: () => void;
  onTriggerNativeInstall: () => Promise<boolean>;
}

export const InstallModal: React.FC<InstallModalProps> = ({
  lang,
  t,
  isOpen,
  isInstallable,
  isInstalled,
  isIOS,
  onClose,
  onTriggerNativeInstall,
}) => {
  if (!isOpen) return null;

  const apkUrl = getApkDownloadUrl();

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-label={t.installAppTitle}
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl border border-[#CFE0D6] dark:border-[#E8C66B]/20 bg-white dark:bg-[#0E1713] p-6 shadow-2xl space-y-5 max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <NaghmaAppIconImg
              alt="Mihrab Noor"
              className="h-11 w-11 rounded-xl shrink-0"
            />
            <div>
              <h3 className="text-base font-semibold text-[#0D1914] dark:text-[#F3F6F4]">
                {t.installAppTitle}
              </h3>
              <p className="text-xs text-[#4A6257] dark:text-[#94ADA2]">
                Android APK · PWA · iOS
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close install modal"
            className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-full text-[#4A6257] dark:text-[#94ADA2] hover:bg-[#E7EFEA] dark:hover:bg-[#14231C]"
          >
            <MihrabCloseIcon className="h-4.5 w-4.5" strokeWidth={1.75} />
          </button>
        </div>

        {isInstalled ? (
          <div className="rounded-xl border border-[#0B5D3E]/30 dark:border-[#E8C66B]/30 bg-[#0B5D3E]/10 dark:bg-[#0D563D]/35 p-4 flex items-center gap-3 text-sm text-[#0B5D3E] dark:text-[#E8C66B] font-medium">
            <MihrabCheckCircleIcon className="h-5 w-5 shrink-0" strokeWidth={1.6} />
            <span>{t.installedStandalone}</span>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="rounded-xl border border-[#CFE0D6] dark:border-[#E8C66B]/18 bg-[#F3F7F4] dark:bg-[#14231C] p-4 space-y-3">
              <div className="flex items-center gap-2 text-sm font-semibold text-[#0D1914] dark:text-[#F3F6F4]">
                <MihrabSmartphoneIcon className="h-4 w-4 text-[#0B5D3E] dark:text-[#E8C66B] shrink-0" strokeWidth={1.6} />
                <span>{t.downloadApkTitle}</span>
              </div>
              <p className="text-xs text-[#4A6257] dark:text-[#94ADA2] leading-relaxed">
                {t.downloadApkDesc}
              </p>
              <a
                href={apkUrl}
                download={DEFAULT_APK_FILENAME}
                type="application/vnd.android.package-archive"
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl btn-3d-emerald px-4 py-2.5 text-xs sm:text-sm font-semibold text-white transition-opacity"
              >
                <MihrabDownloadIcon className="h-4 w-4 shrink-0" strokeWidth={1.75} />
                <span>{t.downloadApkCta}</span>
                <span className="text-xs opacity-90 tabular-nums" dir="ltr">
                  ({formatApkSizeMb(DEFAULT_APK_SIZE_BYTES)})
                </span>
              </a>
              <ol className="space-y-1.5 text-[11px] sm:text-xs text-[#4A6257] dark:text-[#94ADA2] pt-1">
                <li>{t.apkStep1}</li>
                <li>{t.apkStep2}</li>
                <li>{t.apkStep3}</li>
              </ol>
            </div>

            {isInstallable ? (
              <div className="space-y-2.5 pt-1 border-t border-[#CFE0D6] dark:border-[#E8C66B]/16">
                <p className="text-xs text-[#4A6257] dark:text-[#94ADA2] leading-relaxed">
                  {t.installAppDesc}
                </p>
                <button
                  type="button"
                  onClick={async () => {
                    const ok = await onTriggerNativeInstall();
                    if (ok) onClose();
                  }}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-[#CFE0D6] dark:border-[#E8C66B]/18 px-4 py-2.5 text-xs sm:text-sm font-semibold text-[#0D1914] dark:text-[#F3F6F4] hover:border-[#0B5D3E] dark:hover:border-[#E8C66B] transition-colors"
                >
                  <MihrabDownloadIcon className="h-4 w-4 text-[#0B5D3E] dark:text-[#E8C66B]" strokeWidth={1.6} />
                  <span>{t.installNowBtn}</span>
                </button>
              </div>
            ) : isIOS ? (
              <div className="space-y-2 pt-2 border-t border-[#CFE0D6] dark:border-[#E8C66B]/16 text-xs text-[#4A6257] dark:text-[#94ADA2]">
                <p className="font-semibold text-[#0D1914] dark:text-[#F3F6F4]">
                  {lang === 'ar'
                    ? 'التثبيت على iPhone أو iPad (متصفح Safari):'
                    : 'Install on iPhone or iPad (Safari):'}
                </p>
                <ol className="space-y-1.5">
                  <li className="flex items-center gap-1.5">
                    <span>{lang === 'ar' ? '١. اضغط على زر المشاركة' : '1. Tap the'}</span>
                    <MihrabShareIcon className="h-3.5 w-3.5 inline text-[#0B5D3E] dark:text-[#E8C66B]" strokeWidth={1.6} />
                    <strong>Share</strong>
                  </li>
                  <li>
                    {lang === 'ar'
                      ? '٢. اختر "إضافة إلى الشاشة الرئيسية" (Add to Home Screen).'
                      : '2. Scroll down and tap Add to Home Screen.'}
                  </li>
                  <li>
                    {lang === 'ar'
                      ? '٣. اضغط "إضافة" لتشغيل مِحْرَاب النُّور دون إنترنت.'
                      : '3. Tap Add to launch Mihrab Noor offline anytime.'}
                  </li>
                </ol>
              </div>
            ) : (
              <div className="space-y-2 pt-2 border-t border-[#CFE0D6] dark:border-[#E8C66B]/16 text-xs text-[#4A6257] dark:text-[#94ADA2]">
                <p className="leading-relaxed">{t.installAppDesc}</p>
                <ul className="space-y-1.5">
                  <li>
                    <strong>{lang === 'ar' ? 'أندرويد (Chrome):' : 'Android (Chrome / Edge):'}</strong>{' '}
                    {lang === 'ar'
                      ? 'افتح قائمة المتصفح (⋮) واختر "تثبيت التطبيق" أو "الإضافة للشاشة الرئيسية".'
                      : 'Open the browser menu (⋮) and tap Install app or Add to Home screen.'}
                  </li>
                  <li>
                    <strong>{lang === 'ar' ? 'الحاسوب (Chrome / Edge):' : 'Desktop (Chrome / Edge):'}</strong>{' '}
                    {lang === 'ar'
                      ? 'اضغط على أيقونة التثبيت في شريط العنوان.'
                      : 'Click the Install icon in the address bar.'}
                  </li>
                </ul>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

