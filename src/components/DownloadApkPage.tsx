import React, {useEffect, useState} from 'react';
import {Check, Download, ExternalLink, RefreshCw, Smartphone} from 'lucide-react';
import type {AppLang, Translations} from '../i18n/translations';
import {getApkDownloadUrl} from '../hooks/usePWAInstall';
import type {UpdateCheckStatus} from '../hooks/useAppUpdater';
import {
  APP_VERSION,
  DEFAULT_APK_FILENAME,
  DEFAULT_APK_MIME,
  DEFAULT_APK_SIZE_BYTES,
  buildGithubActionsUrl,
  buildGithubReleaseApkUrl,
  formatApkSizeMb,
  isLocalApkPath,
  loadGithubRepo,
  saveGithubRepo,
} from '../utils/apkHelpers';
import {NaghmaAppIconImg} from './OrnamentalSvg';

interface DownloadApkPageProps {
  lang: AppLang;
  t: Translations;
  isInstallable: boolean;
  isInstalled: boolean;
  currentVersion?: string;
  otaServerUrl?: string;
  autoOtaSync?: boolean;
  updateAvailable?: boolean;
  updateStatus?: UpdateCheckStatus;
  onSetOtaServerUrl?: (url: string) => string;
  onToggleAutoOtaSync?: (enabled: boolean) => void;
  onCheckUpdates?: () => Promise<unknown>;
  onApplyUpdate?: () => Promise<void>;
  onTriggerNativeInstall: () => Promise<boolean>;
}

export const DownloadApkPage: React.FC<DownloadApkPageProps> = ({
  lang,
  t,
  isInstallable,
  isInstalled,
  currentVersion = APP_VERSION,
  otaServerUrl = '',
  autoOtaSync = true,
  updateAvailable = false,
  updateStatus = 'idle',
  onSetOtaServerUrl,
  onToggleAutoOtaSync,
  onCheckUpdates,
  onApplyUpdate,
  onTriggerNativeInstall,
}) => {
  const apkUrl = getApkDownloadUrl();
  const [apkSizeLabel, setApkSizeLabel] = useState<string>(() =>
    formatApkSizeMb(DEFAULT_APK_SIZE_BYTES)
  );
  const [apkVerified, setApkVerified] = useState<boolean>(false);
  const [downloadStarted, setDownloadStarted] = useState<boolean>(false);
  const [otaUrlDraft, setOtaUrlDraft] = useState<string>(otaServerUrl);
  const [otaSavedFeedback, setOtaSavedFeedback] = useState<boolean>(false);
  const [githubRepo, setGithubRepo] = useState<string>(() => loadGithubRepo());
  const [githubRepoDraft, setGithubRepoDraft] = useState<string>(() => loadGithubRepo());
  const [repoSavedFeedback, setRepoSavedFeedback] = useState<boolean>(false);
  const [pwaHintVisible, setPwaHintVisible] = useState<boolean>(false);

  const nativeReleaseApkUrl = buildGithubReleaseApkUrl(githubRepo);
  const githubActionsUrl = buildGithubActionsUrl(githubRepo);

  useEffect(() => {
    setOtaUrlDraft(otaServerUrl);
  }, [otaServerUrl]);

  useEffect(() => {
    if (!isLocalApkPath(apkUrl) || isInstalled) return;
    let active = true;
    fetch(apkUrl, {method: 'HEAD'})
      .then((res) => {
        if (!active || !res.ok) return;
        const len = Number(res.headers.get('content-length') || 0);
        if (len > 0) {
          setApkSizeLabel(formatApkSizeMb(len));
        }
        setApkVerified(true);
      })
      .catch(() => {
        // Leave fallback size label intact
      });
    return () => {
      active = false;
    };
  }, [apkUrl, isInstalled]);

  const highlights = [
    t.downloadHighlight1,
    t.downloadHighlight2,
    t.downloadHighlight3,
    t.downloadHighlight4,
  ];

  const versionMetaText =
    lang === 'ar'
      ? `v${currentVersion} · مجاني · ${apkSizeLabel} · تحديث تلقائي مباشر`
      : `v${currentVersion} · Free · ${apkSizeLabel} · Live OTA Updates`;

  return (
    <div className="mx-auto max-w-5xl px-4 sm:px-6 pt-6 sm:pt-10 pb-8 space-y-6">
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-center rounded-2xl border border-[#E2EAE5] dark:border-[#1E2E26] bg-white dark:bg-[#111C17] p-5 sm:p-8 lg:p-10">
        <div className="lg:col-span-7 space-y-5">
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center gap-2.5 text-xs font-semibold text-[#27784C] dark:text-[#52B77F] tabular-nums">
              <span data-testid="apk-version-meta">{versionMetaText}</span>
              {apkVerified && (
                <span
                  data-testid="apk-verified-badge"
                  className="rounded-lg border border-[#27784C]/30 dark:border-[#52B77F]/35 bg-[#27784C]/8 dark:bg-[#52B77F]/12 px-2.5 py-0.5 text-[11px] font-semibold text-[#27784C] dark:text-[#52B77F]"
                >
                  {lang === 'ar' ? 'جاهز للتحميل' : 'APK Ready'}
                </span>
              )}
            </div>

            <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#142019] dark:text-[#F1F5F3] [text-wrap:balance]">
              {t.downloadPageHeading}
            </h1>

            <p className="text-sm sm:text-base text-[#5A6B62] dark:text-[#92A59B] leading-relaxed max-w-xl">
              {t.downloadPageSubheading}
            </p>
          </div>

          {isInstalled ? (
            <div className="rounded-xl border border-[#27784C]/30 dark:border-[#52B77F]/35 bg-[#27784C]/8 dark:bg-[#52B77F]/12 p-4 text-sm font-semibold text-[#27784C] dark:text-[#52B77F]">
              {t.installedStandalone}
            </div>
          ) : (
              <div className="space-y-3">
                {/* Step Option 1: Chrome Instant App */}
                <button
                  type="button"
                  data-testid="download-instant-pwa-cta"
                  onClick={async () => {
                    if (isInstallable) {
                      await onTriggerNativeInstall();
                    } else {
                      setPwaHintVisible((prev) => !prev);
                    }
                  }}
                  className="w-full flex items-center justify-between gap-3 rounded-2xl btn-3d-emerald px-4 sm:px-5 py-3.5 text-white transition-opacity text-start"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="h-9 w-9 rounded-xl bg-white/20 flex items-center justify-center shrink-0">
                      <Smartphone className="h-4 w-4" strokeWidth={1.8} />
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs sm:text-sm font-bold leading-snug">
                        {isInstallable
                          ? t.installNowBtn
                          : lang === 'ar'
                            ? '١. التثبيت المباشر من المتصفح (الأسرع)'
                            : lang === 'fr'
                              ? '1. Installer depuis Chrome (Le plus rapide)'
                              : '1. Instant Install via Chrome (Recommended)'}
                      </div>
                      <div className="text-xs text-white/90 leading-snug">
                        {lang === 'ar'
                          ? 'يعمل في الخلفية مع إشعارات الصلاة والقرآن بدون تنزيل ملفات'
                          : lang === 'fr'
                            ? 'Audio en arrière-plan et alertes sans fichier APK'
                            : 'Background audio & reminders without manual APK setup'}
                      </div>
                    </div>
                  </div>
                </button>

                {pwaHintVisible && (
                  <p
                    data-testid="pwa-install-guide"
                    className="rounded-xl border border-[#27784C]/25 dark:border-[#52B77F]/30 bg-[#F4F7F5] dark:bg-[#0A110E] px-3.5 py-2.5 text-xs text-[#142019] dark:text-[#F1F5F3]"
                  >
                    {lang === 'ar'
                      ? 'في متصفح Chrome على أندرويد: اضغط على قائمة ⋮ ثم اختر «تثبيت التطبيق / الإضافة إلى الشاشة الرئيسية».'
                      : lang === 'fr'
                        ? 'Dans Chrome Android : touchez le menu ⋮ puis « Installer l’application / Ajouter à l’écran d’accueil ».'
                        : 'In Chrome on Android: tap the ⋮ menu and select "Install app" / "Add to Home screen".'}
                  </p>
                )}

                {/* Step Option 2: Android Native APK + Offline Shell Fallback */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <a
                    href={nativeReleaseApkUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    data-testid="download-native-github-apk-cta"
                    className="inline-flex items-center justify-center gap-2 rounded-xl surface-3d surface-3d-interactive px-4 py-3 text-xs sm:text-sm font-semibold text-[#142019] dark:text-[#F1F5F3] text-center whitespace-nowrap"
                  >
                    <Download className="h-4 w-4 shrink-0 text-[#27784C] dark:text-[#52B77F]" strokeWidth={1.7} />
                    <span>
                      {lang === 'ar'
                        ? '٢. تحميل النسخة الكاملة APK'
                        : lang === 'fr'
                          ? '2. Télécharger APK Complet'
                          : '2. Full Android APK'}
                    </span>
                    <ExternalLink className="h-3.5 w-3.5 opacity-75 shrink-0" strokeWidth={1.6} />
                  </a>

                  <a
                    href={apkUrl}
                    download={DEFAULT_APK_FILENAME}
                    type={DEFAULT_APK_MIME}
                    data-testid="download-page-apk-cta"
                    onClick={() => setDownloadStarted(true)}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#E2EAE5] dark:border-[#1E2E26] bg-[#F4F7F5] dark:bg-[#0A110E] px-4 py-3 text-xs sm:text-sm font-semibold text-[#142019] dark:text-[#F1F5F3] hover:border-[#27784C] transition-colors whitespace-nowrap"
                  >
                    <Download className="h-3.5 w-3.5 shrink-0" strokeWidth={1.6} />
                    <span>
                      {lang === 'ar' ? 'APK مباشر' : lang === 'fr' ? 'APK Direct' : 'Direct APK'}
                    </span>
                    <span className="text-xs opacity-80 tabular-nums" dir="ltr">
                      ({apkSizeLabel})
                    </span>
                  </a>
                </div>

                {downloadStarted && (
                  <p className="text-xs font-medium text-[#27784C] dark:text-[#52B77F]">
                    {lang === 'ar'
                      ? 'بدأ تنزيل mihrab-noor.apk — إذا كانت لديك نسخة قديمة فاحذفها أولاً ثم افتح الملف.'
                      : 'Downloading mihrab-noor.apk — uninstall any earlier version first, then open the file.'}
                  </p>
                )}
              </div>
            )}

          {/* Simple 3-Step Guide */}
          <div className="pt-2 border-t border-[#E2EAE5] dark:border-[#1E2E26] space-y-2.5">
            <h2 className="text-xs sm:text-sm font-semibold text-[#142019] dark:text-[#F1F5F3]">
              {lang === 'ar' ? 'خطوات التثبيت بسهولة' : 'Simple Installation Steps'}
            </h2>
            <ol className="space-y-1.5 text-xs sm:text-sm text-[#5A6B62] dark:text-[#92A59B]">
              <li>{t.apkStep1}</li>
              <li>{t.apkStep2}</li>
              <li>{t.apkStep3}</li>
            </ol>
            <p
              data-testid="apk-uninstall-tip"
              className="rounded-xl border border-[#E2EAE5] dark:border-[#1E2E26] bg-[#F4F7F5] dark:bg-[#15241D] px-3.5 py-2.5 text-xs font-medium text-[#142019] dark:text-[#F1F5F3]"
            >
              {t.apkUninstallTip}
            </p>
          </div>
        </div>

        {/* Right: Clean Architectural Phone Preview */}
        <div className="lg:col-span-5 flex justify-center">
          <div
            aria-label="Mihrab Noor Android App Preview"
            className="w-[248px] sm:w-[264px] rounded-[34px] border-[4px] border-[#1E3229] bg-[#F4F7F5] p-3.5 shadow-xl space-y-3"
          >
            <div className="mx-auto h-1 w-12 rounded-full bg-black/15" />

            <div className="flex items-center justify-between px-1.5 text-[#142019]">
              <div className="flex items-center gap-1.5">
                <NaghmaAppIconImg alt="Mihrab Noor" className="h-5 w-5 rounded-md" />
                <span className="font-quran-scheherazade text-base font-bold text-[#27784C]">
                  مِحْرَاب النُّور
                </span>
              </div>
              <span dir="ltr" className="text-[11px] text-[#5A6B62] tabular-nums">١ / ٦٠٤</span>
            </div>

            <div className="rounded-2xl border border-[#E2EAE5] bg-white p-3.5 space-y-2">
              <div className="text-center border-b border-[#E2EAE5] pb-1.5">
                <span className="font-quran-scheherazade text-base text-[#27784C] font-bold">
                  سُورَةُ ٱلْفَاتِحَةِ
                </span>
              </div>

              <div dir="rtl" className="font-quran-amiri text-[15px] leading-[2.05] text-[#142019] text-right">
                <span className="bg-[#27784C]/10 text-[#27784C] px-1 rounded">
                  بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ ﴿١﴾
                </span>{' '}
                ٱلْحَمْدُ لِلَّهِ رَبِّ ٱلْعَٰلَمِينَ ﴿٢﴾ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ ﴿٣﴾
              </div>

              <div className="pt-1.5 border-t border-[#E2EAE5] flex items-center justify-between text-[11px] text-[#5A6B62] tabular-nums">
                <span>الحزب ١</span>
                <span dir="ltr" className="text-[#27784C] font-semibold">١ / ٦٠٤</span>
                <span>الفاتحة</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="rounded-2xl border border-[#E2EAE5] dark:border-[#1E2E26] bg-white dark:bg-[#111C17] p-5 sm:p-6 space-y-3">
        <h2 className="text-sm sm:text-base font-semibold text-[#142019] dark:text-[#F1F5F3]">
          {t.downloadHighlightsTitle}
        </h2>
        <ul className="grid grid-cols-1 md:grid-cols-2 gap-2.5 text-xs sm:text-sm text-[#5A6B62] dark:text-[#92A59B]">
          {highlights.map((item) => (
            <li key={item} className="flex items-start gap-2">
              <span aria-hidden="true" className="text-[#27784C] dark:text-[#52B77F] font-bold">·</span>
              <span>{item}</span>
            </li>
          ))}
        </ul>
      </section>

      {/* Collapsible Advanced Developer & OTA Sync Options (kept tidy for all-ages simplicity) */}
      <details className="rounded-2xl border border-[#E2EAE5] dark:border-[#1E2E26] bg-white dark:bg-[#111C17] p-4 sm:p-5">
        <summary className="cursor-pointer select-none text-xs sm:text-sm font-semibold text-[#5A6B62] dark:text-[#92A59B] hover:text-[#142019] dark:hover:text-[#F1F5F3]">
          {lang === 'ar'
            ? 'إعدادات متقدمة للمطورين والتحديثات التلقائية'
            : lang === 'fr'
              ? 'Paramètres avancés (Mises à jour OTA & GitHub CI)'
              : 'Advanced Options (Live OTA Updates & GitHub CI Build)'}
        </summary>

        <div className="mt-4 space-y-4">
          {/* Live Website-to-APK Sync Controls */}
          <div className="rounded-xl border border-[#E2EAE5] dark:border-[#1E2E26] bg-[#F4F7F5] dark:bg-[#0A110E] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-xs font-bold text-[#142019] dark:text-[#F1F5F3]">
                  {lang === 'ar'
                    ? 'مزامنة التحديثات المباشرة من الموقع للـ APK'
                    : 'Website-to-APK Live OTA Sync'}
                </h3>
                <p className="text-xs text-[#5A6B62] dark:text-[#92A59B]">
                  {lang === 'ar'
                    ? 'عند نشر أي تحديث جديد في الموقع يتم اكتشافه وتطبيقه داخل التطبيق بأمان.'
                    : 'Detects new website releases and syncs updates inside the installed APK safely.'}
                </p>
              </div>
              {onToggleAutoOtaSync && (
                <button
                  type="button"
                  data-testid="toggle-auto-ota-btn"
                  role="switch"
                  aria-checked={autoOtaSync}
                  onClick={() => onToggleAutoOtaSync(!autoOtaSync)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-colors ${
                    autoOtaSync
                      ? 'bg-[#27784C] text-white'
                      : 'bg-[#E2EAE5] dark:bg-[#1E2E26] text-[#5A6B62] dark:text-[#92A59B]'
                  }`}
                >
                  {autoOtaSync
                    ? lang === 'ar'
                      ? 'مزامنة تلقائية: مفعّلة'
                      : 'Auto-Sync: ON'
                    : lang === 'ar'
                      ? 'مزامنة تلقائية: إيقاف'
                      : 'Auto-Sync: OFF'}
                </button>
              )}
            </div>

            {onSetOtaServerUrl && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  onSetOtaServerUrl(otaUrlDraft);
                  setOtaSavedFeedback(true);
                  window.setTimeout(() => setOtaSavedFeedback(false), 2000);
                  if (onCheckUpdates) void onCheckUpdates();
                }}
                className="flex flex-wrap items-center gap-2"
              >
                <input
                  type="url"
                  dir="ltr"
                  value={otaUrlDraft}
                  onChange={(e) => setOtaUrlDraft(e.target.value)}
                  aria-label="Live Website URL"
                  placeholder="https://your-site.com"
                  className="flex-1 min-w-[190px] rounded-xl border border-[#E2EAE5] dark:border-[#1E2E26] bg-white dark:bg-[#111C17] px-3 py-2 text-xs text-[#142019] dark:text-[#F1F5F3]"
                />
                <button
                  type="submit"
                  className="rounded-xl bg-[#27784C] px-3.5 py-2 text-xs font-bold text-white"
                >
                  {otaSavedFeedback ? (
                    <span className="inline-flex items-center gap-1">
                      <Check className="h-3.5 w-3.5" />
                      {lang === 'ar' ? 'تم الحفظ' : 'Saved'}
                    </span>
                  ) : lang === 'ar' ? (
                    'حفظ وفحص'
                  ) : (
                    'Save & Check'
                  )}
                </button>
                {onCheckUpdates && (
                  <button
                    type="button"
                    data-testid="apk-check-updates-btn"
                    onClick={() => void (updateAvailable && onApplyUpdate ? onApplyUpdate() : onCheckUpdates())}
                    className="inline-flex items-center gap-1 rounded-xl border border-[#27784C]/35 bg-white dark:bg-[#111C17] px-3 py-2 text-xs font-semibold text-[#27784C] dark:text-[#52B77F]"
                  >
                    <RefreshCw
                      className={`h-3.5 w-3.5 ${updateStatus === 'checking' ? 'animate-spin' : ''}`}
                    />
                    <span>
                      {updateAvailable
                        ? lang === 'ar'
                          ? 'تطبيق التحديث'
                          : 'Apply Update'
                        : updateStatus === 'checking'
                          ? lang === 'ar'
                            ? 'جاري الفحص...'
                            : 'Checking...'
                          : lang === 'ar'
                            ? 'فحص التحديثات'
                            : 'Check Updates'}
                    </span>
                  </button>
                )}
              </form>
            )}
          </div>

          {/* GitHub Actions Release Repository Configurator */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const saved = saveGithubRepo(githubRepoDraft);
              setGithubRepo(saved);
              setGithubRepoDraft(saved);
              setRepoSavedFeedback(true);
              window.setTimeout(() => setRepoSavedFeedback(false), 2400);
            }}
            className="rounded-xl border border-[#E2EAE5] dark:border-[#1E2E26] bg-[#F4F7F5] dark:bg-[#0A110E] p-3.5 flex flex-wrap items-center gap-2"
          >
            <span className="text-xs font-semibold text-[#5A6B62] dark:text-[#92A59B] whitespace-nowrap">
              {lang === 'ar' ? 'مستودع GitHub:' : 'GitHub Repo:'}
            </span>
            <input
              type="text"
              dir="ltr"
              data-testid="github-repo-input"
              aria-label="GitHub repository owner/name"
              value={githubRepoDraft}
              onChange={(e) => setGithubRepoDraft(e.target.value)}
              placeholder="owner/repo"
              className="flex-1 min-w-[160px] rounded-lg border border-[#E2EAE5] dark:border-[#1E2E26] bg-white dark:bg-[#111C17] px-2.5 py-2 text-xs text-[#142019] dark:text-[#F1F5F3] font-mono"
            />
            <button
              type="submit"
              data-testid="save-github-repo-btn"
              className="rounded-lg bg-[#27784C] px-3 py-2 text-xs font-bold text-white"
            >
              {repoSavedFeedback
                ? lang === 'ar'
                  ? 'تم التحديث'
                  : 'Updated'
                : lang === 'ar'
                  ? 'تحديث الرابط'
                  : 'Set Release Link'}
            </button>
            <a
              href={githubActionsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 rounded-lg border border-[#E2EAE5] dark:border-[#1E2E26] bg-white dark:bg-[#111C17] px-2.5 py-2 text-xs font-semibold text-[#27784C] dark:text-[#52B77F]"
            >
              <span>{lang === 'ar' ? 'سجل البناء' : 'CI Builds'}</span>
              <ExternalLink className="h-3 w-3" />
            </a>
          </form>

          <div className="rounded-xl border border-[#E2EAE5] dark:border-[#1E2E26] bg-[#F4F7F5] dark:bg-[#0A110E] p-4 space-y-2">
            <h3 className="text-xs sm:text-sm font-semibold text-[#142019] dark:text-[#F1F5F3]">
              {t.downloadAndroidStudioTitle}
            </h3>
            <p className="text-xs text-[#5A6B62] dark:text-[#92A59B] leading-relaxed">
              {t.downloadAndroidStudioDesc}
            </p>
            <div
              dir="ltr"
              className="rounded-xl border border-[#E2EAE5] dark:border-[#1E2E26] bg-white dark:bg-[#111C17] px-3.5 py-2.5 text-xs font-mono text-[#27784C] dark:text-[#52B77F] overflow-x-auto"
            >
              npm run android:sync && npx cap open android
            </div>
          </div>
        </div>
      </details>
    </div>
  );
};
