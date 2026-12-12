import React from 'react';
import type {ThemeMode} from '../types/quran';
import type {AppLang, Translations} from '../i18n/translations';
import type {AppRoute} from '../utils/routing';
import {triggerHaptic} from '../utils/haptics';
import {NaghmaAppIconImg} from './OrnamentalSvg';
import {MihrabBellIcon, MihrabMoonIcon, MihrabSunIcon} from './MihrabIcons';

interface HeaderProps {
  activeRoute: AppRoute;
  lang: AppLang;
  t: Translations;
  theme: ThemeMode;
  hidden?: boolean;
  isInstalled?: boolean;
  hasActiveNotifications?: boolean;
  onNavigate: (route: AppRoute) => void;
  onOpenNotifications: () => void;
  onToggleLang: () => void;
  onToggleTheme: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  activeRoute,
  lang,
  t,
  theme,
  hidden = false,
  isInstalled = false,
  hasActiveNotifications = false,
  onNavigate,
  onOpenNotifications,
  onToggleLang,
  onToggleTheme,
}) => {
  const desktopLinks: Array<{id: AppRoute; label: string}> = [
    {id: 'home', label: t.navHome},
    {id: 'mushaf', label: t.navMushaf},
    {id: 'surahs', label: t.navSurahs},
    {id: 'qibla', label: t.navQibla},
    {id: 'adhkar', label: t.navAdhkar},
  ];

  return (
    <header
      className={`z-30 pt-safe-top border-b border-[#CFE0D6]/80 dark:border-[#E8C66B]/14 bg-white/88 dark:bg-[#080C0A]/88 backdrop-blur-xl shadow-[0_4px_24px_-10px_rgba(3,12,8,0.28)] transition-transform duration-300 ${
        hidden
          ? 'fixed inset-x-0 top-0 -translate-y-full opacity-0 pointer-events-none'
          : 'sticky top-0 translate-y-0 opacity-100'
      }`}
    >
      <div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-4 px-4 sm:px-6">
        <button
          type="button"
          onClick={() => {
            triggerHaptic('light');
            onNavigate('home');
          }}
          className="flex items-center gap-2.5 whitespace-nowrap shrink-0 rounded-xl tactile-press focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B5D3E] dark:focus-visible:ring-[#E8C66B]"
          aria-label={t.appName}
        >
          <span className="relative rounded-xl led-backdrop">
            <NaghmaAppIconImg alt={t.appName} className="h-8 w-8 rounded-xl shrink-0" />
          </span>
          <span className="text-base font-bold tracking-tight text-[#0D1914] dark:text-[#F3F6F4]">
            {lang === 'ar' ? (
              <span className="font-quran-scheherazade text-xl text-[#0B5D3E] dark:text-[#F2D584]">
                مِحْرَاب النُّور
              </span>
            ) : (
              <span className="font-display text-lg font-bold tracking-normal">Mihrab Noor</span>
            )}
          </span>
        </button>

        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-7 text-sm font-medium"
        >
          {desktopLinks.map((link) => (
            <button
              key={link.id}
              type="button"
              onClick={() => {
                triggerHaptic('light');
                onNavigate(link.id);
              }}
              aria-current={activeRoute === link.id ? 'page' : undefined}
              className={`relative whitespace-nowrap shrink-0 py-1.5 tactile-press ${
                activeRoute === link.id
                  ? 'text-[#0B5D3E] dark:text-[#E8C66B] font-semibold'
                  : 'text-[#4A6257] dark:text-[#94ADA2] hover:text-[#0D1914] dark:hover:text-[#F3F6F4]'
              }`}
            >
              {link.label}
              {activeRoute === link.id && (
                <span
                  aria-hidden="true"
                  className="absolute inset-x-1 -bottom-0.5 h-[2.5px] rounded-full bg-[#0B5D3E] dark:bg-[#E8C66B]"
                />
              )}
            </button>
          ))}
        </nav>

        <div className="flex items-center gap-2 shrink-0">
          {!isInstalled && (
            <button
              type="button"
              data-testid="header-apk-btn"
              onClick={() => {
                triggerHaptic('light');
                onNavigate('download');
              }}
              aria-label={t.downloadApkBtn}
              className={`h-9 px-3 rounded-xl text-xs font-semibold tactile-press whitespace-nowrap shrink-0 ${
                activeRoute === 'download'
                  ? 'btn-3d-emerald text-[#F3F6F4]'
                  : 'led-icon-tile text-[#0B5D3E] dark:text-[#E8C66B]'
              }`}
            >
              {lang === 'ar' ? 'التطبيق' : 'APK'}
            </button>
          )}
          <button
            type="button"
            data-testid="header-notifications-btn"
            onClick={() => {
              triggerHaptic('light');
              onOpenNotifications();
            }}
            aria-label={lang === 'ar' ? 'إشعارات التطبيق' : 'App Notifications'}
            title={lang === 'ar' ? 'إشعارات التطبيق' : 'App Notifications'}
            className="relative h-9 w-9 flex items-center justify-center rounded-xl led-icon-tile text-[#0B5D3E] dark:text-[#E8C66B]"
          >
            <MihrabBellIcon className="h-4 w-4" strokeWidth={1.85} />
            {hasActiveNotifications && (
              <span
                aria-hidden="true"
                className="absolute top-1.5 end-1.5 h-2 w-2 rounded-full bg-[#10B981] dark:bg-[#E8C66B] ring-2 ring-white dark:ring-[#080C0A]"
              />
            )}
          </button>
          <button
            type="button"
            data-testid="header-lang-btn"
            onClick={() => {
              triggerHaptic('light');
              onToggleLang();
            }}
            aria-label={
              lang === 'en'
                ? 'Passer en français'
                : lang === 'fr'
                  ? 'التبديل إلى العربية'
                  : 'Switch interface to English'
            }
            className="h-9 px-2.5 rounded-xl surface-3d tactile-press text-xs font-semibold text-[#4A6257] dark:text-[#94ADA2] hover:text-[#0D1914] dark:hover:text-[#F3F6F4] whitespace-nowrap shrink-0"
          >
            {t.langToggleLabel}
          </button>
          <button
            type="button"
            onClick={() => {
              triggerHaptic('light');
              onToggleTheme();
            }}
            aria-label={theme === 'dark' ? t.themeToLight : t.themeToDark}
            className="h-9 w-9 flex items-center justify-center rounded-xl led-icon-tile text-[#0B5D3E] dark:text-[#E8C66B]"
          >
            {theme === 'dark' ? (
              <MihrabSunIcon className="h-4 w-4" strokeWidth={1.75} />
            ) : (
              <MihrabMoonIcon className="h-4 w-4" strokeWidth={1.75} />
            )}
          </button>
        </div>
      </div>
    </header>
  );
};
