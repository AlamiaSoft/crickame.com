/**
 * GamePad In-Game Voice Notes & Audio Storage Contracts (P10-11)
 * Enforces 15s duration limits, Cloudflare R2 retention policies, and playback envelopes.
 */

import type { VoiceNoteRecord } from '@crickiq/shared';

export const MAX_VOICE_NOTE_DURATION_MS = 15000; // 15 seconds
export const MAX_VOICE_NOTE_BYTES = 256 * 1024; // 256 KB
export const VOICE_NOTE_RETENTION_DAYS = 7;

export interface VoiceNoteUploadOptions {
  roomId: string;
  matchId?: string;
  senderSeatIndex: number;
  senderPlayerId: string;
  senderDisplayName: string;
  durationMs: number;
  byteLength: number;
  mimeType?: string;
}

export class VoiceNoteService {
  private readonly voiceNotesByRoom = new Map<string, VoiceNoteRecord[]>();

  validateUpload(durationMs: number, byteLength: number): { isValid: boolean; error?: string } {
    if (durationMs <= 0 || durationMs > MAX_VOICE_NOTE_DURATION_MS) {
      return {
        isValid: false,
        error: `Voice note duration must be between 1ms and ${MAX_VOICE_NOTE_DURATION_MS}ms (received ${durationMs}ms).`
      };
    }

    if (byteLength <= 0 || byteLength > MAX_VOICE_NOTE_BYTES) {
      return {
        isValid: false,
        error: `Voice note size exceeds maximum limit of ${MAX_VOICE_NOTE_BYTES / 1024}KB (received ${Math.round(byteLength / 1024)}KB).`
      };
    }

    return { isValid: true };
  }

  createVoiceNote(options: VoiceNoteUploadOptions): VoiceNoteRecord {
    const val = this.validateUpload(options.durationMs, options.byteLength);
    if (!val.isValid) {
      const err = new Error(val.error);
      (err as any).code = 'ERR_INVALID_VOICE_NOTE';
      throw err;
    }

    const now = Date.now();
    const expiresAt = now + VOICE_NOTE_RETENTION_DAYS * 24 * 60 * 60 * 1000;
    const voiceNoteId = `voc_${options.roomId}_seat${options.senderSeatIndex}_${now}`;
    const mediaUrl = `https://assets.gamepad.win/voicenotes/${options.roomId}/${voiceNoteId}.webm`;

    const record: VoiceNoteRecord = {
      id: voiceNoteId,
      roomId: options.roomId,
      matchId: options.matchId,
      senderSeatIndex: options.senderSeatIndex,
      senderPlayerId: options.senderPlayerId,
      senderDisplayName: options.senderDisplayName,
      durationMs: options.durationMs,
      mediaUrl,
      createdAt: now,
      expiresAt
    };

    const list = this.voiceNotesByRoom.get(options.roomId) ?? [];
    list.push(record);
    this.voiceNotesByRoom.set(options.roomId, list);

    return record;
  }

  getVoiceNotes(roomId: string): VoiceNoteRecord[] {
    return this.voiceNotesByRoom.get(roomId) ?? [];
  }
}
