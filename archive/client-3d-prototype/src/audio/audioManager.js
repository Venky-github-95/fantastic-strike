/**
 * Lightweight procedural Web Audio synthesizer for FANTASTIC STRIKE.
 * Zero external audio downloads; instant low-latency playback on desktop & mobile.
 */

export class AudioManager {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.volume = 0.65;
    this.sfxVolume = 0.8;
    this.noiseBuffer = null;
  }

  configure({ muted, volume, sfxVolume } = {}) {
    if (typeof muted === 'boolean') this.muted = muted;
    if (typeof volume === 'number') this.volume = Math.max(0, Math.min(1, volume));
    if (typeof sfxVolume === 'number') this.sfxVolume = Math.max(0, Math.min(1, sfxVolume));
  }

  unlock() {
    if (this.muted) return;
    try {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        this.ctx = new AudioCtx();
        this._buildNoiseBuffer();
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
    } catch {
      // Ignore audio errors on restricted devices
    }
  }

  _buildNoiseBuffer() {
    if (!this.ctx) return;
    const len = Math.floor(this.ctx.sampleRate * 0.25);
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;
  }

  _gainValue(multiplier = 1) {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return 0;
    return this.volume * this.sfxVolume * multiplier;
  }

  playLaser(isRemote = false) {
    const gVal = this._gainValue(isRemote ? 0.14 : 0.34);
    if (gVal <= 0.001) return;
    const t = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const filter = this.ctx.createBiquadFilter();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(isRemote ? 820 : 1120, t);
    osc.frequency.exponentialRampToValueAtTime(140, t + 0.13);

    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(isRemote ? 460 : 620, t);
    osc2.frequency.exponentialRampToValueAtTime(90, t + 0.12);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(2800, t);
    filter.frequency.exponentialRampToValueAtTime(380, t + 0.13);

    gain.gain.setValueAtTime(gVal, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.14);

    osc.connect(filter);
    osc2.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);

    osc.start(t);
    osc2.start(t);
    osc.stop(t + 0.15);
    osc2.stop(t + 0.15);
  }

  playHit(headshot = false) {
    const gVal = this._gainValue(headshot ? 0.42 : 0.3);
    if (gVal <= 0.001) return;
    const t = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(headshot ? 1320 : 880, t);
    osc.frequency.exponentialRampToValueAtTime(headshot ? 1980 : 1240, t + 0.07);

    gain.gain.setValueAtTime(gVal, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.11);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.12);
  }

  playDamaged() {
    const gVal = this._gainValue(0.32);
    if (gVal <= 0.001) return;
    const t = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(190, t);
    osc.frequency.exponentialRampToValueAtTime(62, t + 0.18);

    gain.gain.setValueAtTime(gVal, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.2);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.21);
  }

  playElimination() {
    const gVal = this._gainValue(0.38);
    if (gVal <= 0.001) return;
    const t = this.ctx.currentTime;

    // Rising synth confirm
    [523.25, 659.25, 1046.5].forEach((freq, idx) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t + idx * 0.045);
      gain.gain.setValueAtTime(gVal * 0.75, t + idx * 0.045);
      gain.gain.exponentialRampToValueAtTime(0.001, t + idx * 0.045 + 0.18);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t + idx * 0.045);
      osc.stop(t + idx * 0.045 + 0.19);
    });

    if (this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(900, t);
      filter.frequency.exponentialRampToValueAtTime(180, t + 0.22);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(gVal * 0.35, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.23);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);
      src.start(t);
      src.stop(t + 0.24);
    }
  }

  playReload(complete = false) {
    const gVal = this._gainValue(0.24);
    if (gVal <= 0.001) return;
    const t = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';

    if (!complete) {
      osc.frequency.setValueAtTime(420, t);
      osc.frequency.exponentialRampToValueAtTime(180, t + 0.14);
    } else {
      osc.frequency.setValueAtTime(360, t);
      osc.frequency.exponentialRampToValueAtTime(920, t + 0.12);
    }

    gain.gain.setValueAtTime(gVal, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.17);
  }

  playDash() {
    const gVal = this._gainValue(0.24);
    if (gVal <= 0.001) return;
    const t = this.ctx.currentTime;

    if (!this.noiseBuffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 1.4;
    filter.frequency.setValueAtTime(280, t);
    filter.frequency.exponentialRampToValueAtTime(2100, t + 0.18);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(gVal, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    src.start(t);
    src.stop(t + 0.21);
  }

  playClick() {
    this.unlock();
    const gVal = this._gainValue(0.16);
    if (gVal <= 0.001) return;
    const t = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(760, t);
    osc.frequency.exponentialRampToValueAtTime(520, t + 0.045);
    gain.gain.setValueAtTime(gVal, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.055);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.06);
  }

  playCountdown(go = false) {
    const gVal = this._gainValue(0.32);
    if (gVal <= 0.001) return;
    const t = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = go ? 'sawtooth' : 'sine';
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = go ? 2400 : 1800;

    if (go) {
      osc.frequency.setValueAtTime(523.25, t);
      osc.frequency.setValueAtTime(1046.5, t + 0.07);
      gain.gain.setValueAtTime(gVal, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.34);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.35);
    } else {
      osc.frequency.setValueAtTime(440, t);
      gain.gain.setValueAtTime(gVal * 0.8, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.17);
    }
  }

  playMatchEnd(victory = true) {
    const gVal = this._gainValue(0.35);
    if (gVal <= 0.001) return;
    const t = this.ctx.currentTime;

    const notes = victory ? [523.25, 659.25, 783.99, 1046.5] : [392.0, 349.23, 311.13, 261.63];
    notes.forEach((freq, i) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t + i * 0.1);
      gain.gain.setValueAtTime(gVal * 0.75, t + i * 0.1);
      gain.gain.exponentialRampToValueAtTime(0.001, t + i * 0.1 + 0.36);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t + i * 0.1);
      osc.stop(t + i * 0.1 + 0.38);
    });
  }
}
