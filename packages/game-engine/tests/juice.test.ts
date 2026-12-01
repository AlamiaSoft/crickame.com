import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  SoundEngine,
  adultSound,
  kidsSound,
  getMasterVolume,
  setMasterVolume,
  PlatformBgmEngine,
  platformBgm,
  isDedicatedMusicRoute,
  JuiceDirector,
  juice,
  KidsMusicEngine,
  kidsMusic,
  isKidsMusicBoxRoute,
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

      // New SoundEngine v2 layered verb cues
      expect(() => adultSound.playUiTap()).not.toThrow();
      expect(() => adultSound.playUiConfirm()).not.toThrow();
      expect(() => adultSound.playTileSlide()).not.toThrow();
      expect(() => adultSound.playCardFlip()).not.toThrow();
      expect(() => adultSound.playTileMerge(3)).not.toThrow();
      expect(() => adultSound.playCircuitNode(2)).not.toThrow();
      expect(() => adultSound.playFlagToggle()).not.toThrow();
      expect(() => adultSound.playVaultClick()).not.toThrow();
      expect(() => adultSound.playExplosion()).not.toThrow();
      expect(() => adultSound.playDefeat()).not.toThrow();
    });

    it('persists and clamps master volume safely in [0, 1]', () => {
      const prev = getMasterVolume();
      expect(setMasterVolume(1.5)).toBe(1);
      expect(getMasterVolume()).toBe(1);
      expect(setMasterVolume(-0.4)).toBe(0);
      expect(getMasterVolume()).toBe(0);
      expect(setMasterVolume(0.75)).toBe(0.75);
      expect(getMasterVolume()).toBe(0.75);
      setMasterVolume(prev);
    });
  });

  describe('PlatformBgmEngine & JuiceDirector', () => {
    it('manages opt-in BGM toggle and mood switching safely', () => {
      const bgm = new PlatformBgmEngine('puzzle');
      expect(bgm.getMood()).toBe('puzzle');
      bgm.setMood('arcade');
      expect(bgm.getMood()).toBe('arcade');
      const next = bgm.toggle();
      expect(bgm.isEnabled()).toBe(next);
      bgm.setEnabled(false);
      expect(bgm.isEnabled()).toBe(false);
      expect(() => platformBgm.stop()).not.toThrow();
    });

    it('executes JuiceDirector animations safely in headless environments', () => {
      const director = new JuiceDirector();
      expect(() => director.pop(null)).not.toThrow();
      expect(() => director.shake(null, 0.8)).not.toThrow();
      expect(() => director.staggerEnter(null, '.cell')).not.toThrow();
      expect(() => director.callout(100, 100, '+50')).not.toThrow();
      expect(() => juice.celebrate(null, 'adult')).not.toThrow();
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

    it('isolates global BGM and Kids Music Box from Piano and Melody Bubbles routes', () => {
      expect(isDedicatedMusicRoute('/piano')).toBe(true);
      expect(isDedicatedMusicRoute('/bubbles')).toBe(true);
      expect(isDedicatedMusicRoute('/kids/piano')).toBe(true);
      expect(isDedicatedMusicRoute('/kids/bubbles')).toBe(true);
      expect(isDedicatedMusicRoute('/kids')).toBe(true);
      expect(isDedicatedMusicRoute('/learn')).toBe(true);
      expect(isDedicatedMusicRoute('/')).toBe(false);
      expect(isDedicatedMusicRoute('/puzzles/gridlock')).toBe(false);

      expect(isKidsMusicBoxRoute('/kids')).toBe(true);
      expect(isKidsMusicBoxRoute('/learn')).toBe(true);
      expect(isKidsMusicBoxRoute('/piano')).toBe(false);
      expect(isKidsMusicBoxRoute('/bubbles')).toBe(false);
      expect(isKidsMusicBoxRoute('/kids/piano')).toBe(false);
      expect(isKidsMusicBoxRoute('/kids/bubbles')).toBe(false);
      expect(isKidsMusicBoxRoute('/')).toBe(false);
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
