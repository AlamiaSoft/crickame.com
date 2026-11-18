/**
 * GamePad Capability Declaration and Compatibility Validation (P5-03)
 */

import type { GameCapability } from '@crickiq/shared';

export interface EnvironmentCapabilities {
  supportsWebSocket: boolean;
  supportsDOM: boolean;
  supportsWebGL: boolean;
  supportsAudioContext: boolean;
  supportsMediaRecorder: boolean;
}

export class CapabilityValidator {
  /**
   * Verifies whether an environment supports all capabilities declared by a game manifest.
   */
  static validate(
    declaredCapabilities: GameCapability[],
    env: EnvironmentCapabilities
  ): { compatible: boolean; missing: string[] } {
    const missing: string[] = [];

    for (const cap of declaredCapabilities) {
      if ((cap === 'multiplayer_realtime' || cap === 'multiplayer_turn_based') && !env.supportsWebSocket) {
        missing.push(`${cap} requires WebSocket support`);
      }
      if (cap === 'dom_render' && !env.supportsDOM) {
        missing.push(`${cap} requires DOM environment`);
      }
      if (cap === 'canvas_render' && !env.supportsWebGL) {
        missing.push(`${cap} requires WebGL/Canvas support`);
      }
      if (cap === 'audio_narration' && !env.supportsAudioContext) {
        missing.push(`${cap} requires AudioContext support`);
      }
      if (cap === 'voice_notes' && !env.supportsMediaRecorder) {
        missing.push(`${cap} requires MediaRecorder support`);
      }
    }

    return {
      compatible: missing.length === 0,
      missing,
    };
  }
}
