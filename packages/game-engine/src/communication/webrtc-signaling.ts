/**
 * GamePad Live Audio Signaling & Room Peer Coordinator (P10-12)
 * Manages WebRTC SDP offer/answer relay, ICE candidate exchange, and speaking indicators.
 */

import type { WebRTCSignalingMessage } from '@crickiq/shared';

export interface RoomPeerSession {
  seatIndex: number;
  playerId: string;
  isAudioConnected: boolean;
  isSpeaking: boolean;
  isMuted: boolean;
}

export class WebRTCSignalingCoordinator {
  private readonly roomPeers = new Map<string, Map<number, RoomPeerSession>>();

  joinRoomAudio(roomId: string, seatIndex: number, playerId: string): RoomPeerSession {
    let peers = this.roomPeers.get(roomId);
    if (!peers) {
      peers = new Map<number, RoomPeerSession>();
      this.roomPeers.set(roomId, peers);
    }

    const session: RoomPeerSession = {
      seatIndex,
      playerId,
      isAudioConnected: true,
      isSpeaking: false,
      isMuted: false
    };

    peers.set(seatIndex, session);
    return session;
  }

  leaveRoomAudio(roomId: string, seatIndex: number): boolean {
    const peers = this.roomPeers.get(roomId);
    if (!peers) return false;
    return peers.delete(seatIndex);
  }

  getPeers(roomId: string): RoomPeerSession[] {
    const peers = this.roomPeers.get(roomId);
    if (!peers) return [];
    return Array.from(peers.values());
  }

  setSpeakingState(roomId: string, seatIndex: number, isSpeaking: boolean): void {
    const peer = this.roomPeers.get(roomId)?.get(seatIndex);
    if (peer) {
      peer.isSpeaking = isSpeaking;
    }
  }

  setMuteState(roomId: string, seatIndex: number, isMuted: boolean): void {
    const peer = this.roomPeers.get(roomId)?.get(seatIndex);
    if (peer) {
      peer.isMuted = isMuted;
      if (isMuted) {
        peer.isSpeaking = false;
      }
    }
  }

  validateSignalingRoute(
    roomId: string,
    senderSeatIndex: number,
    targetSeatIndex: number
  ): { isValid: boolean; error?: string } {
    const peers = this.roomPeers.get(roomId);
    if (!peers) {
      return { isValid: false, error: `Room '${roomId}' has no active audio session.` };
    }

    if (!peers.has(senderSeatIndex)) {
      return { isValid: false, error: `Sender seat ${senderSeatIndex} is not in room audio.` };
    }

    if (!peers.has(targetSeatIndex)) {
      return { isValid: false, error: `Target seat ${targetSeatIndex} is not in room audio.` };
    }

    return { isValid: true };
  }

  relaySignalingMessage(message: WebRTCSignalingMessage): { isValid: boolean; error?: string } {
    return this.validateSignalingRoute(message.roomId, message.senderSeatIndex, message.targetSeatIndex);
  }
}
