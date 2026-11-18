import { describe, it, expect, beforeEach } from 'vitest';
import { RoomChatService } from '../src/communication/chat-service';
import {
  VoiceNoteService,
  MAX_VOICE_NOTE_DURATION_MS,
  MAX_VOICE_NOTE_BYTES,
  VOICE_NOTE_RETENTION_DAYS
} from '../src/communication/voice-notes';
import { WebRTCSignalingCoordinator } from '../src/communication/webrtc-signaling';
import { ModerationService } from '../src/communication/moderation';

describe('Match Communication, Signaling & Moderation Safety (P10-10, P10-11, P10-12, P10-13)', () => {
  describe('RoomChatService (P10-10)', () => {
    let chatService: RoomChatService;

    beforeEach(() => {
      chatService = new RoomChatService({ maxMessagesPerWindow: 3, windowMs: 1000 });
    });

    it('posts chat message and retrieves history', () => {
      const msg = chatService.postMessage({
        roomId: 'room-1',
        senderSeatIndex: 0,
        senderPlayerId: 'player-1',
        senderDisplayName: 'Alice',
        text: 'Good game everyone!'
      });

      expect(msg.id).toBeDefined();
      expect(msg.timestamp).toBeGreaterThan(0);
      expect(msg.text).toBe('Good game everyone!');

      const messages = chatService.getMessages('room-1');
      expect(messages).toHaveLength(1);
      expect(messages[0]?.id).toBe(msg.id);
    });

    it('enforces rate limiting when exceeding max burst messages', () => {
      for (let i = 0; i < 3; i++) {
        chatService.postMessage({
          roomId: 'room-1',
          senderSeatIndex: 0,
          senderPlayerId: 'player-1',
          senderDisplayName: 'Alice',
          text: `Message ${i + 1}`
        });
      }

      // 4th message from same seat within 1000ms window should trigger rate limit
      expect(() => {
        chatService.postMessage({
          roomId: 'room-1',
          senderSeatIndex: 0,
          senderPlayerId: 'player-1',
          senderDisplayName: 'Alice',
          text: 'Spamming message'
        });
      }).toThrowError(/rate limit exceeded/i);

      // Different seat should not be affected
      expect(() => {
        chatService.postMessage({
          roomId: 'room-1',
          senderSeatIndex: 1,
          senderPlayerId: 'player-2',
          senderDisplayName: 'Bob',
          text: 'Hello!'
        });
      }).not.toThrow();
    });
  });

  describe('VoiceNoteService (P10-11)', () => {
    let voiceService: VoiceNoteService;

    beforeEach(() => {
      voiceService = new VoiceNoteService();
    });

    it('creates voice note with 7-day retention and generated media URL', () => {
      const before = Date.now();
      const note = voiceService.createVoiceNote({
        roomId: 'room-audio-1',
        senderSeatIndex: 2,
        senderPlayerId: 'player-3',
        senderDisplayName: 'Charlie',
        durationMs: 5000,
        byteLength: 64 * 1024
      });

      expect(note.id).toContain('voc_room-audio-1_seat2');
      expect(note.durationMs).toBe(5000);
      expect(note.mediaUrl).toContain('https://assets.gamepad.win/voicenotes/room-audio-1/');
      expect(note.expiresAt).toBeGreaterThanOrEqual(
        before + VOICE_NOTE_RETENTION_DAYS * 24 * 60 * 60 * 1000 - 1000
      );

      const notes = voiceService.getVoiceNotes('room-audio-1');
      expect(notes).toHaveLength(1);
      expect(notes[0]?.id).toBe(note.id);
    });

    it('rejects voice notes exceeding 15 seconds', () => {
      expect(() => {
        voiceService.createVoiceNote({
          roomId: 'room-audio-1',
          senderSeatIndex: 0,
          senderPlayerId: 'player-1',
          senderDisplayName: 'Alice',
          durationMs: MAX_VOICE_NOTE_DURATION_MS + 100,
          byteLength: 50 * 1024
        });
      }).toThrowError(/duration must be between 1ms and 15000ms/i);
    });

    it('rejects voice notes exceeding 256KB', () => {
      expect(() => {
        voiceService.createVoiceNote({
          roomId: 'room-audio-1',
          senderSeatIndex: 0,
          senderPlayerId: 'player-1',
          senderDisplayName: 'Alice',
          durationMs: 4000,
          byteLength: MAX_VOICE_NOTE_BYTES + 1024
        });
      }).toThrowError(/size exceeds maximum limit/i);
    });
  });

  describe('WebRTCSignalingCoordinator (P10-12)', () => {
    let coordinator: WebRTCSignalingCoordinator;

    beforeEach(() => {
      coordinator = new WebRTCSignalingCoordinator();
    });

    it('manages peer joins, leaves, and speaking indicators', () => {
      const p0 = coordinator.joinRoomAudio('room-live', 0, 'player-0');
      const p1 = coordinator.joinRoomAudio('room-live', 1, 'player-1');

      expect(coordinator.getPeers('room-live')).toHaveLength(2);
      expect(p0.isAudioConnected).toBe(true);
      expect(p0.isSpeaking).toBe(false);

      // Speaking indicators
      coordinator.setSpeakingState('room-live', 0, true);
      expect(coordinator.getPeers('room-live').find((p) => p.seatIndex === 0)?.isSpeaking).toBe(true);

      // Mute should turn off speaking
      coordinator.setMuteState('room-live', 0, true);
      expect(coordinator.getPeers('room-live').find((p) => p.seatIndex === 0)?.isSpeaking).toBe(false);
      expect(coordinator.getPeers('room-live').find((p) => p.seatIndex === 0)?.isMuted).toBe(true);

      // Leaving audio
      coordinator.leaveRoomAudio('room-live', 1);
      expect(coordinator.getPeers('room-live')).toHaveLength(1);
    });

    it('validates signaling route between connected seats', () => {
      coordinator.joinRoomAudio('room-live', 0, 'player-0');
      coordinator.joinRoomAudio('room-live', 1, 'player-1');

      const validRoute = coordinator.validateSignalingRoute('room-live', 0, 1);
      expect(validRoute.isValid).toBe(true);

      // Invalid route when target seat is not connected
      const invalidTarget = coordinator.validateSignalingRoute('room-live', 0, 3);
      expect(invalidTarget.isValid).toBe(false);
      expect(invalidTarget.error).toContain('Target seat 3 is not in room audio');

      // Invalid room
      const invalidRoom = coordinator.validateSignalingRoute('non-existent', 0, 1);
      expect(invalidRoom.isValid).toBe(false);
    });
  });

  describe('ModerationService (P10-13)', () => {
    let modService: ModerationService;

    beforeEach(() => {
      modService = new ModerationService();
    });

    it('masks profanity keywords with asterisks', () => {
      const clean = modService.filterText('Well played, that was an amazing turn!');
      expect(clean.hadProfanity).toBe(false);
      expect(clean.filteredText).toBe('Well played, that was an amazing turn!');

      const offensive = modService.filterText('You are an idiot and a cheat!');
      expect(offensive.hadProfanity).toBe(true);
      expect(offensive.filteredText).toBe('You are an *** and a ***!');
    });

    it('tracks seat mutes and player blocks', () => {
      expect(modService.isSeatMuted('player-1', 2)).toBe(false);
      modService.muteSeat('player-1', 2);
      expect(modService.isSeatMuted('player-1', 2)).toBe(true);

      modService.unmuteSeat('player-1', 2);
      expect(modService.isSeatMuted('player-1', 2)).toBe(false);

      expect(modService.isPlayerBlocked('player-1', 'bad-actor')).toBe(false);
      modService.blockPlayer('player-1', 'bad-actor');
      expect(modService.isPlayerBlocked('player-1', 'bad-actor')).toBe(true);
    });

    it('queues moderation reports with pending state', () => {
      const report = modService.submitReport({
        reporterPlayerId: 'player-1',
        reportedPlayerId: 'player-bad',
        reportedSeatIndex: 3,
        roomId: 'room-rep',
        matchId: 'match-rep',
        reason: 'Harassment and griefing in live audio',
        contextSnippets: ['Bad language snippet']
      });

      expect(report.id).toBeDefined();
      expect(report.status).toBe('pending');
      expect(report.createdAt).toBeGreaterThan(0);

      const allReports = modService.getReports();
      expect(allReports).toHaveLength(1);
      expect(allReports[0]?.id).toBe(report.id);
    });
  });
});
