import React from 'react';
import type {SurahMeta} from '../types/quran';
import type {AppLang, Translations} from '../i18n/translations';
import {toArabicDigits} from '../utils/quranLogic';
import type {PrayerId} from '../utils/prayerTimes';
import {MihrabPlayIcon} from './MihrabIcons';

/**
 * Mihrab Noor (مِحْرَاب النُّور) Deep Emerald, Matte Black & Glowing Gold Architectural Emblem SVG
 */
export const NaghmaEmblemSvg: React.FC<{className?: string}> = ({
  className = 'h-7 w-7',
}) => (
  <svg viewBox="0 0 64 64" className={className} fill="none" aria-hidden="true">
    <defs>
      <linearGradient id="mihrabEmeraldEmblemGrad" x1="0" y1="0" x2="64" y2="64" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#0E5A40" />
        <stop offset="52%" stopColor="#083223" />
        <stop offset="100%" stopColor="#070B09" />
      </linearGradient>
    </defs>
    <rect width="64" height="64" rx="16" fill="url(#mihrabEmeraldEmblemGrad)" />
    <rect
      x="1.75"
      y="1.75"
      width="60.5"
      height="60.5"
      rx="14.25"
      stroke="#E8C66B"
      strokeOpacity="0.38"
      strokeWidth="1"
    />
    <path
      d="M19 47V30C19 21 32 13.5 32 13.5C32 13.5 45 21 45 30V47"
      stroke="#E8C66B"
      strokeWidth="2.1"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M23.5 47V31C23.5 24 32 18.2 32 18.2C32 18.2 40.5 24 40.5 31V47"
      stroke="#F5E4AF"
      strokeOpacity="0.54"
      strokeWidth="1.1"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <rect
      x="26.2"
      y="26.2"
      width="11.6"
      height="11.6"
      rx="1.4"
      stroke="#F5E4AF"
      strokeWidth="0.95"
    />
    <rect
      x="26.2"
      y="26.2"
      width="11.6"
      height="11.6"
      rx="1.4"
      stroke="#F5E4AF"
      strokeWidth="0.95"
      transform="rotate(45 32 32)"
    />
    <circle cx="32" cy="32" r="2" fill="#E8C66B" />
    <path d="M15 47H49" stroke="#E8C66B" strokeWidth="1.8" strokeLinecap="round" />
  </svg>
);

/**
 * Mihrab Noor App Icon (Crisp Emerald/Obsidian/Gold emblem SVG matching favicon & design)
 */
export const NaghmaAppIconImg: React.FC<{
  className?: string;
  alt?: string;
}> = ({className = 'h-8 w-8 rounded-xl', alt = 'Mihrab Noor'}) => (
  <span
    role="img"
    aria-label={alt}
    className={`${className} emerald-3d-hero inline-flex items-center justify-center overflow-hidden shadow-sm ring-1 ring-[#0B5D3E]/25 dark:ring-[#E8C66B]/25`}
  >
    <NaghmaEmblemSvg className="w-full h-full" />
  </span>
);

export const NajmAppIconImg = NaghmaAppIconImg;

/**
 * High-End Subtle Islamic Geometric 8-Pointed Khatam Lattice Pattern Watermark
 */
export const IslamicGeometricWatermarkSvg: React.FC<{
  className?: string;
  patternId?: string;
}> = ({className = 'w-full h-full', patternId = 'islamicGeoPattern'}) => (
  <svg
    className={className}
    xmlns="http://www.w3.org/2000/svg"
    aria-hidden="true"
    fill="none"
  >
    <defs>
      <pattern
        id={patternId}
        width="72"
        height="72"
        patternUnits="userSpaceOnUse"
      >
        {/* Outer octagonal geometric frame */}
        <path
          d="M36 4L44.5 27.5L68 36L44.5 44.5L36 68L27.5 44.5L4 36L27.5 27.5Z"
          stroke="currentColor"
          strokeWidth="0.7"
        />
        {/* Intersecting 8-point Rub el Hizb star */}
        <rect
          x="21"
          y="21"
          width="30"
          height="30"
          stroke="currentColor"
          strokeWidth="0.65"
        />
        <rect
          x="21"
          y="21"
          width="30"
          height="30"
          stroke="currentColor"
          strokeWidth="0.65"
          transform="rotate(45 36 36)"
        />
        {/* Delicate corner lattice ties */}
        <path
          d="M0 0L21 21M72 0L51 21M0 72L21 51M72 72L51 51"
          stroke="currentColor"
          strokeOpacity="0.55"
          strokeWidth="0.55"
        />
        <circle cx="36" cy="36" r="3" stroke="currentColor" strokeWidth="0.6" />
      </pattern>
    </defs>
    <rect width="100%" height="100%" fill={`url(#${patternId})`} />
  </svg>
);

/**
 * Corner Arabesque Ornament for Framed ("Cadre") Mushaf Pages
 */
export const MushafCornerOrnament: React.FC<{
  position: 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right';
  className?: string;
}> = ({position, className = 'w-11 h-11 sm:w-14 sm:h-14'}) => {
  const rotation =
    position === 'top-right'
      ? 'scaleX(-1)'
      : position === 'bottom-left'
        ? 'scaleY(-1)'
        : position === 'bottom-right'
          ? 'scale(-1, -1)'
          : undefined;

  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      className={className}
      style={rotation ? {transform: rotation} : undefined}
      aria-hidden="true"
    >
      <path
        d="M5 59V20C5 11.7 11.7 5 20 5H59"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <path
        d="M11 46V21C11 15.5 15.5 11 21 11H46"
        stroke="currentColor"
        strokeOpacity="0.65"
        strokeWidth="1.05"
        strokeLinecap="round"
      />
      <path
        d="M5 25C13 25 18 19 25 5"
        stroke="currentColor"
        strokeOpacity="0.45"
        strokeWidth="1"
        strokeLinecap="round"
      />
      <rect
        x="13.5"
        y="13.5"
        width="7.5"
        height="7.5"
        rx="1.2"
        transform="rotate(45 17.25 17.25)"
        fill="currentColor"
        fillOpacity="0.16"
        stroke="currentColor"
        strokeWidth="1"
      />
      <circle cx="17.25" cy="17.25" r="1.4" fill="currentColor" />
    </svg>
  );
};

/**
 * 3D Illustrated Open Quran on Carved Stand with Emerald & Gold Binding
 */
export const Quran3DStandSvg: React.FC<{className?: string}> = ({
  className = 'h-16 w-16',
}) => (
  <svg viewBox="0 0 96 96" fill="none" className={className} aria-hidden="true">
    <defs>
      <radialGradient id="rahleGroundShadow" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stopColor="#040806" stopOpacity="0.58" />
        <stop offset="100%" stopColor="#040806" stopOpacity="0" />
      </radialGradient>
      <linearGradient id="woodLight" x1="18" y1="42" x2="78" y2="82" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#E6C36A" />
        <stop offset="55%" stopColor="#9C7A2E" />
        <stop offset="100%" stopColor="#4F3D15" />
      </linearGradient>
      <linearGradient id="woodDark" x1="20" y1="54" x2="76" y2="84" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#6D541D" />
        <stop offset="100%" stopColor="#2A200B" />
      </linearGradient>
      <linearGradient id="pageLeft" x1="12" y1="22" x2="48" y2="54" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#FFFDF8" />
        <stop offset="70%" stopColor="#F4EFE2" />
        <stop offset="100%" stopColor="#E2D7B9" />
      </linearGradient>
      <linearGradient id="pageRight" x1="48" y1="22" x2="84" y2="54" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#E4DAC0" />
        <stop offset="30%" stopColor="#F5F0E4" />
        <stop offset="100%" stopColor="#FFFDF8" />
      </linearGradient>
      <linearGradient id="coverRim" x1="10" y1="44" x2="86" y2="56" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#071C14" />
        <stop offset="50%" stopColor="#0E5A40" />
        <stop offset="100%" stopColor="#061610" />
      </linearGradient>
    </defs>

    <ellipse cx="48" cy="83" rx="28" ry="6" fill="url(#rahleGroundShadow)" />

    <path d="M22 80L48 53L74 80H65L48 62L31 80H22Z" fill="url(#woodDark)" />
    <path
      d="M15 47L48 61L81 47L75 79H67L48 63L29 79H21L15 47Z"
      fill="url(#woodLight)"
      stroke="#F5DF9A"
      strokeOpacity="0.48"
      strokeWidth="0.9"
      strokeLinejoin="round"
    />
    <path
      d="M16.5 47.5L48 60.8L79.5 47.5"
      stroke="#FAEBBD"
      strokeOpacity="0.62"
      strokeWidth="1.2"
      strokeLinecap="round"
    />

    <path
      d="M11 45C22 50 37 52.5 48 56C59 52.5 74 50 85 45L83 48.5C72 54 58 56.5 48 59.5C38 56.5 24 54 13 48.5L11 45Z"
      fill="url(#coverRim)"
    />

    <path
      d="M12.5 43C23 47 36 48 48 53C60 48 73 47 83.5 43L84.5 45.5C73.5 50 60 51.5 48 56C36 51.5 22.5 50 11.5 45.5L12.5 43Z"
      fill="#D9C58D"
    />

    <path
      d="M14 21C25 18 39 20.5 48 27V53C37 47.5 23 47 12.5 43L14 21Z"
      fill="url(#pageLeft)"
      stroke="#C79E36"
      strokeOpacity="0.55"
      strokeWidth="0.7"
    />
    <path
      d="M82 21C71 18 57 20.5 48 27V53C59 47.5 73 47 83.5 43L82 21Z"
      fill="url(#pageRight)"
      stroke="#C79E36"
      strokeOpacity="0.55"
      strokeWidth="0.7"
    />

    <path
      d="M18 24.5C27 22.5 38 24 44.5 28.5V47.5C36.5 43.8 25.5 43.2 17 40.2L18 24.5Z"
      stroke="#0B5D3E"
      strokeOpacity="0.45"
      strokeWidth="0.8"
    />
    <path
      d="M78 24.5C69 22.5 58 24 51.5 28.5V47.5C59.5 43.8 70.5 43.2 79 40.2L78 24.5Z"
      stroke="#0B5D3E"
      strokeOpacity="0.45"
      strokeWidth="0.8"
    />
    <g stroke="#0D3B2A" strokeOpacity="0.5" strokeWidth="1" strokeLinecap="round">
      <path d="M21 28.5C28 27.5 35 28.2 41 30.5" />
      <path d="M20.5 32.5C27.5 31.5 35 32.2 41 34.5" />
      <path d="M20 36.5C27.5 35.5 35 36.2 41 38.2" />
      <path d="M75 28.5C68 27.5 61 28.2 55 30.5" />
      <path d="M75.5 32.5C68.5 31.5 61 32.2 55 34.5" />
      <path d="M76 36.5C68.5 35.5 61 36.2 55 38.2" />
    </g>

    <path d="M48 27V53" stroke="#C79E36" strokeOpacity="0.5" strokeWidth="1.2" />
    <path d="M48 52L45.5 67L48 64.5L50.5 67L48 52Z" fill="#E8C66B" />
  </svg>
);

/**
 * Delicate Translucent Mosque Dome Silhouette for the Hero Prayer Card Watermark
 */
export const HeroMosqueWatermarkSvg: React.FC<{className?: string}> = ({
  className = 'w-44 h-28',
}) => (
  <svg viewBox="0 0 220 120" fill="currentColor" className={className} aria-hidden="true">
    <path d="M188 120V46h8v74h-8zm4-86c-3 8-5 12-5 12h10s-2-4-5-12z" />
    <rect x="186" y="64" width="12" height="3" rx="1" />
    <rect x="186" y="45" width="12" height="3" rx="1" />
    <path d="M36 120V60h6v60h-6zm3-69c-2.5 6-4 9-4 9h8s-1.5-3-4-9z" />
    <path d="M72 120V82c0-21 16-36 36-42 20 6 36 21 36 42v38H72z" />
    <path d="M107 28h2v13h-2z" />
    <circle cx="108" cy="26" r="2.2" />
    <path d="M46 120V94c0-11 10-20 22-23 12 3 20 12 20 23v26H46z" />
    <path d="M132 120V94c0-11 10-20 22-23 12 3 20 12 20 23v26h-42z" />
    <rect x="16" y="106" width="188" height="14" rx="2" />
  </svg>
);

/**
 * 16-Pointed Emerald & Gold Shamseh Rosette Framing Surah Arabic Calligraphy
 */
export const SurahRosetteSvg: React.FC<{
  arabicTitle: string;
  className?: string;
}> = ({arabicTitle, className = 'w-20 h-20'}) => (
  <svg viewBox="0 0 100 100" className={className} fill="none" aria-hidden="true">
    <defs>
      <linearGradient id="rosetteEmerald" x1="12" y1="12" x2="88" y2="88" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#10B981" />
        <stop offset="55%" stopColor="#0B5D3E" />
        <stop offset="100%" stopColor="#072218" />
      </linearGradient>
    </defs>

    <g stroke="url(#rosetteEmerald)" strokeWidth="1.35">
      <rect x="20" y="20" width="60" height="60" rx="4" fill="#10B981" fillOpacity="0.06" />
      <rect x="20" y="20" width="60" height="60" rx="4" transform="rotate(22.5 50 50)" />
      <rect x="20" y="20" width="60" height="60" rx="4" transform="rotate(45 50 50)" />
      <rect x="20" y="20" width="60" height="60" rx="4" transform="rotate(67.5 50 50)" />
    </g>

    <circle
      cx="50"
      cy="50"
      r="33"
      fill="none"
      stroke="#E8C66B"
      strokeOpacity="0.4"
      strokeWidth="1"
    />

    <circle
      cx="50"
      cy="50"
      r="27"
      className="fill-[#FFFFFF] dark:fill-[#0E1713]"
      stroke="url(#rosetteEmerald)"
      strokeWidth="1.6"
    />
    <circle
      cx="50"
      cy="50"
      r="23.5"
      fill="none"
      stroke="#E8C66B"
      strokeOpacity="0.45"
      strokeWidth="0.7"
    />

    <text
      x="50"
      y="51"
      textAnchor="middle"
      dominantBaseline="central"
      direction="rtl"
      className="fill-[#0D1914] dark:fill-[#E8C66B]"
      style={{
        fontFamily: 'var(--font-quran-scheherazade)',
        fontSize: arabicTitle.length > 10 ? '13.5px' : '15.5px',
        fontWeight: 700,
      }}
    >
      {arabicTitle}
    </text>
  </svg>
);

/**
 * Monochrome Thin-Stroke (1.5px) Astronomical Line Icons for Prayer Times
 */
export const PrayerTimeIconSvg: React.FC<{id: PrayerId; className?: string}> = ({
  id,
  className = 'h-4 w-4',
}) => {
  switch (id) {
    case 'fajr':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path d="M5 17a7 7 0 0 1 14 0" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          <path d="M3 19.5h18" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          <path d="M12 4.5v2.5M7 7.5l1.5 1.5M17 7.5L15.5 9" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );
    case 'dhuhr':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <circle cx="12" cy="12" r="4" stroke="currentColor" strokeWidth="1.5" />
          <path d="M12 3.5v2M12 18.5v2M3.5 12h2M18.5 12h2M6 6l1.4 1.4M16.6 16.6L18 18M18 6l-1.4 1.4M7.4 16.6L6 18" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );
    case 'asr':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <circle cx="15" cy="9" r="3.2" stroke="currentColor" strokeWidth="1.5" />
          <path d="M7 18.5h9.5a3 3 0 0 0 .3-5.98A4.2 4.2 0 0 0 8.5 11.8a3.4 3.4 0 0 0-1.5 6.7Z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
        </svg>
      );
    case 'maghrib':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path d="M6.5 16.5a5.5 5.5 0 0 1 11 0" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          <path d="M3 19h18M12 5.5v3M9.5 8l2.5 2 2.5-2" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'isha':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path d="M15.5 6.2A6.5 6.5 0 1 0 19.8 16.5A5.3 5.3 0 0 1 15.5 6.2Z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
          <path d="M18.5 6.5v2M17.5 7.5h2" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );
  }
};

/**
 * Monochrome 1.5px Architectural Kaaba Indicator for Qibla Compass
 */
export const KaabaIconSvg: React.FC<{className?: string}> = ({className = 'h-4 w-4'}) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <rect x="5" y="5" width="14" height="14" rx="1.5" stroke="currentColor" strokeWidth="1.5" />
    <path d="M5 9.5h14" stroke="currentColor" strokeWidth="1.5" />
    <path d="M10.5 19v-4.5h3V19" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

/**
 * Ornamental Surah Title Banner Frame inside Mushaf
 */
export const SurahCartoucheBanner: React.FC<{
  surah: SurahMeta;
  lang: AppLang;
  t: Translations;
  onPlaySurah: () => void;
}> = ({surah, lang, t, onPlaySurah}) => {
  return (
    <div
      data-testid={`surah-banner-${surah.id}`}
      className="relative my-2 sm:my-3 rounded-2xl border border-[#0B5D3E]/30 dark:border-[#E8C66B]/30 bg-[#E7EFEA]/80 dark:bg-[#0D1E17]/88 px-3 sm:px-5 py-2.5 flex items-center justify-between gap-2 overflow-hidden shadow-inner"
    >
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onPlaySurah();
        }}
        title={t.playSurah}
        aria-label={t.playSurah}
        className="h-9 w-9 rounded-full btn-3d-emerald text-[#F3F6F4] flex items-center justify-center shrink-0"
      >
        <MihrabPlayIcon className="h-3.5 w-3.5 ms-0.5" strokeWidth={1.75} />
      </button>

      <div className="min-w-0 flex-1 text-center">
        <h2
          dir="rtl"
          className="font-quran-scheherazade text-2xl sm:text-[28px] leading-snug font-bold text-[#0D1914] dark:text-[#F2D584] quran-gold-glow truncate"
        >
          {surah.nameAr}
        </h2>
      </div>

      <div
        aria-hidden="true"
        className="h-9 w-9 flex items-center justify-center shrink-0 text-[#B58927] dark:text-[#E8C66B]"
      >
        <svg viewBox="0 0 32 32" className="h-5 w-5" fill="none">
          <rect x="7" y="7" width="18" height="18" rx="2" stroke="currentColor" strokeWidth="1.25" />
          <rect
            x="7"
            y="7"
            width="18"
            height="18"
            rx="2"
            stroke="currentColor"
            strokeWidth="1.25"
            transform="rotate(45 16 16)"
          />
          <circle cx="16" cy="16" r="2.2" fill="currentColor" fillOpacity="0.7" />
        </svg>
      </div>

      <span className="sr-only">
        {lang === 'ar'
          ? `${surah.nameAr} · ${toArabicDigits(surah.totalAyahs)} ${t.ayahsWord}`
          : `${surah.nameEn} · ${surah.totalAyahs} ${t.versesWord}`}
      </span>
    </div>
  );
};
