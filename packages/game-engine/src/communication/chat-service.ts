/**
 * GamePad In-Game Text Chat Stream & Rate Limiting (P10-10)
 * Provides decoupled communication channels with per-seat burst rate limiting.
 */

import type { ChatMessage } from '@crickiq/shared';

export interface ChatRateLimitConfig {
  maxMessagesPerWindow: number;
  windowMs: number;
}

export class RoomChatService {
  private readonly messagesByRoom = new Map<string, ChatMessage[]>();
  private readonly rateLimitTimestamps = new Map<string, number[]>();
  private readonly rateLimitConfig: ChatRateLimitConfig;

  constructor(config: Partial<ChatRateLimitConfig> = {}) {
    this.rateLimitConfig = {
      maxMessagesPerWindow: config.maxMessagesPerWindow ?? 4,
      windowMs: config.windowMs ?? 5000
    };
  }

  /**
   * Checks whether a seat is currently rate limited.
   */
  isRateLimited(roomId: string, senderSeatIndex: number): boolean {
    const key = `${roomId}_seat_${senderSeatIndex}`;
    const now = Date.now();
    const timestamps = (this.rateLimitTimestamps.get(key) ?? []).filter(
      (ts) => now - ts < this.rateLimitConfig.windowMs
    );

    return timestamps.length >= this.rateLimitConfig.maxMessagesPerWindow;
  }

  /**
   * Posts a chat message to a room with rate limiting and trimming.
   */
  postMessage(message: Omit<ChatMessage, 'id' | 'timestamp'>): ChatMessage {
    const { roomId, senderSeatIndex } = message;

    if (this.isRateLimited(roomId, senderSeatIndex)) {
      const err = new Error('Chat rate limit exceeded. Please wait a few seconds before sending another message.');
      (err as any).code = 'ERR_CHAT_RATE_LIMIT';
      throw err;
    }

    const key = `${roomId}_seat_${senderSeatIndex}`;
    const now = Date.now();
    const timestamps = (this.rateLimitTimestamps.get(key) ?? []).filter(
      (ts) => now - ts < this.rateLimitConfig.windowMs
    );
    timestamps.push(now);
    this.rateLimitTimestamps.set(key, timestamps);

    const fullMessage: ChatMessage = {
      ...message,
      id: `msg_${roomId}_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      timestamp: now
    };

    const roomMessages = this.messagesByRoom.get(roomId) ?? [];
    roomMessages.push(fullMessage);

    // Keep last 100 messages in room memory
    if (roomMessages.length > 100) {
      roomMessages.shift();
    }
    this.messagesByRoom.set(roomId, roomMessages);

    return fullMessage;
  }

  getMessages(roomId: string, limit = 50): ChatMessage[] {
    const roomMessages = this.messagesByRoom.get(roomId) ?? [];
    return roomMessages.slice(-limit);
  }
}
