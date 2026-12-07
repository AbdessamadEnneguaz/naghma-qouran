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

export interface GaplessHandoffCheck {
  currentTimeSec: number;
  durationSec: number;
  playbackSpeed: number;
  hasPreloadedNext: boolean;
  isNextAudioReady: boolean;
  loopAyah: boolean;
  talqeenEnabled: boolean;
  hasHifzLoop: boolean;
}

/**
 * Triggers a seamless handoff slightly before HTMLAudioElement fires `ended`
 * (~110ms) to bridge MP3 trailing encoder silence and mobile WebView decoder spin-up.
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
  if (
    !Number.isFinite(check.durationSec) ||
    !Number.isFinite(check.currentTimeSec) ||
    check.durationSec < 0.7 ||
    check.currentTimeSec <= 0.15
  ) {
    return false;
  }

  const speed = Math.max(0.5, Math.min(2, check.playbackSpeed || 1));
  const leadWindowSec = Math.max(0.08, Math.min(0.18, 0.11 * speed));
  const remaining = check.durationSec - check.currentTimeSec;
  return remaining > 0 && remaining <= leadWindowSec;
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
