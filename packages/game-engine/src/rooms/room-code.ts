/**
 * GamePad Room Code & Invitation Manager (P8-03, P8-04)
 * Generates unambiguous human-friendly codes and shareable invitation links.
 */

import type { RoomInvitation } from '@crickiq/shared';

// Base32 character set excluding easily confused characters (0, O, 1, I, L)
const UNAMBIGUOUS_CHARSET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
const ROOM_CODE_LENGTH = 6;
const DEFAULT_ROOM_TTL_MS = 2 * 60 * 60 * 1000; // 2 hours

export class RoomCodeGenerator {
  /**
   * Generates a 6-character unambiguous room code (e.g. "K7M9P2")
   */
  public static generateCode(customRng?: () => number): string {
    const rng = customRng || Math.random;
    let code = '';
    for (let i = 0; i < ROOM_CODE_LENGTH; i++) {
      const idx = Math.floor(rng() * UNAMBIGUOUS_CHARSET.length);
      code += UNAMBIGUOUS_CHARSET[idx];
    }
    return code;
  }

  /**
   * Normalizes human-entered codes: strips spaces/hyphens, capitalizes, converts 0->O, 1/L->I if mistyped
   */
  public static normalizeCode(input: string): string {
    return input
      .trim()
      .toUpperCase()
      .replace(/[\s-]/g, '')
      .replace(/0/g, 'O')
      .replace(/[1L]/g, 'I');
  }

  /**
   * Validates if a code is structurally valid (6 uppercase alphanumeric chars)
   */
  public static isValidCode(code: string): boolean {
    return /^[A-Z0-9]{6}$/.test(code);
  }

  /**
   * Creates a structured invitation record with shareable link and text (P8-04)
   */
  public static createInvitation(
    roomId: string,
    roomCode: string,
    gameId: string,
    gameName: string,
    baseUrl: string = 'https://play.gamepad.win',
    ttlMs: number = DEFAULT_ROOM_TTL_MS
  ): RoomInvitation {
    const cleanBase = baseUrl.replace(/\/$/, '');
    const roomPath = gameId === 'bhaabi' ? '/cards/bhaabi' : '/play';
    const inviteUrl = `${cleanBase}${roomPath}?join=${roomCode}`;
    const shareableText = `Join my GamePad room for ${gameName}! Code: ${roomCode} | ${inviteUrl}`;
    const expiresAt = Date.now() + ttlMs;

    return {
      roomId,
      roomCode,
      gameId,
      gameName,
      inviteUrl,
      shareableText,
      expiresAt
    };
  }
}
