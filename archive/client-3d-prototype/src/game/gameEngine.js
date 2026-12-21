import * as THREE from 'three';
import {
  GRAPHICS_PRESETS,
  MATCH_CONFIG,
  PLAYER_CONFIG,
  SPAWN_POINTS,
  WEAPON_CONFIG
} from '@shared/constants/gameConstants.js';
import {
  getLookDirection,
  raycastArenaWorld,
  stepPlayerMovement
} from '@shared/physics/arenaMath.js';
import { buildArena } from '../scenes/arenaBuilder.js';
import { createPlayerAvatar } from '../players/avatarBuilder.js';
import { EffectsManager } from '../effects/effectsManager.js';
import { PracticeMode } from './practiceMode.js';
import { createInputState, resetInputActions } from '../controls/inputAbstraction.js';
import { DesktopControls } from '../controls/desktopControls.js';
import { MobileControls } from '../controls/mobileControls.js';
import { getDeviceType } from '../utils/device.js';

/**
 * Shared 3D Game Engine for FANTASTIC STRIKE.
 * Powers BOTH Desktop and Mobile browsers, and BOTH Online Multiplayer and Offline Practice Mode.
 */
export class GameEngine {
  constructor({ canvas, mobileControlsEl, hud, audio, settings, callbacks = {} }) {
    this.canvas = canvas;
    this.hud = hud;
    this.audio = audio;
    this.settings = { ...settings };
    this.callbacks = callbacks;

    this.mode = 'menu'; // 'menu' | 'practice' | 'online'
    this.paused = false;
    this.matchActive = false;
    this.pageHidden = false;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(72, window.innerWidth / window.innerHeight, 0.1, 160);
    this.camera.rotation.order = 'YXZ';

    const preset = GRAPHICS_PRESETS[this.settings.graphics] || GRAPHICS_PRESETS.medium;
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: preset.antialias,
      powerPreference: 'high-performance'
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, preset.pixelRatioCap));
    this.renderer.setSize(window.innerWidth, window.innerHeight);

    this.arena = buildArena(this.scene, { showMotes: preset.showMotes });
    this.effects = new EffectsManager(this.scene, preset.particles);
    this.practice = new PracticeMode(this.scene);

    // Local player state
    this.localPlayer = {
      id: null,
      x: 0,
      z: 18,
      yaw: 0,
      pitch: 0,
      health: MATCH_CONFIG.MAX_HEALTH,
      maxHealth: MATCH_CONFIG.MAX_HEALTH,
      alive: true,
      shielded: false,
      ammo: WEAPON_CONFIG.MAX_AMMO,
      maxAmmo: WEAPON_CONFIG.MAX_AMMO,
      reloading: false,
      reloadEndsAt: 0,
      reloadProgress: 0,
      lastShotAt: 0,
      lastDashAt: 0,
      dashEndsAt: 0,
      score: 0,
      colorHex: '#00f0ff',
      respawnAt: 0,
      seq: 0
    };

    this.localAvatar = createPlayerAvatar({
      name: this.settings.playerName,
      colorHex: '#00f0ff',
      isLocal: true
    });
    this.localAvatar.setVisible(false);
    this.scene.add(this.localAvatar.root);

    // Remote multiplayer players: id -> { avatar, state, targetX, targetZ, targetYaw, targetPitch, speed }
    this.remotes = new Map();
    this.timeRemaining = MATCH_CONFIG.DURATION_SECONDS;

    // Input abstraction shared by desktop & mobile
    this.input = createInputState();
    this.desktopControls = new DesktopControls(this.input, this.canvas, {
      onFirstInteraction: () => this.audio.unlock(),
      onPointerLockChange: (locked) => {
        const useMobile = this.isMobileControlActive();
        this.hud.setPointerHint(this.mode !== 'menu' && !this.paused && !useMobile && !locked);
      }
    });
    this.desktopControls.attach();

    this.mobileControls = new MobileControls(this.input, mobileControlsEl, {
      onFirstInteraction: () => this.audio.unlock()
    });

    this.applySettings(this.settings);

    // Networking send throttle (~25Hz inputs)
    this.inputSendAccumulator = 0;
    this.lastFrameTime = performance.now();
    this.elapsed = 0;
    this.fpsFrames = 0;
    this.fpsTimer = 0;
    this.currentFps = 60;
    this.currentPing = 0;
    this.rafId = null;

    this._onResize = this._onResize.bind(this);
    this._onVisibilityChange = this._onVisibilityChange.bind(this);
    window.addEventListener('resize', this._onResize);
    document.addEventListener('visibilitychange', this._onVisibilityChange);

    this.startLoop();
  }

  isMobileControlActive() {
    return getDeviceType(this.settings.controlMode) === 'mobile';
  }

  applySettings(newSettings) {
    this.settings = { ...this.settings, ...newSettings };
    const preset = GRAPHICS_PRESETS[this.settings.graphics] || GRAPHICS_PRESETS.medium;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, preset.pixelRatioCap));
    if (this.scene.fog) this.scene.fog.density = preset.fogDensity;
    this.arena.setShowMotes(preset.showMotes);
    this.effects.setMaxParticles(preset.particles);

    this.audio.configure({
      muted: this.settings.muted,
      volume: this.settings.masterVolume,
      sfxVolume: this.settings.sfxVolume
    });

    this.desktopControls.configure({
      sensitivity: this.settings.sensitivity,
      invertY: this.settings.invertY
    });
    this.mobileControls.configure({
      sensitivity: this.settings.sensitivity,
      invertY: this.settings.invertY
    });

    this._syncControlVisibility();
    this.localAvatar.setFirstPersonMode(this.settings.cameraMode === 'fps');
  }

  _syncControlVisibility() {
    const activePlay = this.mode !== 'menu' && !this.paused;
    const useMobile = this.isMobileControlActive();
    this.desktopControls.setEnabled(activePlay && !useMobile);
    this.mobileControls.setEnabled(activePlay && useMobile);
    this.hud.setPointerHint(activePlay && !useMobile && !this.desktopControls.isPointerLocked);
  }

  setPing(pingMs) {
    this.currentPing = pingMs;
  }

  enterMenu() {
    this.mode = 'menu';
    this.paused = false;
    this.matchActive = false;
    this.practice.clear();
    this.effects.clear();
    this.clearRemotes();
    this.localAvatar.setVisible(false);
    resetInputActions(this.input);
    this.hud.hide();
    this._syncControlVisibility();
  }

  startPractice() {
    this.mode = 'practice';
    this.paused = false;
    this.matchActive = true;
    this.clearRemotes();
    this.effects.clear();

    const sp = SPAWN_POINTS[5];
    this.localPlayer.x = sp.x;
    this.localPlayer.z = sp.z;
    this.localPlayer.yaw = sp.yaw;
    this.localPlayer.pitch = 0;
    this.localPlayer.health = MATCH_CONFIG.MAX_HEALTH;
    this.localPlayer.alive = true;
    this.localPlayer.shielded = false;
    this.localPlayer.ammo = WEAPON_CONFIG.MAX_AMMO;
    this.localPlayer.reloading = false;
    this.localPlayer.score = 0;
    this.localPlayer.colorHex = '#00f0ff';

    this.localAvatar.setVisible(true);
    this.localAvatar.setFirstPersonMode(this.settings.cameraMode === 'fps');
    this.localAvatar.setShielded(false);

    this.practice.start();
    this.timeRemaining = this.practice.duration;
    this.hud.show('practice');
    this._syncControlVisibility();
    this.audio.unlock();
    this.audio.playCountdown('GO');
  }

  startOnlineArena(localPlayerId, colorHex = '#00f0ff') {
    this.mode = 'online';
    this.paused = false;
    this.matchActive = false; // enabled when MATCH_STARTED arrives
    this.practice.clear();
    this.effects.clear();
    this.clearRemotes();

    this.localPlayer.id = localPlayerId;
    this.localPlayer.colorHex = colorHex;
    this.localPlayer.health = MATCH_CONFIG.MAX_HEALTH;
    this.localPlayer.ammo = WEAPON_CONFIG.MAX_AMMO;
    this.localPlayer.reloading = false;
    this.localPlayer.alive = true;
    this.localPlayer.score = 0;
    this.localPlayer.seq = 0;

    this.localAvatar.setVisible(true);
    this.localAvatar.setFirstPersonMode(this.settings.cameraMode === 'fps');

    this.hud.show('online');
    this._syncControlVisibility();
  }

  setMatchActive(active) {
    this.matchActive = active;
  }

  togglePause() {
    if (this.mode === 'menu') return;
    this.paused = !this.paused;
    if (this.paused) {
      resetInputActions(this.input);
      this.hud.showPause();
      this._syncControlVisibility();
    } else {
      this.hud.hidePause();
      this._syncControlVisibility();
      if (!this.isMobileControlActive()) {
        this.desktopControls.requestPointerLock();
      }
    }
  }

  resume() {
    if (this.paused) this.togglePause();
  }

  toggleCameraMode() {
    const next = this.settings.cameraMode === 'tps' ? 'fps' : 'tps';
    this.settings.cameraMode = next;
    this.localAvatar.setFirstPersonMode(next === 'fps');
    this.callbacks.onCameraModeChange?.(next);
  }

  // ---- Multiplayer Snapshot & Events ----

  applySnapshot(snapshot) {
    if (this.mode !== 'online') return;
    this.timeRemaining = snapshot.timeRemaining ?? this.timeRemaining;
    const seenIds = new Set();

    for (const p of snapshot.players) {
      seenIds.add(p.id);
      if (p.id === this.localPlayer.id) {
        // Gentle reconciliation keeps client responsive while honoring server truth
        const err = Math.hypot(p.x - this.localPlayer.x, p.z - this.localPlayer.z);
        if (err > 2.2 || !p.alive || !this.matchActive) {
          this.localPlayer.x = p.x;
          this.localPlayer.z = p.z;
        } else if (err > 0.15) {
          this.localPlayer.x += (p.x - this.localPlayer.x) * 0.22;
          this.localPlayer.z += (p.z - this.localPlayer.z) * 0.22;
        }
        if (!this.matchActive) {
          this.localPlayer.yaw = p.yaw;
          this.localPlayer.pitch = p.pitch;
        }
        this.localPlayer.health = p.health;
        this.localPlayer.alive = p.alive;
        this.localPlayer.shielded = p.shielded;
        this.localPlayer.ammo = p.ammo;
        this.localPlayer.reloading = p.reloading;
        this.localPlayer.reloadProgress = p.reloadProgress;
        this.localPlayer.score = p.score;
        this.localAvatar.setVisible(p.alive);
        this.localAvatar.setShielded(p.shielded);
        continue;
      }

      let remote = this.remotes.get(p.id);
      if (!remote) {
        const avatar = createPlayerAvatar({
          name: p.name,
          colorHex: p.colorHex,
          isLocal: false
        });
        avatar.root.position.set(p.x, 0, p.z);
        this.scene.add(avatar.root);
        remote = {
          avatar,
          x: p.x,
          z: p.z,
          yaw: p.yaw,
          pitch: p.pitch,
          targetX: p.x,
          targetZ: p.z,
          targetYaw: p.yaw,
          targetPitch: p.pitch,
          alive: p.alive,
          health: p.health,
          colorHex: p.colorHex,
          name: p.name,
          shielded: p.shielded
        };
        this.remotes.set(p.id, remote);
      }

      remote.targetX = p.x;
      remote.targetZ = p.z;
      remote.targetYaw = p.yaw;
      remote.targetPitch = p.pitch;
      remote.alive = p.alive;
      remote.health = p.health;
      remote.shielded = p.shielded;
      remote.avatar.setVisible(p.alive && p.connected);
      remote.avatar.setShielded(p.shielded);
      remote.avatar.setHealth(p.health, p.maxHealth);
    }

    // Remove departed remotes
    for (const [id, remote] of this.remotes.entries()) {
      if (!seenIds.has(id)) {
        this.scene.remove(remote.avatar.root);
        remote.avatar.dispose();
        this.remotes.delete(id);
      }
    }
  }

  handleRemoteShot(data) {
    const isMe = data.shooterId === this.localPlayer.id;
    let origin = data.origin;
    if (!isMe) {
      const rem = this.remotes.get(data.shooterId);
      if (rem && rem.alive) {
        const muzzle = rem.avatar.getMuzzleWorldPosition();
        origin = { x: muzzle.x, y: muzzle.y, z: muzzle.z };
      }
      this.audio.playLaser(true);
    }

    this.effects.spawnLaserBeam(origin, data.end, data.colorHex);
    this.effects.spawnImpact(data.end, data.colorHex, Boolean(data.hitPlayerId), false);
  }

  handlePlayerHit(data) {
    if (data.shooterId === this.localPlayer.id) {
      this.hud.triggerHitmarker(data.headshot);
      this.audio.playHit(data.headshot);
    }
    if (data.targetId === this.localPlayer.id) {
      this.hud.triggerDamageFlash();
      this.audio.playDamaged();
      this.localAvatar.triggerHitFlash();
    } else {
      const rem = this.remotes.get(data.targetId);
      if (rem) rem.avatar.triggerHitFlash();
    }
  }

  handlePlayerEliminated(data) {
    const isKiller = data.shooterId === this.localPlayer.id;
    const isVictim = data.targetId === this.localPlayer.id;

    if (isKiller) this.audio.playElimination();
    if (isVictim) {
      this.localPlayer.respawnAt = performance.now() + data.respawnInSeconds * 1000;
      this.hud.setRespawn(true, data.respawnInSeconds);
      this.effects.spawnImpact(
        { x: this.localPlayer.x, y: 1.1, z: this.localPlayer.z },
        data.targetColor || '#00f0ff',
        true,
        true
      );
    } else {
      const rem = this.remotes.get(data.targetId);
      if (rem) {
        this.effects.spawnImpact(
          { x: rem.x, y: 1.1, z: rem.z },
          data.targetColor || '#c84bff',
          true,
          true
        );
      }
    }

    const hs = data.headshot ? ' <span class="kf-hs">CRIT</span>' : '';
    this.hud.addKillFeed(
      `<span style="color:${data.shooterColor}">${this._esc(data.shooterName)}</span>` +
      ` tagged <span style="color:${data.targetColor}">${this._esc(data.targetName)}</span>${hs}`
    );
  }

  handlePlayerRespawned(data) {
    if (data.playerId === this.localPlayer.id) {
      this.localPlayer.x = data.x;
      this.localPlayer.z = data.z;
      this.localPlayer.yaw = data.yaw;
      this.localPlayer.pitch = 0;
      this.localPlayer.alive = true;
      this.hud.setRespawn(false);
    }
  }

  clearRemotes() {
    for (const remote of this.remotes.values()) {
      this.scene.remove(remote.avatar.root);
      remote.avatar.dispose();
    }
    this.remotes.clear();
  }

  // ---- Main Game Loop ----

  startLoop() {
    this.lastFrameTime = performance.now();
    const loop = (now) => {
      this.rafId = requestAnimationFrame(loop);
      if (this.pageHidden) return;

      const dt = Math.min(0.05, Math.max(0.001, (now - this.lastFrameTime) / 1000));
      this.lastFrameTime = now;
      this.elapsed += dt;

      // FPS counter
      this.fpsFrames += 1;
      this.fpsTimer += dt;
      if (this.fpsTimer >= 0.5) {
        this.currentFps = Math.round(this.fpsFrames / this.fpsTimer);
        this.fpsFrames = 0;
        this.fpsTimer = 0;
        this.hud.updateTelemetry({
          fps: this.currentFps,
          ping: this.mode === 'online' ? this.currentPing : 0
        });
      }

      this.arena.update(dt, this.elapsed);

      if (this.mode === 'menu') {
        this._updateMenuCamera();
      } else {
        this._updateGameplay(dt, now);
      }

      this.effects.update(dt, this.camera);
      this.renderer.render(this.scene, this.camera);
    };
    this.rafId = requestAnimationFrame(loop);
  }

  _updateMenuCamera() {
    const radius = 21.5;
    const angle = this.elapsed * 0.14;
    this.camera.position.set(Math.sin(angle) * radius, 8.8 + Math.sin(this.elapsed * 0.35) * 0.9, Math.cos(angle) * radius);
    this.camera.lookAt(0, 3.0, 0);
  }

  _updateGameplay(dt, now) {
    // Consume one-shot actions
    if (this.input.pauseRequested) {
      this.input.pauseRequested = false;
      this.togglePause();
    }
    if (this.input.cameraToggleRequested) {
      this.input.cameraToggleRequested = false;
      this.toggleCameraMode();
    }

    if (!this.paused) {
      // Aim rotation
      if (this.input.lookDeltaX !== 0 || this.input.lookDeltaY !== 0) {
        this.localPlayer.yaw -= this.input.lookDeltaX;
        this.localPlayer.pitch = Math.max(
          PLAYER_CONFIG.MIN_PITCH,
          Math.min(PLAYER_CONFIG.MAX_PITCH, this.localPlayer.pitch - this.input.lookDeltaY)
        );
        this.input.lookDeltaX = 0;
        this.input.lookDeltaY = 0;
      }

      // Reload & Dash
      if (this.input.reloadRequested) {
        this.input.reloadRequested = false;
        this._triggerReload(now);
      }
      if (this.input.dashRequested) {
        this.input.dashRequested = false;
        this._triggerDash(now);
      }

      // Practice reload completion
      if (this.mode === 'practice' && this.localPlayer.reloading) {
        const remaining = this.localPlayer.reloadEndsAt - now;
        this.localPlayer.reloadProgress = Math.max(0, Math.min(1, 1 - remaining / WEAPON_CONFIG.RELOAD_DURATION_MS));
        if (remaining <= 0) {
          this.localPlayer.reloading = false;
          this.localPlayer.ammo = WEAPON_CONFIG.MAX_AMMO;
          this.audio.playReload(true);
        }
      }

      // Local movement (prediction in online, authoritative in practice)
      let moveSpeedRatio = 0;
      if (this.localPlayer.alive && this.matchActive) {
        const isDashing = this.localPlayer.dashEndsAt > now;
        const speedMult = isDashing
          ? WEAPON_CONFIG.DASH_SPEED_MULTIPLIER
          : this.input.sprint
            ? PLAYER_CONFIG.SPRINT_MULTIPLIER
            : 1.0;

        const moveMag = Math.hypot(this.input.moveX, this.input.moveY);
        moveSpeedRatio = moveMag > 0.05 ? Math.min(1.4, moveMag * speedMult) : 0;

        const next = stepPlayerMovement(
          this.localPlayer.x,
          this.localPlayer.z,
          this.input.moveX,
          this.input.moveY,
          this.localPlayer.yaw,
          PLAYER_CONFIG.MOVE_SPEED * speedMult,
          dt
        );
        this.localPlayer.x = next.x;
        this.localPlayer.z = next.z;
      }

      // Update local avatar transform & animation
      this.localAvatar.root.position.set(this.localPlayer.x, 0, this.localPlayer.z);
      this.localAvatar.root.rotation.y = this.localPlayer.yaw;
      this.localAvatar.setPitch(this.localPlayer.pitch);
      this.localAvatar.updateAnimation(dt, moveSpeedRatio, this.camera);

      // Update camera FIRST so aiming raycast uses exact camera center
      this._updateFollowCamera();

      // Firing
      if (this.input.firing && this.localPlayer.alive && this.matchActive) {
        this._tryShoot(now);
      }

      // Send throttled inputs to server in online mode
      if (this.mode === 'online') {
        this.inputSendAccumulator += dt;
        if (this.inputSendAccumulator >= 0.04) {
          this.inputSendAccumulator = 0;
          this.localPlayer.seq += 1;
          this.callbacks.onSendInput?.({
            moveX: this.input.moveX,
            moveY: this.input.moveY,
            yaw: this.localPlayer.yaw,
            pitch: this.localPlayer.pitch,
            sprint: this.input.sprint,
            seq: this.localPlayer.seq
          });
        }
      }
    }

    // Interpolate remote players smoothly
    for (const remote of this.remotes.values()) {
      const prevX = remote.x;
      const prevZ = remote.z;
      const lerp = Math.min(1, dt * 14);
      remote.x += (remote.targetX - remote.x) * lerp;
      remote.z += (remote.targetZ - remote.z) * lerp;
      // Shortest-angle yaw lerp
      let diffYaw = remote.targetYaw - remote.yaw;
      while (diffYaw > Math.PI) diffYaw -= Math.PI * 2;
      while (diffYaw < -Math.PI) diffYaw += Math.PI * 2;
      remote.yaw += diffYaw * lerp;
      remote.pitch += (remote.targetPitch - remote.pitch) * lerp;

      remote.avatar.root.position.set(remote.x, 0, remote.z);
      remote.avatar.root.rotation.y = remote.yaw;
      remote.avatar.setPitch(remote.pitch);
      const speedRatio = Math.hypot(remote.x - prevX, remote.z - prevZ) / (dt * PLAYER_CONFIG.MOVE_SPEED);
      remote.avatar.updateAnimation(dt, speedRatio, this.camera);
    }

    // Practice targets update
    if (this.mode === 'practice' && this.matchActive && !this.paused) {
      const finished = this.practice.update(dt, this.elapsed, this.camera);
      this.timeRemaining = this.practice.timeRemaining;
      this.localPlayer.score = this.practice.score;
      this.hud.setCombo(this.practice.combo);
      if (finished) {
        this.matchActive = false;
        this.desktopControls.releasePointerLock();
        this.mobileControls.setEnabled(false);
        this.audio.playMatchEnd(true);
        this.hud.showPracticeResults(this.practice.getResults());
      }
    }

    // Respawn countdown readout
    if (this.mode === 'online' && !this.localPlayer.alive) {
      const remSec = Math.max(0, (this.localPlayer.respawnAt - now) / 1000);
      this.hud.setRespawn(true, remSec);
    }

    // Update HUD stats & mini-radar
    this.hud.updateStats({
      health: this.localPlayer.health,
      maxHealth: this.localPlayer.maxHealth,
      ammo: this.localPlayer.ammo,
      maxAmmo: this.localPlayer.maxAmmo,
      reloading: this.localPlayer.reloading,
      reloadProgress: this.localPlayer.reloadProgress,
      score: this.localPlayer.score,
      timeRemaining: this.timeRemaining
    });

    const radarItems =
      this.mode === 'practice'
        ? this.practice.targets
            .filter((t) => t.alive)
            .map((t) => ({ x: t.mesh.position.x, z: t.mesh.position.z, alive: true, colorHex: t.colorHex }))
        : Array.from(this.remotes.values()).map((r) => ({
            x: r.x,
            z: r.z,
            alive: r.alive,
            colorHex: r.colorHex
          }));
    this.hud.updateRadar(this.localPlayer, radarItems);
  }

  _updateFollowCamera() {
    const eyeY = PLAYER_CONFIG.EYE_HEIGHT;
    if (this.settings.cameraMode === 'fps') {
      this.camera.position.set(this.localPlayer.x, eyeY + 0.08, this.localPlayer.z);
      this.camera.rotation.set(this.localPlayer.pitch, this.localPlayer.yaw, 0);
      return;
    }

    // Over-the-shoulder tactical third-person camera with wall collision pullback
    const dir = getLookDirection(this.localPlayer.yaw, this.localPlayer.pitch);
    const rightX = Math.cos(this.localPlayer.yaw);
    const rightZ = -Math.sin(this.localPlayer.yaw);

    const anchor = {
      x: this.localPlayer.x + rightX * 0.58,
      y: eyeY + 0.42,
      z: this.localPlayer.z + rightZ * 0.58
    };
    const desiredBack = 3.9;
    const backDir = { x: -dir.x, y: -dir.y * 0.72 + 0.08, z: -dir.z };
    const len = Math.hypot(backDir.x, backDir.y, backDir.z) || 1;
    backDir.x /= len;
    backDir.y /= len;
    backDir.z /= len;

    const maxSafeDist = raycastArenaWorld(anchor, backDir, desiredBack);
    const dist = Math.max(0.65, maxSafeDist - 0.35);

    this.camera.position.set(
      anchor.x + backDir.x * dist,
      Math.max(0.75, anchor.y + backDir.y * dist),
      anchor.z + backDir.z * dist
    );
    this.camera.rotation.set(this.localPlayer.pitch, this.localPlayer.yaw, 0);
  }

  _triggerReload(now) {
    if (!this.localPlayer.alive || this.localPlayer.reloading) return;
    if (this.localPlayer.ammo >= WEAPON_CONFIG.MAX_AMMO) return;

    if (this.mode === 'online') {
      this.callbacks.onReload?.();
      this.audio.playReload(false);
    } else if (this.mode === 'practice') {
      this.localPlayer.reloading = true;
      this.localPlayer.reloadEndsAt = now + WEAPON_CONFIG.RELOAD_DURATION_MS;
      this.localPlayer.reloadProgress = 0;
      this.audio.playReload(false);
    }
  }

  _triggerDash(now) {
    if (!this.localPlayer.alive || !this.matchActive) return;
    if (now - this.localPlayer.lastDashAt < WEAPON_CONFIG.DASH_COOLDOWN_MS) return;
    this.localPlayer.lastDashAt = now;
    this.localPlayer.dashEndsAt = now + WEAPON_CONFIG.DASH_DURATION_MS;
    this.audio.playDash();
    if (this.mode === 'online') {
      this.callbacks.onDash?.();
    }
  }

  _tryShoot(now) {
    if (this.localPlayer.reloading) return;
    if (now - this.localPlayer.lastShotAt < WEAPON_CONFIG.FIRE_COOLDOWN_MS) return;
    if (this.localPlayer.ammo <= 0) {
      this._triggerReload(now);
      return;
    }

    this.localPlayer.lastShotAt = now;
    this.audio.playLaser(false);

    // Exact aim direction straight through the center crosshair
    const aimDir = new THREE.Vector3();
    this.camera.getWorldDirection(aimDir);
    aimDir.normalize();

    // Compute crosshair aim point
    const camOrigin = {
      x: this.camera.position.x,
      y: this.camera.position.y,
      z: this.camera.position.z
    };
    const camHitDist = raycastArenaWorld(camOrigin, aimDir, WEAPON_CONFIG.RANGE);
    const aimTarget = {
      x: camOrigin.x + aimDir.x * camHitDist,
      y: camOrigin.y + aimDir.y * camHitDist,
      z: camOrigin.z + aimDir.z * camHitDist
    };

    // Shot origin near player eye height (matches server anti-cheat tolerance)
    const shotOrigin = {
      x: this.localPlayer.x,
      y: PLAYER_CONFIG.EYE_HEIGHT,
      z: this.localPlayer.z
    };

    const rawDirX = aimTarget.x - shotOrigin.x;
    const rawDirY = aimTarget.y - shotOrigin.y;
    const rawDirZ = aimTarget.z - shotOrigin.z;
    const rawLen = Math.hypot(rawDirX, rawDirY, rawDirZ) || 1;
    const shotDir = {
      x: rawDirX / rawLen,
      y: rawDirY / rawLen,
      z: rawDirZ / rawLen
    };

    const muzzlePos = this.localAvatar.getMuzzleWorldPosition();

    if (this.mode === 'online') {
      // Optimistic local decrement (server remains authoritative)
      this.localPlayer.ammo = Math.max(0, this.localPlayer.ammo - 1);
      this.callbacks.onShoot?.({
        yaw: this.localPlayer.yaw,
        pitch: this.localPlayer.pitch,
        origin: shotOrigin,
        direction: shotDir
      });
    } else if (this.mode === 'practice') {
      this.localPlayer.ammo = Math.max(0, this.localPlayer.ammo - 1);
      const wallDist = raycastArenaWorld(shotOrigin, shotDir, WEAPON_CONFIG.RANGE);
      const hit = this.practice.checkShot(shotOrigin, shotDir, wallDist);

      const endPoint = hit
        ? hit.position
        : {
            x: shotOrigin.x + shotDir.x * wallDist,
            y: shotOrigin.y + shotDir.y * wallDist,
            z: shotOrigin.z + shotDir.z * wallDist
          };

      this.effects.spawnLaserBeam(muzzlePos, endPoint, this.localPlayer.colorHex);
      if (hit) {
        this.effects.spawnImpact(endPoint, hit.target.colorHex, true, true);
        this.hud.triggerHitmarker(hit.combo >= 3);
        this.audio.playHit(hit.combo >= 3);
        if (hit.combo >= 2) {
          this.hud.addKillFeed(`<span style="color:#00f0ff">+${hit.earned}</span> Target Hit! (x${hit.combo})`);
        }
      } else {
        this.effects.spawnImpact(endPoint, this.localPlayer.colorHex, false, false);
      }

      if (this.localPlayer.ammo <= 0) {
        this._triggerReload(now);
      }
    }
  }

  _onResize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  _onVisibilityChange() {
    this.pageHidden = document.hidden;
    if (!document.hidden) {
      this.lastFrameTime = performance.now();
    }
  }

  _esc(str) {
    return String(str).replace(/[&<>"']/g, (ch) => (
      { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]
    ));
  }

  dispose() {
    if (this.rafId) cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this._onResize);
    document.removeEventListener('visibilitychange', this._onVisibilityChange);
    this.desktopControls.detach();
    this.mobileControls.dispose();
    this.practice.dispose();
    this.effects.dispose();
    this.clearRemotes();
    this.localAvatar.dispose();
    this.arena.dispose();
    this.renderer.dispose();
  }
}
