/**
 * GamePad Safety, Mute, Block & Moderation Controls (P10-13)
 * Provides profanity masking, peer mute/block lists, and incident report queuing.
 */

import type { ModerationReport } from '@crickiq/shared';

export const DEFAULT_PROFANITY_LIST = [
  'cheat', 'hack', 'scam', 'abuse', 'idiot', 'moron', 'trash'
];

export class ModerationService {
  private readonly reports: ModerationReport[] = [];
  private readonly mutesByPlayer = new Map<string, Set<number>>(); // playerId -> Set<seatIndex>
  private readonly blocksByPlayer = new Map<string, Set<string>>(); // playerId -> Set<blockedPlayerId>
  private readonly blockedWords = new Set<string>(DEFAULT_PROFANITY_LIST);

  /**
   * Filters and masks offensive vocabulary from chat text.
   */
  filterText(text: string): { filteredText: string; hadProfanity: boolean } {
    let hadProfanity = false;
    let filteredText = text;

    for (const word of this.blockedWords) {
      const regex = new RegExp(`\\b${word}\\b`, 'gi');
      if (regex.test(filteredText)) {
        hadProfanity = true;
        filteredText = filteredText.replace(regex, '***');
      }
    }

    return { filteredText, hadProfanity };
  }

  muteSeat(playerId: string, targetSeatIndex: number): void {
    let set = this.mutesByPlayer.get(playerId);
    if (!set) {
      set = new Set<number>();
      this.mutesByPlayer.set(playerId, set);
    }
    set.add(targetSeatIndex);
  }

  unmuteSeat(playerId: string, targetSeatIndex: number): void {
    this.mutesByPlayer.get(playerId)?.delete(targetSeatIndex);
  }

  isSeatMuted(playerId: string, targetSeatIndex: number): boolean {
    return this.mutesByPlayer.get(playerId)?.has(targetSeatIndex) ?? false;
  }

  blockPlayer(playerId: string, targetPlayerId: string): void {
    let set = this.blocksByPlayer.get(playerId);
    if (!set) {
      set = new Set<string>();
      this.blocksByPlayer.set(playerId, set);
    }
    set.add(targetPlayerId);
  }

  isPlayerBlocked(playerId: string, targetPlayerId: string): boolean {
    return this.blocksByPlayer.get(playerId)?.has(targetPlayerId) ?? false;
  }

  submitReport(options: Omit<ModerationReport, 'id' | 'createdAt' | 'status'>): ModerationReport {
    const report: ModerationReport = {
      ...options,
      id: `rep_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      createdAt: Date.now(),
      status: 'pending'
    };

    this.reports.push(report);
    return report;
  }

  getReports(): ModerationReport[] {
    return [...this.reports];
  }
}
