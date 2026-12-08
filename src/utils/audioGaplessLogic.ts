export type DeckIndex = 0 | 1 | 2;

export function computeRingIndices(activeIdx: DeckIndex): {
  active: DeckIndex;
  next1: DeckIndex;
  next2: DeckIndex;
} {
  const next1 = ((activeIdx + 1) % 3) as DeckIndex;
  const next2 = ((activeIdx + 2) % 3) as DeckIndex;
  return {active: activeIdx, next1, next2};
}

export function makeAyahTrackKey(
  reciterId: string,
  mode: 'ayah' | 'surah',
  surah: number,
  ayah: number
): string {
  return mode === 'surah' ? `${reciterId}:S:${surah}` : `${reciterId}:${surah}:${ayah}`;
}

/**
 * Computes the safe acoustic start offset (seconds) to skip dead MP3 header silence
 * while preserving a natural 65ms vocal attack lead-in.
 */
export function computeAcousticTrimmedSeekStartSec(speechStartMs?: number | null): number {
  if (
    speechStartMs === null ||
    speechStartMs === undefined ||
    !Number.isFinite(speechStartMs) ||
    speechStartMs < 95 ||
    speechStartMs > 2200
  ) {
    return 0;
  }
  return Math.max(0, Number(((speechStartMs - 65) / 1000).toFixed(3)));
}

/**
 * Computes the effective vocal end time (seconds) inside an Ayah file,
 * keeping a 95ms natural room-reverb tail after the reciter's final consonant
 * while trimming any excess dead trailing MP3 silence.
 */
export function computeEffectiveVocalEndSec(
  durationSec: number,
  speechEndMs?: number | null
): number {
  if (!Number.isFinite(durationSec) || durationSec <= 0) return 0;
  if (
    speechEndMs === null ||
    speechEndMs === undefined ||
    !Number.isFinite(speechEndMs) ||
    speechEndMs <= 0
  ) {
    return durationSec;
  }
  // Sanity guard: only trim if vocal speech spans at least 52% of file duration
  const minValidSpeechEndMs = Math.max(450, durationSec * 520);
  if (speechEndMs < minValidSpeechEndMs) {
    return durationSec;
  }
  return Math.min(durationSec, Math.max(0.45, Number(((speechEndMs + 95) / 1000).toFixed(3))));
}

export interface GaplessHandoffCheck {
  currentTimeSec: number;
  durationSec: number;
  effectiveDurationSec?: number;
  playbackSpeed: number;
  hasPreloadedNext: boolean;
  isNextAudioReady: boolean;
  loopAyah: boolean;
  talqeenEnabled: boolean;
  hasHifzLoop: boolean;
  isVoiceStillSustained?: boolean;
}

/**
 * Triggers a seamless handoff just as the reciter completes their final syllable reverb tail,
 * bypassing trailing MP3 dead air while strictly waiting if the reciter is still sustaining a Madd.
 */
export function shouldPreTriggerGaplessHandoff(check: GaplessHandoffCheck): boolean {
  if (
    check.loopAyah ||
    check.talqeenEnabled ||
    check.hasHifzLoop ||
    !check.hasPreloadedNext ||
    !check.isNextAudioReady
  ) {
    return false;
  }
  if (check.isVoiceStillSustained) {
    return false;
  }
  const targetEndSec =
    check.effectiveDurationSec !== undefined &&
    Number.isFinite(check.effectiveDurationSec) &&
    check.effectiveDurationSec > 0.45
      ? Math.min(check.durationSec, check.effectiveDurationSec)
      : check.durationSec;

  if (
    !Number.isFinite(targetEndSec) ||
    !Number.isFinite(check.currentTimeSec) ||
    targetEndSec < 0.7 ||
    check.currentTimeSec <= 0.15
  ) {
    return false;
  }

  const speed = Math.max(0.5, Math.min(2, check.playbackSpeed || 1));
  const leadWindowSec = Math.max(0.08, Math.min(0.16, 0.105 * speed));
  const remaining = targetEndSec - check.currentTimeSec;
  return remaining <= leadWindowSec && remaining >= -0.35;
}

/**
 * Evicts oldest entries from a Map in insertion order so RAM blob cache stays bounded.
 */
export function trimLruCache<V>(
  cache: Map<string, V>,
  maxSize: number,
  onEvict?: (value: V, key: string) => void
): void {
  const safeMax = Math.max(1, maxSize);
  while (cache.size > safeMax) {
    const first = cache.entries().next();
    if (first.done) break;
    const [key, val] = first.value;
    cache.delete(key);
    onEvict?.(val, key);
  }
}
