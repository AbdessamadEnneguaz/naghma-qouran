import React from 'react';
import type {AppRoute} from '../utils/routing';
import type {Translations} from '../i18n/translations';
import {triggerHaptic} from '../utils/haptics';
import {
  MihrabBookIcon,
  MihrabCompassIcon,
  MihrabCrescentIcon,
  MihrabGridIcon,
  MihrabHomeIcon,
  type MihrabIconProps,
} from './MihrabIcons';

interface MobileBottomNavProps {
  activeRoute: AppRoute;
  t: Translations;
  hidden?: boolean;
  isDrawerOpen: boolean;
  onNavigate: (route: AppRoute) => void;
  onOpenMenu: () => void;
}

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({
  activeRoute,
  t,
  hidden = false,
  isDrawerOpen,
  onNavigate,
  onOpenMenu,
}) => {
  if (hidden) return null;

  const navItems: Array<{
    id: AppRoute;
    label: string;
    icon: React.FC<MihrabIconProps>;
  }> = [
    {id: 'home', label: t.navHome, icon: MihrabHomeIcon},
    {id: 'mushaf', label: t.navMushaf, icon: MihrabBookIcon},
    {id: 'qibla', label: t.navQibla, icon: MihrabCompassIcon},
    {id: 'adhkar', label: t.navAdhkar, icon: MihrabCrescentIcon},
  ];

  const isMoreActive =
    isDrawerOpen ||
    activeRoute === 'surahs' ||
    activeRoute === 'khatma' ||
    activeRoute === 'download' ||
    activeRoute === 'vault';

  return (
    <div className="md:hidden fixed bottom-2 inset-x-3 z-40 pb-safe-bottom pointer-events-none flex justify-center">
      <nav
        aria-label="Mobile navigation"
        data-testid="mobile-bottom-nav"
        className="pointer-events-auto w-full max-w-md rounded-2xl surface-3d led-backdrop bg-white/92 dark:bg-[#0B120F]/92 backdrop-blur-xl px-2 py-1"
      >
        <div className="grid grid-cols-5 h-12 items-center">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeRoute === item.id;
            return (
              <button
                key={item.id}
                type="button"
                data-testid={`mobile-nav-${item.id}`}
                onClick={() => {
                  triggerHaptic('light');
                  onNavigate(item.id);
                }}
                aria-current={isActive ? 'page' : undefined}
                className={`relative min-h-[42px] flex flex-col items-center justify-center gap-0.5 rounded-xl tactile-press ${
                  isActive
                    ? 'text-[#0B5D3E] dark:text-[#E8C66B] bg-[#0B5D3E]/[0.1] dark:bg-[#0D563D]/35'
                    : 'text-[#4A6257] dark:text-[#94ADA2]'
                }`}
              >
                <Icon className="h-[18px] w-[18px]" strokeWidth={isActive ? 2.05 : 1.6} />
                <span className="text-[10px] font-semibold leading-tight whitespace-nowrap">
                  {item.label}
                </span>
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute bottom-0.5 h-[2.5px] w-5 rounded-full bg-[#0B5D3E] dark:bg-[#E8C66B]"
                  />
                )}
              </button>
            );
          })}

          <button
            type="button"
            data-testid="mobile-nav-more"
            onClick={() => {
              triggerHaptic('light');
              onOpenMenu();
            }}
            aria-expanded={isDrawerOpen}
            aria-label={t.navMore}
            className={`relative min-h-[42px] flex flex-col items-center justify-center gap-0.5 rounded-xl tactile-press ${
              isMoreActive
                ? 'text-[#0B5D3E] dark:text-[#E8C66B] bg-[#0B5D3E]/[0.1] dark:bg-[#0D563D]/35'
                : 'text-[#4A6257] dark:text-[#94ADA2]'
            }`}
          >
            <MihrabGridIcon className="h-[18px] w-[18px]" strokeWidth={isMoreActive ? 2.05 : 1.6} />
            <span className="text-[10px] font-semibold leading-tight whitespace-nowrap">
              {t.navMore}
            </span>
          </button>
        </div>
      </nav>
    </div>
  );
};
