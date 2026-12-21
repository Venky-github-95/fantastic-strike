/**
 * Future Camera / AR Mode Readiness Interface (Phase 3 Stub)
 *
 * IMPORTANT:
 * - Normal 3D laser-tag gameplay NEVER requires camera access.
 * - Camera footage is NEVER uploaded to the server.
 * - No real-world human recognition is performed in Phase 1.
 * - Web camera access (getUserMedia) requires HTTPS or localhost.
 * - True world-anchored AR tracking requires native ARCore/ARKit (via Capacitor).
 */

export class ARReadinessAdapter {
  constructor() {
    this.supported = typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia;
    this.gyroSupported = typeof window !== 'undefined' && 'DeviceOrientationEvent' in window;
    this.active = false;
  }

  getCapabilities() {
    return {
      cameraApiAvailable: this.supported,
      gyroscopeAvailable: this.gyroSupported,
      secureContext: typeof window !== 'undefined' ? window.isSecureContext : false,
      mode: '3d_arena_only_phase_1'
    };
  }

  async requestPreview() {
    throw new Error('AR camera mode is scheduled for a future update. Normal 3D arena mode is active.');
  }

  stop() {
    this.active = false;
  }
}
