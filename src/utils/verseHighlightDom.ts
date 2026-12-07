export const VERSE_KEY_ATTR = 'data-verse-key';
export const ACTIVE_VERSE_ATTR = 'data-active-verse';
export const ACTIVE_VERSE_CLASS = 'najm-active-verse';

export const WORD_KEY_ATTR = 'data-word-key';
export const ACTIVE_WORD_ATTR = 'data-active-word';
export const ACTIVE_WORD_CLASS = 'najm-active-word';

/**
 * Returns true only when enough quiet time has elapsed since the user manually
 * scrolled, ensuring auto-scroll never fights manual reading/scrolling.
 */
export function shouldAutoScrollToVerse(
  lastUserScrollMs: number,
  nowMs: number,
  cooldownMs = 4000
): boolean {
  if (!Number.isFinite(lastUserScrollMs) || lastUserScrollMs <= 0) return true;
  if (!Number.isFinite(nowMs)) return true;
  return nowMs - lastUserScrollMs >= cooldownMs;
}

/**
 * Checks whether a highlighted verse/word vertical rect sits comfortably in the
 * readable band (above the bottom AudioPlayerBar and below the sticky Header).
 */
export function isRectComfortablyInView(params: {
  top: number;
  bottom: number;
  viewportHeight: number;
  topMarginPx?: number;
  bottomReservedPx?: number;
}): boolean {
  const {
    top,
    bottom,
    viewportHeight,
    topMarginPx = 88,
    bottomReservedPx = 185,
  } = params;
  if (!Number.isFinite(viewportHeight) || viewportHeight <= 0) return true;
  const maxSafeBottom = Math.max(topMarginPx + 60, viewportHeight - bottomReservedPx);
  return top >= topMarginPx && bottom <= maxSafeBottom;
}

/**
 * Updates `[data-verse-key="surah:ayah"]` directly in the DOM without forcing a
 * full-page React re-render on every playback tick.
 */
export function syncActiveVerseDomHighlight(
  surah: number,
  ayah: number,
  isActive: boolean,
  root?: ParentNode | null
): HTMLElement | null {
  const scope: ParentNode | null =
    root !== undefined ? root : typeof document !== 'undefined' ? document : null;
  if (!scope) return null;

  const targetKey = `${surah}:${ayah}`;
  const existing = scope.querySelectorAll<HTMLElement>(`[${ACTIVE_VERSE_ATTR}="true"]`);
  existing.forEach((el) => {
    if (!isActive || el.getAttribute(VERSE_KEY_ATTR) !== targetKey) {
      el.removeAttribute(ACTIVE_VERSE_ATTR);
      el.classList.remove(ACTIVE_VERSE_CLASS);
    }
  });

  if (!isActive) return null;

  const match = scope.querySelector<HTMLElement>(`[${VERSE_KEY_ATTR}="${targetKey}"]`);
  if (match) {
    match.setAttribute(ACTIVE_VERSE_ATTR, 'true');
    match.classList.add(ACTIVE_VERSE_CLASS);
  }
  return match;
}

/**
 * Updates `[data-word-key="surah:ayah:wordIndex"]` directly in the DOM for live
 * word-by-word voice tracking ("ytla3 lktaba m3ah m3ah") with zero React re-renders.
 */
export function syncActiveWordDomHighlight(
  surah: number,
  ayah: number,
  wordIndex: number | null,
  isActive: boolean,
  root?: ParentNode | null
): HTMLElement | null {
  const scope: ParentNode | null =
    root !== undefined ? root : typeof document !== 'undefined' ? document : null;
  if (!scope) return null;

  const targetWordKey =
    isActive && wordIndex !== null && wordIndex >= 0
      ? `${surah}:${ayah}:${wordIndex}`
      : null;

  const existing = scope.querySelectorAll<HTMLElement>(`[${ACTIVE_WORD_ATTR}="true"]`);
  existing.forEach((el) => {
    if (!targetWordKey || el.getAttribute(WORD_KEY_ATTR) !== targetWordKey) {
      el.removeAttribute(ACTIVE_WORD_ATTR);
      el.classList.remove(ACTIVE_WORD_CLASS);
    }
  });

  if (!targetWordKey) return null;

  const match = scope.querySelector<HTMLElement>(`[${WORD_KEY_ATTR}="${targetWordKey}"]`);
  if (match) {
    match.setAttribute(ACTIVE_WORD_ATTR, 'true');
    match.classList.add(ACTIVE_WORD_CLASS);
  }
  return match;
}
