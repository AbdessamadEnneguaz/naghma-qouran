import React, {useState} from 'react';
import type {AppLang, Translations} from '../i18n/translations';
import type {Riwayat} from '../types/quran';
import {INTRO_SAMPLE_VERSES} from '../utils/introFlowLogic';
import {triggerHaptic} from '../utils/haptics';
import {
  IslamicGeometricWatermarkSvg,
  MushafCornerOrnament,
  NaghmaAppIconImg,
} from './OrnamentalSvg';
import {
  MihrabArrowRightIcon,
  MihrabBellIcon,
  MihrabBookIcon,
  MihrabCompassIcon,
  MihrabCrescentIcon,
  MihrabDownloadIcon,
  MihrabGlobeIcon,
  MihrabHeadphonesIcon,
  MihrabMoonIcon,
  MihrabPauseIcon,
  MihrabPlayIcon,
  MihrabShieldIcon,
  MihrabSmartphoneIcon,
  MihrabSparklesIcon,
  MihrabSunIcon,
} from './MihrabIcons';

interface IntroLandingPageProps {
  lang: AppLang;
  t: Translations;
  theme: 'light' | 'dark';
  riwayat: Riwayat;
  isPlayingSample: boolean;
  playingSurah: number;
  playingAyah: number;
  onChangeLang: (lang: AppLang) => void;
  onChangeRiwayat: (riwayat: Riwayat) => void;
  onToggleTheme: () => void;
  onPlaySampleVerse: (surah: number, ayah: number) => void;
  onOpenSampleInMushaf: (surah: number, ayah: number) => void;
  onEnterApp: () => void;
  onOpenDownloadApk: () => void;
}

const INTRO_COPY: Record<
  AppLang,
  {
    badge: string;
    heroTitle: string;
    heroSubtitle: string;
    whatIsLabel: string;
    whatIsDesc: string;
    whyUseLabel: string;
    whyUseDesc: string;
    enterAppBtn: string;
    downloadApkBtn: string;
    trySectionBadge: string;
    trySectionTitle: string;
    trySectionDesc: string;
    listenSample: string;
    pauseSample: string;
    openInMushaf: string;
    insideTitle: string;
    insideSubtitle: string;
    prefsTitle: string;
    ctaFooterTitle: string;
    ctaFooterDesc: string;
  }
> = {
  en: {
    badge: 'Quran · Voice Follow · Prayer · Android & Web',
    heroTitle: 'Your tranquil sanctuary for reading, reciting, and memorizing the Holy Quran',
    heroSubtitle:
      'Mihrab Noor pairs illuminated emerald & gold Hafs & Warsh Mushaf pages with real-time voice tracking, 32 synchronized reciters, live Prayer Times, and Qibla — free forever, offline-ready, with zero ads.',
    whatIsLabel: 'What is Mihrab Noor?',
    whatIsDesc:
      'A refined Quran companion crafted with deep emerald glassmorphism and glowing gold Arabic calligraphy alongside instant voice follow.',
    whyUseLabel: 'Why use it every day?',
    whyUseDesc:
      'Follow your recitation live with the mic visualizer, track your Khatma streak, memorize with Hifz & Talqeen, and get native Android Prayer & Friday Al-Kahf alerts.',
    enterAppBtn: 'Enter Application',
    downloadApkBtn: 'Get Android APK',
    trySectionBadge: 'Live Interactive Try-Out',
    trySectionTitle: 'Try reading & listening right here before entering',
    trySectionDesc:
      'Switch between Hafs and Warsh scripts or play a live verse inside the framed Mushaf preview.',
    listenSample: 'Listen Live',
    pauseSample: 'Playing...',
    openInMushaf: 'Open in Mushaf',
    insideTitle: 'Explore what awaits inside Mihrab Noor',
    insideSubtitle: 'Click any module below to inspect how the app works for mobile and desktop.',
    prefsTitle: 'Quick language & script setup:',
    ctaFooterTitle: 'Ready to begin your recitation?',
    ctaFooterDesc: 'Open the interactive web application now or install the native Android APK.',
  },
  ar: {
    badge: 'القرآن الكريم · متابعة التلاوة بالصوت · الصلاة · أندرويد وويب',
    heroTitle: 'مِحرابك الهادئ لقراءة القرآن الكريم وتلاوته وحفظه بخشوع',
    heroSubtitle:
      'يجمع «مِحْرَاب النُّور» بين صفحات المصحف المؤطرة بروايتي حفص وورش والخط الذهبي المضيء، وتتبع التلاوة بالصوت الحي، و٣٢ قارئاً متزامناً، ومواقيت الصلاة، والقبلة — مجاني ويعمل دون نت.',
    whatIsLabel: 'ما هو مِحْرَاب النُّور؟',
    whatIsDesc:
      'مصحف رقمي وتطبيق إسلامي صُمِّم بخلفية زمردية عميقة وخط عربي ذهبي متوهج مع سرعة تصفح فائقة وتزامن صوتي حي.',
    whyUseLabel: 'لماذا ستعتمده يومياً؟',
    whyUseDesc:
      'لتلاوتك المباشرة مع الميكروفون، ومتابعة وردك والختمة، والحفظ بالتلقين، مع تنبيهات أندرويد للصلاة وسورة الكهف يوم الجمعة.',
    enterAppBtn: 'دخول التطبيق الآن',
    downloadApkBtn: 'تحميل تطبيق أندرويد APK',
    trySectionBadge: 'تجربة حية ومباشرة',
    trySectionTitle: 'جرّب القراءة المؤطرة والاستماع مباشرة قبل الدخول',
    trySectionDesc:
      'بدّل بين رواية حفص وورش أو استمع للتلاوة الحية لأي آية ثم انتقل مباشرة إلى المصحف الكامل.',
    listenSample: 'استمع للتلاوة',
    pauseSample: 'جاري التشغيل...',
    openInMushaf: 'فتح في المصحف',
    insideTitle: 'اكتشف كل ما ينتظرك داخل التطبيق',
    insideSubtitle: 'اضغط على أي ميزة لاستعراض تفاصيلها على الهاتف والحاسوب.',
    prefsTitle: 'اختر لغتك المفضلة قبل الدخول:',
    ctaFooterTitle: 'هل أنت مستعد لبدء وردك اليومي؟',
    ctaFooterDesc: 'افتح التطبيق التفاعلي الآن أو ثبّت ملف APK الأصلي على هاتفك.',
  },
  fr: {
    badge: 'Coran · Suivi Vocal · Prières · Web & Android',
    heroTitle: 'Votre sanctuaire serein pour lire, réciter et mémoriser le Saint Coran',
    heroSubtitle:
      'Mihrab Noor unit un Mushaf encadré Hafs & Warsh en calligraphie dorée lumineuse, le suivi vocal par microphone, 32 récitateurs synchronisés, la Qibla et les Adhkar — gratuit et hors ligne.',
    whatIsLabel: 'Qu’est-ce que Mihrab Noor ?',
    whatIsDesc:
      'Un compagnon coranique émeraude et or alliant esthétique sacrée, suivi vocal en direct et stockage hors ligne complet.',
    whyUseLabel: 'Pourquoi l’utiliser au quotidien ?',
    whyUseDesc:
      'Suivez votre récitation au micro, progressez dans votre Khatma, mémorisez avec le mode Hifz & Talqeen et recevez les rappels natifs.',
    enterAppBtn: 'Entrer dans l’application',
    downloadApkBtn: 'Télécharger l’APK Android',
    trySectionBadge: 'Essai interactif en direct',
    trySectionTitle: 'Testez la lecture encadrée et l’audio avant d’entrer',
    trySectionDesc:
      'Comparez instantanément Hafs et Warsh ou écoutez un verset en direct avant d’ouvrir le Mushaf complet.',
    listenSample: 'Écouter',
    pauseSample: 'En lecture...',
    openInMushaf: 'Ouvrir le Mushaf',
    insideTitle: 'Tout ce qui vous attend dans Mihrab Noor',
    insideSubtitle: 'Touchez chaque module pour découvrir son fonctionnement.',
    prefsTitle: 'Choisissez vos préférences rapides :',
    ctaFooterTitle: 'Prêt à commencer votre lecture ?',
    ctaFooterDesc: 'Ouvrez l’application web complète ou installez l’APK Android natif.',
  },
};

export const IntroLandingPage: React.FC<IntroLandingPageProps> = ({
  lang,
  t,
  theme,
  riwayat,
  isPlayingSample,
  playingSurah,
  playingAyah,
  onChangeLang,
  onChangeRiwayat,
  onToggleTheme,
  onPlaySampleVerse,
  onOpenSampleInMushaf,
  onEnterApp,
  onOpenDownloadApk,
}) => {
  const [sampleIdx, setSampleIdx] = useState(0);
  const [activeFeatureIdx, setActiveFeatureIdx] = useState(0);
  const copy = INTRO_COPY[lang];
  const sample = INTRO_SAMPLE_VERSES[sampleIdx] || INTRO_SAMPLE_VERSES[0];
  const isPlayingCurrentSample =
    isPlayingSample && playingSurah === sample.surah && playingAyah === sample.ayah;

  const featuresGrid = [
    {
      id: 'mushaf',
      Icon: MihrabBookIcon,
      title:
        lang === 'ar'
          ? 'مصحف مؤطر بحفص وورش (٦٠٤ ص)'
          : lang === 'fr'
            ? 'Mushaf encadré Hafs & Warsh'
            : 'Framed Hafs & Warsh Mushaf',
      desc:
        lang === 'ar'
          ? 'تصفح مع حركة تقليب الصفحات، خط ذهبي مضيء مريح للعين، ووضع تركيز خالٍ من التشتيت.'
          : lang === 'fr'
            ? 'Feuilletage animé par glissement, calligraphie dorée lumineuse et mode concentration.'
            : 'Animated page turns, glowing gold Arabic calligraphy inside an emerald cadre, and focus mode.',
      stat: lang === 'ar' ? '٦٠٤ صفحات · روايتان' : '604 Pages · 2 Scripts',
    },
    {
      id: 'audio',
      Icon: MihrabHeadphonesIcon,
      title:
        lang === 'ar'
          ? '٣٢ قارئاً ومتابعة التلاوة بالميكروفون'
          : lang === 'fr'
            ? '32 Récitateurs & Suivi Vocal'
            : '32 Reciters & Mic Voice Follow',
      desc:
        lang === 'ar'
          ? 'شريط سفلي زجاجي بمؤشر صوتي وزر ميكروفون للتلاوة الحية يُفتح بالسحب لإظهار كل الإعدادات.'
          : lang === 'fr'
            ? 'Barre audio avec ondes sonores et micro en direct à glisser pour réglages, Hifz et Talqeen.'
            : 'Glassmorphism bottom soundwave & microphone dock with swipe-to-settings and Talqeen tutor.',
      stat: lang === 'ar' ? '٣٢ قارئاً · ميكروفون حي' : '32 Reciters · Live Mic',
    },
    {
      id: 'tafsir',
      Icon: MihrabSparklesIcon,
      title:
        lang === 'ar'
          ? 'التفسير الميسر وبطاقات الآيات'
          : lang === 'fr'
            ? 'Tafsir & Cartes à Partager'
            : 'Tafsir & Shareable Cards',
      desc:
        lang === 'ar'
          ? 'اضغط على أي آية لعرض التفسير الميسر والترجمة وحفظها في خزنتك الشخصية.'
          : lang === 'fr'
            ? 'Touchez un verset pour le Tafsir Al-Muyassar, la traduction et l’export d’image HD.'
            : 'Tap any verse for Tafsir Al-Muyassar, translations, and crisp emerald & gold verse cards.',
      stat: lang === 'ar' ? 'تفسير فوري لأي آية' : 'Instant Verse Notes',
    },
    {
      id: 'prayer',
      Icon: MihrabCompassIcon,
      title:
        lang === 'ar'
          ? 'مواقيت الصلاة وبوصلة القبلة'
          : lang === 'fr'
            ? 'Prières & Boussole Qibla'
            : 'Prayer Times & Qibla Compass',
      desc:
        lang === 'ar'
          ? 'عد تنازلي فوري للصلاة القادمة مع بوصلة قبلة معايرة للهواتف وحساسات الاتجاه.'
          : lang === 'fr'
            ? 'Compte à rebours en direct jusqu’à la prière et boussole Qibla calibrée.'
            : 'Live countdown to next Adhan paired with calibrated 3D Qibla compass direction.',
      stat: lang === 'ar' ? 'دقة فلكية محلية' : 'Live Adhan Radar',
    },
    {
      id: 'adhkar',
      Icon: MihrabCrescentIcon,
      title:
        lang === 'ar'
          ? 'أذكار الصباح والمساء والمسبحة'
          : lang === 'fr'
            ? 'Adhkar & Tasbih Tactile'
            : 'Adhkar & Haptic Tasbih',
      desc:
        lang === 'ar'
          ? 'عداد أذكار يومي باهتزاز لطيف مع حفظ الإنجاز اليومي تلقائياً.'
          : lang === 'fr'
            ? 'Compteur quotidien avec retour haptique et sauvegarde automatique.'
            : 'Daily morning, evening & post-prayer Adhkar counter with soft haptic feedback.',
      stat: lang === 'ar' ? 'ورد يومي محفوظ' : 'Daily Streak Tracking',
    },
    {
      id: 'alerts',
      Icon: MihrabBellIcon,
      title:
        lang === 'ar'
          ? 'إشعارات ذكية ونسخة APK'
          : lang === 'fr'
            ? 'Alertes & APK Android'
            : 'Push Alerts & Android APK',
      desc:
        lang === 'ar'
          ? 'تشغيل مستمر بالخلفية وإشعارات نظامية على أندرويد للصلاة وسورة الكهف يوم الجمعة.'
          : lang === 'fr'
            ? 'Audio en arrière-plan, notifications système Android et APK hors ligne.'
            : 'Background foreground audio playback & native Android notifications for Wird and Al-Kahf.',
      stat: lang === 'ar' ? 'أندرويد ويب · بدون نت' : 'Native Background Audio',
    },
  ];

  const activeFeature = featuresGrid[activeFeatureIdx] || featuresGrid[0];

  return (
    <div
      data-testid="intro-landing-page"
      className="min-h-screen bg-[#F3F7F4] dark:bg-[#080C0A] text-[#0D1914] dark:text-[#F3F6F4]"
    >
      {/* Clean 3-Zone Editorial Top Bar */}
      <header className="sticky top-0 z-30 border-b border-[#CFE0D6]/85 dark:border-[#E8C66B]/14 bg-white/88 dark:bg-[#080C0A]/88 backdrop-blur-xl">
        <div className="mx-auto max-w-6xl h-14 px-3 sm:px-6 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="h-9 w-9 rounded-xl emerald-3d-hero led-backdrop flex items-center justify-center shrink-0">
              <NaghmaAppIconImg alt="Mihrab Noor" className="h-7 w-7 rounded-lg" />
            </span>
            <div className="min-w-0">
              <span className="font-display text-base sm:text-lg font-bold tracking-tight truncate block leading-tight">
                {t.appName}
              </span>
              <span className="text-[10px] font-semibold text-[#0B5D3E] dark:text-[#E8C66B] tracking-[0.18em] uppercase block leading-none">
                مِحْرَاب النُّور
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <div className="inline-flex items-center rounded-xl border border-[#CFE0D6] dark:border-[#E8C66B]/18 bg-[#E7EFEA] dark:bg-[#0E1713] p-0.5">
              {(['ar', 'en', 'fr'] as const).map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => {
                    triggerHaptic('light');
                    onChangeLang(code);
                  }}
                  className={`px-1.5 sm:px-2.5 py-1 rounded-lg text-[11px] font-bold uppercase transition-colors ${
                    lang === code
                      ? 'btn-3d-emerald text-[#F3F6F4] shadow-sm'
                      : 'text-[#4A6257] dark:text-[#94ADA2]'
                  }`}
                >
                  {code === 'ar' ? 'ع' : code}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => {
                triggerHaptic('light');
                onToggleTheme();
              }}
              aria-label={theme === 'dark' ? t.themeToLight : t.themeToDark}
              className="h-9 w-9 rounded-xl led-icon-tile flex items-center justify-center text-[#0B5D3E] dark:text-[#E8C66B] tactile-press"
            >
              {theme === 'dark' ? (
                <MihrabSunIcon className="h-4 w-4" strokeWidth={1.75} />
              ) : (
                <MihrabMoonIcon className="h-4 w-4" strokeWidth={1.75} />
              )}
            </button>

            <button
              type="button"
              data-testid="intro-top-enter-btn"
              onClick={() => {
                triggerHaptic('medium');
                onEnterApp();
              }}
              className="btn-3d-emerald tactile-press rounded-xl px-3 sm:px-4 py-2 text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <span className="sm:hidden">
                {lang === 'ar' ? 'دخول' : lang === 'fr' ? 'Ouvrir' : 'Open'}
              </span>
              <span className="hidden sm:inline">{copy.enterAppBtn}</span>
              <MihrabArrowRightIcon className="h-3.5 w-3.5 rtl:rotate-180" strokeWidth={2} />
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 sm:px-6 pt-6 sm:pt-10 pb-16 space-y-10 sm:space-y-12">
        {/* Hero Presentation Section: Deep Emerald & Matte Obsidian Glass with Islamic Geometric Pattern */}
        <section className="rounded-3xl emerald-3d-hero led-backdrop p-6 sm:p-10 text-[#F3F6F4] relative overflow-hidden">
          <div className="pointer-events-none absolute inset-0 gloss-sheen opacity-90" />
          <IslamicGeometricWatermarkSvg
            patternId="introHeroGeo"
            className="pointer-events-none absolute inset-0 w-full h-full text-[#E8C66B]/[0.065]"
          />
          <div className="pointer-events-none absolute inset-3 rounded-2xl border border-[#E8C66B]/18">
            <MushafCornerOrnament
              position="top-right"
              className="hidden sm:block absolute -top-1 -right-1 w-14 h-14 text-[#E8C66B]/30"
            />
            <MushafCornerOrnament
              position="bottom-right"
              className="hidden sm:block absolute -bottom-1 -right-1 w-14 h-14 text-[#E8C66B]/30"
            />
          </div>

          <div className="relative z-10 max-w-3xl space-y-5">
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#E8C66B]">
              {copy.badge}
            </p>

            <h1 className="font-display text-3xl sm:text-5xl font-bold leading-[1.12] tracking-tight text-balance">
              {copy.heroTitle}
            </h1>

            <p className="text-sm sm:text-base text-[#F3F6F4]/86 leading-relaxed max-w-2xl">
              {copy.heroSubtitle}
            </p>

            {/* Quick What & Why Summary Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-1">
              <div className="rounded-2xl bg-[#070E0B]/60 border border-[#E8C66B]/22 p-4 backdrop-blur-md space-y-1.5">
                <div className="text-xs sm:text-sm font-bold text-[#E8C66B]">{copy.whatIsLabel}</div>
                <p className="text-xs sm:text-sm leading-relaxed text-[#F3F6F4]/88">{copy.whatIsDesc}</p>
              </div>
              <div className="rounded-2xl bg-[#070E0B]/60 border border-[#E8C66B]/22 p-4 backdrop-blur-md space-y-1.5">
                <div className="text-xs sm:text-sm font-bold text-[#E8C66B]">{copy.whyUseLabel}</div>
                <p className="text-xs sm:text-sm leading-relaxed text-[#F3F6F4]/88">{copy.whyUseDesc}</p>
              </div>
            </div>

            {/* Primary CTA Buttons */}
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                data-testid="intro-enter-app-btn"
                onClick={() => {
                  triggerHaptic('success');
                  onEnterApp();
                }}
                className="btn-3d-gold tactile-press rounded-2xl px-6 py-3.5 text-sm font-bold shadow-xl inline-flex items-center gap-2"
              >
                <span>{copy.enterAppBtn}</span>
                <MihrabArrowRightIcon className="h-4 w-4 rtl:rotate-180" strokeWidth={2.2} />
              </button>

              <button
                type="button"
                data-testid="intro-download-apk-btn"
                onClick={() => {
                  triggerHaptic('medium');
                  onOpenDownloadApk();
                }}
                className="tactile-press rounded-2xl bg-[#070E0B]/65 hover:bg-[#070E0B]/88 border border-[#E8C66B]/30 px-5 py-3.5 text-sm font-semibold text-[#F3F6F4] inline-flex items-center gap-2"
              >
                <MihrabDownloadIcon className="h-4 w-4 text-[#E8C66B]" strokeWidth={1.9} />
                <span>{copy.downloadApkBtn}</span>
              </button>
            </div>
          </div>
        </section>

        {/* Live Interactive Try-It Framed Mushaf Sandbox */}
        <section
          aria-labelledby="intro-try-heading"
          data-testid="intro-live-sandbox"
          className="rounded-3xl surface-3d led-backdrop p-5 sm:p-7 space-y-5"
        >
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[#CFE0D6] dark:border-[#E8C66B]/14 pb-4">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#0B5D3E] dark:text-[#E8C66B]">
                <MihrabSparklesIcon className="h-3.5 w-3.5" strokeWidth={1.85} />
                <span>{copy.trySectionBadge}</span>
              </div>
              <h2
                id="intro-try-heading"
                className="text-lg sm:text-xl font-bold text-[#0D1914] dark:text-[#F3F6F4]"
              >
                {copy.trySectionTitle}
              </h2>
              <p className="text-xs sm:text-sm text-[#4A6257] dark:text-[#94ADA2]">
                {copy.trySectionDesc}
              </p>
            </div>

            {/* Live Riwayah Toggle */}
            <div className="inline-flex items-center rounded-xl border border-[#CFE0D6] dark:border-[#E8C66B]/18 bg-[#E7EFEA] dark:bg-[#080C0A] p-1 shrink-0 self-start">
              {(['hafs', 'warsh'] as const).map((r) => (
                <button
                  key={r}
                  type="button"
                  data-testid={`intro-sample-riwayat-${r}`}
                  onClick={() => {
                    triggerHaptic('light');
                    onChangeRiwayat(r);
                  }}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all ${
                    riwayat === r
                      ? 'btn-3d-emerald text-[#F3F6F4]'
                      : 'text-[#4A6257] dark:text-[#94ADA2]'
                  }`}
                >
                  {r === 'hafs' ? t.hafsLabel : t.warshLabel}
                </button>
              ))}
            </div>
          </div>

          {/* Interactive Sample Surah Tabs */}
          <div className="flex flex-wrap items-center gap-2">
            {INTRO_SAMPLE_VERSES.map((v, idx) => (
              <button
                key={v.id}
                type="button"
                data-testid={`intro-sample-tab-${v.id}`}
                onClick={() => {
                  triggerHaptic('light');
                  setSampleIdx(idx);
                }}
                className={`tactile-press rounded-xl px-3.5 py-2 text-xs font-bold transition-all ${
                  sampleIdx === idx
                    ? 'btn-3d-emerald'
                    : 'surface-3d text-[#4A6257] dark:text-[#94ADA2] hover:text-[#0D1914] dark:hover:text-[#F3F6F4]'
                }`}
              >
                {lang === 'ar'
                  ? `سورة ${v.surahAr}`
                  : lang === 'fr'
                    ? `${v.surahFr} (${v.surah}:${v.ayah})`
                    : `${v.surahEn} (${v.surah}:${v.ayah})`}
              </button>
            ))}
          </div>

          {/* Mini Framed Mushaf Preview Card with Real Cadre, Watermark & Glowing Gold Calligraphy */}
          <div
            key={`${sample.id}-${riwayat}`}
            className="relative rounded-2xl mushaf-cadre-paper p-6 sm:p-8 space-y-4 overflow-hidden animate-page-turn-next"
          >
            <IslamicGeometricWatermarkSvg
              patternId="introSampleGeo"
              className="pointer-events-none absolute inset-0 w-full h-full text-[#0B5D3E]/[0.04] dark:text-[#E8C66B]/[0.055]"
            />
            <MushafCornerOrnament
              position="top-left"
              className="pointer-events-none absolute top-1 left-1 w-8 h-8 text-[#0B5D3E]/55 dark:text-[#E8C66B]/60"
            />
            <MushafCornerOrnament
              position="top-right"
              className="pointer-events-none absolute top-1 right-1 w-8 h-8 text-[#0B5D3E]/55 dark:text-[#E8C66B]/60"
            />
            <MushafCornerOrnament
              position="bottom-left"
              className="pointer-events-none absolute bottom-1 left-1 w-8 h-8 text-[#0B5D3E]/55 dark:text-[#E8C66B]/60"
            />
            <MushafCornerOrnament
              position="bottom-right"
              className="pointer-events-none absolute bottom-1 right-1 w-8 h-8 text-[#0B5D3E]/55 dark:text-[#E8C66B]/60"
            />

            <p
              dir="rtl"
              data-testid="intro-sample-arabic"
              className="relative z-10 font-quran-amiri text-2xl sm:text-3xl leading-[2.15] text-center text-[#0D1914] dark:text-[#F2D584] quran-gold-glow"
            >
              {riwayat === 'warsh' ? sample.warshAr : sample.hafsAr}
            </p>
            <p className="relative z-10 text-xs sm:text-sm text-center text-[#4A6257] dark:text-[#94ADA2] max-w-xl mx-auto">
              {lang === 'fr' ? sample.fr : sample.en}
            </p>

            <div className="relative z-10 flex flex-wrap items-center justify-center gap-2.5 pt-2">
              <button
                type="button"
                data-testid="intro-play-sample-btn"
                onClick={() => {
                  triggerHaptic('medium');
                  onPlaySampleVerse(sample.surah, sample.ayah);
                }}
                className="btn-3d-emerald tactile-press rounded-xl px-5 py-2.5 text-xs sm:text-sm font-bold text-[#F3F6F4] inline-flex items-center gap-2"
              >
                {isPlayingCurrentSample ? (
                  <MihrabPauseIcon className="h-4 w-4" />
                ) : (
                  <MihrabPlayIcon className="h-4 w-4" />
                )}
                <span>{isPlayingCurrentSample ? copy.pauseSample : copy.listenSample}</span>
              </button>

              <button
                type="button"
                data-testid="intro-open-mushaf-sample-btn"
                onClick={() => {
                  triggerHaptic('medium');
                  onOpenSampleInMushaf(sample.surah, sample.ayah);
                }}
                className="surface-3d surface-3d-interactive tactile-press rounded-xl px-5 py-2.5 text-xs sm:text-sm font-bold text-[#0B5D3E] dark:text-[#E8C66B] inline-flex items-center gap-2"
              >
                <MihrabBookIcon className="h-4 w-4" strokeWidth={1.85} />
                <span>{copy.openInMushaf}</span>
              </button>
            </div>
          </div>
        </section>

        {/* Interactive Feature Showcase Grid (Selectable Cards) */}
        <section aria-labelledby="intro-inside-heading" className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
            <div className="space-y-1">
              <h2
                id="intro-inside-heading"
                className="text-xl sm:text-2xl font-bold text-[#0D1914] dark:text-[#F3F6F4]"
              >
                {copy.insideTitle}
              </h2>
              <p className="text-xs sm:text-sm text-[#4A6257] dark:text-[#94ADA2]">
                {copy.insideSubtitle}
              </p>
            </div>
            <span className="text-xs font-semibold text-[#0B5D3E] dark:text-[#E8C66B]">
              {activeFeature.stat}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {featuresGrid.map((feat, idx) => {
              const Icon = feat.Icon;
              const isSelected = activeFeatureIdx === idx;
              return (
                <button
                  key={feat.id}
                  type="button"
                  onClick={() => {
                    triggerHaptic('light');
                    setActiveFeatureIdx(idx);
                  }}
                  className={`rounded-2xl p-5 text-start space-y-3 transition-all tactile-press ${
                    isSelected
                      ? 'emerald-3d-hero text-[#F3F6F4] shadow-lg'
                      : 'surface-3d surface-3d-interactive text-[#0D1914] dark:text-[#F3F6F4]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`h-11 w-11 rounded-2xl flex items-center justify-center ${
                        isSelected
                          ? 'bg-[#F3F6F4]/16 text-[#E8C66B]'
                          : 'led-icon-tile text-[#0B5D3E] dark:text-[#E8C66B]'
                      }`}
                    >
                      <Icon className="h-5 w-5" strokeWidth={1.85} />
                    </span>
                    <span
                      className={`text-[11px] font-semibold ${
                        isSelected ? 'text-[#E8C66B]' : 'text-[#0B5D3E] dark:text-[#E8C66B]'
                      }`}
                    >
                      {feat.stat}
                    </span>
                  </div>
                  <h3 className="text-sm sm:text-base font-bold">{feat.title}</h3>
                  <p
                    className={`text-xs sm:text-sm leading-relaxed ${
                      isSelected ? 'text-[#F3F6F4]/85' : 'text-[#4A6257] dark:text-[#94ADA2]'
                    }`}
                  >
                    {feat.desc}
                  </p>
                </button>
              );
            })}
          </div>
        </section>

        {/* Bottom Launch Bar with Quick Preferences */}
        <section className="rounded-3xl surface-3d led-backdrop p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2 max-w-xl">
            <div className="flex items-center gap-2 text-xs font-bold text-[#0B5D3E] dark:text-[#E8C66B]">
              <MihrabShieldIcon className="h-4 w-4" strokeWidth={1.85} />
              <span>100% Free · Offline-Ready · Zero Ads</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-[#0D1914] dark:text-[#F3F6F4]">
              {copy.ctaFooterTitle}
            </h2>
            <p className="text-xs sm:text-sm text-[#4A6257] dark:text-[#94ADA2]">
              {copy.ctaFooterDesc}
            </p>

            {/* Quick Language Strip */}
            <div className="pt-1 flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#4A6257] dark:text-[#94ADA2]">
                <MihrabGlobeIcon className="h-3.5 w-3.5" strokeWidth={1.75} />
                <span>{copy.prefsTitle}</span>
              </span>
              {(
                [
                  {id: 'ar' as const, label: 'العربية'},
                  {id: 'en' as const, label: 'English'},
                  {id: 'fr' as const, label: 'Français'},
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    triggerHaptic('light');
                    onChangeLang(item.id);
                  }}
                  className={`px-3 py-1 rounded-xl text-xs font-bold tactile-press ${
                    lang === item.id
                      ? 'btn-3d-emerald text-[#F3F6F4]'
                      : 'surface-3d text-[#4A6257] dark:text-[#94ADA2]'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => {
                triggerHaptic('medium');
                onOpenDownloadApk();
              }}
              className="surface-3d surface-3d-interactive tactile-press rounded-2xl px-5 py-3.5 text-sm font-bold text-[#0D1914] dark:text-[#F3F6F4] inline-flex items-center gap-2"
            >
              <MihrabSmartphoneIcon className="h-4 w-4 text-[#0B5D3E] dark:text-[#E8C66B]" />
              <span>{copy.downloadApkBtn}</span>
            </button>

            <button
              type="button"
              data-testid="intro-bottom-enter-btn"
              onClick={() => {
                triggerHaptic('success');
                onEnterApp();
              }}
              className="btn-3d-gold led-backdrop tactile-press rounded-2xl px-6 py-3.5 text-sm font-bold inline-flex items-center gap-2"
            >
              <span>{copy.enterAppBtn}</span>
              <MihrabArrowRightIcon className="h-4 w-4 rtl:rotate-180" strokeWidth={2.2} />
            </button>
          </div>
        </section>
      </main>
    </div>
  );
};
