/**
 * Dedicated Mobile Touch Controls (Landscape-optimized, multi-touch pointer events).
 * LEFT SIDE: Virtual movement joystick + sprint toggle.
 * RIGHT SIDE: Touch aim pad + large Fire button + Reload + Neon Dash secondary action.
 */

export class MobileControls {
  constructor(inputState, containerEl, callbacks = {}) {
    this.input = inputState;
    this.container = containerEl;
    this.callbacks = callbacks;
    this.enabled = false;
    this.sensitivity = 1.0;
    this.invertY = false;

    this.joystickPointerId = null;
    this.joystickCenter = { x: 0, y: 0 };
    this.joystickRadius = 56;

    this.lookPointerId = null;
    this.lookLast = { x: 0, y: 0 };
    this.firePointerId = null;

    this.sprintLocked = false;
    this._buildUI();
  }

  configure({ sensitivity, invertY } = {}) {
    if (typeof sensitivity === 'number') this.sensitivity = sensitivity;
    if (typeof invertY === 'boolean') this.invertY = invertY;
  }

  _buildUI() {
    this.container.innerHTML = `
      <div class="mobile-controls" id="mobileControlsLayer">
        <div class="mobile-left-zone">
          <div class="virtual-joystick" id="mobileJoystickZone" aria-label="Movement Joystick">
            <div class="joystick-base">
              <div class="joystick-ring"></div>
              <div class="joystick-thumb" id="mobileJoystickThumb"></div>
            </div>
          </div>
          <button type="button" class="touch-btn touch-sprint" id="mobileSprintBtn" aria-label="Sprint">
            <span>RUN</span>
          </button>
        </div>

        <div class="mobile-look-zone" id="mobileLookZone" aria-label="Aim Area"></div>

        <div class="mobile-right-zone">
          <button type="button" class="touch-btn touch-fire" id="mobileFireBtn" aria-label="Fire Laser">
            <span>FIRE</span>
          </button>
          <button type="button" class="touch-btn touch-reload" id="mobileReloadBtn" aria-label="Reload">
            <span>RLD</span>
          </button>
          <button type="button" class="touch-btn touch-dash" id="mobileDashBtn" aria-label="Dash Boost">
            <span>DASH</span>
          </button>
          <button type="button" class="touch-btn touch-cam" id="mobileCamBtn" aria-label="Toggle Camera">
            <span>CAM</span>
          </button>
        </div>
      </div>
    `;

    this.layer = this.container.querySelector('#mobileControlsLayer');
    this.joystickZone = this.container.querySelector('#mobileJoystickZone');
    this.joystickThumb = this.container.querySelector('#mobileJoystickThumb');
    this.lookZone = this.container.querySelector('#mobileLookZone');
    this.fireBtn = this.container.querySelector('#mobileFireBtn');
    this.reloadBtn = this.container.querySelector('#mobileReloadBtn');
    this.dashBtn = this.container.querySelector('#mobileDashBtn');
    this.sprintBtn = this.container.querySelector('#mobileSprintBtn');
    this.camBtn = this.container.querySelector('#mobileCamBtn');

    this._bindEvents();
  }

  _bindEvents() {
    // Prevent unwanted page scroll & zoom on touch controls
    const prevent = (e) => {
      e.preventDefault();
      e.stopPropagation();
    };

    // Joystick
    this.joystickZone.addEventListener('pointerdown', (e) => {
      prevent(e);
      if (this.joystickPointerId !== null) return;
      this.callbacks.onFirstInteraction?.();
      this.joystickPointerId = e.pointerId;
      this.joystickZone.setPointerCapture?.(e.pointerId);
      const rect = this.joystickZone.getBoundingClientRect();
      this.joystickCenter = {
        x: rect.left + rect.width * 0.5,
        y: rect.top + rect.height * 0.5
      };
      this.joystickRadius = Math.max(40, Math.min(rect.width, rect.height) * 0.4);
      this._updateJoystick(e.clientX, e.clientY);
    });

    this.joystickZone.addEventListener('pointermove', (e) => {
      if (e.pointerId !== this.joystickPointerId) return;
      prevent(e);
      this._updateJoystick(e.clientX, e.clientY);
    });

    const endJoystick = (e) => {
      if (e.pointerId !== this.joystickPointerId) return;
      this.joystickPointerId = null;
      this.input.moveX = 0;
      this.input.moveY = 0;
      this.joystickThumb.style.transform = 'translate(0px, 0px)';
    };
    this.joystickZone.addEventListener('pointerup', endJoystick);
    this.joystickZone.addEventListener('pointercancel', endJoystick);

    // Look Area (right half)
    this.lookZone.addEventListener('pointerdown', (e) => {
      prevent(e);
      if (this.lookPointerId !== null) return;
      this.callbacks.onFirstInteraction?.();
      this.lookPointerId = e.pointerId;
      this.lookLast = { x: e.clientX, y: e.clientY };
      this.lookZone.setPointerCapture?.(e.pointerId);
    });

    this.lookZone.addEventListener('pointermove', (e) => {
      if (e.pointerId !== this.lookPointerId) return;
      prevent(e);
      const dx = e.clientX - this.lookLast.x;
      const dy = e.clientY - this.lookLast.y;
      this.lookLast = { x: e.clientX, y: e.clientY };

      const scale = 0.0054 * this.sensitivity;
      this.input.lookDeltaX += dx * scale;
      this.input.lookDeltaY += dy * scale * (this.invertY ? -1 : 1);
    });

    const endLook = (e) => {
      if (e.pointerId !== this.lookPointerId) return;
      this.lookPointerId = null;
    };
    this.lookZone.addEventListener('pointerup', endLook);
    this.lookZone.addEventListener('pointercancel', endLook);

    // Fire Button (also allows drag-aim slightly while holding fire!)
    this.fireBtn.addEventListener('pointerdown', (e) => {
      prevent(e);
      this.callbacks.onFirstInteraction?.();
      this.firePointerId = e.pointerId;
      this.input.firing = true;
      this.fireBtn.classList.add('active');
      this.fireBtn.setPointerCapture?.(e.pointerId);
      this._fireLast = { x: e.clientX, y: e.clientY };
      if (navigator.vibrate) navigator.vibrate(12);
    });

    this.fireBtn.addEventListener('pointermove', (e) => {
      if (e.pointerId !== this.firePointerId) return;
      prevent(e);
      const dx = e.clientX - this._fireLast.x;
      const dy = e.clientY - this._fireLast.y;
      this._fireLast = { x: e.clientX, y: e.clientY };
      const scale = 0.0046 * this.sensitivity;
      this.input.lookDeltaX += dx * scale;
      this.input.lookDeltaY += dy * scale * (this.invertY ? -1 : 1);
    });

    const endFire = (e) => {
      if (e.pointerId !== this.firePointerId) return;
      this.firePointerId = null;
      this.input.firing = false;
      this.fireBtn.classList.remove('active');
    };
    this.fireBtn.addEventListener('pointerup', endFire);
    this.fireBtn.addEventListener('pointercancel', endFire);

    // Reload Button
    this.reloadBtn.addEventListener('pointerdown', (e) => {
      prevent(e);
      this.callbacks.onFirstInteraction?.();
      this.input.reloadRequested = true;
      this.reloadBtn.classList.add('active');
      setTimeout(() => this.reloadBtn.classList.remove('active'), 160);
    });

    // Dash Button
    this.dashBtn.addEventListener('pointerdown', (e) => {
      prevent(e);
      this.callbacks.onFirstInteraction?.();
      this.input.dashRequested = true;
      this.dashBtn.classList.add('active');
      setTimeout(() => this.dashBtn.classList.remove('active'), 180);
    });

    // Sprint toggle
    this.sprintBtn.addEventListener('pointerdown', (e) => {
      prevent(e);
      this.callbacks.onFirstInteraction?.();
      this.sprintLocked = !this.sprintLocked;
      this.input.sprint = this.sprintLocked;
      this.sprintBtn.classList.toggle('active', this.sprintLocked);
    });

    // Camera toggle
    this.camBtn.addEventListener('pointerdown', (e) => {
      prevent(e);
      this.input.cameraToggleRequested = true;
      this.camBtn.classList.add('active');
      setTimeout(() => this.camBtn.classList.remove('active'), 150);
    });
  }

  _updateJoystick(clientX, clientY) {
    let dx = clientX - this.joystickCenter.x;
    let dy = clientY - this.joystickCenter.y;
    const dist = Math.hypot(dx, dy);
    const maxR = this.joystickRadius;
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }

    this.joystickThumb.style.transform = `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px)`;

    const normX = dx / maxR;
    const normY = -dy / maxR; // screen up -> move forward (+1)
    const deadzone = 0.1;
    this.input.moveX = Math.abs(normX) > deadzone ? normX : 0;
    this.input.moveY = Math.abs(normY) > deadzone ? normY : 0;
  }

  setEnabled(enabled) {
    this.enabled = enabled;
    this.layer.classList.toggle('visible', enabled);
    if (!enabled) {
      this.joystickPointerId = null;
      this.lookPointerId = null;
      this.firePointerId = null;
      this.sprintLocked = false;
      this.input.moveX = 0;
      this.input.moveY = 0;
      this.input.firing = false;
      this.input.sprint = false;
      this.joystickThumb.style.transform = 'translate(0px, 0px)';
      this.fireBtn.classList.remove('active');
      this.sprintBtn.classList.remove('active');
    }
  }

  dispose() {
    this.container.innerHTML = '';
  }
}
