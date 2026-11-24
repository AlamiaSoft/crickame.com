import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  SoundEngine,
  adultSound,
  kidsSound,
  KidsMusicEngine,
  kidsMusic,
  HapticsEngine,
  haptics,
  ParticleEngine,
  particles,
  MascotController,
  CANONICAL_MASCOTS,
} from '../src/juice';

describe('Central Juice Subsystem', () => {
  describe('SoundEngine', () => {
    it('initializes with adult and kids audience profiles', () => {
      const adult = new SoundEngine({ audience: 'adult' });
      const kids = new SoundEngine({ audience: 'kids' });

      expect(adult.getAudience()).toBe('adult');
      expect(kids.getAudience()).toBe('kids');
    });

    it('toggles mute correctly and reports state', () => {
      const engine = new SoundEngine({ audience: 'adult' });
      const initialMuted = engine.isMuted();
      const toggled = engine.toggleMute();

      expect(toggled).toBe(!initialMuted);
      expect(engine.isMuted()).toBe(!initialMuted);

      // Toggle back
      engine.toggleMute();
      expect(engine.isMuted()).toBe(initialMuted);
    });

    it('safely handles audio synthesis methods in headless/node environments without throwing', () => {
      expect(() => adultSound.playStep(0)).not.toThrow();
      expect(() => adultSound.playStep(5)).not.toThrow();
      expect(() => adultSound.playCheckpoint()).not.toThrow();
      expect(() => adultSound.playMatch()).not.toThrow();
      expect(() => adultSound.playMismatch()).not.toThrow();
      expect(() => adultSound.playVictory()).not.toThrow();

      expect(() => kidsSound.playStep(1)).not.toThrow();
      expect(() => kidsSound.playPop()).not.toThrow();
      expect(() => kidsSound.playCheckpoint()).not.toThrow();
      expect(() => kidsSound.playTwinkle()).not.toThrow();
      expect(() => kidsSound.playVictory()).not.toThrow();
    });
  });

  describe('KidsMusicEngine', () => {
    it('initializes and manages music toggle state', () => {
      const music = new KidsMusicEngine();
      expect(typeof music.isMusicEnabled()).toBe('boolean');

      const toggled = music.toggle();
      expect(typeof toggled).toBe('boolean');

      // Stop safely
      expect(() => music.stop()).not.toThrow();
    });
  });

  describe('HapticsEngine', () => {
    it('initializes and handles enable/disable toggling', () => {
      const h = new HapticsEngine();
      expect(h.isEnabled()).toBe(true);

      h.setEnabled(false);
      expect(h.isEnabled()).toBe(false);

      h.setEnabled(true);
      expect(h.isEnabled()).toBe(true);
    });

    it('safely invokes vibration patterns without errors', () => {
      expect(() => haptics.step()).not.toThrow();
      expect(() => haptics.checkpoint()).not.toThrow();
      expect(() => haptics.match()).not.toThrow();
      expect(() => haptics.error()).not.toThrow();
      expect(() => haptics.victory()).not.toThrow();
    });
  });

  describe('ParticleEngine', () => {
    it('safely creates sparks, stars, and confetti in headless or mocked environment', () => {
      const p = new ParticleEngine();
      expect(() => p.createSparks(100, 100, 8)).not.toThrow();
      expect(() => p.createStars(100, 100, 5)).not.toThrow();
      expect(() => p.createConfetti(100, 100, 20)).not.toThrow();
    });
  });

  describe('MascotController', () => {
    it('loads canonical mascot configurations', () => {
      expect(CANONICAL_MASCOTS.leo).toBeDefined();
      expect(CANONICAL_MASCOTS.pip).toBeDefined();
      expect(CANONICAL_MASCOTS.sparky).toBeDefined();
      expect(CANONICAL_MASCOTS.ollie).toBeDefined();

      const controller = new MascotController('pip');
      expect(controller.getMascot().id).toBe('pip');
      expect(controller.getMascot().emoji).toBe('🐥');
    });

    it('supports switching mascots dynamically', () => {
      const controller = new MascotController('leo');
      expect(controller.getMascot().id).toBe('leo');

      controller.setMascot('sparky');
      expect(controller.getMascot().id).toBe('sparky');
      expect(controller.getMascot().emoji).toBe('🤖');
    });

    it('attaches to DOM elements and executes animations safely', () => {
      // Mock basic DOM element
      const mockElement = {
        classList: {
          add: vi.fn(),
          remove: vi.fn(),
          contains: vi.fn().mockReturnValue(false),
        },
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        getBoundingClientRect: vi.fn().mockReturnValue({ left: 10, top: 10, width: 40, height: 40 }),
        parentElement: null,
      } as unknown as HTMLElement;

      const controller = new MascotController('leo');
      controller.attach(mockElement);

      expect(mockElement.classList.add).toHaveBeenCalledWith('mascot-animated', 'mascot-idle');

      // Gestures
      expect(() => controller.wave()).not.toThrow();
      expect(() => controller.hop()).not.toThrow();
      expect(() => controller.think()).not.toThrow();
      expect(() => controller.victory()).not.toThrow();

      // Detach
      controller.detach();
      expect(mockElement.removeEventListener).toHaveBeenCalled();
    });
  });
});
