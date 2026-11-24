import { describe, it, expect, beforeEach } from 'vitest';
import {
  getParentPin,
  isCustomPinSet,
  setParentPin,
  resetParentPin,
  verifyParentPin,
  changeParentPin,
  DEFAULT_PARENT_PIN
} from '../src/learning/parent-gate';

// Polyfill localStorage for Node test runner
const storageMap = new Map<string, string>();
const localStorageMock = {
  getItem: (k: string) => storageMap.get(k) ?? null,
  setItem: (k: string, v: string) => { storageMap.set(k, String(v)); },
  removeItem: (k: string) => { storageMap.delete(k); },
  clear: () => { storageMap.clear(); }
};
(globalThis as unknown as { localStorage: typeof localStorageMock }).localStorage = localStorageMock;

describe('Kids Zone Parent Gate Module', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('returns default PIN 1234 when no custom PIN is stored', () => {
    expect(getParentPin()).toBe('1234');
    expect(isCustomPinSet()).toBe(false);
  });

  it('verifies default PIN 1234 successfully', () => {
    expect(verifyParentPin('1234')).toBe(true);
    expect(verifyParentPin('0000')).toBe(false);
    expect(verifyParentPin('123')).toBe(false);
    expect(verifyParentPin('12345')).toBe(false);
  });

  it('allows parent to set a valid 4-digit custom PIN', () => {
    const success = setParentPin('9876');
    expect(success).toBe(true);
    expect(getParentPin()).toBe('9876');
    expect(isCustomPinSet()).toBe(true);
    expect(verifyParentPin('9876')).toBe(true);
    expect(verifyParentPin('1234')).toBe(false);
  });

  it('rejects invalid PIN formats (non-digits or incorrect length)', () => {
    expect(setParentPin('abcd')).toBe(false);
    expect(setParentPin('123')).toBe(false);
    expect(setParentPin('12345')).toBe(false);
    expect(setParentPin('')).toBe(false);
    expect(getParentPin()).toBe(DEFAULT_PARENT_PIN);
  });

  it('resets custom PIN back to default 1234', () => {
    setParentPin('5555');
    expect(getParentPin()).toBe('5555');
    expect(isCustomPinSet()).toBe(true);

    resetParentPin();
    expect(getParentPin()).toBe('1234');
    expect(isCustomPinSet()).toBe(false);
    expect(verifyParentPin('1234')).toBe(true);
  });

  it('requires correct old PIN before allowing PIN change', () => {
    // Attempt change with wrong old PIN
    const failRes = changeParentPin('9999', '4321');
    expect(failRes.success).toBe(false);
    expect(failRes.error).toBe('Incorrect current PIN');
    expect(getParentPin()).toBe('1234');

    // Attempt change with correct old PIN
    const okRes = changeParentPin('1234', '4321');
    expect(okRes.success).toBe(true);
    expect(getParentPin()).toBe('4321');

    // Subsequent change requires the new active PIN
    const secondFail = changeParentPin('1234', '7777');
    expect(secondFail.success).toBe(false);
    expect(getParentPin()).toBe('4321');

    const secondOk = changeParentPin('4321', '7777');
    expect(secondOk.success).toBe(true);
    expect(getParentPin()).toBe('7777');
  });
});
