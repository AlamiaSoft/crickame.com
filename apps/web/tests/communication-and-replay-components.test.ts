import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  GamepadCommunicationOverlay,
  GamepadReplayViewer
} from '../src/components/shell';

describe('GamePad Communication & Replay UI Components (P10-14, P10-15)', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe('GamepadCommunicationOverlay (P10-14)', () => {
    it('observes room-id attribute', () => {
      expect(GamepadCommunicationOverlay.observedAttributes).toContain('room-id');
    });

    it('instantiates and provides open, close, and toggle lifecycle methods', () => {
      const overlay = new GamepadCommunicationOverlay();
      expect(typeof overlay.open).toBe('function');
      expect(typeof overlay.close).toBe('function');
      expect(typeof overlay.toggle).toBe('function');
      expect(overlay.roomId).toBe('default-room');
    });
  });

  describe('GamepadReplayViewer (P10-15)', () => {
    it('observes match-id and total-sequences attributes', () => {
      expect(GamepadReplayViewer.observedAttributes).toContain('match-id');
      expect(GamepadReplayViewer.observedAttributes).toContain('total-sequences');
    });

    it('supports timeline scrubbing, step-forward, and step-backward', () => {
      const viewer = new GamepadReplayViewer();
      const seekSpy = vi.fn();
      viewer.addEventListener('replay:seek', (e: any) => {
        seekSpy(e.detail.sequence);
      });

      // Default totalSeq is 10
      viewer.seek(3);
      expect(seekSpy).toHaveBeenCalledWith(3);

      viewer.stepForward();
      expect(seekSpy).toHaveBeenCalledWith(4);

      viewer.stepBackward();
      expect(seekSpy).toHaveBeenCalledWith(3);

      // Clamps to min 0
      viewer.seek(-5);
      expect(seekSpy).toHaveBeenCalledWith(0);

      // Clamps to max 10
      viewer.seek(999);
      expect(seekSpy).toHaveBeenCalledWith(10);
    });

    it('plays timeline and steps forward automatically', () => {
      const viewer = new GamepadReplayViewer();
      const seekSpy = vi.fn();
      viewer.addEventListener('replay:seek', (e: any) => {
        seekSpy(e.detail.sequence);
      });

      viewer.seek(0);
      viewer.play();

      // Advance 1s -> should step to 1
      vi.advanceTimersByTime(1000);
      expect(seekSpy).toHaveBeenCalledWith(1);

      // Advance another 1s -> should step to 2
      vi.advanceTimersByTime(1000);
      expect(seekSpy).toHaveBeenCalledWith(2);

      viewer.pause();
      vi.advanceTimersByTime(2000);
      // Shouldn't advance after pausing
      expect(seekSpy).not.toHaveBeenCalledWith(3);
    });
  });
});
