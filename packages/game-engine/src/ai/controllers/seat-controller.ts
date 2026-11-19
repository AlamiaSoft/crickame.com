/**
 * GamePad Seat-Scoped AI Controller Interface
 * Conforms to 3-Layer AI Architecture:
 * Layer 1: Identity (ComputerPlayerProfile)
 * Layer 2: Controller / Agent (SeatController)
 * Layer 3: Game Adapter (Authoritative Game State -> SeatObservation projection)
 */

import type { SeatObservation, SeatAction, LegalAction } from '@crickiq/shared';
import type { ComputerPlayStyle } from '../computer-player-registry';

export interface SeatController {
  readonly controllerId: string;
  readonly controllerVersion: string;
  decideAction(observation: SeatObservation): Promise<SeatAction>;
}

export class HeuristicCardController implements SeatController {
  readonly controllerId: string;
  readonly controllerVersion: string = 'v1.0.0';
  private readonly playStyle: ComputerPlayStyle;

  constructor(controllerId: string = 'heuristic_card_v1', playStyle: ComputerPlayStyle = 'balanced') {
    this.controllerId = controllerId;
    this.playStyle = playStyle;
  }

  public async decideAction(observation: SeatObservation): Promise<SeatAction> {
    const legalActions = observation.legalActions;
    if (!legalActions || legalActions.length === 0) {
      throw new Error(`No legal actions available for seat ${observation.seatIndex}`);
    }

    // Only 1 legal action: forced move
    if (legalActions.length === 1 && legalActions[0]) {
      return { type: 'play_card', card: legalActions[0].card };
    }

    const selectedCard = this.selectBestCard(legalActions, observation);
    return { type: 'play_card', card: selectedCard };
  }

  private selectBestCard(legalActions: LegalAction[], observation: SeatObservation): string {
    const rankValues: Record<string, number> = {
      '2': 2, '3': 3, '4': 4, '5': 5, '6': 6, '7': 7, '8': 8, '9': 9,
      '10': 10, 'J': 11, 'Q': 12, 'K': 13, 'A': 14
    };

    const getRankVal = (card: string): number => {
      const rank = card.slice(0, -1);
      return rankValues[rank] || 0;
    };

    // Sort legal actions by rank
    const sorted = [...legalActions].sort((a, b) => getRankVal(a.card) - getRankVal(b.card));
    if (sorted.length === 0 || !sorted[0]) {
      return legalActions[0]?.card || 'S-A';
    }

    const isLeading = observation.currentTrick.length === 0;

    if (isLeading) {
      // When leading:
      if (this.playStyle === 'aggressive') {
        // Aggressive leads high card to drain opponents
        const highest = sorted[sorted.length - 1];
        return highest ? highest.card : sorted[0].card;
      }
      // Cautious and balanced lead lowest safe card
      return sorted[0].card;
    }

    // Following suit / playing to existing trick:
    const firstTrickCard = observation.currentTrick[0];
    const leadCard = firstTrickCard ? firstTrickCard.card : '';
    const leadSuit = leadCard.slice(-1);

    // Can we follow suit?
    const suitFollowers = sorted.filter(a => a.card.endsWith(leadSuit));

    if (suitFollowers.length > 0 && suitFollowers[0]) {
      // Must follow suit:
      if (this.playStyle === 'cautious' || this.playStyle === 'traditional') {
        // Cautious: play lowest suit card
        return suitFollowers[0].card;
      }
      // Aggressive: try to beat highest card on trick if possible, else lowest
      const currentHighestInSuit = observation.currentTrick
        .filter(t => t.card.endsWith(leadSuit))
        .reduce((max, t) => Math.max(max, getRankVal(t.card)), 0);

      const winners = suitFollowers.filter(a => getRankVal(a.card) > currentHighestInSuit);
      if (winners.length > 0 && winners[0]) {
        // Play lowest winning card
        return winners[0].card;
      }
      return suitFollowers[0].card;
    }

    // Breaking suit (Thulla opportunity!):
    // Play highest penalty card to maximize opponent burden
    const highestBreakCard = sorted[sorted.length - 1];
    return highestBreakCard ? highestBreakCard.card : sorted[0].card;
  }
}
