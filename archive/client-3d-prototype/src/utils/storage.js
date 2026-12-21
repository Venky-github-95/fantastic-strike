/**
 * Safe localStorage wrapper for player settings, name, and reconnect token.
 */

const PREFIX = 'fantastic_strike_';

const DEFAULT_SETTINGS = {
  playerName: 'Striker',
  muted: false,
  masterVolume: 0.7,
  sfxVolume: 0.85,
  graphics: 'medium',
  sensitivity: 1.0,
  cameraMode: 'tps', // 'tps' (over-the-shoulder) or 'fps'
  invertY: false,
  controlMode: 'auto' // 'auto' | 'desktop' | 'mobile'
};

export function loadSettings() {
  try {
    const raw = localStorage.getItem(`${PREFIX}settings`);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw);
    return { ...DEFAULT_SETTINGS, ...parsed };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings) {
  try {
    localStorage.setItem(`${PREFIX}settings`, JSON.stringify({ ...DEFAULT_SETTINGS, ...settings }));
  } catch {
    // Ignore quota/privacy mode errors
  }
}

export function saveReconnectSession(session) {
  try {
    if (!session) {
      sessionStorage.removeItem(`${PREFIX}reconnect`);
      return;
    }
    sessionStorage.setItem(`${PREFIX}reconnect`, JSON.stringify(session));
  } catch {
    // Ignore
  }
}

export function loadReconnectSession() {
  try {
    const raw = sessionStorage.getItem(`${PREFIX}reconnect`);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}
