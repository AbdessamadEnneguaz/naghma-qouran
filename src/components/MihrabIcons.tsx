import React from 'react';

export interface MihrabIconProps {
  className?: string;
  strokeWidth?: number;
}

/** Architectural Mihrab doorway arch Home icon */
export const MihrabHomeIcon: React.FC<MihrabIconProps> = ({
  className = 'h-5 w-5',
  strokeWidth = 1.75,
}) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <path
      d="M4.5 20V11.2C4.5 7.4 12 3.5 12 3.5C12 3.5 19.5 7.4 19.5 11.2V20"
      fill="currentColor"
      fillOpacity="0.1"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M9.5 20v-5.2a2.5 2.5 0 0 1 5 0V20"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
    />
    <path d="M3 20h18" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" />
  </svg>
);

/** Open Mushaf script pages icon */
export const MihrabBookIcon: React.FC<MihrabIconProps> = ({
  className = 'h-5 w-5',
  strokeWidth = 1.75,
}) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <path
      d="M12 6.5c-2-1.7-5-2.2-8-1.5v13c3-.7 6-.2 8 1.5 2-1.7 5-2.2 8-1.5V5c-3-.7-6-.2-8 1.5Z"
      fill="currentColor"
      fillOpacity="0.1"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinejoin="round"
    />
    <path d="M12 6.5v13" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" />
    <path
      d="M6.8 9.2h2.4M6.8 12.2h2.4M14.8 9.2h2.4M14.8 12.2h2.4"
      stroke="currentColor"
      strokeWidth={Math.max(1.2, strokeWidth - 0.25)}
      strokeLinecap="round"
    />
  </svg>
);

/** Open book with bookmark ribbon / translation notes */
export const MihrabBookTextIcon: React.FC<MihrabIconProps> = ({
  className = 'h-5 w-5',
  strokeWidth = 1.75,
}) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <path
      d="M12 6.2c-2-1.5-4.8-2-7.8-1.3v13.2c3-.7 5.8-.2 7.8 1.4 2-1.6 4.8-2.1 7.8-1.4V4.9c-3-.7-5.8-.2-7.8 1.3Z"
      fill="currentColor"
      fillOpacity="0.1"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinejoin="round"
    />
    <path d="M12 6.2v13.3" stroke="currentColor" strokeWidth={strokeWidth} />
    <path
      d="M14.5 5v5.5l1.5-1.2 1.5 1.2V4.7"
      stroke="currentColor"
      strokeWidth={Math.max(1.2, strokeWidth - 0.2)}
      strokeLinejoin="round"
    />
  </svg>
);

/** Octagonal Qibla Compass icon */
export const MihrabCompassIcon: React.FC<MihrabIconProps> = ({
  className = 'h-5 w-5',
  strokeWidth = 1.75,
}) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <circle
      cx="12"
      cy="12"
      r="8.75"
      fill="currentColor"
      fillOpacity="0.08"
      stroke="currentColor"
      strokeWidth={strokeWidth}
    />
    <path
      d="m15.4 8.6-2 4.8-4.8 2 2-4.8 4.8-2Z"
      fill="currentColor"
      fillOpacity="0.22"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinejoin="round"
    />
    <circle cx="12" cy="12" r="1" fill="currentColor" />
  </svg>
);

/** Crescent moon + 4-point star for Adhkar */
export const MihrabCrescentIcon: React.FC<MihrabIconProps> = ({
  className = 'h-5 w-5',
  strokeWidth = 1.75,
}) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <path
      d="M14.6 4.5a7.5 7.5 0 1 0 5.4 12.2 6.1 6.1 0 0 1-5.4-12.2Z"
      fill="currentColor"
      fillOpacity="0.12"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinejoin="round"
    />
    <path
      d="M17.8 5.2v3M16.3 6.7h3"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
    />
  </svg>
);

/** 4-diamond lattice grid for Menu/More */
export const MihrabGridIcon: React.FC<MihrabIconProps> = ({
  className = 'h-5 w-5',
  strokeWidth = 1.75,
}) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <rect x="4.5" y="4.5" width="6" height="6" rx="1.6" fill="currentColor" fillOpacity="0.12" stroke="currentColor" strokeWidth={strokeWidth} />
    <rect x="13.5" y="4.5" width="6" height="6" rx="1.6" stroke="currentColor" strokeWidth={strokeWidth} />
    <rect x="4.5" y="13.5" width="6" height="6" rx="1.6" stroke="currentColor" strokeWidth={strokeWidth} />
    <rect x="13.5" y="13.5" width="6" height="6" rx="1.6" fill="currentColor" fillOpacity="0.12" stroke="currentColor" strokeWidth={strokeWidth} />
  </svg>
);

/** Archway audio headphones */
export const MihrabHeadphonesIcon: React.FC<MihrabIconProps> = ({
  className = 'h-5 w-5',
  strokeWidth = 1.75,
}) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <path
      d="M4.5 14v-2a7.5 7.5 0 0 1 15 0v2"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
    />
    <rect x="4" y="13" width="3.8" height="6" rx="1.6" fill="currentColor" fillOpacity="0.16" stroke="currentColor" strokeWidth={strokeWidth} />
    <rect x="16.2" y="13" width="3.8" height="6" rx="1.6" fill="currentColor" fillOpacity="0.16" stroke="currentColor" strokeWidth={strokeWidth} />
  </svg>
);

/** Notification dome bell */
export const MihrabBellIcon: React.FC<MihrabIconProps> = ({
  className = 'h-5 w-5',
  strokeWidth = 1.75,
}) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <path
      d="M12 4a5.5 5.5 0 0 0-5.5 5.5v3.7L4.8 16.5h14.4l-1.7-3.3V9.5A5.5 5.5 0 0 0 12 4Z"
      fill="currentColor"
      fillOpacity="0.1"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinejoin="round"
    />
    <path d="M9.8 19.2a2.4 2.4 0 0 0 4.4 0" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" />
  </svg>
);

/** Pointed Islamic ribbon bookmark */
export const MihrabBookmarkIcon: React.FC<MihrabIconProps> = ({
  className = 'h-5 w-5',
  strokeWidth = 1.75,
}) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <path
      d="M6.5 4.8A1.8 1.8 0 0 1 8.3 3h7.4a1.8 1.8 0 0 1 1.8 1.8V20.5l-5.5-3.6-5.5 3.6V4.8Z"
      fill="currentColor"
      fillOpacity="0.12"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinejoin="round"
    />
  </svg>
);

/** Lens search icon */
export const MihrabSearchIcon: React.FC<MihrabIconProps> = ({
  className = 'h-5 w-5',
  strokeWidth = 1.75,
}) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <circle
      cx="10.8"
      cy="10.8"
      r="6.2"
      fill="currentColor"
      fillOpacity="0.08"
      stroke="currentColor"
      strokeWidth={strokeWidth}
    />
    <path d="m15.6 15.6 4.2 4.2" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" />
  </svg>
);

/** Crisp play triangle with soft rounded vertex */
export const MihrabPlayIcon: React.FC<MihrabIconProps> = ({
  className = 'h-5 w-5',
  strokeWidth = 1.75,
}) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <path
      d="M7.5 5.4c0-.8.88-1.3 1.57-.87l10.1 6.45a1.02 1.02 0 0 1 0 1.73l-10.1 6.45c-.69.43-1.57-.07-1.57-.87V5.4Z"
      fill="currentColor"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinejoin="round"
    />
  </svg>
);

/** Dual vertical pause bars */
export const MihrabPauseIcon: React.FC<MihrabIconProps> = ({
  className = 'h-5 w-5',
  strokeWidth = 1.75,
}) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <rect x="6.5" y="5" width="4" height="14" rx="1.4" fill="currentColor" stroke="currentColor" strokeWidth={strokeWidth * 0.6} />
    <rect x="13.5" y="5" width="4" height="14" rx="1.4" fill="currentColor" stroke="currentColor" strokeWidth={strokeWidth * 0.6} />
  </svg>
);

export const MihrabSkipNextIcon: React.FC<MihrabIconProps> = ({
  className = 'h-5 w-5',
  strokeWidth = 1.75,
}) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <path d="M5.5 6.2 14 12l-8.5 5.8V6.2Z" fill="currentColor" fillOpacity="0.22" stroke="currentColor" strokeWidth={strokeWidth} strokeLinejoin="round" />
    <path d="M18 6v12" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" />
  </svg>
);

export const MihrabSkipPrevIcon: React.FC<MihrabIconProps> = ({
  className = 'h-5 w-5',
  strokeWidth = 1.75,
}) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <path d="M18.5 6.2 10 12l8.5 5.8V6.2Z" fill="currentColor" fillOpacity="0.22" stroke="currentColor" strokeWidth={strokeWidth} strokeLinejoin="round" />
    <path d="M6 6v12" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" />
  </svg>
);

/** Diamond-knob settings sliders */
export const MihrabSlidersIcon: React.FC<MihrabIconProps> = ({
  className = 'h-5 w-5',
  strokeWidth = 1.75,
}) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <path d="M4 7h16M4 12h16M4 17h16" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeOpacity="0.55" />
    <rect x="7.5" y="5" width="4" height="4" rx="1" transform="rotate(45 9.5 7)" fill="currentColor" />
    <rect x="13" y="10" width="4" height="4" rx="1" transform="rotate(45 15 12)" fill="currentColor" />
    <rect x="7.5" y="15" width="4" height="4" rx="1" transform="rotate(45 9.5 17)" fill="currentColor" />
  </svg>
);

export const MihrabSunIcon: React.FC<MihrabIconProps> = ({
  className = 'h-5 w-5',
  strokeWidth = 1.75,
}) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <circle cx="12" cy="12" r="4.2" fill="currentColor" fillOpacity="0.16" stroke="currentColor" strokeWidth={strokeWidth} />
    <path
      d="M12 3v2.2M12 18.8V21M3 12h2.2M18.8 12H21M5.6 5.6l1.5 1.5M16.9 16.9l1.5 1.5M18.4 5.6l-1.5 1.5M7.1 16.9l-1.5 1.5"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
    />
  </svg>
);

export const MihrabMoonIcon: React.FC<MihrabIconProps> = ({
  className = 'h-5 w-5',
  strokeWidth = 1.75,
}) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <path
      d="M15.8 4.4a7.8 7.8 0 1 0 4.8 13.8A6.5 6.5 0 0 1 15.8 4.4Z"
      fill="currentColor"
      fillOpacity="0.14"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinejoin="round"
    />
  </svg>
);

export const MihrabDownloadIcon: React.FC<MihrabIconProps> = ({
  className = 'h-5 w-5',
  strokeWidth = 1.75,
}) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <path d="M12 4.5v10.5M8.2 11.4 12 15.2l3.8-3.8" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    <path d="M4.8 16.8v1.4a1.6 1.6 0 0 0 1.6 1.6h11.2a1.6 1.6 0 0 0 1.6-1.6v-1.4" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" />
  </svg>
);

export const MihrabSmartphoneIcon: React.FC<MihrabIconProps> = ({
  className = 'h-5 w-5',
  strokeWidth = 1.75,
}) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <rect x="7" y="3" width="10" height="18" rx="2.4" fill="currentColor" fillOpacity="0.09" stroke="currentColor" strokeWidth={strokeWidth} />
    <path d="M10.5 17.5h3" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" />
  </svg>
);

export const MihrabShareIcon: React.FC<MihrabIconProps> = ({
  className = 'h-5 w-5',
  strokeWidth = 1.75,
}) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <circle cx="17.5" cy="5.5" r="2.5" fill="currentColor" fillOpacity="0.15" stroke="currentColor" strokeWidth={strokeWidth} />
    <circle cx="6.5" cy="12" r="2.5" fill="currentColor" fillOpacity="0.15" stroke="currentColor" strokeWidth={strokeWidth} />
    <circle cx="17.5" cy="18.5" r="2.5" fill="currentColor" fillOpacity="0.15" stroke="currentColor" strokeWidth={strokeWidth} />
    <path d="m8.7 10.7 6.6-3.9M8.7 13.3l6.6 3.9" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" />
  </svg>
);

export const MihrabCopyIcon: React.FC<MihrabIconProps> = ({
  className = 'h-5 w-5',
  strokeWidth = 1.75,
}) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <rect x="9" y="8.5" width="10.5" height="11.5" rx="2" fill="currentColor" fillOpacity="0.1" stroke="currentColor" strokeWidth={strokeWidth} />
    <path d="M15 8.5V6.2A1.7 1.7 0 0 0 13.3 4.5H6.2A1.7 1.7 0 0 0 4.5 6.2v8.6A1.7 1.7 0 0 0 6.2 16.5H9" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" />
  </svg>
);

export const MihrabCheckIcon: React.FC<MihrabIconProps> = ({
  className = 'h-5 w-5',
  strokeWidth = 2,
}) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <path d="m5.5 12.6 4.1 4.1 8.9-9.4" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export const MihrabCloseIcon: React.FC<MihrabIconProps> = ({
  className = 'h-5 w-5',
  strokeWidth = 1.85,
}) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <path d="m6.5 6.5 11 11M17.5 6.5l-11 11" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" />
  </svg>
);

export const MihrabChevronRightIcon: React.FC<MihrabIconProps> = ({
  className = 'h-5 w-5',
  strokeWidth = 2,
}) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <path d="m9.5 6.5 5.5 5.5-5.5 5.5" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export const MihrabChevronLeftIcon: React.FC<MihrabIconProps> = ({
  className = 'h-5 w-5',
  strokeWidth = 2,
}) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <path d="m14.5 6.5-5.5 5.5 5.5 5.5" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export const MihrabChevronUpIcon: React.FC<MihrabIconProps> = ({
  className = 'h-5 w-5',
  strokeWidth = 2,
}) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <path d="m6.5 14.5 5.5-5.5 5.5 5.5" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export const MihrabArrowRightIcon: React.FC<MihrabIconProps> = ({
  className = 'h-5 w-5',
  strokeWidth = 2,
}) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <path d="M5 12h13.5M13.5 6.8 18.8 12l-5.3 5.2" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export const MihrabMapPinIcon: React.FC<MihrabIconProps> = ({
  className = 'h-5 w-5',
  strokeWidth = 1.75,
}) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <path
      d="M12 20.5s6-5.6 6-10.3a6 6 0 1 0-12 0c0 4.7 6 10.3 6 10.3Z"
      fill="currentColor"
      fillOpacity="0.12"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinejoin="round"
    />
    <circle cx="12" cy="10" r="2" fill="currentColor" />
  </svg>
);

export const MihrabLocateIcon: React.FC<MihrabIconProps> = ({
  className = 'h-5 w-5',
  strokeWidth = 1.75,
}) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <circle cx="12" cy="12" r="6" fill="currentColor" fillOpacity="0.1" stroke="currentColor" strokeWidth={strokeWidth} />
    <circle cx="12" cy="12" r="2" fill="currentColor" />
    <path d="M12 3v3M12 18v3M3 12h3M18 12h3" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" />
  </svg>
);

export const MihrabCalendarIcon: React.FC<MihrabIconProps> = ({
  className = 'h-5 w-5',
  strokeWidth = 1.75,
}) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <rect x="4" y="5.5" width="16" height="14.5" rx="2.5" fill="currentColor" fillOpacity="0.09" stroke="currentColor" strokeWidth={strokeWidth} />
    <path d="M8 3.5v3M16 3.5v3M4 9.8h16" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" />
    <path d="m9.5 14.8 1.8 1.8 3.4-3.6" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

/** 8-point Najm / Sparkle icon */
export const MihrabSparklesIcon: React.FC<MihrabIconProps> = ({
  className = 'h-5 w-5',
  strokeWidth = 1.75,
}) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <path
      d="M12 3.5 13.9 9l5.6 2-5.6 2L12 18.5 10.1 13 4.5 11l5.6-2L12 3.5Z"
      fill="currentColor"
      fillOpacity="0.14"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinejoin="round"
    />
    <path d="M18.5 4v2.6M17.2 5.3h2.6" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" />
  </svg>
);

export const MihrabShieldIcon: React.FC<MihrabIconProps> = ({
  className = 'h-5 w-5',
  strokeWidth = 1.75,
}) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <path
      d="M12 3.5 5.2 6.4v5.3c0 4.3 2.9 7.8 6.8 8.9 3.9-1.1 6.8-4.6 6.8-8.9V6.4L12 3.5Z"
      fill="currentColor"
      fillOpacity="0.11"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinejoin="round"
    />
    <path d="m9.4 12 1.8 1.8 3.6-3.7" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export const MihrabGlobeIcon: React.FC<MihrabIconProps> = ({
  className = 'h-5 w-5',
  strokeWidth = 1.75,
}) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <circle cx="12" cy="12" r="8.5" fill="currentColor" fillOpacity="0.08" stroke="currentColor" strokeWidth={strokeWidth} />
    <ellipse cx="12" cy="12" rx="3.8" ry="8.5" stroke="currentColor" strokeWidth={strokeWidth * 0.85} />
    <path d="M4 12h16" stroke="currentColor" strokeWidth={strokeWidth * 0.85} />
  </svg>
);

export const MihrabMicIcon: React.FC<MihrabIconProps> = ({
  className = 'h-5 w-5',
  strokeWidth = 1.75,
}) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <rect x="9" y="3.5" width="6" height="10.5" rx="3" fill="currentColor" fillOpacity="0.16" stroke="currentColor" strokeWidth={strokeWidth} />
    <path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v2.8M9 20.8h6" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" />
  </svg>
);

export const MihrabMicOffIcon: React.FC<MihrabIconProps> = ({
  className = 'h-5 w-5',
  strokeWidth = 1.75,
}) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <path d="M9 9.5V11a3 3 0 0 0 5.4 1.8M15 8.5V6.5a3 3 0 0 0-5.7-1.3" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" />
    <path d="M5.5 11.5a6.5 6.5 0 0 0 11 4.6M12 18v2.8M4.5 4.5l15 15" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" />
  </svg>
);

export const MihrabEyeIcon: React.FC<MihrabIconProps> = ({
  className = 'h-5 w-5',
  strokeWidth = 1.75,
}) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <path
      d="M2.8 12s3.4-6 9.2-6 9.2 6 9.2 6-3.4 6-9.2 6-9.2-6-9.2-6Z"
      fill="currentColor"
      fillOpacity="0.09"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinejoin="round"
    />
    <circle cx="12" cy="12" r="2.7" fill="currentColor" />
  </svg>
);

export const MihrabEyeOffIcon: React.FC<MihrabIconProps> = ({
  className = 'h-5 w-5',
  strokeWidth = 1.75,
}) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <path d="M4 4l16 16M9.9 6.3A9.7 9.7 0 0 1 12 6c5.8 0 9.2 6 9.2 6a14.4 14.4 0 0 1-3.1 3.9M6.2 7.6A14 14 0 0 0 2.8 12s3.4 6 9.2 6c1.5 0 2.9-.4 4.1-.9" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" />
  </svg>
);

export const MihrabClockIcon: React.FC<MihrabIconProps> = ({
  className = 'h-5 w-5',
  strokeWidth = 1.75,
}) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <circle cx="12" cy="12" r="8.5" fill="currentColor" fillOpacity="0.09" stroke="currentColor" strokeWidth={strokeWidth} />
    <path d="M12 7.5V12l3.2 2" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export const MihrabRepeatIcon: React.FC<MihrabIconProps> = ({
  className = 'h-5 w-5',
  strokeWidth = 1.75,
}) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <path d="m16.8 4.5 2.7 2.7-2.7 2.7" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    <path d="M4.5 11.5v-1.2a3.1 3.1 0 0 1 3.1-3.1h11.9" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" />
    <path d="m7.2 19.5-2.7-2.7 2.7-2.7" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    <path d="M19.5 12.5v1.2a3.1 3.1 0 0 1-3.1 3.1H4.5" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" />
  </svg>
);

export const MihrabRepeatOneIcon: React.FC<MihrabIconProps> = ({
  className = 'h-5 w-5',
  strokeWidth = 1.75,
}) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <path d="m16.8 4.5 2.7 2.7-2.7 2.7" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    <path d="M4.5 11.5v-1.2a3.1 3.1 0 0 1 3.1-3.1h11.9" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" />
    <path d="M19.5 12.5v1.2a3.1 3.1 0 0 1-3.1 3.1H5.5" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" />
    <path d="M11.6 10.2h1.1v4" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export const MihrabGaugeIcon: React.FC<MihrabIconProps> = ({
  className = 'h-5 w-5',
  strokeWidth = 1.75,
}) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <path d="M4.5 16.2a8.2 8.2 0 1 1 15 0" fill="currentColor" fillOpacity="0.1" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" />
    <path d="m12 14.5 3.6-4.2" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" />
    <circle cx="12" cy="14.8" r="1.4" fill="currentColor" />
  </svg>
);

export const MihrabUsersIcon: React.FC<MihrabIconProps> = ({
  className = 'h-5 w-5',
  strokeWidth = 1.75,
}) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <circle cx="9.5" cy="8.5" r="3.2" fill="currentColor" fillOpacity="0.13" stroke="currentColor" strokeWidth={strokeWidth} />
    <path d="M4 19a5.5 5.5 0 0 1 11 0" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" />
    <circle cx="16.4" cy="9.5" r="2.3" stroke="currentColor" strokeWidth={strokeWidth * 0.9} />
    <path d="M16.8 14.8a4.2 4.2 0 0 1 3.4 4.2" stroke="currentColor" strokeWidth={strokeWidth * 0.9} strokeLinecap="round" />
  </svg>
);

export const MihrabAudioLinesIcon: React.FC<MihrabIconProps> = ({
  className = 'h-5 w-5',
  strokeWidth = 2,
}) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <path d="M4 10v4M8 7v10M12 4.5v15M16 7.5v9M20 10.5v3" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" />
  </svg>
);

export const MihrabMaximizeIcon: React.FC<MihrabIconProps> = ({
  className = 'h-5 w-5',
  strokeWidth = 1.75,
}) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <path d="M4.5 9V5.5A1 1 0 0 1 5.5 4.5H9M15 4.5h3.5a1 1 0 0 1 1 1V9M19.5 15v3.5a1 1 0 0 1-1 1H15M9 19.5H5.5a1 1 0 0 1-1-1V15" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export const MihrabLoaderIcon: React.FC<MihrabIconProps> = ({
  className = 'h-5 w-5',
  strokeWidth = 2,
}) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <circle cx="12" cy="12" r="8.2" stroke="currentColor" strokeOpacity="0.22" strokeWidth={strokeWidth} />
    <path d="M12 3.8a8.2 8.2 0 0 1 8.2 8.2" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" />
  </svg>
);

export const MihrabPlusIcon: React.FC<MihrabIconProps> = ({
  className = 'h-5 w-5',
  strokeWidth = 1.85,
}) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <path d="M12 5.5v13M5.5 12h13" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" />
  </svg>
);

export const MihrabMinusIcon: React.FC<MihrabIconProps> = ({
  className = 'h-5 w-5',
  strokeWidth = 1.85,
}) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <path d="M5.5 12h13" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" />
  </svg>
);

export const MihrabTypeIcon: React.FC<MihrabIconProps> = ({
  className = 'h-5 w-5',
  strokeWidth = 1.75,
}) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <path d="M5 6.5V5h14v1.5M12 5v14M9.2 19h5.6" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export const MihrabRotateCcwIcon: React.FC<MihrabIconProps> = ({
  className = 'h-5 w-5',
  strokeWidth = 1.75,
}) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <path d="M4.5 10.2V5.5M4.5 10.2h4.7" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    <path d="M5.3 10.2a7.5 7.5 0 1 1-1.2 4.6" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" />
  </svg>
);

export const MihrabRotateCwIcon: React.FC<MihrabIconProps> = ({
  className = 'h-5 w-5',
  strokeWidth = 1.75,
}) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <path d="M19.5 10.2V5.5M19.5 10.2h-4.7" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    <path d="M18.7 10.2a7.5 7.5 0 1 0 1.2 4.6" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" />
  </svg>
);

export const MihrabTrashIcon: React.FC<MihrabIconProps> = ({
  className = 'h-5 w-5',
  strokeWidth = 1.75,
}) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <path d="M4.5 7h15M9.5 7V4.8a1 1 0 0 1 1-1h3a1 1 0 0 1 1 1V7" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" />
    <path
      d="M6.8 7l.8 11.4a1.8 1.8 0 0 0 1.8 1.6h5.2a1.8 1.8 0 0 0 1.8-1.6L17.2 7"
      fill="currentColor"
      fillOpacity="0.1"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinejoin="round"
    />
    <path d="M10.2 10.8v5.4M13.8 10.8v5.4" stroke="currentColor" strokeWidth={strokeWidth * 0.9} strokeLinecap="round" />
  </svg>
);

export const MihrabExternalLinkIcon: React.FC<MihrabIconProps> = ({
  className = 'h-5 w-5',
  strokeWidth = 1.75,
}) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <path d="M14 4.5h5.5V10M19.2 4.8l-8 8" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    <path d="M11 5.5H6.6A2.1 2.1 0 0 0 4.5 7.6v9.8a2.1 2.1 0 0 0 2.1 2.1h9.8a2.1 2.1 0 0 0 2.1-2.1V13" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" />
  </svg>
);

export const MihrabSendIcon: React.FC<MihrabIconProps> = ({
  className = 'h-5 w-5',
  strokeWidth = 1.75,
}) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <path
      d="M20.2 4.2 3.8 10.8l6.6 2.6 2.6 6.8 7.2-16Z"
      fill="currentColor"
      fillOpacity="0.14"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinejoin="round"
    />
    <path d="m10.4 13.4 9.6-9.2" stroke="currentColor" strokeWidth={strokeWidth * 0.9} strokeLinecap="round" />
  </svg>
);

export const MihrabWifiOffIcon: React.FC<MihrabIconProps> = ({
  className = 'h-5 w-5',
  strokeWidth = 1.75,
}) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <path d="M4.5 4.5l15 15M8.5 14.2a5.2 5.2 0 0 1 5.8-.9M5.2 10.6a9.8 9.8 0 0 1 4.8-2.3M14.2 8.1a9.8 9.8 0 0 1 4.6 2.5" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" />
    <circle cx="12" cy="18.2" r="1.3" fill="currentColor" />
  </svg>
);

export const MihrabAlertIcon: React.FC<MihrabIconProps> = ({
  className = 'h-5 w-5',
  strokeWidth = 1.75,
}) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <circle cx="12" cy="12" r="8.5" fill="currentColor" fillOpacity="0.1" stroke="currentColor" strokeWidth={strokeWidth} />
    <path d="M12 8.2v4.6" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" />
    <circle cx="12" cy="15.8" r="1.1" fill="currentColor" />
  </svg>
);

export const MihrabHardDriveIcon: React.FC<MihrabIconProps> = ({
  className = 'h-5 w-5',
  strokeWidth = 1.75,
}) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <rect x="3.5" y="13.5" width="17" height="6" rx="2" fill="currentColor" fillOpacity="0.12" stroke="currentColor" strokeWidth={strokeWidth} />
    <path d="M3.8 14.5 6.4 6.5A1.8 1.8 0 0 1 8.1 5.2h7.8a1.8 1.8 0 0 1 1.7 1.3l2.6 8" stroke="currentColor" strokeWidth={strokeWidth} strokeLinejoin="round" />
    <circle cx="16.5" cy="16.5" r="1" fill="currentColor" />
  </svg>
);

export const MihrabMailIcon: React.FC<MihrabIconProps> = ({
  className = 'h-5 w-5',
  strokeWidth = 1.75,
}) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <rect x="3.8" y="5.5" width="16.4" height="13" rx="2.4" fill="currentColor" fillOpacity="0.1" stroke="currentColor" strokeWidth={strokeWidth} />
    <path d="m4.5 7.2 7.5 5.6 7.5-5.6" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export const MihrabImageIcon: React.FC<MihrabIconProps> = ({
  className = 'h-5 w-5',
  strokeWidth = 1.75,
}) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <rect x="4" y="4.5" width="16" height="15" rx="2.4" fill="currentColor" fillOpacity="0.1" stroke="currentColor" strokeWidth={strokeWidth} />
    <circle cx="9" cy="9.5" r="1.4" fill="currentColor" />
    <path d="m5 17 4.8-4.8 3.2 3 2.6-2.4L19 16.5" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export const MihrabCheckCircleIcon: React.FC<MihrabIconProps> = ({
  className = 'h-5 w-5',
  strokeWidth = 1.75,
}) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <circle cx="12" cy="12" r="8.5" fill="currentColor" fillOpacity="0.12" stroke="currentColor" strokeWidth={strokeWidth} />
    <path d="m8.6 12.2 2.3 2.3 4.7-4.8" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export const MihrabBellOffIcon: React.FC<MihrabIconProps> = ({
  className = 'h-5 w-5',
  strokeWidth = 1.75,
}) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <path
      d="M8.5 5.6A5.5 5.5 0 0 1 17.5 9.5v3.2l1.6 3.1M5.5 16.5h10.2M6.5 9.5v3.7L4.8 16.5"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path d="M9.8 19.2a2.4 2.4 0 0 0 4.4 0" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" />
    <path d="M4.2 4.2l15.6 15.6" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" />
  </svg>
);

export const MihrabArrowLeftIcon: React.FC<MihrabIconProps> = ({
  className = 'h-5 w-5',
  strokeWidth = 2,
}) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <path d="M19 12H5.5M10.5 6.8 5.2 12l5.3 5.2" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);


