import { describe, it, expect } from 'vitest';
import { createInitialBotMemory, decideBotTurn } from '../../../src/engine/bots/bot-player';
import { isLackingCardsForShow, isBotCloseToPukar } from '../../../src/engine/bots/hand-analyzer';
import { Card, GameState, Meld, Rank } from '../../../src/engine/types';
import { decideSmartChachaTurn, predictOpponentWants, countVisibleCardCopies } from '../../../src/engine/bots/strategies/smart-chacha';

function makeCard(id: string, suit: Card['suit'], rank: Rank, isJoker = false): Card {
  return {
    id,
    suit,
    rank,
    isNaturalJoker: isJoker,
    isJoker,
  };
}

describe('Discard Pickup Optimization & Incidents (Game 1 & Game 2 Scenarios)', () => {
  it('Scenario 1 (Game 1 Step 85): Sid picks up 10♠ to replace table Joker and retrieve +100 Joker', () => {
    const memory = createInitialBotMemory();
    const tableJoker = makeCard('joker-1', null, 0, true);

    const meldWithJoker: Meld = {
      id: 'meld-teamA-spades',
      team: 'A',
      type: 'RUN',
      suit: 'SPADES',
      cards: [
        makeCard('s9', 'SPADES', 9),
        tableJoker,
        makeCard('s11', 'SPADES', 11),
      ],
      slots: [
        { card: makeCard('s9', 'SPADES', 9), representedRank: 9, representedSuit: 'SPADES', isWildcard: false },
        { card: tableJoker, representedRank: 10, representedSuit: 'SPADES', isWildcard: true },
        { card: makeCard('s11', 'SPADES', 11), representedRank: 11, representedSuit: 'SPADES', isWildcard: false },
      ],
      isClean: false,
      isPure: false,
      isPure13: false,
      points: 0,
    };

    const state: any = {
      round: 1,
      phase: 'DRAW',
      turnPhase: 'DRAW',
      playerCount: 4,
      currentPlayerIndex: 2,
      players: [
        { id: 'p0', name: 'You', team: 'A', hand: [] },
        { id: 'p1', name: 'Chachi', team: 'B', hand: [] },
        {
          id: 'p2',
          name: 'Sid',
          team: 'A',
          hand: [
            makeCard('c4a', 'CLUBS', 4),
            makeCard('d5', 'DIAMONDS', 5),
            makeCard('d4', 'DIAMONDS', 4),
            makeCard('c4b', 'CLUBS', 4),
            makeCard('d10', 'DIAMONDS', 10),
            makeCard('s3', 'SPADES', 3),
          ],
        },
        { id: 'p3', name: 'Harsh', team: 'B', hand: [] },
      ],
      melds: {
        A: [meldWithJoker],
        B: [],
      },
      discardPile: [makeCard('s10', 'SPADES', 10)],
      stockDeck: [makeCard('stock1', 'CLUBS', 5)],
      pukarPool: [makeCard('pukar1', 'HEARTS', 14)],
    };

    const plan = decideSmartChachaTurn(state as GameState, 2, memory);
    expect(plan.drawAction.type).toBe('TAKE_DISCARD');
  });

  it('Scenario 2 (Game 2 Step 86): Sid picks up 14♥ (Ace) to form pure Q-K-A run on table', () => {
    const memory = createInitialBotMemory();

    const state: any = {
      round: 2,
      phase: 'DRAW',
      turnPhase: 'DRAW',
      playerCount: 4,
      currentPlayerIndex: 2,
      players: [
        { id: 'p0', name: 'You', team: 'A', hand: [] },
        { id: 'p1', name: 'Chachi', team: 'B', hand: [] },
        {
          id: 'p2',
          name: 'Sid',
          team: 'A',
          hand: [
            makeCard('h13', 'HEARTS', 13), // K♥
            makeCard('s14', 'SPADES', 14),
            makeCard('d6', 'DIAMONDS', 6),
            makeCard('h10', 'HEARTS', 10),
            makeCard('c8', 'CLUBS', 8),
            makeCard('c6', 'CLUBS', 6),
            makeCard('h12', 'HEARTS', 12), // Q♥
            makeCard('c14', 'CLUBS', 14),
            makeCard('s13', 'SPADES', 13),
          ],
        },
        { id: 'p3', name: 'Harsh', team: 'B', hand: [] },
      ],
      melds: {
        A: [],
        B: [],
      },
      discardPile: [makeCard('h14', 'HEARTS', 14)], // A♥
      stockDeck: [makeCard('stock1', 'CLUBS', 5)],
      pukarPool: [makeCard('pukar1', 'HEARTS', 14)],
    };

    const plan = decideSmartChachaTurn(state as GameState, 2, memory);
    expect(plan.drawAction.type).toBe('TAKE_DISCARD');
  });

  it('Scenario 3 (Game 2 Step 95): Sid picks up 7♠ to extend 8-9-10-11 table sequence', () => {
    const memory = createInitialBotMemory();

    const teamSpadesRun: Meld = {
      id: 'meld-teamA-spades-run',
      team: 'A',
      type: 'RUN',
      suit: 'SPADES',
      cards: [
        makeCard('s8', 'SPADES', 8),
        makeCard('s9', 'SPADES', 9),
        makeCard('s10', 'SPADES', 10),
        makeCard('s11', 'SPADES', 11),
      ],
      slots: [
        { card: makeCard('s8', 'SPADES', 8), representedRank: 8, representedSuit: 'SPADES', isWildcard: false },
        { card: makeCard('s9', 'SPADES', 9), representedRank: 9, representedSuit: 'SPADES', isWildcard: false },
        { card: makeCard('s10', 'SPADES', 10), representedRank: 10, representedSuit: 'SPADES', isWildcard: false },
        { card: makeCard('s11', 'SPADES', 11), representedRank: 11, representedSuit: 'SPADES', isWildcard: false },
      ],
      isClean: false,
      isPure: true,
      isPure13: false,
      points: 0,
    };

    const state: any = {
      round: 2,
      phase: 'DRAW',
      turnPhase: 'DRAW',
      playerCount: 4,
      currentPlayerIndex: 2,
      players: [
        { id: 'p0', name: 'You', team: 'A', hand: [] },
        { id: 'p1', name: 'Chachi', team: 'B', hand: [] },
        {
          id: 'p2',
          name: 'Sid',
          team: 'A',
          hand: [
            makeCard('h13', 'HEARTS', 13),
            makeCard('s14', 'SPADES', 14),
            makeCard('d6', 'DIAMONDS', 6),
            makeCard('h10', 'HEARTS', 10),
            makeCard('c6', 'CLUBS', 6),
            makeCard('h12', 'HEARTS', 12),
            makeCard('s13', 'SPADES', 13),
          ],
        },
        { id: 'p3', name: 'Harsh', team: 'B', hand: [] },
      ],
      melds: {
        A: [teamSpadesRun],
        B: [],
      },
      discardPile: [makeCard('s7', 'SPADES', 7)],
      stockDeck: [makeCard('stock1', 'CLUBS', 5)],
      pukarPool: [makeCard('pukar1', 'HEARTS', 14)],
    };

    const plan = decideSmartChachaTurn(state as GameState, 2, memory);
    expect(plan.drawAction.type).toBe('TAKE_DISCARD');
  });

  it('Opponent table runs do not register generic RANK_r across all suits in opponentWants', () => {
    const memory = createInitialBotMemory();
    const state: any = {
      players: [
        { id: 'p1', name: 'Sid', team: 'A' },
        { id: 'p2', name: 'Opponent', team: 'B' },
      ],
      melds: {
        A: [],
        B: [
          {
            id: 'meld-opp-1',
            type: 'RUN',
            suit: 'SPADES',
            slots: [
              { representedRank: 9, representedSuit: 'SPADES', card: { id: 's9', rank: 9, suit: 'SPADES' } },
              { representedRank: 10, representedSuit: 'SPADES', card: { id: 's10', rank: 10, suit: 'SPADES' } },
              { representedRank: 11, representedSuit: 'SPADES', card: { id: 's11', rank: 11, suit: 'SPADES' } },
            ],
          },
        ],
      },
    };

    const wants = predictOpponentWants(memory, state as GameState, 'A');

    // Should want adjacent Spades
    expect(wants.has('SPADES_8')).toBe(true);
    expect(wants.has('SPADES_12')).toBe(true);

    // Should NOT want rank 9, 10, 11 across all other suits (Hearts, Clubs, Diamonds)
    expect(wants.has('RANK_9')).toBe(false);
    expect(wants.has('RANK_10')).toBe(false);
    expect(wants.has('RANK_11')).toBe(false);
    expect(wants.has('HEARTS_9')).toBe(false);
    expect(wants.has('CLUBS_10')).toBe(false);
    expect(wants.has('DIAMONDS_11')).toBe(false);
  });

  describe('Lacking Cards For Show Guard (All Bots)', () => {
    const personalities = [
      'fast_chachi',
      'smart_chacha',
      'cheetah',
      'the_jadugar',
      'the_long_term_guy',
    ] as const;

    function makeLowHandState(hand: Card[], discardPile: Card[], teamBMelds: Meld[] = []): GameState {
      return {
        round: 1,
        phase: 'DRAW',
        turnPhase: 'DRAW',
        roundStatus: 'PLAYING',
        playerCount: 4,
        currentPlayerIndex: 1,
        players: [
          { id: 'p0', name: 'You', team: 'A', hand: [makeCard('a1', 'DIAMONDS', 3)] },
          { id: 'p1', name: 'Chachi', team: 'B', hand },
          { id: 'p2', name: 'Sid', team: 'A', hand: [makeCard('a2', 'DIAMONDS', 4)] },
          { id: 'p3', name: 'Harsh', team: 'B', hand: [makeCard('b1', 'HEARTS', 9)] },
        ],
        melds: {
          A: [],
          B: teamBMelds,
        },
        hasOpened: { A: false, B: teamBMelds.length > 0 },
        discardPile,
        stockDeck: [makeCard('stock1', 'CLUBS', 8)],
        pukarPool: [],
      } as unknown as GameState;
    }

    it('isLackingCardsForShow returns true only for 2 cards with no playable team meld addition', () => {
      const heartsRun: Meld = {
        id: 'meld-b-hearts',
        team: 'B',
        type: 'RUN',
        suit: 'HEARTS',
        cards: [makeCard('h3', 'HEARTS', 3), makeCard('h4', 'HEARTS', 4), makeCard('h5', 'HEARTS', 5)],
        slots: [
          { card: makeCard('h3', 'HEARTS', 3), representedRank: 3, representedSuit: 'HEARTS', isWildcard: false },
          { card: makeCard('h4', 'HEARTS', 4), representedRank: 4, representedSuit: 'HEARTS', isWildcard: false },
          { card: makeCard('h5', 'HEARTS', 5), representedRank: 5, representedSuit: 'HEARTS', isWildcard: false },
        ],
        isClean: true,
        isPure: true,
        isPure13: false,
        points: 0,
      };

      // 2 cards, no matching meld on table -> stuck (needs 4+ cards to meld 3 and discard 1)
      expect(isLackingCardsForShow([makeCard('s4', 'SPADES', 4), makeCard('s6', 'SPADES', 6)], [heartsRun])).toBe(true);
      expect(isBotCloseToPukar([makeCard('s4', 'SPADES', 4), makeCard('s6', 'SPADES', 6)], [heartsRun])).toBe(false);

      // 2 cards, 1 card extends existing team meld -> NOT stuck
      expect(isLackingCardsForShow([makeCard('h6', 'HEARTS', 6), makeCard('s6', 'SPADES', 6)], [heartsRun])).toBe(false);
      expect(isBotCloseToPukar([makeCard('h6', 'HEARTS', 6), makeCard('s6', 'SPADES', 6)], [heartsRun])).toBe(true);

      // 1 card or 3 cards -> NOT covered by the 2-card shortage guard
      expect(isLackingCardsForShow([makeCard('s4', 'SPADES', 4)], [heartsRun])).toBe(false);
      expect(isLackingCardsForShow([makeCard('s4', 'SPADES', 4), makeCard('s6', 'SPADES', 6), makeCard('d9', 'DIAMONDS', 9)], [heartsRun])).toBe(false);
    });

    it('makes ALL 5 bots pick up a 2+ card discard pile when holding 2 cards with no playable team meld addition (snap 66/75 regression)', () => {
      const teamBHearts: Meld = {
        id: 'meld-b-hearts-pure',
        team: 'B',
        type: 'RUN',
        suit: 'HEARTS',
        cards: [makeCard('h3', 'HEARTS', 3), makeCard('h4', 'HEARTS', 4), makeCard('h5', 'HEARTS', 5)],
        slots: [
          { card: makeCard('h3', 'HEARTS', 3), representedRank: 3, representedSuit: 'HEARTS', isWildcard: false },
          { card: makeCard('h4', 'HEARTS', 4), representedRank: 4, representedSuit: 'HEARTS', isWildcard: false },
          { card: makeCard('h5', 'HEARTS', 5), representedRank: 5, representedSuit: 'HEARTS', isWildcard: false },
        ],
        isClean: true,
        isPure: true,
        isPure13: false,
        points: 0,
      };

      for (const personality of personalities) {
        const memory = createInitialBotMemory();
        const state2Discard = makeLowHandState(
          [makeCard('s4', 'SPADES', 4), makeCard('s6', 'SPADES', 6)],
          [makeCard('d8', 'DIAMONDS', 8), makeCard('h12', 'HEARTS', 12)],
          [teamBHearts]
        );
        const plan2 = decideBotTurn(state2Discard, 1, personality, memory);
        expect(plan2.drawAction.type, `${personality} should pick up 2-card pile`).toBe('TAKE_DISCARD');

        const state4Discard = makeLowHandState(
          [makeCard('s4', 'SPADES', 4), makeCard('s6', 'SPADES', 6)],
          [
            makeCard('d8', 'DIAMONDS', 8),
            makeCard('h12', 'HEARTS', 12),
            makeCard('c7', 'CLUBS', 7),
            makeCard('h9', 'HEARTS', 9),
          ],
          [teamBHearts]
        );
        const plan4 = decideBotTurn(state4Discard, 1, personality, memory);
        expect(plan4.drawAction.type, `${personality} should pick up 4-card pile`).toBe('TAKE_DISCARD');
      }
    });

    it('does NOT force bots to pick up a single junk discard card when holding 2 cards', () => {
      const memory = createInitialBotMemory();
      const state = makeLowHandState(
        [makeCard('s4', 'SPADES', 4), makeCard('s6', 'SPADES', 6)],
        [makeCard('d12', 'DIAMONDS', 12)],
        []
      );

      for (const personality of personalities) {
        const plan = decideBotTurn(state, 1, personality, memory);
        expect(plan.drawAction.type, `${personality} should skip 1-card junk`).toBe('DRAW_FROM_STOCK');
      }
    });

    it('keeps drawing from stock when holding 2 cards and one card can already extend a team meld', () => {
      const teamBHearts: Meld = {
        id: 'meld-b-hearts-pure',
        team: 'B',
        type: 'RUN',
        suit: 'HEARTS',
        cards: [makeCard('h3', 'HEARTS', 3), makeCard('h4', 'HEARTS', 4), makeCard('h5', 'HEARTS', 5)],
        slots: [
          { card: makeCard('h3', 'HEARTS', 3), representedRank: 3, representedSuit: 'HEARTS', isWildcard: false },
          { card: makeCard('h4', 'HEARTS', 4), representedRank: 4, representedSuit: 'HEARTS', isWildcard: false },
          { card: makeCard('h5', 'HEARTS', 5), representedRank: 5, representedSuit: 'HEARTS', isWildcard: false },
        ],
        isClean: true,
        isPure: true,
        isPure13: false,
        points: 0,
      };
      const memory = createInitialBotMemory();
      const state = makeLowHandState(
        [makeCard('h6', 'HEARTS', 6), makeCard('s10', 'SPADES', 10)],
        [makeCard('d8', 'DIAMONDS', 8), makeCard('c11', 'CLUBS', 11)],
        [teamBHearts]
      );

      for (const personality of personalities) {
        const plan = decideBotTurn(state, 1, personality, memory);
        expect(plan.drawAction.type, `${personality} should draw from stock`).toBe('DRAW_FROM_STOCK');
      }
    });
  });

  describe('Sid (Smart Chacha) Intelligence & Audit Fixes', () => {
    it('does NOT taint a 6-card pure run (isPure: true, isClean: false) with a Natural Joker (snap 80->81 regression)', () => {
      const memory = createInitialBotMemory();
      const pure6Hearts: Meld = {
        id: 'meld-r1-A-1',
        team: 'A',
        type: 'RUN',
        suit: 'HEARTS',
        cards: [
          makeCard('h9', 'HEARTS', 9),
          makeCard('h10', 'HEARTS', 10),
          makeCard('h11', 'HEARTS', 11),
          makeCard('h12', 'HEARTS', 12),
          makeCard('h13', 'HEARTS', 13),
          makeCard('h14', 'HEARTS', 14),
        ],
        slots: [
          { card: makeCard('h9', 'HEARTS', 9), representedRank: 9, representedSuit: 'HEARTS', isWildcard: false },
          { card: makeCard('h10', 'HEARTS', 10), representedRank: 10, representedSuit: 'HEARTS', isWildcard: false },
          { card: makeCard('h11', 'HEARTS', 11), representedRank: 11, representedSuit: 'HEARTS', isWildcard: false },
          { card: makeCard('h12', 'HEARTS', 12), representedRank: 12, representedSuit: 'HEARTS', isWildcard: false },
          { card: makeCard('h13', 'HEARTS', 13), representedRank: 13, representedSuit: 'HEARTS', isWildcard: false },
          { card: makeCard('h14', 'HEARTS', 14), representedRank: 14, representedSuit: 'HEARTS', isWildcard: false },
        ],
        isPure: true,
        isClean: false, // Clean 7 is only true at 7+ cards!
        isPure13: false,
        points: 0,
      };

      const state: any = {
        round: 1,
        phase: 'MELD',
        turnPhase: 'MELD',
        roundStatus: 'PLAYING',
        playerCount: 4,
        currentPlayerIndex: 2,
        players: [
          { id: 'p0', name: 'You', team: 'A', hand: [makeCard('a1', 'CLUBS', 3)] },
          { id: 'p1', name: 'Chachi', team: 'B', hand: [makeCard('b1', 'DIAMONDS', 3)] },
          {
            id: 'p2',
            name: 'Sid',
            team: 'A',
            hand: [
              makeCard('jk', null, 0, true),
              makeCard('c7', 'CLUBS', 7),
              makeCard('c9', 'CLUBS', 9),
              makeCard('d4', 'DIAMONDS', 4),
              makeCard('s13', 'SPADES', 13),
            ],
          },
          { id: 'p3', name: 'Harsh', team: 'B', hand: [makeCard('b2', 'DIAMONDS', 5)] },
        ],
        melds: { A: [pure6Hearts], B: [] },
        hasOpened: { A: true, B: false },
        discardPile: [],
        stockDeck: [makeCard('stock1', 'CLUBS', 5)],
        pukarPool: [],
      };

      const plan = decideSmartChachaTurn(state as GameState, 2, memory);
      const addsJokerToHearts = plan.meldActions.some(
        (a) => a.type === 'ADD_TO_MELD' && a.meldId === 'meld-r1-A-1' && a.cardIds.includes('jk')
      );
      expect(addsJokerToHearts).toBe(false);
    });

    it('does NOT trigger a false Joker-heist pickup for an OPPONENT table meld (reducer forbids it)', () => {
      const memory = createInitialBotMemory();
      const oppJoker = makeCard('opp-jk', null, 0, true);
      const oppDiamondsRun: Meld = {
        id: 'meld-opp-diamonds',
        team: 'B',
        type: 'RUN',
        suit: 'DIAMONDS',
        cards: [
          makeCard('d11', 'DIAMONDS', 11),
          makeCard('d12', 'DIAMONDS', 12),
          oppJoker,
          makeCard('d14', 'DIAMONDS', 14),
        ],
        slots: [
          { card: makeCard('d11', 'DIAMONDS', 11), representedRank: 11, representedSuit: 'DIAMONDS', isWildcard: false },
          { card: makeCard('d12', 'DIAMONDS', 12), representedRank: 12, representedSuit: 'DIAMONDS', isWildcard: false },
          { card: oppJoker, representedRank: 13, representedSuit: 'DIAMONDS', isWildcard: true },
          { card: makeCard('d14', 'DIAMONDS', 14), representedRank: 14, representedSuit: 'DIAMONDS', isWildcard: false },
        ],
        isPure: false,
        isClean: false,
        isPure13: false,
        points: 0,
      };

      const state: any = {
        round: 1,
        phase: 'DRAW',
        turnPhase: 'DRAW',
        roundStatus: 'PLAYING',
        playerCount: 4,
        currentPlayerIndex: 2,
        players: [
          { id: 'p0', name: 'You', team: 'A', hand: [makeCard('a1', 'CLUBS', 3)] },
          { id: 'p1', name: 'Chachi', team: 'B', hand: [makeCard('b1', 'HEARTS', 3)] },
          {
            id: 'p2',
            name: 'Sid',
            team: 'A',
            hand: [
              makeCard('c4', 'CLUBS', 4),
              makeCard('s7', 'SPADES', 7),
              makeCard('h9', 'HEARTS', 9),
            ],
          },
          { id: 'p3', name: 'Harsh', team: 'B', hand: [makeCard('b2', 'HEARTS', 5)] },
        ],
        melds: { A: [], B: [oppDiamondsRun] },
        hasOpened: { A: false, B: true },
        discardPile: [makeCard('d13', 'DIAMONDS', 13)], // Would replace opponent's Joker, which is illegal
        stockDeck: [makeCard('stock1', 'CLUBS', 5)],
        pukarPool: [makeCard('p1', 'HEARTS', 14)],
      };

      const plan = decideSmartChachaTurn(state as GameState, 2, memory);
      expect(plan.drawAction.type).toBe('DRAW_FROM_STOCK');
    });

    it('avoids re-picking a single card Sid recently discarded and avoids bloating past 12 cards on loose multi-card piles', () => {
      const memory = createInitialBotMemory();
      const discarded9S = makeCard('s9-old', 'SPADES', 9);
      memory.discardsByPlayer[2] = [discarded9S];

      const stateRePick: any = {
        round: 1,
        phase: 'DRAW',
        turnPhase: 'DRAW',
        roundStatus: 'PLAYING',
        playerCount: 4,
        currentPlayerIndex: 2,
        players: [
          { id: 'p0', name: 'You', team: 'A', hand: [makeCard('a1', 'CLUBS', 3)] },
          { id: 'p1', name: 'Chachi', team: 'B', hand: [makeCard('b1', 'HEARTS', 3)] },
          {
            id: 'p2',
            name: 'Sid',
            team: 'A',
            hand: [
              makeCard('s10', 'SPADES', 10),
              makeCard('c4', 'CLUBS', 4),
              makeCard('d7', 'DIAMONDS', 7),
              makeCard('h12', 'HEARTS', 12),
            ],
          },
          { id: 'p3', name: 'Harsh', team: 'B', hand: [makeCard('b2', 'HEARTS', 5)] },
        ],
        melds: { A: [], B: [] },
        hasOpened: { A: false, B: false },
        discardPile: [makeCard('s9-new', 'SPADES', 9)],
        stockDeck: [makeCard('stock1', 'CLUBS', 5)],
        pukarPool: [],
      };

      expect(decideSmartChachaTurn(stateRePick as GameState, 2, memory).drawAction.type).toBe('DRAW_FROM_STOCK');

      // Bloat ceiling: 12 cards in hand, 3-card discard pile with only a loose connector and no immediate meld
      const stateBloat: any = {
        ...stateRePick,
        players: [
          ...stateRePick.players.slice(0, 2),
          {
            id: 'p2',
            name: 'Sid',
            team: 'A',
            hand: [
              makeCard('d11', 'DIAMONDS', 11),
              makeCard('d12', 'DIAMONDS', 12),
              makeCard('d13', 'DIAMONDS', 13),
              makeCard('c6', 'CLUBS', 6),
              makeCard('c8', 'CLUBS', 8),
              makeCard('h5', 'HEARTS', 5),
              makeCard('h9', 'HEARTS', 9),
              makeCard('h13', 'HEARTS', 13),
              makeCard('s3', 'SPADES', 3),
              makeCard('s7', 'SPADES', 7),
              makeCard('s11', 'SPADES', 11),
              makeCard('s14', 'SPADES', 14),
            ],
          },
          stateRePick.players[3],
        ],
        discardPile: [
          makeCard('dp1', 'HEARTS', 11), // loose connector to h9/h13
          makeCard('dp2', 'CLUBS', 3),
          makeCard('dp3', 'DIAMONDS', 4),
        ],
      };

      expect(decideSmartChachaTurn(stateBloat as GameState, 2, createInitialBotMemory()).drawAction.type).toBe('DRAW_FROM_STOCK');
    });

    it('opens 6♠-7♠-2♣ instead of hoarding/discarding 6♠ when Sid has a large hand or knows partner holds connecting Spades (snap 92 regression)', () => {
      const memory = createInitialBotMemory();
      // Partner (p0) previously picked up 5♠ from bottom
      memory.bottomPickupsByPlayer[0] = [makeCard('p0-s5', 'SPADES', 5)];

      const teamASpades6: Meld = {
        id: 'meld-r1-A-3',
        team: 'A',
        type: 'RUN',
        suit: 'SPADES',
        cards: [
          makeCard('m-s2', 'SPADES', 2),
          makeCard('m-s3', 'SPADES', 3),
          makeCard('m-s4', 'SPADES', 4),
          makeCard('m-s5', 'SPADES', 5),
          makeCard('m-s6', 'SPADES', 6),
          makeCard('m-s7', 'SPADES', 7),
        ],
        slots: [
          { card: makeCard('m-s2', 'SPADES', 2), representedRank: 2, representedSuit: 'SPADES', isWildcard: false },
          { card: makeCard('m-s3', 'SPADES', 3), representedRank: 3, representedSuit: 'SPADES', isWildcard: false },
          { card: makeCard('m-s4', 'SPADES', 4), representedRank: 4, representedSuit: 'SPADES', isWildcard: false },
          { card: makeCard('m-s5', 'SPADES', 5), representedRank: 5, representedSuit: 'SPADES', isWildcard: false },
          { card: makeCard('m-s6', 'SPADES', 6), representedRank: 6, representedSuit: 'SPADES', isWildcard: false },
          { card: makeCard('m-s7', 'SPADES', 7), representedRank: 7, representedSuit: 'SPADES', isWildcard: false },
        ],
        isPure: true,
        isClean: false,
        isPure13: false,
        points: 0,
      };

      const state: any = {
        round: 1,
        phase: 'MELD',
        turnPhase: 'MELD',
        roundStatus: 'PLAYING',
        playerCount: 4,
        currentPlayerIndex: 2,
        players: [
          { id: 'p0', name: 'You', team: 'A', hand: Array.from({ length: 8 }, (_, i) => makeCard(`a${i}`, 'SPADES', 5)) },
          { id: 'p1', name: 'Chachi', team: 'B', hand: [makeCard('b1', 'HEARTS', 3)] },
          {
            id: 'p2',
            name: 'Sid',
            team: 'A',
            hand: [
              makeCard('s6', 'SPADES', 6),
              makeCard('s7', 'SPADES', 7),
              makeCard('c2', 'CLUBS', 2),
              makeCard('d13', 'DIAMONDS', 13),
              makeCard('d11', 'DIAMONDS', 11),
              makeCard('d8', 'DIAMONDS', 8),
              makeCard('d9', 'DIAMONDS', 9),
              makeCard('c7', 'CLUBS', 7),
              makeCard('c6', 'CLUBS', 6),
              makeCard('c8', 'CLUBS', 8),
            ],
          },
          { id: 'p3', name: 'Harsh', team: 'B', hand: [makeCard('b2', 'HEARTS', 5)] },
        ],
        melds: { A: [teamASpades6], B: [] },
        hasOpened: { A: true, B: false },
        discardPile: [],
        stockDeck: [makeCard('stock1', 'CLUBS', 5)],
        pukarPool: [],
      };

      const plan = decideSmartChachaTurn(state as GameState, 2, memory);
      const playedSpadesWith2C = plan.meldActions.some(
        (a) =>
          a.type === 'PLAY_NEW_MELD' &&
          a.cardIds.includes('s6') &&
          a.cardIds.includes('s7') &&
          a.cardIds.includes('c2')
      );
      expect(playedSpadesWith2C).toBe(true);
      expect(plan.discardAction.cardId).not.toBe('s6');
    });

    it('countVisibleCardCopies counts across table melds, discard pile, and hand', () => {
      const state: any = {
        playerCount: 4,
        melds: {
          A: [{ id: 'm1', cards: [makeCard('d10-1', 'DIAMONDS', 10)], slots: [] }],
          B: [{ id: 'm2', cards: [makeCard('d10-2', 'DIAMONDS', 10)], slots: [] }],
        },
        discardPile: [makeCard('d10-3', 'DIAMONDS', 10)],
      };
      expect(countVisibleCardCopies(state as GameState, [], 'DIAMONDS', 10)).toBe(3);
      expect(countVisibleCardCopies(state as GameState, [makeCard('d9', 'DIAMONDS', 9)], 'DIAMONDS', 9)).toBe(1);
    });

    it('prunes stale opponent bottom pickups beyond the most recent 8 in predictOpponentWants', () => {
      const memory = createInitialBotMemory();
      memory.bottomPickupsByPlayer[1] = [
        makeCard('stale-c3', 'CLUBS', 3), // 9th oldest -> pruned
        makeCard('r1', 'HEARTS', 4),
        makeCard('r2', 'HEARTS', 5),
        makeCard('r3', 'HEARTS', 6),
        makeCard('r4', 'HEARTS', 7),
        makeCard('r5', 'HEARTS', 8),
        makeCard('r6', 'HEARTS', 9),
        makeCard('r7', 'HEARTS', 10),
        makeCard('recent-d12', 'DIAMONDS', 12),
      ];
      const state: any = {
        players: [
          { id: 'p0', name: 'You', team: 'A' },
          { id: 'p1', name: 'Chachi', team: 'B' },
        ],
        melds: { A: [], B: [] },
      };
      const wants = predictOpponentWants(memory, state as GameState, 'A');
      expect(wants.has('CLUBS_3')).toBe(false);
      expect(wants.has('DIAMONDS_12')).toBe(true);
      expect(wants.has('RANK_12')).toBe(true);
    });

    it('passes potential 100/200 milestone card (8♠ for 5-card 10♠-14♠) during zero-pukar endgame (snap 95 regression)', () => {
      const memory = createInitialBotMemory();
      const teamASpades5: Meld = {
        id: 'meld-r2-A-7',
        team: 'A',
        type: 'RUN',
        suit: 'SPADES',
        cards: [
          makeCard('s10', 'SPADES', 10),
          makeCard('s11', 'SPADES', 11),
          makeCard('s12', 'SPADES', 12),
          makeCard('s13', 'SPADES', 13),
          makeCard('s14', 'SPADES', 14),
        ],
        slots: [10, 11, 12, 13, 14].map((r) => ({
          card: makeCard(`s${r}`, 'SPADES', r as Rank),
          representedRank: r,
          representedSuit: 'SPADES' as const,
          isWildcard: false,
        })),
        isPure: true,
        isClean: false,
        isPure13: false,
        points: 0,
      };

      const state: any = {
        round: 2,
        phase: 'MELD',
        turnPhase: 'MELD',
        roundStatus: 'PLAYING',
        playerCount: 4,
        currentPlayerIndex: 2,
        players: [
          { id: 'p0', name: 'You', team: 'A', hand: [makeCard('a9', 'SPADES', 9), makeCard('a5', 'CLUBS', 5), makeCard('a7', 'DIAMONDS', 7)] },
          { id: 'p1', name: 'Chachi', team: 'B', hand: [makeCard('b1', 'HEARTS', 4), makeCard('b2', 'CLUBS', 4)] },
          {
            id: 'p2',
            name: 'Sid',
            team: 'A',
            hand: [
              makeCard('s8', 'SPADES', 8), // Gap-2 milestone card for 10♠-14♠ (potential 200!)
              makeCard('h3', 'HEARTS', 3),
              makeCard('h7', 'HEARTS', 7),
              makeCard('d6', 'DIAMONDS', 6),
            ],
          },
          { id: 'p3', name: 'Harsh', team: 'B', hand: [makeCard('b3', 'CLUBS', 8), makeCard('b4', 'DIAMONDS', 9), makeCard('b5', 'HEARTS', 11), makeCard('b6', 'CLUBS', 13)] },
        ],
        melds: { A: [teamASpades5], B: [] },
        hasOpened: { A: true, B: false },
        discardPile: [],
        stockDeck: [makeCard('stock1', 'CLUBS', 5)], // stock <= 4
        pukarPool: [], // pukar === 0
      };

      const plan = decideSmartChachaTurn(state as GameState, 2, memory);
      expect(plan.discardAction.cardId).toBe('s8');
    });

    it('prefers discarding an already-covered team-table duplicate over an uncovered card', () => {
      const memory = createInitialBotMemory();
      const teamADiamonds: Meld = {
        id: 'meld-teamA-diamonds',
        team: 'A',
        type: 'RUN',
        suit: 'DIAMONDS',
        cards: [
          makeCard('md6', 'DIAMONDS', 6),
          makeCard('md7', 'DIAMONDS', 7),
          makeCard('md8', 'DIAMONDS', 8),
          makeCard('md9', 'DIAMONDS', 9),
        ],
        slots: [6, 7, 8, 9].map((r) => ({
          card: makeCard(`md${r}`, 'DIAMONDS', r as Rank),
          representedRank: r,
          representedSuit: 'DIAMONDS' as const,
          isWildcard: false,
        })),
        isPure: true,
        isClean: false,
        isPure13: false,
        points: 0,
      };

      const state: any = {
        round: 1,
        phase: 'MELD',
        turnPhase: 'MELD',
        roundStatus: 'PLAYING',
        playerCount: 4,
        currentPlayerIndex: 2,
        players: [
          { id: 'p0', name: 'You', team: 'A', hand: [makeCard('a1', 'CLUBS', 3), makeCard('a2', 'CLUBS', 4), makeCard('a3', 'CLUBS', 5), makeCard('a4', 'CLUBS', 6)] },
          { id: 'p1', name: 'Chachi', team: 'B', hand: [makeCard('b1', 'HEARTS', 3), makeCard('b2', 'HEARTS', 4), makeCard('b3', 'HEARTS', 5), makeCard('b4', 'HEARTS', 6)] },
          {
            id: 'p2',
            name: 'Sid',
            team: 'A',
            hand: [
              makeCard('dup-d8', 'DIAMONDS', 8), // Already covered on team run
              makeCard('s13', 'SPADES', 13), // Uncovered high card
              makeCard('c3', 'CLUBS', 3),
              makeCard('h4', 'HEARTS', 4),
            ],
          },
          { id: 'p3', name: 'Harsh', team: 'B', hand: [makeCard('b5', 'SPADES', 3), makeCard('b6', 'SPADES', 4), makeCard('b7', 'SPADES', 5), makeCard('b8', 'SPADES', 6)] },
        ],
        melds: { A: [teamADiamonds], B: [] },
        hasOpened: { A: true, B: false },
        discardPile: [],
        stockDeck: [makeCard('stock1', 'CLUBS', 5), makeCard('stock2', 'CLUBS', 6), makeCard('stock3', 'CLUBS', 7), makeCard('stock4', 'CLUBS', 8), makeCard('stock5', 'CLUBS', 9)],
        pukarPool: [], // zero-pukar endgame: passing into next opponent on <= 3 cards risks losing the round
      };

      const plan = decideSmartChachaTurn(state as GameState, 2, memory);
      expect(plan.discardAction.cardId).toBe('dup-d8');
    });

    it('seat-aware partner pass guard avoids passing into a next opponent on <= 3 cards', () => {
      const memory = createInitialBotMemory();
      memory.bottomPickupsByPlayer[0] = [makeCard('p0-c8', 'CLUBS', 8)];

      const state: any = {
        round: 1,
        phase: 'MELD',
        turnPhase: 'MELD',
        roundStatus: 'PLAYING',
        playerCount: 4,
        currentPlayerIndex: 2,
        players: [
          { id: 'p0', name: 'You', team: 'A', hand: [makeCard('a1', 'DIAMONDS', 3), makeCard('a2', 'DIAMONDS', 4), makeCard('a3', 'DIAMONDS', 5), makeCard('a4', 'DIAMONDS', 6)] },
          { id: 'p1', name: 'Chachi', team: 'B', hand: [makeCard('b1', 'HEARTS', 3), makeCard('b2', 'HEARTS', 4), makeCard('b3', 'HEARTS', 5), makeCard('b4', 'HEARTS', 6)] },
          {
            id: 'p2',
            name: 'Sid',
            team: 'A',
            hand: [
              makeCard('c8', 'CLUBS', 8), // Partner wants, but next opponent (p3) has only 2 cards!
              makeCard('s13', 'SPADES', 13),
            ],
          },
          { id: 'p3', name: 'Harsh', team: 'B', hand: [makeCard('b5', 'HEARTS', 10), makeCard('b6', 'HEARTS', 11)] }, // <= 3 cards!
        ],
        melds: { A: [], B: [] },
        hasOpened: { A: false, B: false },
        discardPile: [],
        stockDeck: [makeCard('stock1', 'CLUBS', 5), makeCard('stock2', 'CLUBS', 6), makeCard('stock3', 'CLUBS', 7), makeCard('stock4', 'CLUBS', 8), makeCard('stock5', 'CLUBS', 9)],
        pukarPool: [], // zero-pukar endgame: passing into next opponent on <= 3 cards risks losing the round
      };

      const plan = decideSmartChachaTurn(state as GameState, 2, memory);
      // Should protect c8 instead of passing it into Harsh's dangerous seat
      expect(plan.discardAction.cardId).toBe('s13');
    });

    it('skips a 1-card loose connector (e.g. 11♥ with only 10♥ in hand) and draws from stock instead (snap 56 & 98 regression)', () => {
      const memory = createInitialBotMemory();
      const stateSnap56: any = {
        round: 6,
        phase: 'DRAW',
        turnPhase: 'DRAW',
        roundStatus: 'PLAYING',
        playerCount: 4,
        currentPlayerIndex: 2,
        players: [
          { id: 'p0', name: 'You', team: 'A', hand: [makeCard('a1', 'DIAMONDS', 3)] },
          { id: 'p1', name: 'Chachi', team: 'B', hand: [makeCard('b1', 'SPADES', 3)] },
          {
            id: 'p2',
            name: 'Sid',
            team: 'A',
            hand: [
              makeCard('d3', 'DIAMONDS', 3),
              makeCard('h10', 'HEARTS', 10),
              makeCard('c7', 'CLUBS', 7),
              makeCard('c6', 'CLUBS', 6),
              makeCard('c10', 'CLUBS', 10),
              makeCard('c12', 'CLUBS', 12),
            ],
          },
          { id: 'p3', name: 'Harsh', team: 'B', hand: [makeCard('b2', 'SPADES', 4)] },
        ],
        melds: { A: [], B: [] },
        hasOpened: { A: false, B: false },
        discardPile: [makeCard('h11', 'HEARTS', 11)], // Only connects loosely to h10
        stockDeck: [makeCard('stock1', 'CLUBS', 5)],
        pukarPool: [],
      };

      expect(decideSmartChachaTurn(stateSnap56 as GameState, 2, memory).drawAction.type).toBe('DRAW_FROM_STOCK');

      // With 2 suited connectors (h10 + h12), Sid still takes the 1-card h11 because it forms a meld!
      const stateWithMeld: any = {
        ...stateSnap56,
        players: [
          ...stateSnap56.players.slice(0, 2),
          {
            id: 'p2',
            name: 'Sid',
            team: 'A',
            hand: [
              makeCard('h10', 'HEARTS', 10),
              makeCard('h12', 'HEARTS', 12),
              makeCard('c7', 'CLUBS', 7),
              makeCard('c6', 'CLUBS', 6),
              makeCard('d3', 'DIAMONDS', 3),
            ],
          },
          stateSnap56.players[3],
        ],
      };

      expect(decideSmartChachaTurn(stateWithMeld as GameState, 2, memory).drawAction.type).toBe('TAKE_DISCARD');
    });
  });

  describe('Fast Chachi Personality Nuances', () => {
    it('prefers throwing out an unconnected rank 3 card over other deadwood', () => {
      const memory = createInitialBotMemory();
      const state: any = {
        round: 1,
        phase: 'DISCARD',
        turnPhase: 'DISCARD',
        roundStatus: 'PLAYING',
        playerCount: 4,
        currentPlayerIndex: 1,
        players: [
          { id: 'p0', name: 'You', team: 'A', hand: [makeCard('a1', 'DIAMONDS', 6)] },
          {
            id: 'p1',
            name: 'Chachi',
            team: 'B',
            hand: [
              makeCard('h3', 'HEARTS', 3), // Unconnected 3 -> Chachi hates it!
              makeCard('c8', 'CLUBS', 8),
              makeCard('d12', 'DIAMONDS', 12),
            ],
          },
          { id: 'p2', name: 'Sid', team: 'A', hand: [makeCard('a2', 'DIAMONDS', 7)] },
          { id: 'p3', name: 'Harsh', team: 'B', hand: [makeCard('b1', 'SPADES', 9)] },
        ],
        melds: { A: [], B: [] },
        hasOpened: { A: false, B: false },
        discardPile: [],
        stockDeck: [makeCard('stock1', 'CLUBS', 5)],
        pukarPool: [makeCard('p1', 'HEARTS', 14)],
      };

      const plan = decideBotTurn(state as GameState, 1, 'fast_chachi', memory);
      expect(plan.discardAction.cardId).toBe('h3');
    });

    it('keeps a rank 3 when it directly connects in her own hand/sequence OR in an opponent sequence', () => {
      const memory = createInitialBotMemory();
      const stateOwnConnect: any = {
        round: 1,
        phase: 'DISCARD',
        turnPhase: 'DISCARD',
        roundStatus: 'PLAYING',
        playerCount: 4,
        currentPlayerIndex: 1,
        players: [
          { id: 'p0', name: 'You', team: 'A', hand: [makeCard('a1', 'DIAMONDS', 6)] },
          {
            id: 'p1',
            name: 'Chachi',
            team: 'B',
            hand: [
              makeCard('h3', 'HEARTS', 3), // Directly connects with h4
              makeCard('h4', 'HEARTS', 4),
              makeCard('c8', 'CLUBS', 8),
            ],
          },
          { id: 'p2', name: 'Sid', team: 'A', hand: [makeCard('a2', 'DIAMONDS', 7)] },
          { id: 'p3', name: 'Harsh', team: 'B', hand: [makeCard('b1', 'SPADES', 9)] },
        ],
        melds: { A: [], B: [] },
        hasOpened: { A: false, B: false },
        discardPile: [],
        stockDeck: [makeCard('stock1', 'CLUBS', 5)],
        pukarPool: [makeCard('p1', 'HEARTS', 14)],
      };

      expect(decideBotTurn(stateOwnConnect as GameState, 1, 'fast_chachi', memory).discardAction.cardId).toBe('c8');

      // Opponent has 4♥-5♥-6♥ run -> h3 directly connects to opponent sequence, so Chachi does NOT throw it!
      const oppHeartsRun: Meld = {
        id: 'meld-opp-hearts',
        team: 'A',
        type: 'RUN',
        suit: 'HEARTS',
        cards: [makeCard('mh4', 'HEARTS', 4), makeCard('mh5', 'HEARTS', 5), makeCard('mh6', 'HEARTS', 6)],
        slots: [4, 5, 6].map((r) => ({
          card: makeCard(`mh${r}`, 'HEARTS', r as Rank),
          representedRank: r,
          representedSuit: 'HEARTS' as const,
          isWildcard: false,
        })),
        isPure: true,
        isClean: false,
        isPure13: false,
        points: 0,
      };
      const stateOppConnect: any = {
        ...stateOwnConnect,
        players: [
          stateOwnConnect.players[0],
          {
            id: 'p1',
            name: 'Chachi',
            team: 'B',
            hand: [
              makeCard('h3', 'HEARTS', 3),
              makeCard('c8', 'CLUBS', 8),
              makeCard('d11', 'DIAMONDS', 11),
            ],
          },
          stateOwnConnect.players[2],
          stateOwnConnect.players[3],
        ],
        melds: { A: [oppHeartsRun], B: [] },
      };

      expect(decideBotTurn(stateOppConnect as GameState, 1, 'fast_chachi', memory).discardAction.cardId).not.toBe('h3');
    });
  });

  describe('Sid (Smart Chacha) Ace-on-2 Hold & Predictive Partner Joker Placement', () => {
    it('holds Ace instead of playing Ace-low on natural 2 when it does not guarantee 100/200 pts (snap 94->95 regression)', () => {
      const memory = createInitialBotMemory();
      const teamAHearts: Meld = {
        id: 'meld-r7-A-1',
        team: 'A',
        type: 'RUN',
        suit: 'HEARTS',
        cards: [
          makeCard('h2', 'HEARTS', 2),
          makeCard('h3', 'HEARTS', 3),
          makeCard('h4', 'HEARTS', 4),
        ],
        slots: [
          { card: makeCard('h2', 'HEARTS', 2), representedRank: 2, representedSuit: 'HEARTS', isWildcard: false },
          { card: makeCard('h3', 'HEARTS', 3), representedRank: 3, representedSuit: 'HEARTS', isWildcard: false },
          { card: makeCard('h4', 'HEARTS', 4), representedRank: 4, representedSuit: 'HEARTS', isWildcard: false },
        ],
        isPure: true,
        isClean: false,
        isPure13: false,
        points: 0,
      };

      const state: any = {
        round: 7,
        phase: 'MELD',
        turnPhase: 'MELD',
        roundStatus: 'PLAYING',
        playerCount: 4,
        currentPlayerIndex: 2,
        players: [
          { id: 'p0', name: 'You', team: 'A', hand: [makeCard('a1', 'CLUBS', 3)] },
          { id: 'p1', name: 'Chachi', team: 'B', hand: [makeCard('b1', 'DIAMONDS', 3)] },
          {
            id: 'p2',
            name: 'Sid',
            team: 'A',
            hand: [
              makeCard('h14', 'HEARTS', 14), // Ace-low would lock natural 2♥ for 0 points!
              makeCard('c14', 'CLUBS', 14),
              makeCard('h8', 'HEARTS', 8),
              makeCard('s4', 'SPADES', 4),
              makeCard('s6', 'SPADES', 6),
              makeCard('s14', 'SPADES', 14),
            ],
          },
          { id: 'p3', name: 'Harsh', team: 'B', hand: [makeCard('b2', 'DIAMONDS', 5)] },
        ],
        melds: { A: [teamAHearts], B: [] },
        hasOpened: { A: true, B: false },
        discardPile: [],
        stockDeck: [makeCard('stock1', 'CLUBS', 5)],
        pukarPool: [],
      };

      const plan = decideSmartChachaTurn(state as GameState, 2, memory);
      const addsAceLow = plan.meldActions.some(
        (a) => a.type === 'ADD_TO_MELD' && a.meldId === 'meld-r7-A-1' && a.cardIds.includes('h14')
      );
      expect(addsAceLow).toBe(false);
    });

    it('plays Ace-low on natural 2 when it guarantees a 200-pt Clean 7', () => {
      const memory = createInitialBotMemory();
      const teamAHearts6: Meld = {
        id: 'meld-r7-A-6',
        team: 'A',
        type: 'RUN',
        suit: 'HEARTS',
        cards: [2, 3, 4, 5, 6, 7].map((r) => makeCard(`h${r}`, 'HEARTS', r as Rank)),
        slots: [2, 3, 4, 5, 6, 7].map((r) => ({
          card: makeCard(`h${r}`, 'HEARTS', r as Rank),
          representedRank: r,
          representedSuit: 'HEARTS' as const,
          isWildcard: false,
        })),
        isPure: true,
        isClean: false,
        isPure13: false,
        points: 0,
      };

      const state: any = {
        round: 7,
        phase: 'MELD',
        turnPhase: 'MELD',
        roundStatus: 'PLAYING',
        playerCount: 4,
        currentPlayerIndex: 2,
        players: [
          { id: 'p0', name: 'You', team: 'A', hand: [makeCard('a1', 'CLUBS', 3)] },
          { id: 'p1', name: 'Chachi', team: 'B', hand: [makeCard('b1', 'DIAMONDS', 3)] },
          {
            id: 'p2',
            name: 'Sid',
            team: 'A',
            hand: [
              makeCard('h14', 'HEARTS', 14), // Completes 7-card pure run -> +200 pts!
              makeCard('c4', 'CLUBS', 4),
              makeCard('d8', 'DIAMONDS', 8),
              makeCard('s10', 'SPADES', 10),
              makeCard('s12', 'SPADES', 12),
            ],
          },
          { id: 'p3', name: 'Harsh', team: 'B', hand: [makeCard('b2', 'DIAMONDS', 5)] },
        ],
        melds: { A: [teamAHearts6], B: [] },
        hasOpened: { A: true, B: false },
        discardPile: [],
        stockDeck: [makeCard('stock1', 'CLUBS', 5)],
        pukarPool: [],
      };

      const plan = decideSmartChachaTurn(state as GameState, 2, memory);
      const addsAceLow = plan.meldActions.some(
        (a) => a.type === 'ADD_TO_MELD' && a.meldId === 'meld-r7-A-6' && a.cardIds.includes('h14')
      );
      expect(addsAceLow).toBe(true);
    });

    it('designates a Natural Joker as the partner-known rank (e.g. 5♠ in 3♠-4♠-JK) to pass the Joker to partner', () => {
      const memory = createInitialBotMemory();
      // Partner (p0) picked up 5♠ from the bottom!
      memory.bottomPickupsByPlayer[0] = [makeCard('p0-s5', 'SPADES', 5)];

      const existingPure: Meld = {
        id: 'meld-teamA-open',
        team: 'A',
        type: 'RUN',
        suit: 'HEARTS',
        cards: [makeCard('h7', 'HEARTS', 7), makeCard('h8', 'HEARTS', 8), makeCard('h9', 'HEARTS', 9)],
        slots: [7, 8, 9].map((r) => ({
          card: makeCard(`h${r}`, 'HEARTS', r as Rank),
          representedRank: r,
          representedSuit: 'HEARTS' as const,
          isWildcard: false,
        })),
        isPure: true,
        isClean: false,
        isPure13: false,
        points: 0,
      };

      const state: any = {
        round: 1,
        phase: 'MELD',
        turnPhase: 'MELD',
        roundStatus: 'PLAYING',
        playerCount: 4,
        currentPlayerIndex: 2,
        players: [
          { id: 'p0', name: 'You', team: 'A', hand: [makeCard('p0-s5', 'SPADES', 5), makeCard('a2', 'CLUBS', 8)] },
          { id: 'p1', name: 'Chachi', team: 'B', hand: [makeCard('b1', 'DIAMONDS', 3)] },
          {
            id: 'p2',
            name: 'Sid',
            team: 'A',
            hand: [
              makeCard('s3', 'SPADES', 3),
              makeCard('s4', 'SPADES', 4),
              makeCard('jk', null, 0, true),
              makeCard('d9', 'DIAMONDS', 9),
              makeCard('c11', 'CLUBS', 11),
            ],
          },
          { id: 'p3', name: 'Harsh', team: 'B', hand: [makeCard('b2', 'DIAMONDS', 5)] },
        ],
        melds: { A: [existingPure], B: [] },
        hasOpened: { A: true, B: false },
        discardPile: [],
        stockDeck: [makeCard('stock1', 'CLUBS', 5)],
        pukarPool: [makeCard('p1', 'HEARTS', 14)],
      };

      const plan = decideSmartChachaTurn(state as GameState, 2, memory);
      const spadesMeldAction = plan.meldActions.find(
        (a) =>
          a.type === 'PLAY_NEW_MELD' &&
          a.cardIds.includes('s3') &&
          a.cardIds.includes('s4') &&
          a.cardIds.includes('jk')
      );
      expect(spadesMeldAction).toBeDefined();
      expect((spadesMeldAction as any).jokerRepresentedRank).toBe(5);
    });
  });

  describe('Senior Code Review Fixes (TDD)', () => {
    it('allows Ace-low on natural 2 when chained same-turn additions reach a 7-card 200-pt Clean 7', () => {
      const memory = createInitialBotMemory();
      const teamAHearts3: Meld = {
        id: 'meld-chain-hearts',
        team: 'A',
        type: 'RUN',
        suit: 'HEARTS',
        cards: [2, 3, 4].map((r) => makeCard(`h${r}`, 'HEARTS', r as Rank)),
        slots: [2, 3, 4].map((r) => ({
          card: makeCard(`h${r}`, 'HEARTS', r as Rank),
          representedRank: r,
          representedSuit: 'HEARTS' as const,
          isWildcard: false,
        })),
        isPure: true,
        isClean: false,
        isPure13: false,
        points: 0,
      };

      const state: any = {
        round: 7,
        phase: 'MELD',
        turnPhase: 'MELD',
        roundStatus: 'PLAYING',
        playerCount: 4,
        currentPlayerIndex: 2,
        players: [
          { id: 'p0', name: 'You', team: 'A', hand: [makeCard('a1', 'CLUBS', 3)] },
          { id: 'p1', name: 'Chachi', team: 'B', hand: [makeCard('b1', 'DIAMONDS', 3)] },
          {
            id: 'p2',
            name: 'Sid',
            team: 'A',
            hand: [
              makeCard('h5', 'HEARTS', 5),
              makeCard('h6', 'HEARTS', 6),
              makeCard('h7', 'HEARTS', 7),
              makeCard('h14', 'HEARTS', 14), // With 5, 6, 7 -> 7-card Clean 7 (+200 pts)!
              makeCard('c4', 'CLUBS', 4),
              makeCard('d9', 'DIAMONDS', 9),
              makeCard('s11', 'SPADES', 11),
            ],
          },
          { id: 'p3', name: 'Harsh', team: 'B', hand: [makeCard('b2', 'DIAMONDS', 5)] },
        ],
        melds: { A: [teamAHearts3], B: [] },
        hasOpened: { A: true, B: false },
        discardPile: [],
        stockDeck: [makeCard('stock1', 'CLUBS', 5)],
        pukarPool: [],
      };

      const plan = decideSmartChachaTurn(state as GameState, 2, memory);
      const addsAce = plan.meldActions.some(
        (a) => a.type === 'ADD_TO_MELD' && a.meldId === 'meld-chain-hearts' && a.cardIds.includes('h14')
      );
      expect(addsAce).toBe(true);
    });

    it('holds Ace-low on natural 2 when replacing a Natural Joker leaves the run at 6 cards (excludes pickedUpCard from scoreAfter)', () => {
      const memory = createInitialBotMemory();
      const jk = makeCard('jk-h5', null, 0, true);
      const teamAHearts6WithJoker: Meld = {
        id: 'meld-jk-hearts',
        team: 'A',
        type: 'RUN',
        suit: 'HEARTS',
        cards: [
          makeCard('h2', 'HEARTS', 2),
          makeCard('h3', 'HEARTS', 3),
          makeCard('h4', 'HEARTS', 4),
          jk,
          makeCard('h6', 'HEARTS', 6),
          makeCard('h7', 'HEARTS', 7),
        ],
        slots: [
          { card: makeCard('h2', 'HEARTS', 2), representedRank: 2, representedSuit: 'HEARTS', isWildcard: false },
          { card: makeCard('h3', 'HEARTS', 3), representedRank: 3, representedSuit: 'HEARTS', isWildcard: false },
          { card: makeCard('h4', 'HEARTS', 4), representedRank: 4, representedSuit: 'HEARTS', isWildcard: false },
          { card: jk, representedRank: 5, representedSuit: 'HEARTS', isWildcard: true },
          { card: makeCard('h6', 'HEARTS', 6), representedRank: 6, representedSuit: 'HEARTS', isWildcard: false },
          { card: makeCard('h7', 'HEARTS', 7), representedRank: 7, representedSuit: 'HEARTS', isWildcard: false },
        ],
        isPure: false,
        isClean: false,
        isPure13: false,
        points: 0,
      };

      const state: any = {
        round: 7,
        phase: 'MELD',
        turnPhase: 'MELD',
        roundStatus: 'PLAYING',
        playerCount: 4,
        currentPlayerIndex: 2,
        players: [
          { id: 'p0', name: 'You', team: 'A', hand: [makeCard('a1', 'CLUBS', 3)] },
          { id: 'p1', name: 'Chachi', team: 'B', hand: [makeCard('b1', 'DIAMONDS', 3)] },
          {
            id: 'p2',
            name: 'Sid',
            team: 'A',
            hand: [
              makeCard('h5', 'HEARTS', 5), // Replaces Joker -> still 6 cards
              makeCard('h14', 'HEARTS', 14), // Wait: if h5 AND h14 both added, it IS 7 cards (200 pts)!
              makeCard('c4', 'CLUBS', 4),
              makeCard('d9', 'DIAMONDS', 9),
              makeCard('s11', 'SPADES', 11),
            ],
          },
          { id: 'p3', name: 'Harsh', team: 'B', hand: [makeCard('b2', 'DIAMONDS', 5)] },
        ],
        melds: { A: [teamAHearts6WithJoker], B: [] },
        hasOpened: { A: true, B: false },
        discardPile: [],
        stockDeck: [makeCard('stock1', 'CLUBS', 5)],
        pukarPool: [],
      };

      // Use 5-card run with Joker where replacing JK + adding A♥ only yields 5 cards (0 pts), NOT 6/7!
      const teamAHearts5WithJoker: Meld = {
        ...teamAHearts6WithJoker,
        id: 'meld-jk-hearts-5',
        cards: teamAHearts6WithJoker.cards.slice(0, 5),
        slots: teamAHearts6WithJoker.slots.slice(0, 5),
      };
      const state5: any = {
        ...state,
        melds: { A: [teamAHearts5WithJoker], B: [] },
        players: [
          state.players[0],
          state.players[1],
          {
            ...state.players[2],
            hand: [
              makeCard('h5', 'HEARTS', 5), // Replaces JK (5 -> 5 cards)
              makeCard('h14', 'HEARTS', 14), // Adds A-low (5 -> 6 cards = 0 pts, must hold!)
              makeCard('c4', 'CLUBS', 4),
              makeCard('d9', 'DIAMONDS', 9),
              makeCard('s11', 'SPADES', 11),
            ],
          },
          state.players[3],
        ],
      };

      const plan = decideSmartChachaTurn(state5 as GameState, 2, memory);
      const addsAceLow = plan.meldActions.some(
        (a) => a.type === 'ADD_TO_MELD' && a.meldId === 'meld-jk-hearts-5' && a.cardIds.includes('h14')
      );
      expect(addsAceLow).toBe(false);
    });

    it('does NOT allow cross-suit 2 when partner pickup in same suit is unconnected or already melded', () => {
      const memory = createInitialBotMemory();
      // Partner picked up 3♠ — unconnected to 10♠-11♠!
      memory.bottomPickupsByPlayer[0] = [makeCard('p0-s3', 'SPADES', 3)];

      const existingOpen: Meld = {
        id: 'meld-open-h',
        team: 'A',
        type: 'RUN',
        suit: 'HEARTS',
        cards: [makeCard('mh7', 'HEARTS', 7), makeCard('mh8', 'HEARTS', 8), makeCard('mh9', 'HEARTS', 9)],
        slots: [7, 8, 9].map((r) => ({
          card: makeCard(`mh${r}`, 'HEARTS', r as Rank),
          representedRank: r,
          representedSuit: 'HEARTS' as const,
          isWildcard: false,
        })),
        isPure: true,
        isClean: false,
        isPure13: false,
        points: 0,
      };

      const stateUnconnected: any = {
        round: 1,
        phase: 'MELD',
        turnPhase: 'MELD',
        roundStatus: 'PLAYING',
        playerCount: 4,
        currentPlayerIndex: 2,
        players: [
          { id: 'p0', name: 'You', team: 'A', hand: [makeCard('p0-s3', 'SPADES', 3), makeCard('a2', 'CLUBS', 8)] },
          { id: 'p1', name: 'Chachi', team: 'B', hand: [makeCard('b1', 'DIAMONDS', 3)] },
          {
            id: 'p2',
            name: 'Sid',
            team: 'A',
            hand: [
              makeCard('s10', 'SPADES', 10),
              makeCard('s11', 'SPADES', 11),
              makeCard('c2', 'CLUBS', 2), // Cross-suit 2 must NOT be used for unconnected 3♠!
              makeCard('d6', 'DIAMONDS', 6),
              makeCard('d12', 'DIAMONDS', 12),
            ],
          },
          { id: 'p3', name: 'Harsh', team: 'B', hand: [makeCard('b2', 'DIAMONDS', 5)] },
        ],
        melds: { A: [existingOpen], B: [] },
        hasOpened: { A: true, B: false },
        discardPile: [],
        stockDeck: [makeCard('stock1', 'CLUBS', 5)],
        pukarPool: [makeCard('p1', 'HEARTS', 14)],
      };

      const planUnconnected = decideSmartChachaTurn(stateUnconnected as GameState, 2, memory);
      expect(planUnconnected.meldActions.some((a) => a.type === 'PLAY_NEW_MELD' && a.cardIds.includes('c2'))).toBe(false);

      // Partner picked up 9♠, which connects to 10♠-11♠, BUT 9♠ is already melded on the table!
      const memoryMelded = createInitialBotMemory();
      memoryMelded.bottomPickupsByPlayer[0] = [makeCard('p0-s9', 'SPADES', 9)];
      const existingMelded9S: Meld = {
        id: 'meld-table-s9',
        team: 'A',
        type: 'RUN',
        suit: 'SPADES',
        cards: [makeCard('ms7', 'SPADES', 7), makeCard('ms8', 'SPADES', 8), makeCard('p0-s9', 'SPADES', 9)],
        slots: [
          { card: makeCard('ms7', 'SPADES', 7), representedRank: 7, representedSuit: 'SPADES', isWildcard: false },
          { card: makeCard('ms8', 'SPADES', 8), representedRank: 8, representedSuit: 'SPADES', isWildcard: false },
          { card: makeCard('p0-s9', 'SPADES', 9), representedRank: 9, representedSuit: 'SPADES', isWildcard: false },
        ],
        isPure: true,
        isClean: false,
        isPure13: false,
        points: 0,
      };
      const stateMelded: any = {
        ...stateUnconnected,
        melds: { A: [existingOpen, existingMelded9S], B: [] },
      };
      const planMelded = decideSmartChachaTurn(stateMelded as GameState, 2, memoryMelded);
      expect(planMelded.meldActions.some((a) => a.type === 'PLAY_NEW_MELD' && a.cardIds.includes('c2'))).toBe(false);
    });

    it('does NOT pass endgame milestone card into a dirty discard pile or a 1-card next opponent', () => {
      const memory = createInitialBotMemory();
      const teamASpades5: Meld = {
        id: 'meld-r2-A-7',
        team: 'A',
        type: 'RUN',
        suit: 'SPADES',
        cards: [10, 11, 12, 13, 14].map((r) => makeCard(`s${r}`, 'SPADES', r as Rank)),
        slots: [10, 11, 12, 13, 14].map((r) => ({
          card: makeCard(`s${r}`, 'SPADES', r as Rank),
          representedRank: r,
          representedSuit: 'SPADES' as const,
          isWildcard: false,
        })),
        isPure: true,
        isClean: false,
        isPure13: false,
        points: 0,
      };

      const stateDirtyPile: any = {
        round: 2,
        phase: 'MELD',
        turnPhase: 'MELD',
        roundStatus: 'PLAYING',
        playerCount: 4,
        currentPlayerIndex: 2,
        players: [
          { id: 'p0', name: 'You', team: 'A', hand: [makeCard('a9', 'SPADES', 9), makeCard('a5', 'CLUBS', 5), makeCard('a7', 'DIAMONDS', 7)] },
          { id: 'p1', name: 'Chachi', team: 'B', hand: [makeCard('b1', 'HEARTS', 4), makeCard('b2', 'CLUBS', 4)] },
          {
            id: 'p2',
            name: 'Sid',
            team: 'A',
            hand: [
              makeCard('s8', 'SPADES', 8),
              makeCard('h3', 'HEARTS', 3),
              makeCard('h7', 'HEARTS', 7),
              makeCard('d6', 'DIAMONDS', 6),
            ],
          },
          { id: 'p3', name: 'Harsh', team: 'B', hand: [makeCard('b3', 'CLUBS', 8)] }, // 1 card!
        ],
        melds: { A: [teamASpades5], B: [] },
        hasOpened: { A: true, B: false },
        discardPile: [makeCard('dp1', 'CLUBS', 4), makeCard('dp2', 'DIAMONDS', 4)], // Dirty pile (>= 2)
        stockDeck: [makeCard('stock1', 'CLUBS', 5)],
        pukarPool: [],
      };

      expect(decideSmartChachaTurn(stateDirtyPile as GameState, 2, memory).discardAction.cardId).not.toBe('s8');
    });

    it('sidSingleCardOk refuses duplicate ranks [7♥, 7♥] and wildcard [7♥, 2♥] for a 1-card 5♥ discard', () => {
      const memory = createInitialBotMemory();
      const baseState: any = {
        round: 1,
        phase: 'DRAW',
        turnPhase: 'DRAW',
        roundStatus: 'PLAYING',
        playerCount: 4,
        currentPlayerIndex: 2,
        players: [
          { id: 'p0', name: 'You', team: 'A', hand: [makeCard('a1', 'DIAMONDS', 3)] },
          { id: 'p1', name: 'Chachi', team: 'B', hand: [makeCard('b1', 'SPADES', 3)] },
          { id: 'p2', name: 'Sid', team: 'A', hand: [] },
          { id: 'p3', name: 'Harsh', team: 'B', hand: [makeCard('b2', 'SPADES', 4)] },
        ],
        melds: { A: [], B: [] },
        hasOpened: { A: false, B: false },
        discardPile: [makeCard('h5', 'HEARTS', 5)],
        stockDeck: [makeCard('stock1', 'CLUBS', 5)],
        pukarPool: [],
      };

      const dupHandState: any = {
        ...baseState,
        players: [
          baseState.players[0],
          baseState.players[1],
          {
            ...baseState.players[2],
            hand: [
              makeCard('h7a', 'HEARTS', 7),
              makeCard('h7b', 'HEARTS', 7),
              makeCard('c4', 'CLUBS', 4),
              makeCard('d10', 'DIAMONDS', 10),
              makeCard('s12', 'SPADES', 12),
            ],
          },
          baseState.players[3],
        ],
      };
      expect(decideSmartChachaTurn(dupHandState as GameState, 2, memory).drawAction.type).toBe('DRAW_FROM_STOCK');

      const wildcardHandState: any = {
        ...baseState,
        players: [
          baseState.players[0],
          baseState.players[1],
          {
            ...baseState.players[2],
            hand: [
              makeCard('h7', 'HEARTS', 7),
              makeCard('h2', 'HEARTS', 2), // Wildcard 2 must NOT count as a second natural connector!
              makeCard('c4', 'CLUBS', 4),
              makeCard('d10', 'DIAMONDS', 10),
              makeCard('s12', 'SPADES', 12),
            ],
          },
          baseState.players[3],
        ],
      };
      expect(decideSmartChachaTurn(wildcardHandState as GameState, 2, memory).drawAction.type).toBe('DRAW_FROM_STOCK');
    });

    it('countVisibleCardCopies falls back to m.slots when m.cards is empty and 6-player mode uses 4 deck copies', () => {
      const state6P: any = {
        playerCount: 6,
        melds: {
          A: [
            {
              id: 'm1',
              team: 'A',
              type: 'RUN',
              suit: 'DIAMONDS',
              cards: [], // Empty cards, populated slots
              slots: [{ card: makeCard('d10-1', 'DIAMONDS', 10), representedRank: 10, representedSuit: 'DIAMONDS', isWildcard: false }],
            },
          ],
          B: [{ id: 'm2', team: 'B', type: 'RUN', suit: 'DIAMONDS', cards: [makeCard('d10-2', 'DIAMONDS', 10)], slots: [] }],
        },
        discardPile: [makeCard('d10-3', 'DIAMONDS', 10)],
      };
      expect(countVisibleCardCopies(state6P as GameState, [], 'DIAMONDS', 10)).toBe(3);

      // In 6-player mode (4 decks), 3 visible copies of bridge card 10♦ does NOT mean exhausted!
      // So Sid still protects gap-2 card 11♦ next to Team A's 6♦-9♦ run.
      const state6PGame: any = {
        round: 1,
        phase: 'MELD',
        turnPhase: 'MELD',
        roundStatus: 'PLAYING',
        playerCount: 6,
        currentPlayerIndex: 2,
        players: [
          { id: 'p0', name: 'You', team: 'A', hand: [makeCard('a1', 'CLUBS', 4)] },
          { id: 'p1', name: 'Chachi', team: 'B', hand: [makeCard('b1', 'HEARTS', 4)] },
          {
            id: 'p2',
            name: 'Sid',
            team: 'A',
            hand: [
              makeCard('d11', 'DIAMONDS', 11), // Gap-2 to 6♦-9♦; bridge 10♦ has 1 copy still unseen in 6P!
              makeCard('c13', 'CLUBS', 13), // Higher deadwood
            ],
          },
          { id: 'p3', name: 'Harsh', team: 'B', hand: [makeCard('b2', 'HEARTS', 5)] },
          { id: 'p4', name: 'P4', team: 'A', hand: [makeCard('a2', 'CLUBS', 6)] },
          { id: 'p5', name: 'P5', team: 'B', hand: [makeCard('b3', 'HEARTS', 7)] },
        ],
        melds: {
          A: [
            {
              id: 'm-d69',
              team: 'A',
              type: 'RUN',
              suit: 'DIAMONDS',
              cards: [6, 7, 8, 9].map((r) => makeCard(`md${r}`, 'DIAMONDS', r as Rank)),
              slots: [6, 7, 8, 9].map((r) => ({ card: makeCard(`md${r}`, 'DIAMONDS', r as Rank), representedRank: r, representedSuit: 'DIAMONDS' as const, isWildcard: false })),
              isPure: true,
              isClean: false,
              points: 0,
            },
          ],
          B: [{ id: 'm-b10', team: 'B', type: 'RUN', suit: 'DIAMONDS', cards: [makeCard('d10-1', 'DIAMONDS', 10), makeCard('d10-2', 'DIAMONDS', 10)], slots: [] }],
        },
        hasOpened: { A: true, B: true },
        discardPile: [makeCard('d10-3', 'DIAMONDS', 10)],
        stockDeck: [makeCard('st', 'CLUBS', 5)],
        pukarPool: [makeCard('pk', 'HEARTS', 14)],
      };
      expect(decideSmartChachaTurn(state6PGame as GameState, 2, createInitialBotMemory()).discardAction.cardId).toBe('c13');
    });

    it('predictOpponentWants clears RANK_r when opponent discards that rank and has no other active pickup of that rank', () => {
      const memory = createInitialBotMemory();
      memory.bottomPickupsByPlayer[1] = [makeCard('p1-h7', 'HEARTS', 7)];
      memory.discardsByPlayer[1] = [makeCard('p1-h7-discard', 'HEARTS', 7)];
      const state: any = {
        players: [
          { id: 'p0', name: 'You', team: 'A' },
          { id: 'p1', name: 'Chachi', team: 'B' },
        ],
        melds: { A: [], B: [] },
      };
      const wants = predictOpponentWants(memory, state as GameState, 'A');
      expect(wants.has('HEARTS_7')).toBe(false);
      expect(wants.has('RANK_7')).toBe(false);
    });

    it('partnerLikelyWants does NOT add off-suit RANK_r when only suit_r was needed (does not suppress preferredCoveredDiscard)', () => {
      const memory = createInitialBotMemory();
      const teamAHearts: Meld = {
        id: 'meld-cov-h',
        team: 'A',
        type: 'RUN',
        suit: 'HEARTS',
        cards: [6, 7, 8, 9].map((r) => makeCard(`mh${r}`, 'HEARTS', r as Rank)),
        slots: [6, 7, 8, 9].map((r) => ({ card: makeCard(`mh${r}`, 'HEARTS', r as Rank), representedRank: r, representedSuit: 'HEARTS' as const, isWildcard: false })),
        isPure: true,
        isClean: false,
        points: 0,
      };
      // Partner picked up 7♣ (so partnerNeeds has CLUBS_8 and RANK_8 — wait: test with OLDER pickup so only suit_rank neighbors exist!)
      memory.bottomPickupsByPlayer[0] = [
        makeCard('old-c7', 'CLUBS', 7), // older than last 4 -> adds CLUBS_6/7/8, NOT RANK_7!
        makeCard('r1', 'DIAMONDS', 3),
        makeCard('r2', 'DIAMONDS', 4),
        makeCard('r3', 'DIAMONDS', 5),
        makeCard('r4', 'DIAMONDS', 6),
      ];
      const state: any = {
        round: 1,
        phase: 'MELD',
        turnPhase: 'MELD',
        roundStatus: 'PLAYING',
        playerCount: 4,
        currentPlayerIndex: 2,
        players: [
          { id: 'p0', name: 'You', team: 'A', hand: [makeCard('a1', 'CLUBS', 7), makeCard('a2', 'DIAMONDS', 3), makeCard('a3', 'DIAMONDS', 4), makeCard('a4', 'DIAMONDS', 5)] },
          { id: 'p1', name: 'Chachi', team: 'B', hand: [makeCard('b1', 'SPADES', 3), makeCard('b2', 'SPADES', 4), makeCard('b3', 'SPADES', 5), makeCard('b4', 'SPADES', 6)] },
          {
            id: 'p2',
            name: 'Sid',
            team: 'A',
            hand: [
              makeCard('c8', 'CLUBS', 8), // Specific partner need CLUBS_8
              makeCard('cov-h8', 'HEARTS', 8), // Covered on Team A Hearts run, off-suit!
              makeCard('s13', 'SPADES', 13),
            ],
          },
          { id: 'p3', name: 'Harsh', team: 'B', hand: [makeCard('b5', 'SPADES', 9), makeCard('b6', 'SPADES', 10), makeCard('b7', 'SPADES', 11), makeCard('b8', 'SPADES', 12)] },
        ],
        melds: { A: [teamAHearts], B: [] },
        hasOpened: { A: true, B: false },
        discardPile: [],
        stockDeck: [makeCard('st', 'CLUBS', 5)],
        pukarPool: [makeCard('pk', 'HEARTS', 14)],
      };
      // c8 (CLUBS_8) IS in hand (so partnerLikelyWants gets CLUBS_8),
      // while cov-h8 (HEARTS_8) is covered on Team A's Hearts run (off-suit).
      // Because c8 is higher priority OR if c8 is disallowed, cov-h8 must NOT inherit RANK_8 as a partner pass!
      const stateWithDisallowedC8: any = {
        ...state,
        cardsPickedUpThisTurn: ['c8'],
        initialHandSizeThisTurn: 2,
      };
      // With c8 disallowed, evaluateDeadwoodAndDiscard recommends s13 (or cov-h8),
      // and preferredCoveredDiscard should pick cov-h8 — NOT leave s13 thinking cov-h8 is off-limits or vice versa.
      // Better check: add a higher-ranked uncovered deadwood card d14 so without covered preference d14 would beat cov-h8,
      // and confirm when cov-h8 IS recommended it is purely because it is covered, NOT because RANK_8 leaked from c8.
      expect(decideSmartChachaTurn(stateWithDisallowedC8 as GameState, 2, memory).discardAction.cardId).toBe('cov-h8');
    });
  });
});
