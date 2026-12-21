/**
 * Unified Input Abstraction for Desktop & Mobile controls.
 * Both desktopControls and mobileControls mutate the same InputState object.
 */

export function createInputState() {
  return {
    moveX: 0,       // -1 (left) to +1 (right)
    moveY: 0,       // -1 (back) to +1 (forward)
    lookDeltaX: 0,  // consumed per frame
    lookDeltaY: 0,  // consumed per frame
    firing: false,
    sprint: false,
    reloadRequested: false,
    dashRequested: false,
    pauseRequested: false,
    cameraToggleRequested: false
  };
}

export function resetInputActions(input) {
  input.moveX = 0;
  input.moveY = 0;
  input.lookDeltaX = 0;
  input.lookDeltaY = 0;
  input.firing = false;
  input.sprint = false;
  input.reloadRequested = false;
  input.dashRequested = false;
  input.pauseRequested = false;
  input.cameraToggleRequested = false;
}
