/**
 * GamePad Communication and Media Reference Contracts (P3-11)
 * Voice notes, Cloudflare R2 media references, ephemeral chat, and moderation metadata.
 */

export interface VoiceNoteUploadRequestDTO {
  roomId: string;
  matchId: string;
  durationMs: number;
  byteLength: number;
  mimeType: 'audio/webm' | 'audio/ogg';
}

export interface VoiceNoteUploadResponseDTO {
  voiceNoteId: string; // voc_01H...
  uploadUrl: string; // Presigned PUT URL for Cloudflare R2
  r2Key: string;
  expiresInSeconds: number;
}

export interface VoiceNoteDTO {
  id: string;
  roomId: string;
  matchId: string;
  senderPlayerId: string;
  senderDisplayName: string;
  senderSeatIndex: number;
  mediaUrl: string;
  durationMs: number;
  mimeType: 'audio/webm' | 'audio/ogg';
  createdAt: string;
  /** Ephemeral lifecycle: 7 days retention in Cloudflare R2 */
  expiresAt: string;
}

export interface ChatMessageDTO {
  id: string; // msg_01H...
  roomId: string;
  senderPlayerId: string;
  senderDisplayName: string;
  senderSeatIndex: number;
  type: 'text' | 'reaction' | 'system';
  content: string;
  reactionCode?: string;
  createdAt: string;
}
