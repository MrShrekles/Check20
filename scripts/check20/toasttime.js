/* How long a toast stays up.

   Pure. A line of two words and a line of twenty cannot share one timer: the
   short one is read in a glance, the long one is gone before it is half read.
   About 2.5 s, a little more for each word past the first few, never over 8 s. */

export const TOAST_BASE_MS = 2500;
export const TOAST_WORD_MS = 250;
export const TOAST_MAX_MS = 8000;

export function toastMs(text) {
  const words = String(text ?? '').trim().split(/\s+/).filter(Boolean).length;
  return Math.min(TOAST_MAX_MS, TOAST_BASE_MS + TOAST_WORD_MS * words);
}
