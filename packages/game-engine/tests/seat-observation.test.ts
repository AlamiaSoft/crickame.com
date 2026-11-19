import { describe, it, expect } from 'vitest';
import {
  createInitialBhaabiState,
  projectBhaabiObservation,
  getLegalBhaabiActions
} from '../src/games/bhaabi';
import {
  HeuristicCardController,
  ComputerPlayerRegistry,
  CURATED_INTERNATIONAL_AI_POPULATION
} from '../src/ai';

describe('Seat Observation & Information Isolation Architecture', () => {
  it('strictly isolates concealed information: Seat 0 only receives Seat 0 cards', () => {
    const state = createInitialBhaabiState({ playerCount: 4, seed: 'test_seed_123' });
    const seat0Cards = state.hands[0].map(c => c.id);
    const seat1Cards = state.hands[1].map(c => c.id);

    const obs0 = projectBhaabiObservation(state, 0, 'match_test_001', 10000);

    // 1. Seat 0 has its own cards
    expect(obs0.yourHand).toEqual(seat0Cards);
    expect(obs0.seatIndex).toBe(0);

    // 2. Seat 0 observation does NOT leak Seat 1 concealed cards
    for (const cardId of seat1Cards) {
      expect(obs0.yourHand).not.toContain(cardId);
    }

    // 3. Opponent cards are represented purely as counts
    expect(obs0.cardCounts[0]).toBe(13);
    expect(obs0.cardCounts[1]).toBe(13);
    expect(obs0.cardCounts[2]).toBe(13);
    expect(obs0.cardCounts[3]).toBe(13);
  });

  it('projects empty hand and legal actions for Audience Guests (seatIndex: -1)', () => {
    const state = createInitialBhaabiState({ playerCount: 4, seed: 'test_seed_456' });
    const guestObs = projectBhaabiObservation(state, -1, 'match_test_guest', 10000);

    expect(guestObs.seatIndex).toBe(-1);
    expect(guestObs.yourHand).toEqual([]);
    expect(guestObs.legalActions).toEqual([]);
    expect(guestObs.cardCounts[0]).toBe(13);
    expect(guestObs.isMatchActive).toBe(true);
  });

  it('pre-enumerates legal actions strictly matching Bhaabi rules (opening trick mandatory ♠A)', () => {
    const state = createInitialBhaabiState({ playerCount: 4, seed: 'test_seed_spade_ace' });
    const activeSeat = state.activeSeatIndex;

    const activeObs = projectBhaabiObservation(state, activeSeat, 'match_opening', 10000);

    // Opening trick must be led with S-A
    expect(activeObs.legalActions.length).toBe(1);
    expect(activeObs.legalActions[0].card).toBe('S-A');

    // Inactive seat has no legal actions
    const nonActiveSeat = (activeSeat + 1) % 4;
    const nonActiveObs = projectBhaabiObservation(state, nonActiveSeat, 'match_opening', 10000);
    expect(nonActiveObs.legalActions).toEqual([]);
  });

  it('HeuristicCardController selects only from legal actions', async () => {
    const state = createInitialBhaabiState({ playerCount: 4, seed: 'test_seed_controller' });
    const activeSeat = state.activeSeatIndex;
    const obs = projectBhaabiObservation(state, activeSeat, 'match_ctrl', 10000);

    const controller = new HeuristicCardController('ctrl_elena', 'cautious');
    const decision = await controller.decideAction(obs);

    expect(decision.type).toBe('play_card');
    const legalCardIds = obs.legalActions.map(a => a.card);
    expect(legalCardIds).toContain(decision.card);
  });
});

describe('International Computer Player Population Registry', () => {
  it('contains diverse international gamer personas with valid metadata', () => {
    const all = ComputerPlayerRegistry.getAllProfiles();
    expect(all.length).toBeGreaterThanOrEqual(8);

    const elena = ComputerPlayerRegistry.getProfileById('ai_elena_cautious');
    expect(elena).toBeDefined();
    expect(elena?.displayName).toBe('Elena Rostova');
    expect(elena?.region).toBe('Eastern Europe');
    expect(elena?.skillTier).toBe('advanced');

    const kenji = ComputerPlayerRegistry.getProfileById('ai_kenji_analytical');
    expect(kenji).toBeDefined();
    expect(kenji?.displayName).toBe('Kenji Takahashi');
    expect(kenji?.region).toBe('East Asia');
  });

  it('selects distinct profiles without duplicates or excluded IDs', () => {
    const selected = ComputerPlayerRegistry.selectDistinctProfiles(3, ['ai_elena_cautious']);
    expect(selected.length).toBe(3);

    const ids = selected.map(p => p.id);
    expect(new Set(ids).size).toBe(3);
    expect(ids).not.toContain('ai_elena_cautious');
  });
});
