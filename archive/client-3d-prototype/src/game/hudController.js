/**
 * In-Game HUD Controller
 * Renders crosshair, hitmarker, damage flash, health, ammo, reload ring,
 * timer, score, mini-radar, kill feed, countdown, FPS/ping, pause & results.
 */

import { ARENA_CONFIG } from '@shared/constants/gameConstants.js';

export class HudController {
  constructor(containerEl, callbacks = {}) {
    this.container = containerEl;
    this.callbacks = callbacks;
    this.hitmarkerTimer = null;
    this.damageTimer = null;
    this._build();
  }

  _build() {
    this.container.innerHTML = `
      <div class="hud hidden" id="gameHud">
        <!-- Damage screen edge flash -->
        <div class="damage-flash" id="hudDamageFlash"></div>

        <!-- Center Crosshair -->
        <div class="crosshair" id="hudCrosshair">
          <span class="ch-line ch-top"></span>
          <span class="ch-line ch-bottom"></span>
          <span class="ch-line ch-left"></span>
          <span class="ch-line ch-right"></span>
          <span class="ch-dot"></span>
          <div class="hitmarker" id="hudHitmarker"></div>
          <div class="reload-ring hidden" id="hudReloadRing">
            <span id="hudReloadText">RELOADING</span>
          </div>
        </div>

        <!-- Top Bar -->
        <div class="hud-top">
          <div class="hud-card hud-radar-card">
            <canvas id="hudRadar" width="96" height="96"></canvas>
          </div>

          <div class="hud-center-top">
            <div class="hud-timer" id="hudTimer">03:00</div>
            <div class="hud-mode-tag" id="hudModeTag">ARENA</div>
          </div>

          <div class="hud-top-right">
            <div class="hud-score-box">
              <span class="hud-label">SCORE</span>
              <span class="hud-value" id="hudScore">0</span>
            </div>
            <button type="button" class="hud-icon-btn" id="hudPauseBtn" aria-label="Pause Game">
              <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor">
                <rect x="6" y="4" width="4" height="16" rx="1"></rect>
                <rect x="14" y="4" width="4" height="16" rx="1"></rect>
              </svg>
            </button>
          </div>
        </div>

        <!-- Subtle telemetry pill -->
        <div class="hud-telemetry" id="hudTelemetry">
          <span id="hudFps">60 FPS</span>
          <span id="hudPing">-- ms</span>
        </div>

        <!-- Kill Feed / Events -->
        <div class="kill-feed" id="hudKillFeed"></div>

        <!-- Pointer Lock Hint (Desktop) -->
        <div class="pointer-hint hidden" id="hudPointerHint">
          Click arena to lock aim &bull; WASD Move &bull; R Reload &bull; Space Dash &bull; V Cam &bull; ESC Pause
        </div>

        <!-- Countdown Overlay -->
        <div class="hud-countdown hidden" id="hudCountdown">3</div>

        <!-- Respawn Banner -->
        <div class="hud-respawn hidden" id="hudRespawn">
          <div class="respawn-title">TAGGED OUT</div>
          <div class="respawn-sub">Respawning in <span id="hudRespawnSec">3</span>s...</div>
        </div>

        <!-- Practice Combo Pill -->
        <div class="hud-combo hidden" id="hudCombo">x1 COMBO</div>

        <!-- Bottom Status (Health + Ammo) -->
        <div class="hud-bottom">
          <div class="hud-bar-card hud-health-card">
            <div class="hud-bar-header">
              <span class="hud-label">SHIELD</span>
              <span class="hud-num" id="hudHealthVal">100</span>
            </div>
            <div class="hud-bar-track">
              <div class="hud-bar-fill health" id="hudHealthBar" style="width: 100%"></div>
            </div>
          </div>

          <div class="hud-bar-card hud-ammo-card">
            <div class="hud-bar-header">
              <span class="hud-label">LASER CELL</span>
              <span class="hud-num" id="hudAmmoVal">12 / 12</span>
            </div>
            <div class="hud-ammo-pips" id="hudAmmoPips"></div>
          </div>
        </div>
      </div>

      <!-- Pause Overlay -->
      <div class="overlay-modal hidden" id="pauseModal">
        <div class="modal-panel compact-panel">
          <h2 class="modal-title neon-cyan">PAUSED</h2>
          <div class="modal-actions">
            <button type="button" class="btn btn-primary" id="btnResume">RESUME</button>
            <button type="button" class="btn btn-secondary" id="btnToggleCam">SWITCH CAMERA (V)</button>
            <button type="button" class="btn btn-secondary hidden" id="btnRestartPractice">RESTART PRACTICE</button>
            <button type="button" class="btn btn-danger" id="btnQuitMatch">EXIT TO MENU</button>
          </div>
        </div>
      </div>

      <!-- Match Results Overlay -->
      <div class="overlay-modal hidden" id="resultsModal">
        <div class="modal-panel results-panel">
          <div class="results-badge" id="resultsBadge">VICTORY</div>
          <h2 class="modal-title" id="resultsTitle">MATCH COMPLETE</h2>
          <p class="modal-subtitle" id="resultsSubtitle"></p>
          <div class="results-table-wrap" id="resultsTableWrap"></div>
          <div class="modal-actions row-actions">
            <button type="button" class="btn btn-primary" id="btnResultsPrimary">PLAY AGAIN</button>
            <button type="button" class="btn btn-secondary" id="btnResultsExit">MAIN MENU</button>
          </div>
        </div>
      </div>
    `;

    this.root = this.container.querySelector('#gameHud');
    this.damageFlash = this.container.querySelector('#hudDamageFlash');
    this.hitmarker = this.container.querySelector('#hudHitmarker');
    this.reloadRing = this.container.querySelector('#hudReloadRing');
    this.reloadText = this.container.querySelector('#hudReloadText');
    this.timerEl = this.container.querySelector('#hudTimer');
    this.modeTag = this.container.querySelector('#hudModeTag');
    this.scoreEl = this.container.querySelector('#hudScore');
    this.fpsEl = this.container.querySelector('#hudFps');
    this.pingEl = this.container.querySelector('#hudPing');
    this.killFeed = this.container.querySelector('#hudKillFeed');
    this.pointerHint = this.container.querySelector('#hudPointerHint');
    this.countdownEl = this.container.querySelector('#hudCountdown');
    this.respawnEl = this.container.querySelector('#hudRespawn');
    this.respawnSecEl = this.container.querySelector('#hudRespawnSec');
    this.comboEl = this.container.querySelector('#hudCombo');
    this.healthVal = this.container.querySelector('#hudHealthVal');
    this.healthBar = this.container.querySelector('#hudHealthBar');
    this.ammoVal = this.container.querySelector('#hudAmmoVal');
    this.ammoPips = this.container.querySelector('#hudAmmoPips');
    this.radarCanvas = this.container.querySelector('#hudRadar');
    this.radarCtx = this.radarCanvas.getContext('2d');

    this.pauseModal = this.container.querySelector('#pauseModal');
    this.btnRestartPractice = this.container.querySelector('#btnRestartPractice');
    this.resultsModal = this.container.querySelector('#resultsModal');
    this.resultsBadge = this.container.querySelector('#resultsBadge');
    this.resultsTitle = this.container.querySelector('#resultsTitle');
    this.resultsSubtitle = this.container.querySelector('#resultsSubtitle');
    this.resultsTableWrap = this.container.querySelector('#resultsTableWrap');
    this.btnResultsPrimary = this.container.querySelector('#btnResultsPrimary');

    this.container.querySelector('#hudPauseBtn').addEventListener('click', () => {
      this.callbacks.onPauseToggle?.();
    });
    this.container.querySelector('#btnResume').addEventListener('click', () => {
      this.callbacks.onResume?.();
    });
    this.container.querySelector('#btnToggleCam').addEventListener('click', () => {
      this.callbacks.onToggleCamera?.();
    });
    this.btnRestartPractice.addEventListener('click', () => {
      this.callbacks.onRestartPractice?.();
    });
    this.container.querySelector('#btnQuitMatch').addEventListener('click', () => {
      this.callbacks.onQuit?.();
    });
    this.btnResultsPrimary.addEventListener('click', () => {
      this.callbacks.onResultsPrimary?.();
    });
    this.container.querySelector('#btnResultsExit').addEventListener('click', () => {
      this.callbacks.onQuit?.();
    });
  }

  show(mode = 'online') {
    this.root.classList.remove('hidden');
    this.modeTag.textContent = mode === 'practice' ? 'PRACTICE' : 'ONLINE ARENA';
    this.btnRestartPractice.classList.toggle('hidden', mode !== 'practice');
    this.killFeed.innerHTML = '';
    this.hidePause();
    this.hideResults();
    this.setCountdown(0);
    this.setRespawn(false);
    this.setCombo(0);
  }

  hide() {
    this.root.classList.add('hidden');
    this.hidePause();
    this.hideResults();
    this.setPointerHint(false);
  }

  showPause() {
    this.pauseModal.classList.remove('hidden');
  }

  hidePause() {
    this.pauseModal.classList.add('hidden');
  }

  setPointerHint(visible) {
    this.pointerHint.classList.toggle('hidden', !visible);
  }

  updateStats({ health = 100, maxHealth = 100, ammo = 12, maxAmmo = 12, reloading = false, reloadProgress = 0, score = 0, timeRemaining = 180 }) {
    const hpPct = Math.max(0, Math.min(100, (health / maxHealth) * 100));
    this.healthVal.textContent = Math.ceil(health);
    this.healthBar.style.width = `${hpPct}%`;
    this.healthBar.classList.toggle('low', hpPct <= 30);

    this.ammoVal.textContent = reloading ? 'RLD' : `${ammo} / ${maxAmmo}`;
    if (this.ammoPips.children.length !== maxAmmo) {
      this.ammoPips.innerHTML = '';
      for (let i = 0; i < maxAmmo; i++) {
        const pip = document.createElement('span');
        pip.className = 'ammo-pip';
        this.ammoPips.appendChild(pip);
      }
    }
    Array.from(this.ammoPips.children).forEach((pip, idx) => {
      pip.classList.toggle('filled', idx < ammo && !reloading);
    });

    this.reloadRing.classList.toggle('hidden', !reloading);
    if (reloading) {
      this.reloadText.textContent = `RELOAD ${Math.round(reloadProgress * 100)}%`;
    }

    this.scoreEl.textContent = String(score);
    const total = Math.max(0, Math.ceil(timeRemaining));
    const m = String(Math.floor(total / 60)).padStart(2, '0');
    const s = String(total % 60).padStart(2, '0');
    this.timerEl.textContent = `${m}:${s}`;
    this.timerEl.classList.toggle('urgent', total <= 15 && total > 0);
  }

  updateTelemetry({ fps, ping }) {
    if (typeof fps === 'number') this.fpsEl.textContent = `${fps} FPS`;
    if (typeof ping === 'number') this.pingEl.textContent = ping > 0 ? `${ping} ms` : 'OFFLINE';
  }

  setCountdown(seconds) {
    if (seconds > 0) {
      this.countdownEl.classList.remove('hidden');
      this.countdownEl.textContent = String(seconds);
    } else if (seconds === 'GO') {
      this.countdownEl.classList.remove('hidden');
      this.countdownEl.textContent = 'GO!';
      setTimeout(() => this.countdownEl.classList.add('hidden'), 650);
    } else {
      this.countdownEl.classList.add('hidden');
    }
  }

  setRespawn(active, seconds = 3) {
    this.respawnEl.classList.toggle('hidden', !active);
    if (active) this.respawnSecEl.textContent = String(Math.ceil(seconds));
  }

  setCombo(combo) {
    if (combo >= 2) {
      this.comboEl.classList.remove('hidden');
      this.comboEl.textContent = `x${combo} COMBO`;
    } else {
      this.comboEl.classList.add('hidden');
    }
  }

  triggerHitmarker(headshot = false) {
    this.hitmarker.classList.remove('active', 'headshot');
    // Force reflow for crisp re-trigger
    void this.hitmarker.offsetWidth;
    this.hitmarker.classList.add('active');
    if (headshot) this.hitmarker.classList.add('headshot');
    clearTimeout(this.hitmarkerTimer);
    this.hitmarkerTimer = setTimeout(() => {
      this.hitmarker.classList.remove('active', 'headshot');
    }, 150);
  }

  triggerDamageFlash() {
    this.damageFlash.classList.add('active');
    clearTimeout(this.damageTimer);
    this.damageTimer = setTimeout(() => {
      this.damageFlash.classList.remove('active');
    }, 200);
  }

  addKillFeed(htmlMessage) {
    const item = document.createElement('div');
    item.className = 'kill-feed-item';
    item.innerHTML = htmlMessage;
    this.killFeed.prepend(item);
    while (this.killFeed.children.length > 4) {
      this.killFeed.lastElementChild.remove();
    }
    setTimeout(() => item.remove(), 4500);
  }

  updateRadar(localPlayer, otherEntities = []) {
    const ctx = this.radarCtx;
    const size = this.radarCanvas.width;
    const half = size * 0.5;
    const scale = (size * 0.44) / ARENA_CONFIG.HALF_WIDTH;

    ctx.clearRect(0, 0, size, size);

    // Background circle
    ctx.fillStyle = 'rgba(5, 12, 30, 0.78)';
    ctx.beginPath();
    ctx.arc(half, half, half - 2, 0, Math.PI * 2);
    ctx.fill();

    // Grid ring
    ctx.strokeStyle = 'rgba(0, 240, 255, 0.22)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(half, half, half * 0.5, 0, Math.PI * 2);
    ctx.stroke();

    // Center core dot
    ctx.fillStyle = 'rgba(184, 77, 255, 0.6)';
    ctx.fillRect(half - 3, half - 3, 6, 6);

    // Other players / targets
    for (const ent of otherEntities) {
      if (!ent.alive) continue;
      const dx = (ent.x - localPlayer.x) * scale;
      const dz = (ent.z - localPlayer.z) * scale;
      // Rotate into local player forward orientation
      const cos = Math.cos(localPlayer.yaw);
      const sin = Math.sin(localPlayer.yaw);
      const rx = dx * cos - dz * sin;
      const ry = dx * sin + dz * cos;
      const dist = Math.hypot(rx, ry);
      const maxR = half - 7;
      const clampedX = dist > maxR ? (rx / dist) * maxR : rx;
      const clampedY = dist > maxR ? (ry / dist) * maxR : ry;

      ctx.fillStyle = ent.colorHex || '#ff4d94';
      ctx.beginPath();
      ctx.arc(half + clampedX, half + clampedY, 3.6, 0, Math.PI * 2);
      ctx.fill();
    }

    // Local player arrow at center
    ctx.fillStyle = '#00f0ff';
    ctx.beginPath();
    ctx.moveTo(half, half - 6);
    ctx.lineTo(half - 4, half + 4);
    ctx.lineTo(half + 4, half + 4);
    ctx.closePath();
    ctx.fill();
  }

  showOnlineResults(results, localPlayerId, isHost) {
    const isWinner = results.winnerId === localPlayerId;
    const isDraw = results.isDraw;

    this.resultsBadge.textContent = isDraw ? 'DRAW' : isWinner ? 'VICTORY' : 'DEFEAT';
    this.resultsBadge.className = `results-badge ${isDraw ? 'draw' : isWinner ? 'victory' : 'defeat'}`;
    this.resultsTitle.textContent = isDraw ? 'DEAD HEAT!' : isWinner ? 'ARENA CHAMPION' : `${results.winnerName} WINS`;
    this.resultsSubtitle.textContent = `Duration: ${results.durationSeconds}s • ${results.reason === 'score_limit' ? 'Score limit reached' : 'Time expired'}`;

    const rows = results.rankings
      .map(
        (r) => `
        <tr class="${r.id === localPlayerId ? 'is-me' : ''}">
          <td>#${r.rank}</td>
          <td><span class="dot" style="background:${r.colorHex}"></span>${this._escape(r.name)}</td>
          <td>${r.score}</td>
          <td>${r.eliminations}/${r.deaths}</td>
          <td>${r.accuracy}%</td>
        </tr>`
      )
      .join('');

    this.resultsTableWrap.innerHTML = `
      <table class="results-table">
        <thead>
          <tr><th>#</th><th>PLAYER</th><th>PTS</th><th>K/D</th><th>ACC</th></tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
    `;

    this.btnResultsPrimary.textContent = isHost ? 'REMATCH' : 'BACK TO LOBBY';
    this.resultsModal.classList.remove('hidden');
  }

  showPracticeResults(results) {
    this.resultsBadge.textContent = 'COMPLETE';
    this.resultsBadge.className = 'results-badge victory';
    this.resultsTitle.textContent = `${results.score.toLocaleString()} PTS`;
    this.resultsSubtitle.textContent = 'Offline Training Session Finished';
    this.resultsTableWrap.innerHTML = `
      <div class="practice-stats-grid">
        <div class="stat-tile"><span>HITS</span><strong>${results.hits}</strong></div>
        <div class="stat-tile"><span>SHOTS</span><strong>${results.shots}</strong></div>
        <div class="stat-tile"><span>ACCURACY</span><strong>${results.accuracy}%</strong></div>
        <div class="stat-tile"><span>BEST COMBO</span><strong>x${results.bestCombo}</strong></div>
      </div>
    `;
    this.btnResultsPrimary.textContent = 'RETRY PRACTICE';
    this.resultsModal.classList.remove('hidden');
  }

  hideResults() {
    this.resultsModal.classList.add('hidden');
  }

  _escape(str) {
    return String(str).replace(/[&<>"']/g, (ch) => (
      { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]
    ));
  }
}
