/**
 * Device detection, orientation helpers, and recommended graphics presets.
 */

export function isTouchDevice() {
  if (typeof window === 'undefined') return false;
  return (
    'ontouchstart' in window ||
    navigator.maxTouchPoints > 0 ||
    window.matchMedia('(pointer: coarse)').matches
  );
}

export function isMobileViewport() {
  if (typeof window === 'undefined') return false;
  return Math.min(window.innerWidth, window.innerHeight) <= 900 && isTouchDevice();
}

export function getDeviceType(controlMode = 'auto') {
  if (controlMode === 'mobile') return 'mobile';
  if (controlMode === 'desktop') return 'desktop';
  return isTouchDevice() ? 'mobile' : 'desktop';
}

export function isPortrait() {
  return window.innerHeight > window.innerWidth;
}

export function getRecommendedGraphics() {
  if (!isTouchDevice()) return 'high';
  const cores = navigator.hardwareConcurrency || 4;
  return cores >= 6 ? 'medium' : 'low';
}
