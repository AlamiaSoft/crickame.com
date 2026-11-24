/**
 * Kids Zone Parent Gate & PIN Management
 * Manages parent lock state, PIN verification, custom PIN storage, and reset.
 */

const PIN_STORAGE_KEY = 'gamepad_parent_pin';
export const DEFAULT_PARENT_PIN = '1234';

/**
 * Retrieves the currently active 4-digit Parent PIN (defaults to '1234').
 */
export function getParentPin(): string {
  try {
    if (typeof localStorage !== 'undefined') {
      const stored = localStorage.getItem(PIN_STORAGE_KEY);
      if (stored && /^\d{4}$/.test(stored)) {
        return stored;
      }
    }
  } catch {
    /* Fallback on storage error */
  }
  return DEFAULT_PARENT_PIN;
}

/**
 * Checks whether the parent has set a custom PIN different from default.
 */
export function isCustomPinSet(): boolean {
  try {
    if (typeof localStorage !== 'undefined') {
      const stored = localStorage.getItem(PIN_STORAGE_KEY);
      return Boolean(stored && /^\d{4}$/.test(stored) && stored !== DEFAULT_PARENT_PIN);
    }
  } catch {}
  return false;
}

/**
 * Sets a new 4-digit Parent PIN. Returns true on success, false if format is invalid.
 */
export function setParentPin(newPin: string): boolean {
  if (!/^\d{4}$/.test(newPin)) {
    return false;
  }
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(PIN_STORAGE_KEY, newPin);
      return true;
    }
  } catch {}
  return false;
}

/**
 * Resets the Parent PIN back to the default '1234'.
 */
export function resetParentPin(): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(PIN_STORAGE_KEY);
    }
  } catch {}
}

/**
 * Verifies whether the entered candidate PIN matches the active Parent PIN.
 */
export function verifyParentPin(candidate: string): boolean {
  if (!candidate || typeof candidate !== 'string') return false;
  return candidate.trim() === getParentPin();
}

/**
 * Changes Parent PIN from oldPin to newPin.
 * Verifies that oldPin matches the currently active PIN before allowing the change.
 * Prevents children from changing the Parent PIN without knowing the current PIN.
 */
export function changeParentPin(oldPin: string, newPin: string): { success: boolean; error?: string } {
  if (!verifyParentPin(oldPin)) {
    return { success: false, error: 'Incorrect current PIN' };
  }
  if (!/^\d{4}$/.test(newPin)) {
    return { success: false, error: 'New PIN must be exactly 4 digits' };
  }
  const setOk = setParentPin(newPin);
  return { success: setOk, error: setOk ? undefined : 'Failed to save new PIN' };
}
