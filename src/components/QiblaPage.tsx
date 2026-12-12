import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  MihrabAlertIcon,
  MihrabClockIcon,
  MihrabCompassIcon,
  MihrabLocateIcon,
  MihrabRotateCwIcon,
  MihrabShieldIcon,
} from './MihrabIcons';
import {
  LOCATION_UPDATED_EVENT,
  QIBLA_CITIES,
  computeQiblaBearing,
  computeTiltCompensatedHeading,
  getRotationGuidance,
  loadActiveLocation,
  normalizeDegrees,
  saveGpsLocation,
  saveSelectedCity,
  saveStoredPrayerMethod,
  smoothHeadingAngle,
  type ActiveLocationState,
  type PrayerMethodId,
} from '../utils/qiblaLogic';
import {
  subscribeNativeCompass,
  type NativeCompassAccuracy,
} from '../utils/nativeAndroidBridge';
import {
  PRAYER_METHODS,
  computeDailyPrayerSchedule,
  fetchOfficialPrayerEntries,
  type PrayerTimeEntry,
} from '../utils/prayerTimes';
import {toArabicDigits} from '../utils/quranLogic';
import {triggerHaptic} from '../utils/haptics';
import type {AppLang, Translations} from '../i18n/translations';
import {IslamicGeometricWatermarkSvg, KaabaIconSvg} from './OrnamentalSvg';

interface QiblaPageProps {
  lang: AppLang;
  t: Translations;
}

type SensorSource =
  | 'native-hardware'
  | 'absolute-sensor'
  | 'webkit'
  | 'relative-uncalibrated'
  | 'manual'
  | 'none';

const DEGREE_TICKS = Array.from({length: 72}, (_, idx) => idx * 5);

export const QiblaPage: React.FC<QiblaPageProps> = ({lang, t}) => {
  const [activeLoc, setActiveLoc] = useState<ActiveLocationState>(() => loadActiveLocation());
  const [officialEntries, setOfficialEntries] = useState<PrayerTimeEntry[] | null>(null);
  const [deviceHeading, setDeviceHeading] = useState<number>(0);
  const [unwrappedDialHeading, setUnwrappedDialHeading] = useState<number>(0);
  const [sensorSource, setSensorSource] = useState<SensorSource>('none');
  const [sensorAccuracy, setSensorAccuracy] = useState<NativeCompassAccuracy>('medium');
  const [needsIosPermission, setNeedsIosPermission] = useState<boolean>(false);
  const [gpsStatus, setGpsStatus] = useState<'idle' | 'loading' | 'active' | 'denied'>(() =>
    activeLoc.mode === 'gps' ? 'active' : 'idle'
  );

  const unwrappedHeadingRef = useRef<number | null>(null);
  const hasAbsoluteFixRef = useRef<boolean>(false);

  const applyHeadingReading = useCallback(
    (rawHeading: number, source: SensorSource, accuracy: NativeCompassAccuracy = 'medium') => {
      const factor = source === 'native-hardware' ? 0.34 : 0.24;
      const {unwrappedDeg, displayHeadingDeg} = smoothHeadingAngle(
        unwrappedHeadingRef.current,
        rawHeading,
        factor
      );
      unwrappedHeadingRef.current = unwrappedDeg;
      setUnwrappedDialHeading(unwrappedDeg);
      setDeviceHeading(displayHeadingDeg);
      setSensorSource(source);
      setSensorAccuracy(accuracy);
    },
    []
  );

  const setManualHeading = useCallback((deg: number) => {
    const clean = Math.round(normalizeDegrees(deg)) % 360;
    unwrappedHeadingRef.current = clean;
    setUnwrappedDialHeading(clean);
    setDeviceHeading(clean);
    setSensorSource('manual');
  }, []);

  useEffect(() => {
    const syncLoc = () => setActiveLoc(loadActiveLocation());
    window.addEventListener(LOCATION_UPDATED_EVENT, syncLoc);
    return () => window.removeEventListener(LOCATION_UPDATED_EVENT, syncLoc);
  }, []);

  useEffect(() => {
    let active = true;
    setOfficialEntries(null);
    void fetchOfficialPrayerEntries(
      new Date(),
      activeLoc.lat,
      activeLoc.lng,
      activeLoc.method,
      activeLoc.ianaTz
    ).then((entries) => {
      if (active && entries) setOfficialEntries(entries);
    });
    return () => {
      active = false;
    };
  }, [activeLoc.lat, activeLoc.lng, activeLoc.method, activeLoc.ianaTz]);

  const prayerSchedule = useMemo(
    () =>
      computeDailyPrayerSchedule(
        new Date(),
        activeLoc.lat,
        activeLoc.lng,
        activeLoc.tzOffsetHours,
        {
          method: activeLoc.method,
          officialEntries,
        }
      ),
    [activeLoc, officialEntries]
  );

  const qiblaBearing = useMemo(
    () => computeQiblaBearing(activeLoc.lat, activeLoc.lng),
    [activeLoc.lat, activeLoc.lng]
  );

  const guidance = useMemo(
    () => getRotationGuidance(qiblaBearing, deviceHeading),
    [qiblaBearing, deviceHeading]
  );

  const handleSelectCity = (cityId: string) => {
    setActiveLoc(saveSelectedCity(cityId));
    setGpsStatus('idle');
  };

  const handleSelectMethod = (method: PrayerMethodId) => {
    saveStoredPrayerMethod(method);
    setActiveLoc(loadActiveLocation());
  };

  const handleUseGps = useCallback(() => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGpsStatus('denied');
      return;
    }
    setGpsStatus('loading');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setActiveLoc(saveGpsLocation(pos.coords.latitude, pos.coords.longitude));
        setGpsStatus('active');
        triggerHaptic('success');
      },
      () => {
        setGpsStatus('denied');
      },
      {enableHighAccuracy: true, timeout: 9000, maximumAge: 60000}
    );
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    let cancelled = false;
    let nativeCleanup: (() => void) | null = null;
    let absSensorInstance: {stop?: () => void} | null = null;

    const DevOrient = window.DeviceOrientationEvent as unknown as {
      requestPermission?: () => Promise<'granted' | 'denied'>;
    };
    if (typeof DevOrient?.requestPermission === 'function') {
      setNeedsIosPermission(true);
    }

    const getScreenAngle = () =>
      typeof window.screen?.orientation?.angle === 'number'
        ? window.screen.orientation.angle
        : 0;

    const onAbsoluteOrientation = (ev: DeviceOrientationEvent) => {
      if (cancelled || typeof ev.alpha !== 'number' || Number.isNaN(ev.alpha)) return;
      hasAbsoluteFixRef.current = true;
      const heading = computeTiltCompensatedHeading({
        alpha: ev.alpha,
        beta: ev.beta,
        gamma: ev.gamma,
        screenAngle: getScreenAngle(),
      });
      applyHeadingReading(heading, 'absolute-sensor', 'high');
    };

    const onStandardOrientation = (ev: DeviceOrientationEvent) => {
      if (cancelled) return;
      const anyEv = ev as DeviceOrientationEvent & {webkitCompassHeading?: number; webkitCompassAccuracy?: number};
      if (typeof anyEv.webkitCompassHeading === 'number' && !Number.isNaN(anyEv.webkitCompassHeading)) {
        hasAbsoluteFixRef.current = true;
        setNeedsIosPermission(false);
        const acc =
          typeof anyEv.webkitCompassAccuracy === 'number' && anyEv.webkitCompassAccuracy > 25
            ? 'low'
            : 'high';
        applyHeadingReading(anyEv.webkitCompassHeading + getScreenAngle(), 'webkit', acc);
        return;
      }

      if (typeof ev.alpha !== 'number' || Number.isNaN(ev.alpha)) return;

      if (ev.absolute === true) {
        hasAbsoluteFixRef.current = true;
        const heading = computeTiltCompensatedHeading({
          alpha: ev.alpha,
          beta: ev.beta,
          gamma: ev.gamma,
          screenAngle: getScreenAngle(),
        });
        applyHeadingReading(heading, 'absolute-sensor', 'high');
        return;
      }

      // Only fall back to relative orientation if no absolute/native hardware reading arrived
      if (!hasAbsoluteFixRef.current) {
        const heading = computeTiltCompensatedHeading({
          alpha: ev.alpha,
          beta: ev.beta,
          gamma: ev.gamma,
          screenAngle: getScreenAngle(),
        });
        applyHeadingReading(heading, 'relative-uncalibrated', 'uncalibrated');
      }
    };

    const startCompassPipeline = async () => {
      // 1. Native Android SensorManager plugin (Android APK)
      const nativeRes = await subscribeNativeCompass((payload) => {
        if (cancelled) return;
        hasAbsoluteFixRef.current = true;
        applyHeadingReading(payload.heading, 'native-hardware', payload.accuracy);
      });
      if (cancelled) {
        nativeRes.cleanup();
        return;
      }
      if (nativeRes.supported) {
        nativeCleanup = nativeRes.cleanup;
        return;
      }

      // 2. W3C AbsoluteOrientationSensor (Android Chrome / WebView with Sensor permission)
      try {
        const AbsSensorCtor = (
          window as unknown as {
            AbsoluteOrientationSensor?: new (opts: {
              frequency?: number;
              referenceCoordinateSystem?: string;
            }) => {
              quaternion?: [number, number, number, number];
              addEventListener: (ev: string, fn: () => void) => void;
              start: () => void;
              stop: () => void;
            };
          }
        ).AbsoluteOrientationSensor;
        if (typeof AbsSensorCtor === 'function') {
          const sensor = new AbsSensorCtor({
            frequency: 20,
            referenceCoordinateSystem: 'device',
          });
          sensor.addEventListener('reading', () => {
            if (cancelled || !sensor.quaternion) return;
            const [qx, qy, qz, qw] = sensor.quaternion;
            // Up/tilt check: vertical Z component of device top (+Y_device)
            const topEast = 2 * (qx * qy - qw * qz);
            const topNorth = 1 - 2 * (qx * qx + qz * qz);
            const pitchUp = Math.abs(2 * (qy * qz + qw * qx));

            let east = topEast;
            let north = topNorth;
            if (pitchUp > 0.9) {
              // Upright posture: project camera/back (-Z_device)
              east = -2 * (qx * qz + qw * qy);
              north = -2 * (qy * qz - qw * qx);
            }
            if (Math.hypot(east, north) > 1e-3) {
              hasAbsoluteFixRef.current = true;
              const rawDeg = normalizeDegrees((Math.atan2(east, north) * 180) / Math.PI + getScreenAngle());
              applyHeadingReading(rawDeg, 'absolute-sensor', 'high');
            }
          });
          sensor.start();
          absSensorInstance = sensor;
        }
      } catch {
        // Sensor blocked or unavailable; fall through to deviceorientationabsolute listener
      }

      window.addEventListener('deviceorientationabsolute' as unknown as string, onAbsoluteOrientation as EventListener, true);
      window.addEventListener('deviceorientation', onStandardOrientation, true);
    };

    void startCompassPipeline();

    return () => {
      cancelled = true;
      nativeCleanup?.();
      try {
        absSensorInstance?.stop?.();
      } catch {
        // ignore stop errors
      }
      window.removeEventListener(
        'deviceorientationabsolute' as unknown as string,
        onAbsoluteOrientation as EventListener,
        true
      );
      window.removeEventListener('deviceorientation', onStandardOrientation, true);
    };
  }, [applyHeadingReading]);

  const requestCompassPermission = async () => {
    const DevOrient = window.DeviceOrientationEvent as unknown as {
      requestPermission?: () => Promise<'granted' | 'denied'>;
    };
    if (typeof DevOrient?.requestPermission === 'function') {
      try {
        const res = await DevOrient.requestPermission();
        if (res === 'granted') {
          setNeedsIosPermission(false);
        }
      } catch {
        // user declined
      }
    }
  };

  const dialRotation = -unwrappedDialHeading;
  const kaabaAngleFromDeviceForward = guidance.delta;
  const numFmt = (n: number) => (lang === 'ar' ? toArabicDigits(n) : String(n));

  const isTrueNorthLive =
    sensorSource === 'native-hardware' ||
    sensorSource === 'absolute-sensor' ||
    sensorSource === 'webkit';

  const statusText = useMemo(() => {
    if (sensorSource === 'native-hardware' || sensorSource === 'absolute-sensor' || sensorSource === 'webkit') {
      if (sensorAccuracy === 'low' || sensorAccuracy === 'uncalibrated') {
        return lang === 'ar'
          ? 'حساس البوصلة ضعيف — حرّك الهاتف على شكل ∞ للمعايرة'
          : lang === 'fr'
            ? 'Calibrage faible — bougez le téléphone en ∞'
            : 'Low accuracy — move phone in a figure-8 (∞) to calibrate';
      }
      return lang === 'ar'
        ? 'البوصلة الحقيقية تعمل بدقة'
        : lang === 'fr'
          ? 'Boussole calibrée active'
          : 'True-North compass active';
    }
    if (sensorSource === 'relative-uncalibrated') {
      return lang === 'ar'
        ? 'هذا الهاتف يعطي اتجاهاً نسبياً فقط — وجّه علامة N للشمال أو حرّك الهاتف ∞'
        : lang === 'fr'
          ? 'Capteur relatif détecté — alignez N vers le Nord ou ajustez manuellement'
          : 'Relative sensor only on this device — turn dial to North (N) or calibrate in ∞';
    }
    if (sensorSource === 'manual') {
      return lang === 'ar'
        ? 'الضبط اليدوي مفعّل — طابق اتجاه الشمال N على الدائرة'
        : lang === 'fr'
          ? 'Réglage manuel — alignez N avec le Nord'
          : 'Manual mode — align N with True North';
    }
    return t.compassCalibrationHint;
  }, [lang, sensorAccuracy, sensorSource, t.compassCalibrationHint]);

  return (
    <div className="mx-auto max-w-3xl px-4 sm:px-6 pt-5 sm:pt-8 pb-8 space-y-4 sm:space-y-5">
      {/* Page Title & Coordinates */}
      <div className="text-center space-y-1">
        <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[#0D1914] dark:text-[#F3F6F4]">
          {t.qiblaTitle}
        </h1>
        <p className="text-xs sm:text-sm text-[#4A6257] dark:text-[#94ADA2] tabular-nums">
          {lang === 'ar' ? activeLoc.nameAr : activeLoc.nameEn} ·{' '}
          {activeLoc.lat.toFixed(2)}°, {activeLoc.lng.toFixed(2)}°
        </p>
      </div>

      {/* Location, GPS & Exact Authority Method Strip */}
      <div className="rounded-2xl surface-3d p-3.5 sm:p-4 space-y-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-2 flex-1 min-w-[165px]">
            <label
              htmlFor="qibla-city-select"
              className="text-xs font-semibold text-[#4A6257] dark:text-[#94ADA2] whitespace-nowrap shrink-0"
            >
              {t.selectCityLabel}:
            </label>
            <select
              id="qibla-city-select"
              data-testid="qibla-city-select"
              value={activeLoc.cityId}
              onChange={(e) => handleSelectCity(e.target.value)}
              className="min-w-0 flex-1 rounded-xl border border-[#CFE0D6] dark:border-[#E8C66B]/18 bg-[#F3F7F4] dark:bg-[#080C0A] px-2.5 h-9 text-xs sm:text-sm font-medium text-[#0D1914] dark:text-[#F3F6F4] truncate focus:outline-none focus:ring-1 focus:ring-[#0B5D3E] dark:focus:ring-[#E8C66B]"
            >
              {QIBLA_CITIES.map((city) => (
                <option key={city.id} value={city.id}>
                  {lang === 'ar' ? city.nameAr : city.nameEn}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={handleUseGps}
            data-testid="qibla-gps-btn"
            className={`shrink-0 inline-flex items-center gap-1.5 rounded-xl px-3.5 h-9 text-xs font-semibold transition-colors whitespace-nowrap tactile-press ${
              gpsStatus === 'active'
                ? 'btn-3d-emerald text-white'
                : 'led-icon-tile text-[#0B5D3E] dark:text-[#E8C66B]'
            }`}
          >
            <MihrabLocateIcon className={`h-3.5 w-3.5 ${gpsStatus === 'loading' ? 'animate-spin' : ''}`} strokeWidth={1.8} />
            <span>
              {gpsStatus === 'loading'
                ? lang === 'ar'
                  ? 'جارٍ التحديد...'
                  : 'Locating...'
                : gpsStatus === 'active'
                  ? lang === 'ar'
                    ? 'موقعي مفعّل (GPS)'
                    : 'GPS Active'
                  : t.useGpsBtn}
            </span>
          </button>
        </div>

        {gpsStatus === 'denied' && (
          <p className="text-xs font-medium text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-800/40 rounded-xl px-3 py-2">
            {lang === 'ar'
              ? 'تعذر الوصول للموقع تلقائياً — فعّل خدمة الموقع (GPS) أو اختر مدينتك من القائمة أعلاه.'
              : lang === 'fr'
                ? 'Accès GPS refusé — activez la localisation ou sélectionnez votre ville ci-dessus.'
                : 'Location access was blocked — enable GPS permissions or select your city above.'}
          </p>
        )}

        <div className="flex items-center gap-2 pt-2 border-t border-[#CFE0D6]/70 dark:border-[#E8C66B]/14">
          <label
            htmlFor="prayer-method-select"
            className="text-xs font-semibold text-[#4A6257] dark:text-[#94ADA2] whitespace-nowrap shrink-0"
          >
            {lang === 'ar' ? 'طريقة الحساب:' : 'Method:'}
          </label>
          <select
            id="prayer-method-select"
            data-testid="prayer-method-select"
            value={activeLoc.method}
            onChange={(e) => handleSelectMethod(e.target.value as PrayerMethodId)}
            className="min-w-0 flex-1 rounded-xl border border-[#CFE0D6] dark:border-[#E8C66B]/18 bg-[#F3F7F4] dark:bg-[#080C0A] px-2.5 h-9 text-xs font-medium text-[#0D1914] dark:text-[#F3F6F4] truncate focus:outline-none focus:ring-1 focus:ring-[#0B5D3E] dark:focus:ring-[#E8C66B]"
          >
            {Object.values(PRAYER_METHODS).map((m) => (
              <option key={m.id} value={m.id}>
                {lang === 'ar' ? m.nameAr : m.nameEn}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Exact 5 Daily Prayers Card */}
      <section
        aria-label={t.prayerTimesTitle}
        data-testid="qibla-prayer-schedule"
        className="rounded-2xl surface-3d p-4 space-y-3"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs sm:text-sm font-semibold text-[#0D1914] dark:text-[#F3F6F4]">
            <MihrabClockIcon className="h-4 w-4 text-[#0B5D3E] dark:text-[#E8C66B]" strokeWidth={1.75} />
            <span>{t.prayerTimesTitle}</span>
          </div>
          <span className="text-xs font-semibold text-[#0B5D3E] dark:text-[#E8C66B]">
            {prayerSchedule.source === 'official-api'
              ? lang === 'ar'
                ? 'توقيت رسمي مطابق'
                : 'Official Synced'
              : lang === 'ar'
                ? 'حساب فلكي دقيق'
                : 'Precision Calculation'}
          </span>
        </div>

        <div className="grid grid-cols-5 gap-1.5 sm:gap-2.5">
          {prayerSchedule.entries.map((entry) => {
            const isNext = entry.id === prayerSchedule.nextPrayer.id;
            return (
              <div
                key={entry.id}
                className={`rounded-xl p-2 sm:p-3 text-center border transition-colors ${
                  isNext
                    ? 'emerald-3d-hero text-white border-[#E8C66B]/30'
                    : 'bg-[#F3F7F4] dark:bg-[#080C0A] border-[#CFE0D6] dark:border-[#E8C66B]/16 text-[#0D1914] dark:text-[#F3F6F4]'
                }`}
              >
                <div className={`text-xs font-medium ${isNext ? 'text-[#E8C66B]' : 'text-[#4A6257] dark:text-[#94ADA2]'}`}>
                  {lang === 'ar' ? entry.nameAr : entry.nameEn}
                </div>
                <div className="text-xs sm:text-sm font-bold tabular-nums mt-0.5">
                  {entry.formatted24}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Main Precision Instrument Compass Card */}
      <section className="relative overflow-hidden rounded-2xl surface-3d p-5 sm:p-8 flex flex-col items-center space-y-5">
        <IslamicGeometricWatermarkSvg
          patternId="qiblaCompassGeo"
          className="pointer-events-none absolute inset-0 w-full h-full text-[#0B5D3E]/[0.035] dark:text-[#E8C66B]/[0.04]"
        />
        {/* Live Sensor Calibration Status Banner */}
        <div
          data-testid="qibla-sensor-status"
          className={`relative z-10 w-full max-w-md rounded-xl px-3.5 py-2.5 text-xs font-medium flex items-center gap-2 border ${
            isTrueNorthLive && sensorAccuracy !== 'low' && sensorAccuracy !== 'uncalibrated'
              ? 'border-[#0B5D3E]/25 dark:border-[#E8C66B]/30 bg-[#0B5D3E]/8 dark:bg-[#0D563D]/30 text-[#0B5D3E] dark:text-[#E8C66B]'
              : sensorSource === 'relative-uncalibrated' || sensorAccuracy === 'low' || sensorAccuracy === 'uncalibrated'
                ? 'border-amber-300/70 dark:border-amber-700/50 bg-amber-50/90 dark:bg-amber-950/30 text-amber-800 dark:text-amber-300'
                : 'border-[#CFE0D6] dark:border-[#E8C66B]/18 bg-[#F3F7F4] dark:bg-[#080C0A] text-[#4A6257] dark:text-[#94ADA2]'
          }`}
        >
          {isTrueNorthLive ? (
            <MihrabShieldIcon className="h-4 w-4 shrink-0" strokeWidth={1.8} />
          ) : (
            <MihrabAlertIcon className="h-4 w-4 shrink-0" strokeWidth={1.8} />
          )}
          <span className="leading-snug">{statusText}</span>
        </div>

        <div className="relative z-10 flex flex-col items-center">
          <div
            className={`w-0.5 h-3.5 rounded-full transition-colors ${
              guidance.isAligned
                ? 'bg-[#0B5D3E] dark:bg-[#E8C66B]'
                : 'bg-[#0D1914]/40 dark:bg-white/40'
            }`}
            aria-hidden="true"
          />
        </div>

        <div
          data-testid="qibla-compass-dial"
          className="relative z-10 h-60 w-60 sm:h-72 sm:w-72 flex items-center justify-center"
        >
          <div
            className={`relative h-full w-full rounded-full bg-[#F3F7F4] dark:bg-[#080C0A] border transition-colors duration-300 ${
              guidance.isAligned
                ? 'border-[#0B5D3E] dark:border-[#E8C66B] ring-4 ring-[#0B5D3E]/16 dark:ring-[#E8C66B]/22'
                : 'border-[#CFE0D6] dark:border-[#E8C66B]/20'
            }`}
          >
            <div
              className="absolute inset-0 transition-transform duration-150 ease-out"
              style={{transform: `rotate(${dialRotation}deg)`}}
            >
              <svg viewBox="0 0 240 240" className="absolute inset-0 h-full w-full" aria-hidden="true">
                <circle
                  cx="120"
                  cy="120"
                  r="108"
                  fill="none"
                  stroke="currentColor"
                  strokeOpacity="0.14"
                  strokeWidth="1"
                  className="text-[#0B5D3E] dark:text-[#E8C66B]"
                />
                {DEGREE_TICKS.map((deg) => {
                  const isMajor = deg % 30 === 0;
                  return (
                    <line
                      key={deg}
                      x1="120"
                      y1={isMajor ? '10' : '13'}
                      x2="120"
                      y2={isMajor ? '19' : '17'}
                      stroke="currentColor"
                      strokeOpacity={isMajor ? '0.48' : '0.2'}
                      strokeWidth={isMajor ? '1.3' : '0.8'}
                      strokeLinecap="round"
                      transform={`rotate(${deg} 120 120)`}
                      className={
                        deg === 0
                          ? 'text-[#0B5D3E] dark:text-[#E8C66B]'
                          : 'text-[#0D1914] dark:text-[#F3F6F4]'
                      }
                    />
                  );
                })}
              </svg>

              <span className="absolute top-6 left-1/2 -translate-x-1/2 text-xs font-bold tracking-wider text-[#0B5D3E] dark:text-[#E8C66B]">
                N
              </span>
              <span className="absolute bottom-6 left-1/2 -translate-x-1/2 text-xs font-semibold tracking-wider text-[#4A6257] dark:text-[#94ADA2]">
                S
              </span>
              <span className="absolute right-6 top-1/2 -translate-y-1/2 text-xs font-semibold tracking-wider text-[#4A6257] dark:text-[#94ADA2]">
                E
              </span>
              <span className="absolute left-6 top-1/2 -translate-y-1/2 text-xs font-semibold tracking-wider text-[#4A6257] dark:text-[#94ADA2]">
                W
              </span>
            </div>

            <div
              className="absolute inset-0 transition-transform duration-150 ease-out"
              style={{transform: `rotate(${kaabaAngleFromDeviceForward}deg)`}}
            >
              <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 h-8 w-8 rounded-full bg-white dark:bg-[#0E1713] border border-[#0B5D3E]/40 dark:border-[#E8C66B]/55 shadow-sm flex items-center justify-center text-[#0B5D3E] dark:text-[#E8C66B]">
                <KaabaIconSvg className="h-4 w-4" />
              </div>

              <svg viewBox="0 0 80 200" className="h-full w-full p-12" aria-hidden="true">
                <path d="M40 16 L46 96 L34 96 Z" className="fill-[#0B5D3E] dark:fill-[#E8C66B]" />
                <path
                  d="M36 104 L44 104 L40 132 Z"
                  className="fill-[#0D1914]/20 dark:fill-white/25"
                />
                <circle
                  cx="40"
                  cy="100"
                  r="6.5"
                  className="fill-white dark:fill-[#0E1713] stroke-[#0B5D3E] dark:stroke-[#E8C66B]"
                  strokeWidth="2.5"
                />
              </svg>
            </div>
          </div>
        </div>

        <div className="relative z-10 w-full max-w-xs rounded-xl bg-[#F3F7F4] dark:bg-[#080C0A] border border-[#CFE0D6] dark:border-[#E8C66B]/18 px-5 py-3.5 text-center space-y-0.5">
          <div
            data-testid="qibla-angle-readout"
            className="text-2xl sm:text-3xl font-bold text-[#0D1914] dark:text-[#F2D584] dark:quran-gold-glow tabular-nums"
          >
            {numFmt(qiblaBearing)}°
          </div>
          <p className="text-xs font-medium text-[#4A6257] dark:text-[#94ADA2]">
            {t.qiblaAngleLabel}
          </p>
        </div>

        <div
          data-testid="qibla-guidance-pill"
          className={`relative z-10 rounded-xl px-5 py-2.5 text-xs sm:text-sm font-semibold tabular-nums transition-colors ${
            guidance.isAligned
              ? 'btn-3d-emerald text-white'
              : 'bg-[#F3F7F4] dark:bg-[#14231C] text-[#0B5D3E] dark:text-[#E8C66B] border border-[#CFE0D6] dark:border-[#E8C66B]/18'
          }`}
        >
          {lang === 'ar' ? guidance.labelAr : guidance.labelEn}
        </div>

        {/* Simple Manual Adjustment + Calibration Tip for All Phones */}
        <div className="relative z-10 w-full max-w-md pt-3 border-t border-[#CFE0D6] dark:border-[#E8C66B]/16 space-y-3">
          <div className="flex items-center justify-between text-xs text-[#4A6257] dark:text-[#94ADA2] tabular-nums">
            <span className="inline-flex items-center gap-1.5 font-medium">
              <MihrabCompassIcon className="h-4 w-4 text-[#0B5D3E] dark:text-[#E8C66B]" strokeWidth={1.6} />
              <span>
                {lang === 'ar'
                  ? 'ضبط اتجاه الشمال يدوياً:'
                  : lang === 'fr'
                    ? 'Ajuster le Nord manuellement :'
                    : 'Manual heading dial:'}
              </span>
            </span>
            <span className="font-bold text-[#0D1914] dark:text-[#F3F6F4]">
              {numFmt(deviceHeading)}°
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            <input
              type="range"
              min={0}
              max={359}
              value={deviceHeading}
              onChange={(e) => setManualHeading(Number(e.target.value))}
              aria-label={t.compassCalibrationHint}
              className="flex-1 accent-[#0B5D3E] dark:accent-[#E8C66B] cursor-pointer"
            />
            {needsIosPermission && (
              <button
                type="button"
                onClick={() => void requestCompassPermission()}
                className="inline-flex items-center gap-1.5 px-3 h-9 rounded-xl btn-3d-emerald text-white text-xs font-semibold shrink-0"
              >
                <MihrabRotateCwIcon className="h-3.5 w-3.5" strokeWidth={1.75} />
                <span>{lang === 'ar' ? 'تفعيل البوصلة' : 'Enable Compass'}</span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-4 gap-2">
            {(
              [
                {deg: 0, label: lang === 'ar' ? 'شمال N' : 'N · 0°'},
                {deg: 90, label: lang === 'ar' ? 'شرق E' : 'E · 90°'},
                {deg: 180, label: lang === 'ar' ? 'جنوب S' : 'S · 180°'},
                {deg: 270, label: lang === 'ar' ? 'غرب W' : 'W · 270°'},
              ] as const
            ).map((btn) => (
              <button
                key={btn.deg}
                type="button"
                onClick={() => {
                  triggerHaptic('light');
                  setManualHeading(btn.deg);
                }}
                className={`h-9 rounded-xl text-xs font-semibold transition-colors ${
                  Math.abs(deviceHeading - btn.deg) <= 5
                    ? 'btn-3d-emerald text-white'
                    : 'surface-3d text-[#4A6257] dark:text-[#94ADA2] hover:text-[#0D1914] dark:hover:text-[#F3F6F4]'
                }`}
              >
                {btn.label}
              </button>
            ))}
          </div>

          <p className="text-xs text-[#4A6257] dark:text-[#94ADA2] leading-relaxed text-center">
            {lang === 'ar'
              ? 'لأدق نتيجة: ضع الهاتف مسطحاً بعيداً عن المعادن والمغناطيس، وحرّكه في الهواء على شكل رقم 8.'
              : lang === 'fr'
                ? 'Pour plus de précision : posez le téléphone à plat loin du métal et tracez un 8 dans l’air.'
                : 'For best accuracy: hold your phone flat away from metal or magnets and trace a figure-8 in the air.'}
          </p>
        </div>
      </section>
    </div>
  );
};
