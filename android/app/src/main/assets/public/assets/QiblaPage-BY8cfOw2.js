import { a as __toESM, n as createLucideIcon, r as require_react, t as require_jsx_runtime } from "./jsx-runtime-C_MSr2-h.js";
import { C as saveGpsLocation, Dt as Compass, E as smoothHeadingAngle, Ot as Clock, S as normalizeDegrees, St as LocateFixed, T as saveStoredPrayerMethod, _ as QIBLA_CITIES, b as getRotationGuidance, c as KaabaIconSvg, d as triggerHaptic, g as LOCATION_UPDATED_EVENT, h as fetchOfficialPrayerEntries, kt as CircleAlert, m as computeDailyPrayerSchedule, ot as toArabicDigits, p as PRAYER_METHODS, v as computeQiblaBearing, w as saveSelectedCity, x as loadActiveLocation, y as computeTiltCompensatedHeading, z as subscribeNativeCompass } from "./index-vqvfy9Vq.js";
import { t as ShieldCheck } from "./shield-check-DpL6Rklr.js";
/**
* @license lucide-react v0.546.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var RotateCw = createLucideIcon("rotate-cw", [["path", {
	d: "M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8",
	key: "1p45f6"
}], ["path", {
	d: "M21 3v5h-5",
	key: "1q7to0"
}]]);
// src/components/QiblaPage.tsx
var import_react = /* @__PURE__ */ __toESM(require_react(), 1);
var import_jsx_runtime = require_jsx_runtime();
var DEGREE_TICKS = Array.from({ length: 72 }, (_, idx) => idx * 5);
var QiblaPage = ({ lang, t }) => {
	const [activeLoc, setActiveLoc] = (0, import_react.useState)(() => loadActiveLocation());
	const [officialEntries, setOfficialEntries] = (0, import_react.useState)(null);
	const [deviceHeading, setDeviceHeading] = (0, import_react.useState)(0);
	const [unwrappedDialHeading, setUnwrappedDialHeading] = (0, import_react.useState)(0);
	const [sensorSource, setSensorSource] = (0, import_react.useState)("none");
	const [sensorAccuracy, setSensorAccuracy] = (0, import_react.useState)("medium");
	const [needsIosPermission, setNeedsIosPermission] = (0, import_react.useState)(false);
	const [gpsStatus, setGpsStatus] = (0, import_react.useState)(() => activeLoc.mode === "gps" ? "active" : "idle");
	const unwrappedHeadingRef = (0, import_react.useRef)(null);
	const hasAbsoluteFixRef = (0, import_react.useRef)(false);
	const applyHeadingReading = (0, import_react.useCallback)((rawHeading, source, accuracy = "medium") => {
		const factor = source === "native-hardware" ? .34 : .24;
		const { unwrappedDeg, displayHeadingDeg } = smoothHeadingAngle(unwrappedHeadingRef.current, rawHeading, factor);
		unwrappedHeadingRef.current = unwrappedDeg;
		setUnwrappedDialHeading(unwrappedDeg);
		setDeviceHeading(displayHeadingDeg);
		setSensorSource(source);
		setSensorAccuracy(accuracy);
	}, []);
	const setManualHeading = (0, import_react.useCallback)((deg) => {
		const clean = Math.round(normalizeDegrees(deg)) % 360;
		unwrappedHeadingRef.current = clean;
		setUnwrappedDialHeading(clean);
		setDeviceHeading(clean);
		setSensorSource("manual");
	}, []);
	(0, import_react.useEffect)(() => {
		const syncLoc = () => setActiveLoc(loadActiveLocation());
		window.addEventListener(LOCATION_UPDATED_EVENT, syncLoc);
		return () => window.removeEventListener(LOCATION_UPDATED_EVENT, syncLoc);
	}, []);
	(0, import_react.useEffect)(() => {
		let active = true;
		setOfficialEntries(null);
		fetchOfficialPrayerEntries(/* @__PURE__ */ new Date(), activeLoc.lat, activeLoc.lng, activeLoc.method, activeLoc.ianaTz).then((entries) => {
			if (active && entries) setOfficialEntries(entries);
		});
		return () => {
			active = false;
		};
	}, [
		activeLoc.lat,
		activeLoc.lng,
		activeLoc.method,
		activeLoc.ianaTz
	]);
	const prayerSchedule = (0, import_react.useMemo)(() => computeDailyPrayerSchedule(/* @__PURE__ */ new Date(), activeLoc.lat, activeLoc.lng, activeLoc.tzOffsetHours, {
		method: activeLoc.method,
		officialEntries
	}), [activeLoc, officialEntries]);
	const qiblaBearing = (0, import_react.useMemo)(() => computeQiblaBearing(activeLoc.lat, activeLoc.lng), [activeLoc.lat, activeLoc.lng]);
	const guidance = (0, import_react.useMemo)(() => getRotationGuidance(qiblaBearing, deviceHeading), [qiblaBearing, deviceHeading]);
	const handleSelectCity = (cityId) => {
		setActiveLoc(saveSelectedCity(cityId));
		setGpsStatus("idle");
	};
	const handleSelectMethod = (method) => {
		saveStoredPrayerMethod(method);
		setActiveLoc(loadActiveLocation());
	};
	const handleUseGps = (0, import_react.useCallback)(() => {
		if (typeof navigator === "undefined" || !navigator.geolocation) {
			setGpsStatus("denied");
			return;
		}
		setGpsStatus("loading");
		navigator.geolocation.getCurrentPosition((pos) => {
			setActiveLoc(saveGpsLocation(pos.coords.latitude, pos.coords.longitude));
			setGpsStatus("active");
			triggerHaptic("success");
		}, () => {
			setGpsStatus("denied");
		}, {
			enableHighAccuracy: true,
			timeout: 9e3,
			maximumAge: 6e4
		});
	}, []);
	(0, import_react.useEffect)(() => {
		if (typeof window === "undefined") return;
		let cancelled = false;
		let nativeCleanup = null;
		let absSensorInstance = null;
		if (typeof window.DeviceOrientationEvent?.requestPermission === "function") setNeedsIosPermission(true);
		const getScreenAngle = () => typeof window.screen?.orientation?.angle === "number" ? window.screen.orientation.angle : 0;
		const onAbsoluteOrientation = (ev) => {
			if (cancelled || typeof ev.alpha !== "number" || Number.isNaN(ev.alpha)) return;
			hasAbsoluteFixRef.current = true;
			const heading = computeTiltCompensatedHeading({
				alpha: ev.alpha,
				beta: ev.beta,
				gamma: ev.gamma,
				screenAngle: getScreenAngle()
			});
			applyHeadingReading(heading, "absolute-sensor", "high");
		};
		const onStandardOrientation = (ev) => {
			if (cancelled) return;
			const anyEv = ev;
			if (typeof anyEv.webkitCompassHeading === "number" && !Number.isNaN(anyEv.webkitCompassHeading)) {
				hasAbsoluteFixRef.current = true;
				setNeedsIosPermission(false);
				const acc = typeof anyEv.webkitCompassAccuracy === "number" && anyEv.webkitCompassAccuracy > 25 ? "low" : "high";
				applyHeadingReading(anyEv.webkitCompassHeading + getScreenAngle(), "webkit", acc);
				return;
			}
			if (typeof ev.alpha !== "number" || Number.isNaN(ev.alpha)) return;
			if (ev.absolute === true) {
				hasAbsoluteFixRef.current = true;
				const heading = computeTiltCompensatedHeading({
					alpha: ev.alpha,
					beta: ev.beta,
					gamma: ev.gamma,
					screenAngle: getScreenAngle()
				});
				applyHeadingReading(heading, "absolute-sensor", "high");
				return;
			}
			if (!hasAbsoluteFixRef.current) {
				const heading = computeTiltCompensatedHeading({
					alpha: ev.alpha,
					beta: ev.beta,
					gamma: ev.gamma,
					screenAngle: getScreenAngle()
				});
				applyHeadingReading(heading, "relative-uncalibrated", "uncalibrated");
			}
		};
		const startCompassPipeline = async () => {
			const nativeRes = await subscribeNativeCompass((payload) => {
				if (cancelled) return;
				hasAbsoluteFixRef.current = true;
				applyHeadingReading(payload.heading, "native-hardware", payload.accuracy);
			});
			if (cancelled) {
				nativeRes.cleanup();
				return;
			}
			if (nativeRes.supported) {
				nativeCleanup = nativeRes.cleanup;
				return;
			}
			try {
				const AbsSensorCtor = window.AbsoluteOrientationSensor;
				if (typeof AbsSensorCtor === "function") {
					const sensor = new AbsSensorCtor({
						frequency: 20,
						referenceCoordinateSystem: "device"
					});
					sensor.addEventListener("reading", () => {
						if (cancelled || !sensor.quaternion) return;
						const [qx, qy, qz, qw] = sensor.quaternion;
						const topEast = 2 * (qx * qy - qw * qz);
						const topNorth = 1 - 2 * (qx * qx + qz * qz);
						const pitchUp = Math.abs(2 * (qy * qz + qw * qx));
						let east = topEast;
						let north = topNorth;
						if (pitchUp > .9) {
							east = -2 * (qx * qz + qw * qy);
							north = -2 * (qy * qz - qw * qx);
						}
						if (Math.hypot(east, north) > .001) {
							hasAbsoluteFixRef.current = true;
							const rawDeg = normalizeDegrees(Math.atan2(east, north) * 180 / Math.PI + getScreenAngle());
							applyHeadingReading(rawDeg, "absolute-sensor", "high");
						}
					});
					sensor.start();
					absSensorInstance = sensor;
				}
			} catch {}
			window.addEventListener("deviceorientationabsolute", onAbsoluteOrientation, true);
			window.addEventListener("deviceorientation", onStandardOrientation, true);
		};
		startCompassPipeline();
		return () => {
			cancelled = true;
			nativeCleanup?.();
			try {
				absSensorInstance?.stop?.();
			} catch {}
			window.removeEventListener("deviceorientationabsolute", onAbsoluteOrientation, true);
			window.removeEventListener("deviceorientation", onStandardOrientation, true);
		};
	}, [applyHeadingReading]);
	const requestCompassPermission = async () => {
		const DevOrient = window.DeviceOrientationEvent;
		if (typeof DevOrient?.requestPermission === "function") try {
			if (await DevOrient.requestPermission() === "granted") setNeedsIosPermission(false);
		} catch {}
	};
	const dialRotation = -unwrappedDialHeading;
	const kaabaAngleFromDeviceForward = guidance.delta;
	const numFmt = (n) => lang === "ar" ? toArabicDigits(n) : String(n);
	const isTrueNorthLive = sensorSource === "native-hardware" || sensorSource === "absolute-sensor" || sensorSource === "webkit";
	const statusText = (0, import_react.useMemo)(() => {
		if (sensorSource === "native-hardware" || sensorSource === "absolute-sensor" || sensorSource === "webkit") {
			if (sensorAccuracy === "low" || sensorAccuracy === "uncalibrated") return lang === "ar" ? "حساس البوصلة ضعيف — حرّك الهاتف على شكل ∞ للمعايرة" : lang === "fr" ? "Calibrage faible — bougez le téléphone en ∞" : "Low accuracy — move phone in a figure-8 (∞) to calibrate";
			return lang === "ar" ? "البوصلة الحقيقية تعمل بدقة" : lang === "fr" ? "Boussole calibrée active" : "True-North compass active";
		}
		if (sensorSource === "relative-uncalibrated") return lang === "ar" ? "هذا الهاتف يعطي اتجاهاً نسبياً فقط — وجّه علامة N للشمال أو حرّك الهاتف ∞" : lang === "fr" ? "Capteur relatif détecté — alignez N vers le Nord ou ajustez manuellement" : "Relative sensor only on this device — turn dial to North (N) or calibrate in ∞";
		if (sensorSource === "manual") return lang === "ar" ? "الضبط اليدوي مفعّل — طابق اتجاه الشمال N على الدائرة" : lang === "fr" ? "Réglage manuel — alignez N avec le Nord" : "Manual mode — align N with True North";
		return t.compassCalibrationHint;
	}, [
		lang,
		sensorAccuracy,
		sensorSource,
		t.compassCalibrationHint
	]);
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "mx-auto max-w-3xl px-4 sm:px-6 pt-5 sm:pt-8 pb-8 space-y-4 sm:space-y-5",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "text-center space-y-1",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h1", {
					className: "text-xl sm:text-2xl font-bold tracking-tight text-[#142019] dark:text-[#F1F5F3]",
					children: t.qiblaTitle
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
					className: "text-xs sm:text-sm text-[#5A6B62] dark:text-[#92A59B] tabular-nums",
					children: [
						lang === "ar" ? activeLoc.nameAr : activeLoc.nameEn,
						" ·",
						" ",
						activeLoc.lat.toFixed(2),
						"°, ",
						activeLoc.lng.toFixed(2),
						"°"
					]
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "rounded-2xl surface-3d p-3.5 sm:p-4 space-y-3",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex flex-wrap items-center gap-2.5",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-center gap-2 flex-1 min-w-[165px]",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
								htmlFor: "qibla-city-select",
								className: "text-xs font-semibold text-[#5A6B62] dark:text-[#92A59B] whitespace-nowrap shrink-0",
								children: [t.selectCityLabel, ":"]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("select", {
								id: "qibla-city-select",
								"data-testid": "qibla-city-select",
								value: activeLoc.cityId,
								onChange: (e) => handleSelectCity(e.target.value),
								className: "min-w-0 flex-1 rounded-xl border border-[#E2EAE5] dark:border-[#1E2E26] bg-[#F4F7F5] dark:bg-[#0A110E] px-2.5 h-9 text-xs sm:text-sm font-medium text-[#142019] dark:text-[#F1F5F3] truncate focus:outline-none focus:ring-1 focus:ring-[#27784C] dark:focus:ring-[#52B77F]",
								children: QIBLA_CITIES.map((city) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
									value: city.id,
									children: lang === "ar" ? city.nameAr : city.nameEn
								}, city.id))
							})]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							onClick: handleUseGps,
							"data-testid": "qibla-gps-btn",
							className: `shrink-0 inline-flex items-center gap-1.5 rounded-xl px-3.5 h-9 text-xs font-semibold transition-colors whitespace-nowrap tactile-press ${gpsStatus === "active" ? "btn-3d-emerald text-white" : "led-icon-tile text-[#27784C] dark:text-[#52B77F]"}`,
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(LocateFixed, {
								className: `h-3.5 w-3.5 ${gpsStatus === "loading" ? "animate-spin" : ""}`,
								strokeWidth: 1.8
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: gpsStatus === "loading" ? lang === "ar" ? "جارٍ التحديد..." : "Locating..." : gpsStatus === "active" ? lang === "ar" ? "موقعي مفعّل (GPS)" : "GPS Active" : t.useGpsBtn })]
						})]
					}),
					gpsStatus === "denied" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "text-xs font-medium text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-800/40 rounded-xl px-3 py-2",
						children: lang === "ar" ? "تعذر الوصول للموقع تلقائياً — فعّل خدمة الموقع (GPS) أو اختر مدينتك من القائمة أعلاه." : lang === "fr" ? "Accès GPS refusé — activez la localisation ou sélectionnez votre ville ci-dessus." : "Location access was blocked — enable GPS permissions or select your city above."
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-center gap-2 pt-2 border-t border-[#E2EAE5]/70 dark:border-[#1E2E26]/70",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
							htmlFor: "prayer-method-select",
							className: "text-xs font-semibold text-[#5A6B62] dark:text-[#92A59B] whitespace-nowrap shrink-0",
							children: lang === "ar" ? "طريقة الحساب:" : "Method:"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("select", {
							id: "prayer-method-select",
							"data-testid": "prayer-method-select",
							value: activeLoc.method,
							onChange: (e) => handleSelectMethod(e.target.value),
							className: "min-w-0 flex-1 rounded-xl border border-[#E2EAE5] dark:border-[#1E2E26] bg-[#F4F7F5] dark:bg-[#0A110E] px-2.5 h-9 text-xs font-medium text-[#142019] dark:text-[#F1F5F3] truncate focus:outline-none focus:ring-1 focus:ring-[#27784C] dark:focus:ring-[#52B77F]",
							children: Object.values(PRAYER_METHODS).map((m) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
								value: m.id,
								children: lang === "ar" ? m.nameAr : m.nameEn
							}, m.id))
						})]
					})
				]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
				"aria-label": t.prayerTimesTitle,
				"data-testid": "qibla-prayer-schedule",
				className: "rounded-2xl surface-3d p-4 space-y-3",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex items-center justify-between",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-center gap-2 text-xs sm:text-sm font-semibold text-[#142019] dark:text-[#F1F5F3]",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Clock, {
							className: "h-4 w-4 text-[#27784C] dark:text-[#52B77F]",
							strokeWidth: 1.75
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: t.prayerTimesTitle })]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
						className: "text-xs font-semibold text-[#27784C] dark:text-[#52B77F]",
						children: prayerSchedule.source === "official-api" ? lang === "ar" ? "توقيت رسمي مطابق" : "Official Synced" : lang === "ar" ? "حساب فلكي دقيق" : "Precision Calculation"
					})]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
					className: "grid grid-cols-5 gap-1.5 sm:gap-2.5",
					children: prayerSchedule.entries.map((entry) => {
						const isNext = entry.id === prayerSchedule.nextPrayer.id;
						return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: `rounded-xl p-2 sm:p-3 text-center border transition-colors ${isNext ? "emerald-3d-hero text-white border-transparent" : "bg-[#F4F7F5] dark:bg-[#0A110E] border-[#E2EAE5] dark:border-[#1E2E26] text-[#142019] dark:text-[#F1F5F3]"}`,
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: `text-xs font-medium ${isNext ? "text-white/95" : "text-[#5A6B62] dark:text-[#92A59B]"}`,
								children: lang === "ar" ? entry.nameAr : entry.nameEn
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "text-xs sm:text-sm font-bold tabular-nums mt-0.5",
								children: entry.formatted24
							})]
						}, entry.id);
					})
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
				className: "rounded-2xl surface-3d p-5 sm:p-8 flex flex-col items-center space-y-5",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						"data-testid": "qibla-sensor-status",
						className: `w-full max-w-md rounded-xl px-3.5 py-2.5 text-xs font-medium flex items-center gap-2 border ${isTrueNorthLive && sensorAccuracy !== "low" && sensorAccuracy !== "uncalibrated" ? "border-[#27784C]/25 dark:border-[#52B77F]/30 bg-[#27784C]/6 dark:bg-[#52B77F]/10 text-[#27784C] dark:text-[#52B77F]" : sensorSource === "relative-uncalibrated" || sensorAccuracy === "low" || sensorAccuracy === "uncalibrated" ? "border-amber-300/70 dark:border-amber-700/50 bg-amber-50/90 dark:bg-amber-950/30 text-amber-800 dark:text-amber-300" : "border-[#E2EAE5] dark:border-[#1E2E26] bg-[#F4F7F5] dark:bg-[#0A110E] text-[#5A6B62] dark:text-[#92A59B]"}`,
						children: [isTrueNorthLive ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ShieldCheck, {
							className: "h-4 w-4 shrink-0",
							strokeWidth: 1.8
						}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(CircleAlert, {
							className: "h-4 w-4 shrink-0",
							strokeWidth: 1.8
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
							className: "leading-snug",
							children: statusText
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "flex flex-col items-center",
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: `w-0.5 h-3.5 rounded-full transition-colors ${guidance.isAligned ? "bg-[#27784C] dark:bg-[#52B77F]" : "bg-[#142019]/40 dark:bg-white/40"}`,
							"aria-hidden": "true"
						})
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						"data-testid": "qibla-compass-dial",
						className: "relative h-60 w-60 sm:h-72 sm:w-72 flex items-center justify-center",
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: `relative h-full w-full rounded-full bg-[#F4F7F5] dark:bg-[#0A110E] border transition-colors duration-300 ${guidance.isAligned ? "border-[#27784C] dark:border-[#52B77F] ring-4 ring-[#27784C]/14 dark:ring-[#52B77F]/20" : "border-[#E2EAE5] dark:border-[#1E2E26]"}`,
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "absolute inset-0 transition-transform duration-150 ease-out",
								style: { transform: `rotate(${dialRotation}deg)` },
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("svg", {
										viewBox: "0 0 240 240",
										className: "absolute inset-0 h-full w-full",
										"aria-hidden": "true",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", {
											cx: "120",
											cy: "120",
											r: "108",
											fill: "none",
											stroke: "currentColor",
											strokeOpacity: "0.08",
											strokeWidth: "1",
											className: "text-[#142019] dark:text-white"
										}), DEGREE_TICKS.map((deg) => {
											const isMajor = deg % 30 === 0;
											return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("line", {
												x1: "120",
												y1: isMajor ? "10" : "13",
												x2: "120",
												y2: isMajor ? "19" : "17",
												stroke: "currentColor",
												strokeOpacity: isMajor ? "0.45" : "0.18",
												strokeWidth: isMajor ? "1.3" : "0.8",
												strokeLinecap: "round",
												transform: `rotate(${deg} 120 120)`,
												className: deg === 0 ? "text-[#27784C] dark:text-[#52B77F]" : "text-[#142019] dark:text-[#F1F5F3]"
											}, deg);
										})]
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										className: "absolute top-6 left-1/2 -translate-x-1/2 text-xs font-bold tracking-wider text-[#27784C] dark:text-[#52B77F]",
										children: "N"
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										className: "absolute bottom-6 left-1/2 -translate-x-1/2 text-xs font-semibold tracking-wider text-[#5A6B62] dark:text-[#92A59B]",
										children: "S"
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										className: "absolute right-6 top-1/2 -translate-y-1/2 text-xs font-semibold tracking-wider text-[#5A6B62] dark:text-[#92A59B]",
										children: "E"
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										className: "absolute left-6 top-1/2 -translate-y-1/2 text-xs font-semibold tracking-wider text-[#5A6B62] dark:text-[#92A59B]",
										children: "W"
									})
								]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "absolute inset-0 transition-transform duration-150 ease-out",
								style: { transform: `rotate(${kaabaAngleFromDeviceForward}deg)` },
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "absolute -top-3.5 left-1/2 -translate-x-1/2 h-8 w-8 rounded-full bg-white dark:bg-[#111C17] border border-[#27784C]/40 dark:border-[#52B77F]/45 shadow-sm flex items-center justify-center text-[#27784C] dark:text-[#52B77F]",
									children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(KaabaIconSvg, { className: "h-4 w-4" })
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("svg", {
									viewBox: "0 0 80 200",
									className: "h-full w-full p-12",
									"aria-hidden": "true",
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
											d: "M40 16 L46 96 L34 96 Z",
											className: "fill-[#27784C] dark:fill-[#52B77F]"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
											d: "M36 104 L44 104 L40 132 Z",
											className: "fill-[#142019]/20 dark:fill-white/25"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", {
											cx: "40",
											cy: "100",
											r: "6.5",
											className: "fill-white dark:fill-[#111C17] stroke-[#27784C] dark:stroke-[#52B77F]",
											strokeWidth: "2.5"
										})
									]
								})]
							})]
						})
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "w-full max-w-xs rounded-xl bg-[#F4F7F5] dark:bg-[#0A110E] border border-[#E2EAE5] dark:border-[#1E2E26] px-5 py-3.5 text-center space-y-0.5",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							"data-testid": "qibla-angle-readout",
							className: "text-2xl sm:text-3xl font-bold text-[#142019] dark:text-[#F1F5F3] tabular-nums",
							children: [numFmt(qiblaBearing), "°"]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "text-xs font-medium text-[#5A6B62] dark:text-[#92A59B]",
							children: t.qiblaAngleLabel
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						"data-testid": "qibla-guidance-pill",
						className: `rounded-xl px-5 py-2.5 text-xs sm:text-sm font-semibold tabular-nums transition-colors ${guidance.isAligned ? "bg-[#27784C] dark:bg-[#52B77F] text-white dark:text-[#0A110E]" : "bg-[#F4F7F5] dark:bg-[#15241D] text-[#27784C] dark:text-[#52B77F] border border-[#E2EAE5] dark:border-[#1E2E26]"}`,
						children: lang === "ar" ? guidance.labelAr : guidance.labelEn
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "w-full max-w-md pt-3 border-t border-[#E2EAE5] dark:border-[#1E2E26] space-y-3",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-center justify-between text-xs text-[#5A6B62] dark:text-[#92A59B] tabular-nums",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
									className: "inline-flex items-center gap-1.5 font-medium",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Compass, {
										className: "h-4 w-4 text-[#27784C] dark:text-[#52B77F]",
										strokeWidth: 1.6
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: lang === "ar" ? "ضبط اتجاه الشمال يدوياً:" : lang === "fr" ? "Ajuster le Nord manuellement :" : "Manual heading dial:" })]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
									className: "font-bold text-[#142019] dark:text-[#F1F5F3]",
									children: [numFmt(deviceHeading), "°"]
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex items-center gap-2.5",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
									type: "range",
									min: 0,
									max: 359,
									value: deviceHeading,
									onChange: (e) => setManualHeading(Number(e.target.value)),
									"aria-label": t.compassCalibrationHint,
									className: "flex-1 accent-[#27784C] dark:accent-[#52B77F] cursor-pointer"
								}), needsIosPermission && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
									type: "button",
									onClick: () => void requestCompassPermission(),
									className: "inline-flex items-center gap-1.5 px-3 h-9 rounded-xl btn-3d-emerald text-white text-xs font-semibold shrink-0",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(RotateCw, {
										className: "h-3.5 w-3.5",
										strokeWidth: 1.75
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: lang === "ar" ? "تفعيل البوصلة" : "Enable Compass" })]
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "grid grid-cols-4 gap-2",
								children: [
									{
										deg: 0,
										label: lang === "ar" ? "شمال N" : "N · 0°"
									},
									{
										deg: 90,
										label: lang === "ar" ? "شرق E" : "E · 90°"
									},
									{
										deg: 180,
										label: lang === "ar" ? "جنوب S" : "S · 180°"
									},
									{
										deg: 270,
										label: lang === "ar" ? "غرب W" : "W · 270°"
									}
								].map((btn) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
									type: "button",
									onClick: () => {
										triggerHaptic("light");
										setManualHeading(btn.deg);
									},
									className: `h-9 rounded-xl text-xs font-semibold transition-colors ${Math.abs(deviceHeading - btn.deg) <= 5 ? "btn-3d-emerald text-white" : "surface-3d text-[#5A6B62] dark:text-[#92A59B] hover:text-[#142019] dark:hover:text-[#F1F5F3]"}`,
									children: btn.label
								}, btn.deg))
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "text-xs text-[#5A6B62] dark:text-[#92A59B] leading-relaxed text-center",
								children: lang === "ar" ? "لأدق نتيجة: ضع الهاتف مسطحاً بعيداً عن المعادن والمغناطيس، وحرّكه في الهواء على شكل رقم 8." : lang === "fr" ? "Pour plus de précision : posez le téléphone à plat loin du métal et tracez un 8 dans l’air." : "For best accuracy: hold your phone flat away from metal or magnets and trace a figure-8 in the air."
							})
						]
					})
				]
			})
		]
	});
};
export { QiblaPage };
