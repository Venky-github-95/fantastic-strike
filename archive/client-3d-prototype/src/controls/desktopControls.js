/**
 * Desktop Input Controller
 * - W/A/S/D or Arrow keys: movement
 * - Shift: sprint
 * - Mouse (Pointer Lock, with drag fallback): aim
 * - Left Click: shoot
 * - R: reload
 * - Space / E: neon dash
 * - V: toggle Third-Person / First-Person camera
 * - ESC: pause
 */

export class DesktopControls {
  constructor(inputState, canvas, callbacks = {}) {
    this.input = inputState;
    this.canvas = canvas;
    this.callbacks = callbacks;
    this.enabled = false;
    this.sensitivity = 1.0;
    this.invertY = false;

    this.keys = new Set();
    this.isPointerLocked = false;
    this.isDragging = false;
    this.lastPointerX = 0;
    this.lastPointerY = 0;

    this._onKeyDown = this._onKeyDown.bind(this);
    this._onKeyUp = this._onKeyUp.bind(this);
    this._onMouseMove = this._onMouseMove.bind(this);
    this._onMouseDown = this._onMouseDown.bind(this);
    this._onMouseUp = this._onMouseUp.bind(this);
    this._onPointerLockChange = this._onPointerLockChange.bind(this);
    this._onBlur = this._onBlur.bind(this);
    this._onContextMenu = (e) => { if (this.enabled) e.preventDefault(); };
  }

  configure({ sensitivity, invertY } = {}) {
    if (typeof sensitivity === 'number') this.sensitivity = sensitivity;
    if (typeof invertY === 'boolean') this.invertY = invertY;
  }

  attach() {
    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
    window.addEventListener('mousemove', this._onMouseMove);
    window.addEventListener('mouseup', this._onMouseUp);
    window.addEventListener('blur', this._onBlur);
    document.addEventListener('pointerlockchange', this._onPointerLockChange);
    this.canvas.addEventListener('mousedown', this._onMouseDown);
    this.canvas.addEventListener('contextmenu', this._onContextMenu);
  }

  detach() {
    window.removeEventListener('keydown', this._onKeyDown);
    window.removeEventListener('keyup', this._onKeyUp);
    window.removeEventListener('mousemove', this._onMouseMove);
    window.removeEventListener('mouseup', this._onMouseUp);
    window.removeEventListener('blur', this._onBlur);
    document.removeEventListener('pointerlockchange', this._onPointerLockChange);
    this.canvas.removeEventListener('mousedown', this._onMouseDown);
    this.canvas.removeEventListener('contextmenu', this._onContextMenu);
    this.releasePointerLock();
  }

  setEnabled(enabled) {
    this.enabled = enabled;
    if (!enabled) {
      this.keys.clear();
      this.input.moveX = 0;
      this.input.moveY = 0;
      this.input.firing = false;
      this.input.sprint = false;
      this.isDragging = false;
      this.releasePointerLock();
    }
  }

  requestPointerLock() {
    if (!this.enabled) return;
    if (document.pointerLockElement === this.canvas) return;
    try {
      const promise = this.canvas.requestPointerLock?.();
      if (promise && typeof promise.catch === 'function') {
        promise.catch(() => {});
      }
    } catch {
      // Fallback drag aim handles browsers where pointer lock is blocked
    }
  }

  releasePointerLock() {
    try {
      if (document.pointerLockElement === this.canvas) {
        document.exitPointerLock?.();
      }
    } catch {
      // Ignore
    }
  }

  _onPointerLockChange() {
    this.isPointerLocked = document.pointerLockElement === this.canvas;
    this.callbacks.onPointerLockChange?.(this.isPointerLocked);
  }

  _onBlur() {
    this.keys.clear();
    this.input.moveX = 0;
    this.input.moveY = 0;
    this.input.firing = false;
    this.input.sprint = false;
    this.isDragging = false;
  }

  _syncMovement() {
    let x = 0;
    let y = 0;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) x -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) x += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) y += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) y -= 1;

    const len = Math.hypot(x, y);
    if (len > 1) {
      x /= len;
      y /= len;
    }
    this.input.moveX = x;
    this.input.moveY = y;
    this.input.sprint = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
  }

  _onKeyDown(e) {
    if (!this.enabled) return;
    // Ignore when typing in input fields
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;

    if (e.code === 'Escape') {
      e.preventDefault();
      this.input.pauseRequested = true;
      return;
    }

    if (e.code === 'KeyR') {
      e.preventDefault();
      this.input.reloadRequested = true;
      return;
    }

    if (e.code === 'Space' || e.code === 'KeyE') {
      e.preventDefault();
      this.input.dashRequested = true;
      return;
    }

    if (e.code === 'KeyV') {
      e.preventDefault();
      this.input.cameraToggleRequested = true;
      return;
    }

    if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ShiftLeft', 'ShiftRight'].includes(e.code)) {
      this.keys.add(e.code);
      this._syncMovement();
    }
  }

  _onKeyUp(e) {
    this.keys.delete(e.code);
    this._syncMovement();
  }

  _onMouseDown(e) {
    if (!this.enabled) return;
    if (e.button === 0) {
      this.callbacks.onFirstInteraction?.();
      this.input.firing = true;
      if (!this.isPointerLocked) {
        this.requestPointerLock();
        this.isDragging = true;
        this.lastPointerX = e.clientX;
        this.lastPointerY = e.clientY;
      }
    } else if (e.button === 2) {
      this.isDragging = true;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
    }
  }

  _onMouseUp(e) {
    if (e.button === 0) {
      this.input.firing = false;
      this.isDragging = false;
    } else if (e.button === 2) {
      this.isDragging = false;
    }
  }

  _onMouseMove(e) {
    if (!this.enabled) return;
    let dx = 0;
    let dy = 0;

    if (this.isPointerLocked) {
      dx = e.movementX || 0;
      dy = e.movementY || 0;
    } else if (this.isDragging) {
      dx = e.clientX - this.lastPointerX;
      dy = e.clientY - this.lastPointerY;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
    } else {
      return;
    }

    const scale = 0.0024 * this.sensitivity;
    this.input.lookDeltaX += dx * scale;
    this.input.lookDeltaY += dy * scale * (this.invertY ? -1 : 1);
  }
}
