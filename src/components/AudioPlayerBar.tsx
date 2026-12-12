import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import type {
  LoopMode,
  OfflineSurahRecord,
  ReaderSettings,
  Reciter,
  SurahMeta,
  TalqeenConfig,
} from '../types/quran';
import {RECITERS} from '../data/reciters';
import {formatAudioTime, toArabicDigits} from '../utils/quranLogic';
import {
  cyclePlaybackSpeed,
  cycleSleepTimer,
  getReciterMonogram,
  localizeReciterSubtitle,
} from '../utils/reciterPickerLogic';
import {
  WAVEFORM_BAR_COUNT,
  computePlayedBarCount,
  computeSeekSecondsFromPointer,
  generateWaveformBars,
} from '../utils/waveformLogic';
import {
  computeSheetDragOffset,
  evaluateBottomBarPullOpen,
  evaluateSwipeDismiss,
} from '../utils/swipeSheetLogic';
import {triggerHaptic} from '../utils/haptics';
import type {ProgressListener, SleepTimerOption} from '../hooks/useAudioPlayer';
import type {AppLang, Translations} from '../i18n/translations';
import {ReciterPickerList} from './ReciterPickerList';
import {
  MihrabAudioLinesIcon,
  MihrabBookTextIcon,
  MihrabCheckIcon,
  MihrabChevronRightIcon,
  MihrabChevronUpIcon,
  MihrabClockIcon,
  MihrabCloseIcon,
  MihrabDownloadIcon,
  MihrabEyeIcon,
  MihrabEyeOffIcon,
  MihrabGaugeIcon,
  MihrabLoaderIcon,
  MihrabMicIcon,
  MihrabMicOffIcon,
  MihrabPauseIcon,
  MihrabPlayIcon,
  MihrabRepeatIcon,
  MihrabRepeatOneIcon,
  MihrabRotateCcwIcon,
  MihrabSkipNextIcon,
  MihrabSkipPrevIcon,
  MihrabSlidersIcon,
  MihrabSmartphoneIcon,
  MihrabSunIcon,
  MihrabUsersIcon,
} from './MihrabIcons';

interface AudioPlayerBarProps {
  lang: AppLang;
  t: Translations;
  surahs: SurahMeta[];
  activeSurah: number;
  activeAyah: number;
  isPlaying: boolean;
  isBuffering: boolean;
  audioError: string | null;
  reciter: Reciter;
  loopMode: LoopMode;
  playbackSpeed: number;
  sleepTimer: SleepTimerOption;
  sleepSecondsLeft: number;
  currentTime: number;
  duration: number;
  subscribeProgress: (listener: ProgressListener) => () => void;
  settings: ReaderSettings;
  offlineRecords: OfflineSurahRecord[];
  downloadProgress: {surah: number; completed: number; total: number} | null;
  focusMode: boolean;
  hifzMode: boolean;
  isListening: boolean;
  voiceError: string | null;
  interimText: string;
  matchedCount: number;
  hasMistakePulse: boolean;
  onToggleHifzMode: () => void;
  onToggleVoiceRecite: () => void;
  onResetVoiceProgress: () => void;
  onClearVoiceError: () => void;
  onUpdateSettings: (patch: Partial<ReaderSettings>) => void;
  onTogglePlayPause: () => void;
  onPlayNext: () => void;
  onPlayPrev: () => void;
  onSeek: (seconds: number) => void;
  onChangeReciter: (reciterId: string) => void;
  onCycleLoopMode: () => void;
  onChangeSpeed: (speed: number) => void;
  onChangeSleepTimer: (opt: SleepTimerOption) => void;
  onDownloadSurah: (surahMeta: SurahMeta) => void;
  onJumpToActiveAyah: () => void;
  talqeen: TalqeenConfig;
  talqeenCountdown: number | null;
  forceExpandSignal: number;
  collapseSignal: number;
  isInstalled?: boolean;
  hideOnMobileIdle?: boolean;
  wakeLockSupported?: boolean;
  wakeLockEnabled?: boolean;
  wakeLockActive?: boolean;
  onToggleWakeLock?: () => void;
  onUpdateTalqeen: (patch: Partial<TalqeenConfig>) => void;
  onSkipTalqeenPause: () => void;
  onOpenInstall?: () => void;
  subscribeMicLevels?: (listener: (levels: number[]) => void) => () => void;
  onSimulateReciteStep?: () => void;
}

export const AudioPlayerBar: React.FC<AudioPlayerBarProps> = ({
  lang,
  t,
  surahs,
  activeSurah,
  activeAyah,
  isPlaying,
  isBuffering,
  audioError,
  reciter,
  loopMode,
  playbackSpeed,
  sleepTimer,
  sleepSecondsLeft,
  currentTime,
  duration,
  subscribeProgress,
  settings,
  offlineRecords,
  downloadProgress,
  focusMode,
  hifzMode,
  isListening,
  voiceError,
  interimText,
  matchedCount,
  hasMistakePulse,
  onToggleHifzMode,
  onToggleVoiceRecite,
  onResetVoiceProgress,
  onClearVoiceError,
  onUpdateSettings,
  onTogglePlayPause,
  onPlayNext,
  onPlayPrev,
  onSeek,
  onChangeReciter,
  onCycleLoopMode,
  onChangeSpeed,
  onChangeSleepTimer,
  onDownloadSurah,
  onJumpToActiveAyah,
  talqeen,
  talqeenCountdown,
  forceExpandSignal,
  collapseSignal,
  isInstalled = false,
  hideOnMobileIdle = false,
  wakeLockSupported = true,
  wakeLockEnabled = false,
  wakeLockActive = false,
  onToggleWakeLock,
  onUpdateTalqeen,
  onSkipTalqeenPause,
  onOpenInstall,
  subscribeMicLevels,
  onSimulateReciteStep,
}) => {
  const [expanded, setExpanded] = useState(false);
  const [drawerTab, setDrawerTab] = useState<'controls' | 'reciters'>('controls');
  const [barPullPreviewY, setBarPullPreviewY] = useState(0);

  const waveformRef = useRef<HTMLDivElement | null>(null);
  const barRefs = useRef<Array<HTMLSpanElement | null>>([]);
  const isDraggingRef = useRef(false);
  const latestDurationRef = useRef(duration);
  latestDurationRef.current = duration;

  const drawerRef = useRef<HTMLDivElement | null>(null);
  const drawerDragRef = useRef({active: false, startY: 0, startMs: 0, offsetY: 0});

  const barPullJustTriggeredAtRef = useRef(0);
  const barPullRef = useRef<{
    active: boolean;
    pointerId: number | null;
    startX: number;
    startY: number;
    startMs: number;
    triggered: boolean;
  }>({
    active: false,
    pointerId: null,
    startX: 0,
    startY: 0,
    startMs: 0,
    triggered: false,
  });

  const handleBarPointerDown = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement;
    // Allow pull gesture across the entire capsule (grip + waveform), skipping only action buttons
    if (
      target.closest(
        '[data-testid="capsule-play-btn"], [data-testid="capsule-mic-btn"], [data-testid="capsule-drawer-toggle"]'
      )
    ) {
      return;
    }
    barPullRef.current = {
      active: true,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      startMs: performance.now(),
      triggered: false,
    };
  }, []);

  useEffect(() => {
    const onWindowPointerMove = (e: PointerEvent) => {
      const g = barPullRef.current;
      if (!g.active || g.pointerId !== e.pointerId || g.triggered) return;
      const dx = e.clientX - g.startX;
      const dy = e.clientY - g.startY;
      if (Math.abs(dy) > 4 && Math.abs(dy) >= Math.abs(dx)) {
        isDraggingRef.current = false;
        setBarPullPreviewY(Math.max(-10, Math.min(10, dy * 0.25)));
      }
      const elapsed = performance.now() - g.startMs;
      if (evaluateBottomBarPullOpen(dx, dy, elapsed)) {
        g.triggered = true;
        g.active = false;
        barPullJustTriggeredAtRef.current = performance.now();
        isDraggingRef.current = false;
        setBarPullPreviewY(0);
        triggerHaptic('medium');
        setExpanded(true);
      }
    };

    const onWindowPointerEnd = (e: PointerEvent) => {
      const g = barPullRef.current;
      if (!g.active || g.pointerId !== e.pointerId) return;
      const dx = e.clientX - g.startX;
      const dy = e.clientY - g.startY;
      const elapsed = performance.now() - g.startMs;
      g.active = false;
      g.pointerId = null;
      setBarPullPreviewY(0);
      if (!g.triggered && evaluateBottomBarPullOpen(dx, dy, elapsed)) {
        barPullJustTriggeredAtRef.current = performance.now();
        isDraggingRef.current = false;
        triggerHaptic('medium');
        setExpanded(true);
      }
    };

    window.addEventListener('pointermove', onWindowPointerMove, {passive: true});
    window.addEventListener('pointerup', onWindowPointerEnd, {passive: true});
    window.addEventListener('pointercancel', onWindowPointerEnd, {passive: true});
    return () => {
      window.removeEventListener('pointermove', onWindowPointerMove);
      window.removeEventListener('pointerup', onWindowPointerEnd);
      window.removeEventListener('pointercancel', onWindowPointerEnd);
    };
  }, []);

  const handleDrawerPointerDown = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button, a, input, select')) return;
    drawerDragRef.current = {
      active: true,
      startY: e.clientY,
      startMs: performance.now(),
      offsetY: 0,
    };
    if (drawerRef.current) drawerRef.current.style.transition = 'none';
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore unsupported capture
    }
  }, []);

  const handleDrawerPointerMove = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    if (!drawerDragRef.current.active || !drawerRef.current) return;
    const clamped = computeSheetDragOffset(e.clientY - drawerDragRef.current.startY);
    drawerDragRef.current.offsetY = clamped;
    drawerRef.current.style.transform = `translate3d(0, ${clamped}px, 0)`;
  }, []);

  const finishDrawerDrag = useCallback(() => {
    if (!drawerDragRef.current.active) return;
    drawerDragRef.current.active = false;
    const elapsed = performance.now() - drawerDragRef.current.startMs;
    const res = evaluateSwipeDismiss(drawerDragRef.current.offsetY, elapsed);
    drawerDragRef.current.offsetY = 0;
    if (res.shouldDismiss) {
      triggerHaptic('light');
      setExpanded(false);
      return;
    }
    if (drawerRef.current) {
      drawerRef.current.style.transition = 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1)';
      drawerRef.current.style.transform = 'translate3d(0, 0, 0)';
    }
  }, []);

  useEffect(() => {
    if (forceExpandSignal > 0) {
      setExpanded(true);
    }
  }, [forceExpandSignal]);

  useEffect(() => {
    if (collapseSignal > 0) {
      setExpanded(false);
    }
  }, [collapseSignal]);

  const surahMeta = useMemo(
    () => surahs.find((s) => s.id === activeSurah),
    [surahs, activeSurah]
  );

  const waveformBars = useMemo(
    () =>
      generateWaveformBars(
        `${activeSurah}:${reciter.mode === 'ayah' ? activeAyah : 0}:${reciter.id}`,
        WAVEFORM_BAR_COUNT
      ),
    [activeSurah, activeAyah, reciter.id, reciter.mode]
  );

  const paintBars = useCallback((curSec: number, durSec: number) => {
    const playedCount = computePlayedBarCount(curSec, durSec, WAVEFORM_BAR_COUNT);
    for (let i = 0; i < WAVEFORM_BAR_COUNT; i++) {
      const el = barRefs.current[i];
      if (!el) continue;
      const isPlayed = i < playedCount;
      el.dataset.played = isPlayed ? 'true' : 'false';
    }
  }, []);

  useEffect(() => {
    paintBars(currentTime, duration);
    const unsub = subscribeProgress((curSec, durSec) => {
      if (!isDraggingRef.current && !isListening) {
        if (durSec > 0) latestDurationRef.current = durSec;
        paintBars(curSec, durSec > 0 ? durSec : latestDurationRef.current);
      }
    });
    return unsub;
  }, [subscribeProgress, paintBars, currentTime, duration, waveformBars, isListening]);

  // Real-time audio-reactive soundwave visualizer when Tarteel microphone is active
  useEffect(() => {
    if (!isListening || !subscribeMicLevels) {
      for (let i = 0; i < WAVEFORM_BAR_COUNT; i++) {
        const el = barRefs.current[i];
        if (el) {
          el.style.height = `${Math.round((waveformBars[i] ?? 0.3) * 100)}%`;
        }
      }
      paintBars(currentTime, duration);
      return;
    }

    const unsub = subscribeMicLevels((levels) => {
      if (!levels.length) return;
      for (let i = 0; i < WAVEFORM_BAR_COUNT; i++) {
        const el = barRefs.current[i];
        if (!el) continue;
        const amp = levels[i % levels.length] ?? 0.25;
        el.style.height = `${Math.round(amp * 100)}%`;
        el.dataset.played = amp > 0.34 ? 'true' : 'false';
      }
    });
    return unsub;
  }, [isListening, subscribeMicLevels, waveformBars, paintBars, currentTime, duration]);

  const seekFromClientX = useCallback(
    (clientX: number, commit: boolean) => {
      const track = waveformRef.current;
      if (!track) return;
      const rect = track.getBoundingClientRect();
      const dur = latestDurationRef.current;
      if (dur <= 0) return;
      const targetSec = computeSeekSecondsFromPointer(clientX, rect.left, rect.width, dur);
      paintBars(targetSec, dur);
      if (commit) {
        onSeek(targetSec);
      }
    },
    [onSeek, paintBars]
  );

  const waveformStartRef = useRef<{x: number; y: number}>({x: 0, y: 0});

  const handleWaveformPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    waveformStartRef.current = {x: e.clientX, y: e.clientY};
    isDraggingRef.current = true;
  };

  const handleWaveformPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingRef.current) return;
    const dx = Math.abs(e.clientX - waveformStartRef.current.x);
    const dy = Math.abs(e.clientY - waveformStartRef.current.y);
    if (dy > 8 && dy > dx) {
      // User is pulling vertically to open settings, abort horizontal waveform scrub
      isDraggingRef.current = false;
      return;
    }
    seekFromClientX(e.clientX, false);
  };

  const handleWaveformPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingRef.current) return;
    isDraggingRef.current = false;
    if (performance.now() - barPullJustTriggeredAtRef.current < 350) return;
    const dy = Math.abs(e.clientY - waveformStartRef.current.y);
    const dx = Math.abs(e.clientX - waveformStartRef.current.x);
    if (dy > 14 && dy > dx) return;
    seekFromClientX(e.clientX, true);
  };

  const handleWaveformKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const dur = latestDurationRef.current;
    if (dur <= 0) return;
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      onSeek(Math.min(dur, currentTime + 5));
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      onSeek(Math.max(0, currentTime - 5));
    }
  };

  const isCurrentSurahOffline = offlineRecords.some(
    (r) => r.surah === activeSurah && r.reciterId === reciter.id
  );
  const isDownloadingCurrent = downloadProgress?.surah === activeSurah;

  const surahTitle =
    lang === 'ar'
      ? surahMeta?.nameAr.replace('سُورَةُ ', '') || 'الفاتحة'
      : surahMeta?.transliteration || surahMeta?.nameEn || 'Al-Fatihah';

  const ayahBadge =
    reciter.mode === 'ayah'
      ? lang === 'ar'
        ? `${toArabicDigits(activeSurah)}:${toArabicDigits(activeAyah)}`
        : `${activeSurah}:${activeAyah}`
      : lang === 'ar'
        ? `${toArabicDigits(activeSurah)}`
        : `S${activeSurah}`;

  return (
    <div
      className={`fixed bottom-[calc(4.65rem+env(safe-area-inset-bottom,0px))] md:bottom-3.5 left-0 right-0 z-30 pointer-events-none transition-all duration-300 ${
        hideOnMobileIdle ? 'hidden md:block' : ''
      } ${
        focusMode
          ? 'translate-y-full opacity-0 pointer-events-none'
          : 'translate-y-0 opacity-100'
      }`}
    >
      <div className="mx-auto max-w-2xl px-3 flex flex-col items-center gap-1.5">
        {/* Live Voice Follow Status Strip */}
        {(isListening || voiceError) && (
          <div className="w-full max-w-lg pointer-events-auto">
            {voiceError ? (
              <div className="rounded-xl border border-[#CFE0D6] dark:border-[#E8C66B]/25 bg-white/95 dark:bg-[#0E1713]/92 backdrop-blur-xl px-3.5 py-2.5 text-xs text-[#0D1914] dark:text-[#F3F6F4] shadow-lg flex items-center justify-between gap-2">
                <span className="min-w-0 leading-snug">{voiceError}</span>
                <div className="flex items-center gap-1.5 shrink-0">
                  {onSimulateReciteStep && (
                    <button
                      type="button"
                      data-testid="voice-demo-step-btn"
                      onClick={onSimulateReciteStep}
                      className="rounded-lg bg-[#0B5D3E]/12 dark:bg-[#E8C66B]/18 border border-[#0B5D3E]/25 dark:border-[#E8C66B]/30 px-2.5 py-1 text-[11px] font-semibold text-[#0B5D3E] dark:text-[#F2D584] hover:opacity-90 whitespace-nowrap"
                    >
                      {lang === 'ar' ? 'تجربة التلاوة' : lang === 'fr' ? 'Aperçu' : 'Preview'}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={onClearVoiceError}
                    aria-label="Dismiss microphone notice"
                    className="p-1 rounded-lg hover:bg-[#E7EFEA] dark:hover:bg-[#14231C] shrink-0"
                  >
                    <MihrabCloseIcon className="h-3.5 w-3.5" strokeWidth={1.5} />
                  </button>
                </div>
              </div>
            ) : (
              <div className="rounded-xl border border-[#10B981]/35 dark:border-[#34D399]/35 bg-white/95 dark:bg-[#0E1713]/92 backdrop-blur-xl px-3.5 py-2 text-xs shadow-lg flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="h-2 w-2 rounded-full bg-[#10B981] dark:bg-[#34D399] animate-pulse shrink-0" />
                  <span className="font-semibold text-[#0B5D3E] dark:text-[#E8C66B] truncate">
                    {hasMistakePulse
                      ? t.micSkippedHint
                      : interimText
                        ? interimText
                        : t.micListening}
                  </span>
                </div>
                <div className="flex items-center gap-2 shrink-0 tabular-nums">
                  <span className="text-[11px] font-medium text-[#4A6257] dark:text-[#94ADA2]">
                    {lang === 'ar' ? toArabicDigits(matchedCount) : matchedCount}{' '}
                    {t.micMatchedWords}
                  </span>
                  {matchedCount > 0 && (
                    <button
                      type="button"
                      onClick={onResetVoiceProgress}
                      title="Reset"
                      aria-label="Reset voice follow progress"
                      className="p-1 rounded-md hover:bg-[#E7EFEA] dark:hover:bg-[#14231C] text-[#4A6257] dark:text-[#94ADA2]"
                    >
                      <MihrabRotateCcwIcon className="h-3.5 w-3.5" strokeWidth={1.5} />
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Talqeen Repeat-Aloud Pause Banner */}
        {talqeenCountdown !== null && (
          <div className="w-full max-w-lg pointer-events-auto">
            <div className="rounded-xl border border-[#0B5D3E]/35 dark:border-[#E8C66B]/30 bg-white/95 dark:bg-[#0E1713]/92 backdrop-blur-xl px-3.5 py-2 text-xs shadow-lg flex items-center justify-between gap-2">
              <span className="font-semibold text-[#0B5D3E] dark:text-[#E8C66B] tabular-nums">
                {t.talqeenPromptPrefix}{' '}
                {lang === 'ar'
                  ? `${toArabicDigits(talqeenCountdown)} ث`
                  : `${talqeenCountdown}s`}
              </span>
              <button
                type="button"
                onClick={onSkipTalqeenPause}
                className="rounded-lg btn-3d-emerald px-3 py-1 text-[11px] font-semibold text-[#F3F6F4]"
              >
                {t.talqeenSkipPause}
              </button>
            </div>
          </div>
        )}

        {/* Interactive Audio Settings Drawer */}
        {expanded && (
          <div
            ref={drawerRef}
            data-testid="audio-player-drawer"
            className="w-full max-w-2xl pointer-events-auto rounded-3xl surface-3d shadow-2xl px-5 sm:px-6 pb-5 pt-3 space-y-5 max-h-[68vh] overflow-y-auto will-change-transform animate-[mihrab-logo-enter_260ms_cubic-bezier(0.16,1,0.3,1)_both]"
          >
            {/* Swipe-Down Drag Handle Zone + Header Info */}
            <div
              onPointerDown={handleDrawerPointerDown}
              onPointerMove={handleDrawerPointerMove}
              onPointerUp={finishDrawerDrag}
              onPointerCancel={finishDrawerDrag}
              className="touch-none select-none cursor-grab active:cursor-grabbing space-y-2.5 pb-3 border-b border-[#CFE0D6] dark:border-[#E8C66B]/15"
            >
              <div className="w-11 h-1 rounded-full bg-[#9DB8AA] dark:bg-[#233D31] mx-auto" />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('light');
                    onJumpToActiveAyah();
                  }}
                  className="min-w-0 text-start hover:opacity-80 transition-opacity"
                >
                  <div className="text-sm sm:text-base font-bold text-[#0D1914] dark:text-[#F3F6F4] truncate tabular-nums">
                    {surahTitle} · {ayahBadge}
                  </div>
                  <div className="text-[11px] sm:text-xs text-[#0B5D3E] dark:text-[#E8C66B] font-medium truncate">
                    {lang === 'ar' ? reciter.nameAr : reciter.nameEn}
                  </div>
                </button>

                <div className="flex items-center gap-2 shrink-0">
                  <div className="inline-flex rounded-xl bg-[#E7EFEA] dark:bg-[#080C0A] border border-[#CFE0D6] dark:border-[#E8C66B]/18 p-0.5">
                    <button
                      type="button"
                      data-testid="drawer-tab-controls"
                      onClick={() => {
                        triggerHaptic('light');
                        setDrawerTab('controls');
                      }}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold tactile-press ${
                        drawerTab === 'controls'
                          ? 'btn-3d-emerald text-[#F3F6F4]'
                          : 'text-[#4A6257] dark:text-[#94ADA2]'
                      }`}
                    >
                      <MihrabSlidersIcon className="h-3.5 w-3.5" strokeWidth={1.75} />
                      <span>
                        {lang === 'ar' ? 'الإعدادات' : lang === 'fr' ? 'Réglages' : 'Controls'}
                      </span>
                    </button>
                    <button
                      type="button"
                      data-testid="drawer-tab-reciters"
                      onClick={() => {
                        triggerHaptic('light');
                        setDrawerTab('reciters');
                      }}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold tactile-press tabular-nums ${
                        drawerTab === 'reciters'
                          ? 'btn-3d-emerald text-[#F3F6F4]'
                          : 'text-[#4A6257] dark:text-[#94ADA2]'
                      }`}
                    >
                      <MihrabUsersIcon className="h-3.5 w-3.5" strokeWidth={1.75} />
                      <span>
                        {lang === 'ar'
                          ? `القراء (${toArabicDigits(RECITERS.length)})`
                          : lang === 'fr'
                            ? `Récitateurs (${RECITERS.length})`
                            : `Reciters (${RECITERS.length})`}
                      </span>
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic('light');
                      setExpanded(false);
                    }}
                    aria-label={t.closeWord}
                    className="h-9 w-9 flex items-center justify-center rounded-full surface-3d tactile-press text-[#4A6257] dark:text-[#94ADA2] hover:text-[#0D1914] dark:hover:text-[#F3F6F4]"
                  >
                    <MihrabCloseIcon className="h-4 w-4" strokeWidth={1.75} />
                  </button>
                </div>
              </div>
            </div>

            {audioError && (
              <p className="text-xs font-medium text-[#0B5D3E] dark:text-[#E8C66B]">
                {audioError}
              </p>
            )}

            {drawerTab === 'reciters' ? (
              <ReciterPickerList
                lang={lang}
                activeReciterId={reciter.id}
                isPlaying={isPlaying}
                onSelectReciter={(id) => {
                  onChangeReciter(id);
                }}
              />
            ) : (
              <div className="space-y-4">
                {/* Transport & Timeline Control Strip */}
                <div className="rounded-2xl surface-3d px-3.5 py-2.5 flex items-center justify-between gap-2 tabular-nums">
                  <span className="text-xs font-semibold text-[#4A6257] dark:text-[#94ADA2]">
                    {formatAudioTime(currentTime)}
                  </span>
                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={onPlayPrev}
                      aria-label={t.prevSurah}
                      className="h-9 w-9 rounded-xl surface-3d surface-3d-interactive flex items-center justify-center text-[#0D1914] dark:text-[#F3F6F4]"
                    >
                      <MihrabSkipPrevIcon className="h-4 w-4" strokeWidth={1.75} />
                    </button>
                    <button
                      type="button"
                      onClick={onTogglePlayPause}
                      aria-label={isPlaying ? t.pauseReciter : t.playReciter}
                      className="h-10 w-10 rounded-full btn-3d-emerald text-[#F3F6F4] flex items-center justify-center"
                    >
                      {isBuffering ? (
                        <MihrabLoaderIcon className="h-4 w-4 animate-spin" strokeWidth={1.75} />
                      ) : isPlaying ? (
                        <MihrabPauseIcon className="h-4 w-4" />
                      ) : (
                        <MihrabPlayIcon className="h-4 w-4 ms-0.5" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={onPlayNext}
                      aria-label={t.nextSurah}
                      className="h-9 w-9 rounded-xl surface-3d surface-3d-interactive flex items-center justify-center text-[#0D1914] dark:text-[#F3F6F4]"
                    >
                      <MihrabSkipNextIcon className="h-4 w-4" strokeWidth={1.75} />
                    </button>
                  </div>
                  <span className="text-xs font-semibold text-[#4A6257] dark:text-[#94ADA2]">
                    {formatAudioTime(duration)}
                  </span>
                </div>

                {/* Big Interactive Active Reciter Selector Card */}
                <button
                  type="button"
                  data-testid="drawer-open-reciters-card"
                  onClick={() => setDrawerTab('reciters')}
                  className="w-full min-h-[72px] rounded-2xl emerald-3d-hero p-3.5 sm:p-4 text-[#F3F6F4] text-start flex items-center gap-3.5 relative overflow-hidden hover:-translate-y-0.5 active:scale-[0.985] transition-transform"
                >
                  <div className="pointer-events-none absolute inset-0 gloss-sheen" />
                  <span className="relative z-10 h-12 w-12 rounded-2xl bg-[#F3F6F4]/12 border border-[#E8C66B]/30 flex items-center justify-center font-bold text-sm text-[#E8C66B] shrink-0">
                    {isPlaying ? (
                      <MihrabAudioLinesIcon className="h-5 w-5" strokeWidth={2} />
                    ) : (
                      getReciterMonogram(reciter.nameEn)
                    )}
                  </span>
                  <div className="relative z-10 min-w-0 flex-1 space-y-0.5">
                    <div className="text-xs font-semibold text-[#E8C66B]">
                      {lang === 'ar'
                        ? `القارئ الحالي · اختر من ${toArabicDigits(RECITERS.length)} قارئ`
                        : lang === 'fr'
                          ? `Récitateur · Choisir parmi ${RECITERS.length}`
                          : `Active Reciter · Choose from ${RECITERS.length}`}
                    </div>
                    <div className="text-sm sm:text-base font-bold truncate">
                      {lang === 'ar' ? reciter.nameAr : reciter.nameEn}
                    </div>
                    <div className="text-xs text-[#F3F6F4]/82 truncate">
                      {localizeReciterSubtitle(reciter, lang)}
                    </div>
                  </div>
                  <span className="relative z-10 h-8 w-8 rounded-full bg-[#E8C66B] text-[#08120D] flex items-center justify-center shrink-0 shadow-sm">
                    <MihrabChevronRightIcon className="h-4 w-4 rtl:rotate-180" strokeWidth={2.2} />
                  </span>
                </button>

                {/* Interactive Audio Settings Grid */}
                <div
                  data-testid="audio-settings-squares-grid"
                  className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-3.5"
                >
                  {/* Square 1: Playback Speed */}
                  <button
                    type="button"
                    data-testid="tile-audio-speed"
                    onClick={() => onChangeSpeed(cyclePlaybackSpeed(playbackSpeed))}
                    className={`min-h-[118px] rounded-2xl p-4 text-start flex flex-col justify-between gap-2 transition-all active:scale-[0.97] ${
                      playbackSpeed !== 1
                        ? 'emerald-3d-hero text-[#F3F6F4]'
                        : 'surface-3d surface-3d-interactive text-[#0D1914] dark:text-[#F3F6F4]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span
                        className={`h-10 w-10 rounded-xl flex items-center justify-center shrink-0 transition-transform ${
                          playbackSpeed !== 1
                            ? 'bg-[#F3F6F4]/16 text-[#E8C66B]'
                            : 'btn-3d-emerald text-[#F3F6F4]'
                        }`}
                      >
                        <MihrabGaugeIcon className="h-5 w-5" strokeWidth={1.85} />
                      </span>
                      <span
                        className={`text-xs font-bold tabular-nums whitespace-nowrap shrink-0 ${
                          playbackSpeed !== 1
                            ? 'text-[#E8C66B]'
                            : 'text-[#0B5D3E] dark:text-[#E8C66B]'
                        }`}
                      >
                        {playbackSpeed}x
                      </span>
                    </div>
                    <div>
                      <div className="text-xs sm:text-sm font-bold leading-tight">
                        {lang === 'ar' ? 'سرعة التلاوة' : lang === 'fr' ? 'Vitesse' : 'Speed'}
                      </div>
                      <p
                        className={`text-xs leading-snug mt-0.5 ${
                          playbackSpeed !== 1
                            ? 'text-[#F3F6F4]/80'
                            : 'text-[#4A6257] dark:text-[#94ADA2]'
                        }`}
                      >
                        {lang === 'ar'
                          ? 'تبطيء أو تسريع الصوت'
                          : lang === 'fr'
                            ? 'Ralentir ou accélérer'
                            : 'Tap to cycle pace'}
                      </p>
                    </div>
                  </button>

                  {/* Square 2: Repeat / Loop Mode */}
                  <button
                    type="button"
                    data-testid="tile-audio-repeat"
                    onClick={onCycleLoopMode}
                    className={`min-h-[118px] rounded-2xl p-4 text-start flex flex-col justify-between gap-2 transition-all active:scale-[0.97] ${
                      loopMode !== 'none'
                        ? 'emerald-3d-hero text-[#F3F6F4]'
                        : 'surface-3d surface-3d-interactive text-[#0D1914] dark:text-[#F3F6F4]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span
                        className={`h-10 w-10 rounded-xl flex items-center justify-center shrink-0 ${
                          loopMode !== 'none'
                            ? 'bg-[#F3F6F4]/16 text-[#E8C66B]'
                            : 'bg-[#0B5D3E]/[0.1] dark:bg-[#E8C66B]/[0.14] text-[#0B5D3E] dark:text-[#E8C66B]'
                        }`}
                      >
                        {loopMode === 'ayah' ? (
                          <MihrabRepeatOneIcon className="h-5 w-5" strokeWidth={1.85} />
                        ) : (
                          <MihrabRepeatIcon className="h-5 w-5" strokeWidth={1.85} />
                        )}
                      </span>
                      <span
                        className={`text-[11px] font-bold whitespace-nowrap shrink-0 ${
                          loopMode !== 'none'
                            ? 'text-[#E8C66B]'
                            : 'text-[#4A6257] dark:text-[#94ADA2]'
                        }`}
                      >
                        {loopMode === 'none'
                          ? t.repeatOff
                          : loopMode === 'ayah'
                            ? t.repeatAyah
                            : t.repeatSurah}
                      </span>
                    </div>
                    <div>
                      <div className="text-xs sm:text-sm font-bold leading-tight">
                        {lang === 'ar' ? 'تكرار الآية' : lang === 'fr' ? 'Répétition' : 'Repeat'}
                      </div>
                      <p
                        className={`text-xs leading-snug mt-0.5 ${
                          loopMode !== 'none'
                            ? 'text-[#F3F6F4]/80'
                            : 'text-[#4A6257] dark:text-[#94ADA2]'
                        }`}
                      >
                        {lang === 'ar'
                          ? 'إعادة الآية أو السورة'
                          : lang === 'fr'
                            ? 'Boucler verset ou sourate'
                            : 'Loop verse or surah'}
                      </p>
                    </div>
                  </button>

                  {/* Square 3: Voice Recite Follow */}
                  <button
                    type="button"
                    data-testid="tile-audio-voice"
                    onClick={onToggleVoiceRecite}
                    aria-pressed={isListening}
                    className={`min-h-[118px] rounded-2xl p-4 text-start flex flex-col justify-between gap-2 transition-all active:scale-[0.97] ${
                      isListening
                        ? 'emerald-3d-hero text-[#F3F6F4] ring-2 ring-[#34D399]/60'
                        : 'surface-3d surface-3d-interactive text-[#0D1914] dark:text-[#F3F6F4]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span
                        className={`h-10 w-10 rounded-xl flex items-center justify-center shrink-0 ${
                          isListening
                            ? 'bg-[#10B981] text-[#05120D] shadow-sm'
                            : 'bg-[#0B5D3E]/[0.1] dark:bg-[#E8C66B]/[0.14] text-[#0B5D3E] dark:text-[#E8C66B]'
                        }`}
                      >
                        {isListening ? (
                          <MihrabMicOffIcon className="h-5 w-5" strokeWidth={1.85} />
                        ) : (
                          <MihrabMicIcon className="h-5 w-5" strokeWidth={1.85} />
                        )}
                      </span>
                      <span
                        className={`text-[11px] font-bold whitespace-nowrap shrink-0 ${
                          isListening
                            ? 'text-[#34D399]'
                            : 'text-[#4A6257] dark:text-[#94ADA2]'
                        }`}
                      >
                        {isListening
                          ? lang === 'ar'
                            ? 'يستمع'
                            : 'Live'
                          : lang === 'ar'
                            ? 'متوقف'
                            : 'Tap'}
                      </span>
                    </div>
                    <div>
                      <div className="text-xs sm:text-sm font-bold leading-tight">
                        {isListening ? t.micStop : t.micRecite}
                      </div>
                      <p
                        className={`text-xs leading-snug mt-0.5 ${
                          isListening
                            ? 'text-[#F3F6F4]/80'
                            : 'text-[#4A6257] dark:text-[#94ADA2]'
                        }`}
                      >
                        {lang === 'ar'
                          ? 'اقرأ وتأكد من حفظك'
                          : lang === 'fr'
                            ? 'Suivi vocal en direct'
                            : 'Recite & track words'}
                      </p>
                    </div>
                  </button>

                  {/* Square 4: Hifz Masking Mode */}
                  <button
                    type="button"
                    data-testid="tile-audio-hifz"
                    onClick={onToggleHifzMode}
                    aria-pressed={hifzMode}
                    className={`min-h-[118px] rounded-2xl p-4 text-start flex flex-col justify-between gap-2 transition-all active:scale-[0.97] ${
                      hifzMode
                        ? 'emerald-3d-hero text-[#F3F6F4]'
                        : 'surface-3d surface-3d-interactive text-[#0D1914] dark:text-[#F3F6F4]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span
                        className={`h-10 w-10 rounded-xl flex items-center justify-center shrink-0 ${
                          hifzMode
                            ? 'bg-[#F3F6F4]/16 text-[#E8C66B]'
                            : 'bg-[#0B5D3E]/[0.1] dark:bg-[#E8C66B]/[0.14] text-[#0B5D3E] dark:text-[#E8C66B]'
                        }`}
                      >
                        {hifzMode ? (
                          <MihrabEyeOffIcon className="h-5 w-5" strokeWidth={1.85} />
                        ) : (
                          <MihrabEyeIcon className="h-5 w-5" strokeWidth={1.85} />
                        )}
                      </span>
                      <span
                        className={`text-[11px] font-bold whitespace-nowrap shrink-0 ${
                          hifzMode
                            ? 'text-[#E8C66B]'
                            : 'text-[#4A6257] dark:text-[#94ADA2]'
                        }`}
                      >
                        {hifzMode ? (lang === 'ar' ? 'مفعّل' : 'ON') : lang === 'ar' ? 'إيقاف' : 'OFF'}
                      </span>
                    </div>
                    <div>
                      <div className="text-xs sm:text-sm font-bold leading-tight">
                        {t.hifzMode}
                      </div>
                      <p
                        className={`text-xs leading-snug mt-0.5 ${
                          hifzMode ? 'text-[#F3F6F4]/80' : 'text-[#4A6257] dark:text-[#94ADA2]'
                        }`}
                      >
                        {lang === 'ar'
                          ? 'إخفاء الآيات لاختبار الحفظ'
                          : lang === 'fr'
                            ? 'Masquer pour mémoriser'
                            : 'Blur verses to test memory'}
                      </p>
                    </div>
                  </button>

                  {/* Square 5: Translation Show/Hide */}
                  <button
                    type="button"
                    data-testid="tile-audio-translation"
                    onClick={() => onUpdateSettings({showTranslation: !settings.showTranslation})}
                    className={`min-h-[118px] rounded-2xl p-4 text-start flex flex-col justify-between gap-2 transition-all active:scale-[0.97] ${
                      settings.showTranslation
                        ? 'emerald-3d-hero text-[#F3F6F4]'
                        : 'surface-3d surface-3d-interactive text-[#0D1914] dark:text-[#F3F6F4]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span
                        className={`h-10 w-10 rounded-xl flex items-center justify-center shrink-0 ${
                          settings.showTranslation
                            ? 'bg-[#F3F6F4]/16 text-[#E8C66B]'
                            : 'bg-[#0B5D3E]/[0.1] dark:bg-[#E8C66B]/[0.14] text-[#0B5D3E] dark:text-[#E8C66B]'
                        }`}
                      >
                        <MihrabBookTextIcon className="h-5 w-5" strokeWidth={1.85} />
                      </span>
                      <span
                        className={`text-[11px] font-bold whitespace-nowrap shrink-0 ${
                          settings.showTranslation
                            ? 'text-[#E8C66B]'
                            : 'text-[#4A6257] dark:text-[#94ADA2]'
                        }`}
                      >
                        {settings.showTranslation
                          ? lang === 'ar'
                            ? 'ظاهرة'
                            : 'ON'
                          : lang === 'ar'
                            ? 'مخفية'
                            : 'OFF'}
                      </span>
                    </div>
                    <div>
                      <div className="text-xs sm:text-sm font-bold leading-tight">
                        {lang === 'ar' ? 'الترجمة' : lang === 'fr' ? 'Traduction' : 'Translation'}
                      </div>
                      <p
                        className={`text-xs leading-snug mt-0.5 ${
                          settings.showTranslation
                            ? 'text-[#F3F6F4]/80'
                            : 'text-[#4A6257] dark:text-[#94ADA2]'
                        }`}
                      >
                        {lang === 'ar'
                          ? 'إظهار المعاني تحت الآية'
                          : lang === 'fr'
                            ? 'Afficher le sens des versets'
                            : 'Show verse meaning'}
                      </p>
                    </div>
                  </button>

                  {/* Square 6: Sleep Timer */}
                  <button
                    type="button"
                    data-testid="tile-audio-sleep"
                    onClick={() => onChangeSleepTimer(cycleSleepTimer(sleepTimer))}
                    className={`min-h-[118px] rounded-2xl p-4 text-start flex flex-col justify-between gap-2 transition-all active:scale-[0.97] ${
                      sleepTimer !== 0
                        ? 'emerald-3d-hero text-[#F3F6F4]'
                        : 'surface-3d surface-3d-interactive text-[#0D1914] dark:text-[#F3F6F4]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span
                        className={`h-10 w-10 rounded-xl flex items-center justify-center shrink-0 ${
                          sleepTimer !== 0
                            ? 'bg-[#F3F6F4]/16 text-[#E8C66B]'
                            : 'bg-[#0B5D3E]/[0.1] dark:bg-[#E8C66B]/[0.14] text-[#0B5D3E] dark:text-[#E8C66B]'
                        }`}
                      >
                        <MihrabClockIcon className="h-5 w-5" strokeWidth={1.85} />
                      </span>
                      <span
                        className={`text-[11px] font-bold tabular-nums whitespace-nowrap shrink-0 ${
                          sleepTimer !== 0
                            ? 'text-[#E8C66B]'
                            : 'text-[#4A6257] dark:text-[#94ADA2]'
                        }`}
                      >
                        {sleepSecondsLeft > 0
                          ? formatAudioTime(sleepSecondsLeft)
                          : sleepTimer === -1
                            ? t.endOfSurah
                            : sleepTimer > 0
                              ? `${sleepTimer}m`
                              : 'OFF'}
                      </span>
                    </div>
                    <div>
                      <div className="text-xs sm:text-sm font-bold leading-tight">
                        {lang === 'ar' ? 'مؤقت النوم' : lang === 'fr' ? 'Minuteur' : 'Sleep Timer'}
                      </div>
                      <p
                        className={`text-xs leading-snug mt-0.5 ${
                          sleepTimer !== 0
                            ? 'text-[#F3F6F4]/80'
                            : 'text-[#4A6257] dark:text-[#94ADA2]'
                        }`}
                      >
                        {lang === 'ar'
                          ? 'إيقاف التلاوة تلقائياً'
                          : lang === 'fr'
                            ? 'Arrêt automatique'
                            : 'Auto-stop after duration'}
                      </p>
                    </div>
                  </button>

                  {/* Square 7: Offline Surah Download */}
                  {surahMeta && (
                    <button
                      type="button"
                      data-testid="tile-audio-offline"
                      onClick={() => onDownloadSurah(surahMeta)}
                      disabled={isDownloadingCurrent}
                      className={`min-h-[118px] rounded-2xl p-4 text-start flex flex-col justify-between gap-2 transition-all active:scale-[0.97] ${
                        isCurrentSurahOffline
                          ? 'emerald-3d-hero text-[#F3F6F4]'
                          : 'surface-3d surface-3d-interactive text-[#0D1914] dark:text-[#F3F6F4]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span
                          className={`h-10 w-10 rounded-xl flex items-center justify-center shrink-0 ${
                            isCurrentSurahOffline
                              ? 'bg-[#F3F6F4]/16 text-[#E8C66B]'
                              : 'bg-[#0B5D3E]/[0.1] dark:bg-[#E8C66B]/[0.14] text-[#0B5D3E] dark:text-[#E8C66B]'
                          }`}
                        >
                          {isDownloadingCurrent ? (
                            <MihrabLoaderIcon className="h-5 w-5 animate-spin" strokeWidth={1.85} />
                          ) : isCurrentSurahOffline ? (
                            <MihrabCheckIcon className="h-5 w-5" strokeWidth={2} />
                          ) : (
                            <MihrabDownloadIcon className="h-5 w-5" strokeWidth={1.85} />
                          )}
                        </span>
                        <span
                          className={`text-[11px] font-bold tabular-nums whitespace-nowrap shrink-0 ${
                            isCurrentSurahOffline
                              ? 'text-[#E8C66B]'
                              : 'text-[#0B5D3E] dark:text-[#E8C66B]'
                          }`}
                        >
                          {isDownloadingCurrent
                            ? `${downloadProgress?.completed}/${downloadProgress?.total}`
                            : isCurrentSurahOffline
                              ? lang === 'ar'
                                ? 'محفوظ'
                                : 'Saved'
                              : lang === 'ar'
                                ? 'حفظ'
                                : 'Save'}
                        </span>
                      </div>
                      <div>
                        <div className="text-xs sm:text-sm font-bold leading-tight">
                          {lang === 'ar'
                            ? 'حفظ للاستماع'
                            : lang === 'fr'
                              ? 'Hors ligne'
                              : 'Save Offline'}
                        </div>
                        <p
                          className={`text-xs leading-snug mt-0.5 ${
                            isCurrentSurahOffline
                              ? 'text-[#F3F6F4]/80'
                              : 'text-[#4A6257] dark:text-[#94ADA2]'
                          }`}
                        >
                          {lang === 'ar'
                            ? 'تشغيل السورة بدون إنترنت'
                            : lang === 'fr'
                              ? 'Écouter sans internet'
                              : 'Play anytime offline'}
                        </p>
                      </div>
                    </button>
                  )}

                  {/* Square 8: Keep Screen Awake */}
                  {wakeLockSupported && onToggleWakeLock && (
                    <button
                      type="button"
                      data-testid="wake-lock-toggle"
                      onClick={onToggleWakeLock}
                      aria-pressed={wakeLockEnabled}
                      className={`min-h-[118px] rounded-2xl p-4 text-start flex flex-col justify-between gap-2 transition-all active:scale-[0.97] ${
                        wakeLockEnabled
                          ? 'emerald-3d-hero text-[#F3F6F4]'
                          : 'surface-3d surface-3d-interactive text-[#0D1914] dark:text-[#F3F6F4]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span
                          className={`h-10 w-10 rounded-xl flex items-center justify-center shrink-0 ${
                            wakeLockEnabled
                              ? 'bg-[#F3F6F4]/16 text-[#E8C66B]'
                              : 'bg-[#0B5D3E]/[0.1] dark:bg-[#E8C66B]/[0.14] text-[#0B5D3E] dark:text-[#E8C66B]'
                          }`}
                        >
                          <MihrabSunIcon className="h-5 w-5" strokeWidth={1.85} />
                        </span>
                        <span
                          className={`text-[11px] font-bold whitespace-nowrap shrink-0 ${
                            wakeLockEnabled
                              ? 'text-[#E8C66B]'
                              : 'text-[#4A6257] dark:text-[#94ADA2]'
                          }`}
                        >
                          {wakeLockEnabled ? (lang === 'ar' ? 'مضيئة' : 'ON') : 'OFF'}
                        </span>
                      </div>
                      <div>
                        <div className="text-xs sm:text-sm font-bold leading-tight">
                          {t.wakeLockLabel}
                        </div>
                        <p
                          className={`text-xs leading-snug mt-0.5 ${
                            wakeLockEnabled
                              ? 'text-[#F3F6F4]/80'
                              : 'text-[#4A6257] dark:text-[#94ADA2]'
                          }`}
                        >
                          {wakeLockActive
                            ? t.wakeLockActive
                            : lang === 'ar'
                              ? 'منع انطفاء الشاشة'
                              : lang === 'fr'
                                ? 'Écran toujours allumé'
                                : 'Keep display awake'}
                        </p>
                      </div>
                    </button>
                  )}
                </div>

                {/* Talqeen Memorization Tile */}
                <div className="rounded-2xl surface-3d p-3.5 sm:p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-xs sm:text-sm font-bold text-[#0D1914] dark:text-[#F3F6F4]">
                        {t.talqeenTitle}
                      </div>
                      <p className="text-xs text-[#4A6257] dark:text-[#94ADA2]">
                        {reciter.mode === 'ayah' ? t.talqeenDesc : t.talqeenSwitchAyahNote}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        const nextEnabled = !talqeen.enabled;
                        if (nextEnabled && reciter.mode !== 'ayah') {
                          onChangeReciter('hafs_alafasy');
                        }
                        onUpdateTalqeen({enabled: nextEnabled});
                      }}
                      className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all whitespace-nowrap ${
                        talqeen.enabled
                          ? 'btn-3d-emerald text-[#F3F6F4]'
                          : 'surface-3d text-[#4A6257] dark:text-[#94ADA2]'
                      }`}
                    >
                      {talqeen.enabled ? t.talqeenEnabled : t.talqeenOff}
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs tabular-nums">
                      <span className="font-medium text-[#4A6257] dark:text-[#94ADA2]">
                        {t.talqeenRangeLabel}:
                      </span>
                      <input
                        type="number"
                        min={1}
                        max={surahMeta?.totalAyahs || 286}
                        value={talqeen.startAyah}
                        onChange={(e) =>
                          onUpdateTalqeen({
                            startAyah: Math.max(
                              1,
                              Math.min(surahMeta?.totalAyahs || 286, Number(e.target.value) || 1)
                            ),
                          })
                        }
                        aria-label="Talqeen start ayah"
                        className="w-14 rounded-lg border border-[#CFE0D6] dark:border-[#E8C66B]/20 bg-[#F3F7F4] dark:bg-[#080C0A] px-2 py-1 text-xs font-semibold text-[#0D1914] dark:text-[#F3F6F4]"
                      />
                      <span className="text-[#4A6257] dark:text-[#94ADA2]">{t.talqeenToWord}</span>
                      <input
                        type="number"
                        min={talqeen.startAyah}
                        max={surahMeta?.totalAyahs || 286}
                        value={talqeen.endAyah}
                        onChange={(e) =>
                          onUpdateTalqeen({
                            endAyah: Math.max(
                              talqeen.startAyah,
                              Math.min(
                                surahMeta?.totalAyahs || 286,
                                Number(e.target.value) || talqeen.startAyah
                              )
                            ),
                          })
                        }
                        aria-label="Talqeen end ayah"
                        className="w-14 rounded-lg border border-[#CFE0D6] dark:border-[#E8C66B]/20 bg-[#F3F7F4] dark:bg-[#080C0A] px-2 py-1 text-xs font-semibold text-[#0D1914] dark:text-[#F3F6F4]"
                      />
                    </div>

                    <div className="flex items-center gap-1 text-xs">
                      <span className="font-medium text-[#4A6257] dark:text-[#94ADA2]">
                        {t.talqeenPauseLabel}:
                      </span>
                      {([3, 5, 8] as const).map((sec) => (
                        <button
                          key={sec}
                          type="button"
                          onClick={() => onUpdateTalqeen({pauseSeconds: sec})}
                          className={`px-2.5 py-1 rounded-lg text-xs font-semibold tabular-nums transition-colors ${
                            talqeen.pauseSeconds === sec
                              ? 'btn-3d-emerald text-[#F3F6F4]'
                              : 'surface-3d text-[#4A6257] dark:text-[#94ADA2]'
                          }`}
                        >
                          {lang === 'ar' ? `${toArabicDigits(sec)}ث` : `${sec}s`}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {!isInstalled && onOpenInstall && (
                  <div className="rounded-2xl surface-3d p-3.5 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-[#0D1914] dark:text-[#F3F6F4]">
                        {t.downloadApkTitle}
                      </div>
                      <p className="text-[11px] text-[#4A6257] dark:text-[#94ADA2] truncate">
                        {t.downloadApkDesc}
                      </p>
                    </div>
                    <button
                      type="button"
                      data-testid="settings-apk-btn"
                      onClick={() => {
                        setExpanded(false);
                        onOpenInstall();
                      }}
                      className="shrink-0 inline-flex items-center gap-1.5 rounded-xl surface-3d px-3 py-1.5 text-xs font-semibold text-[#0B5D3E] dark:text-[#E8C66B] whitespace-nowrap"
                    >
                      <MihrabSmartphoneIcon className="h-3.5 w-3.5" strokeWidth={1.5} />
                      <span>{t.downloadApkBtn}</span>
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Bottom Floating Tarteel Emerald-Glass Soundwave & Mic Dock with Pull-to-Settings */}
        <div
          data-testid="waveform-capsule-player"
          onPointerDown={handleBarPointerDown}
          style={
            barPullPreviewY !== 0
              ? {transform: `translate3d(0, ${barPullPreviewY}px, 0)`}
              : undefined
          }
          className="w-full max-w-[376px] sm:max-w-lg pointer-events-auto rounded-[28px] surface-3d led-backdrop px-2.5 pt-1.5 pb-2 flex flex-col gap-1 transition-transform duration-150 touch-none"
        >
          {/* Interactive Grip Handle Strip — Swipe/Pull Finger on Bottom Bar to Open Settings */}
          <button
            type="button"
            data-testid="bottom-bar-gesture-handle"
            onClick={() => {
              if (performance.now() - barPullJustTriggeredAtRef.current < 350) return;
              triggerHaptic('light');
              setExpanded((e) => !e);
            }}
            aria-label={t.settingsBtn}
            title={
              lang === 'ar'
                ? 'اسحب لفتح الإعدادات'
                : lang === 'fr'
                  ? 'Glisser pour les réglages'
                  : 'Swipe or tap for settings'
            }
            className="mx-auto w-24 h-2.5 flex items-center justify-center cursor-grab active:cursor-grabbing touch-none focus-visible:outline-none"
          >
            <span className="h-1 w-10 rounded-full bg-[#0B5D3E]/30 dark:bg-[#E8C66B]/35" />
          </button>

          <div className="flex items-center gap-2 sm:gap-2.5">
            {/* Play/Pause Button */}
            <button
              type="button"
              data-testid="capsule-play-btn"
              onClick={() => {
                triggerHaptic('medium');
                onTogglePlayPause();
              }}
              aria-label={isPlaying ? t.pauseReciter : t.playReciter}
              className="w-10 h-10 rounded-full btn-3d-emerald text-[#F3F6F4] flex items-center justify-center tactile-press shrink-0"
            >
              {isBuffering ? (
                <MihrabLoaderIcon className="h-4 w-4 animate-spin" strokeWidth={1.75} />
              ) : isPlaying ? (
                <MihrabPauseIcon className="h-4 w-4" />
              ) : (
                <MihrabPlayIcon className="h-4 w-4 ms-0.5" />
              )}
            </button>

            {/* Minimalist Acoustic Soundwave Visualizer & Scrubber */}
            <div
              ref={waveformRef}
              dir="ltr"
              role="slider"
              tabIndex={0}
              data-testid="waveform-seeker"
              aria-label="Seek recitation progress"
              aria-valuemin={0}
              aria-valuemax={Math.round(duration > 0 ? duration : 100)}
              aria-valuenow={Math.round(currentTime)}
              onPointerDown={handleWaveformPointerDown}
              onPointerMove={handleWaveformPointerMove}
              onPointerUp={handleWaveformPointerUp}
              onPointerCancel={handleWaveformPointerUp}
              onKeyDown={handleWaveformKeyDown}
              className="flex-1 min-w-0 h-8 flex items-center justify-between gap-[2px] sm:gap-[3px] cursor-pointer touch-none select-none px-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B5D3E] dark:focus-visible:ring-[#E8C66B] rounded-full"
            >
              {waveformBars.map((amp, idx) => (
                <span
                  key={idx}
                  ref={(el) => {
                    barRefs.current[idx] = el;
                  }}
                  data-played="false"
                  className={`w-[2px] rounded-full transition-all duration-75 ${
                    isListening
                      ? 'bg-[#10B981]/25 dark:bg-[#34D399]/22 data-[played=true]:bg-[#10B981] dark:data-[played=true]:bg-[#34D399]'
                      : 'bg-[#0B5D3E]/20 dark:bg-[#F3F6F4]/18 data-[played=true]:bg-[#0B5D3E] dark:data-[played=true]:bg-[#E8C66B]'
                  }`}
                  style={{height: `${Math.round(amp * 100)}%`}}
                />
              ))}
            </div>

            {/* Sleek Tarteel Microphone Button */}
            <button
              type="button"
              data-testid="capsule-mic-btn"
              onClick={() => {
                triggerHaptic('medium');
                onToggleVoiceRecite();
              }}
              aria-pressed={isListening}
              aria-label={isListening ? t.micStop : t.micRecite}
              title={isListening ? t.micStop : t.micRecite}
              className={`w-10 h-10 rounded-full flex items-center justify-center tactile-press shrink-0 transition-all ${
                isListening
                  ? 'bg-[#10B981] text-[#05120D] shadow-[0_0_18px_rgba(16,185,129,0.55)] ring-2 ring-[#34D399]/70 animate-pulse'
                  : 'led-icon-tile text-[#0B5D3E] dark:text-[#E8C66B] hover:border-[#E8C66B]/45'
              }`}
            >
              {isListening ? (
                <MihrabMicOffIcon className="h-4 w-4" strokeWidth={2} />
              ) : (
                <MihrabMicIcon className="h-4 w-4" strokeWidth={1.85} />
              )}
            </button>

            {/* Settings Drawer Toggle */}
            <button
              type="button"
              data-testid="capsule-drawer-toggle"
              onClick={() => {
                triggerHaptic('light');
                setExpanded((e) => !e);
              }}
              aria-expanded={expanded}
              aria-label={t.settingsBtn}
              title={`${surahTitle} · ${ayahBadge} · ${playbackSpeed}x`}
              className={`h-8 px-2.5 inline-flex items-center gap-1 rounded-full text-[11px] font-semibold tactile-press shrink-0 tabular-nums ${
                expanded
                  ? 'btn-3d-emerald text-[#F3F6F4]'
                  : 'led-icon-tile text-[#0B5D3E] dark:text-[#E8C66B]'
              }`}
            >
              <span className="max-w-[46px] truncate">{ayahBadge}</span>
              {expanded ? (
                <MihrabChevronUpIcon className="h-3.5 w-3.5 rotate-180 transition-transform" strokeWidth={1.75} />
              ) : (
                <MihrabSlidersIcon className="h-3.5 w-3.5" strokeWidth={1.75} />
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
