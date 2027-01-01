import { describe, it, expect } from 'vitest';
import { Card, GameState, Meld, Rank, Suit } from '../../../src/engine/types';
import { dealInitialState } from '../../../src/engine/deck';
import { pukarReducer } from '../../../src/engine/reducer';
import {
  createInitialBotMemory,
  decideBotTurn,
  selectBotPukarDeck,
  updateBotMemory,
} from '../../../src/engine/bots/bot-player';
import {
  evaluateDeadwoodAndDiscard,
  collectTableCardIds,
  filterActivePartnerKnownCards,
} from '../../../src/engine/bots/hand-analyzer';
import { decideFastChachiTurn } from '../../../src/engine/bots/strategies/fast-chachi';
import { decideTheLongTermGuyTurn } from '../../../src/engine/bots/strategies/the-long-term-guy';
import { decideCheetahTurn } from '../../../src/engine/bots/strategies/cheetah';
import { decideTheJadugarTurn } from '../../../src/engine/bots/strategies/the-jadugar';
import { BotPersonality } from '../../../src/engine/bots/types';

function makeCard(id: string, suit: Suit | null, rank: Rank, isNaturalJoker = false): Card {
  return {
    id,
    suit,
    rank,
    isNaturalJoker,
    isJoker: isNaturalJoker || rank === 0,
  };
}

function makeRunMeld(
  id: string,
  team: 'A' | 'B',
  suit: Suit,
  entries: Array<{ card: Card; repRank: number; isWild?: boolean }>
): Meld {
  const hasWild = entries.some((e) => Boolean(e.isWild));
  return {
    id,
    team,
    type: 'RUN',
    suit,
    cards: entries.map((e) => e.card),
    slots: entries.map((e) => ({
      card: e.card,
      representedRank: e.repRank,
      representedSuit: suit,
      isWildcard: Boolean(e.isWild),
    })),
    isPure: !hasWild,
    isClean: !hasWild && entries.length >= 7,
    isPure13: !hasWild && entries.length === 13,
    points: entries.length >= 7 ? (hasWild ? 100 : 200) : 0,
  };
}

function makeBaseState(currentPlayerIndex: number, hand: Card[]): GameState {
  const state = dealInitialState(4);
  state.currentPlayerIndex = currentPlayerIndex;
  state.phase = 'MELD';
  state.turnPhase = 'MELD';
  state.roundStatus = 'PLAYING';
  state.pukarPool = [];
  state.stockDeck = [makeCard('stock-1', 'CLUBS', 5), makeCard('stock-2', 'DIAMONDS', 5)];
  state.discardPile = [];
  state.melds = { A: [], B: [] };
  state.hasOpened = { A: true, B: true };
  state.players[0].team = 'A';
  state.players[0].hand = [makeCard('a-pad-1', 'CLUBS', 3), makeCard('a-pad-2', 'CLUBS', 4), makeCard('a-pad-3', 'CLUBS', 5)];
  state.players[1].team = 'B';
  state.players[1].hand = [makeCard('b-pad-1', 'DIAMONDS', 3), makeCard('b-pad-2', 'DIAMONDS', 4), makeCard('b-pad-3', 'DIAMONDS', 5)];
  state.players[2].team = 'A';
  state.players[2].hand = [makeCard('a-pad-4', 'SPADES', 3), makeCard('a-pad-5', 'SPADES', 4), makeCard('a-pad-6', 'SPADES', 5)];
  state.players[3].team = 'B';
  state.players[3].hand = [makeCard('b-pad-4', 'HEARTS', 3), makeCard('b-pad-5', 'HEARTS', 4), makeCard('b-pad-6', 'HEARTS', 5)];
  state.players[currentPlayerIndex].hand = hand;
  return state;
}

describe('Other Bots Audit Fixes (#1, #2, #6)', () => {
  describe('Fix #1: Penalize feeding an opponent Natural Joker heist / purity restoration', () => {
    it('prevents Harsh (the_long_term_guy) from discarding 8♠ when it steals Team A Natural Joker from 5♠-6♠-7♠-8*:JK-9♠ (snap 10 regression)', () => {
      const oppSpadesWithJK = makeRunMeld('meld-r9-A-3', 'A', 'SPADES', [
        { card: makeCard('ms5', 'SPADES', 5), repRank: 5 },
        { card: makeCard('ms6', 'SPADES', 6), repRank: 6 },
        { card: makeCard('ms7', 'SPADES', 7), repRank: 7 },
        { card: makeCard('jk-s8', null, 0, true), repRank: 8, isWild: true },
        { card: makeCard('ms9', 'SPADES', 9), repRank: 9 },
      ]);

      const state = makeBaseState(3, [
        makeCard('h14', 'HEARTS', 14),
        makeCard('h3', 'HEARTS', 3),
        makeCard('s8', 'SPADES', 8), // Replaces JK in Team A's 5-card run and restores purity!
        makeCard('d3', 'DIAMONDS', 3),
        makeCard('d14', 'DIAMONDS', 14),
        makeCard('h9', 'HEARTS', 9),
        makeCard('d11a', 'DIAMONDS', 11),
        makeCard('d11b', 'DIAMONDS', 11),
      ]);
      // Include Team B's 5-card Hearts run and Team A's 4-card Hearts run so 9H matches snap 10 exactly
      const teamBHearts = makeRunMeld('meld-r9-B-3', 'B', 'HEARTS', [
        { card: makeCard('bh5', 'HEARTS', 5), repRank: 5 },
        { card: makeCard('bh6', 'HEARTS', 6), repRank: 6 },
        { card: makeCard('bh7', 'HEARTS', 7), repRank: 7 },
        { card: makeCard('bh8', 'HEARTS', 8), repRank: 8 },
        { card: makeCard('bh9', 'HEARTS', 9), repRank: 9 },
      ]);
      const oppHearts = makeRunMeld('meld-r9-A-4', 'A', 'HEARTS', [
        { card: makeCard('ah6', 'HEARTS', 6), repRank: 6 },
        { card: makeCard('jk-h7', null, 0, true), repRank: 7, isWild: true },
        { card: makeCard('ah8', 'HEARTS', 8), repRank: 8 },
      ]);
      state.melds.A = [oppSpadesWithJK, oppHearts];
      state.melds.B = [teamBHearts];

      const plan = decideTheLongTermGuyTurn(state, 3, createInitialBotMemory());
      expect(plan.discardAction.cardId).not.toBe('s8');
      const evalRes = evaluateDeadwoodAndDiscard(state.players[3].hand, new Set(), {
        teamMelds: state.melds.B,
        opponentMelds: state.melds.A,
      });
      const s8Score = evalRes.discardScores.find((s) => s.card.id === 's8')!;
      expect(s8Score.score).toBeGreaterThanOrEqual(1800);
      expect(s8Score.reason.toLowerCase()).toContain('joker');
    });

    it('prevents Chachi (fast_chachi) from discarding 7♥ when it steals Team A Natural Joker from 3♥-4♥-5♥-6♥-7*:JK-8♥ (snap 47 regression)', () => {
      const oppHeartsWithJK = makeRunMeld('meld-r9-A-4', 'A', 'HEARTS', [
        { card: makeCard('mh3', 'HEARTS', 3), repRank: 3 },
        { card: makeCard('mh4', 'HEARTS', 4), repRank: 4 },
        { card: makeCard('mh5', 'HEARTS', 5), repRank: 5 },
        { card: makeCard('mh6', 'HEARTS', 6), repRank: 6 },
        { card: makeCard('jk-h7', null, 0, true), repRank: 7, isWild: true },
        { card: makeCard('mh8', 'HEARTS', 8), repRank: 8 },
      ]);

      const state = makeBaseState(1, [
        makeCard('c12', 'CLUBS', 12),
        makeCard('h7', 'HEARTS', 7), // Replaces JK in Team A's 6-card run and restores purity!
        makeCard('c13a', 'CLUBS', 13),
        makeCard('c13b', 'CLUBS', 13),
        makeCard('h12', 'HEARTS', 12),
        makeCard('c14', 'CLUBS', 14),
        makeCard('d13', 'DIAMONDS', 13),
      ]);
      const teamBClubs10 = makeRunMeld('meld-r9-B-1', 'B', 'CLUBS', [
        { card: makeCard('bc14', 'CLUBS', 14), repRank: 1 },
        { card: makeCard('bc2', 'CLUBS', 2), repRank: 2 },
        { card: makeCard('bc3', 'CLUBS', 3), repRank: 3 },
        { card: makeCard('bc4', 'CLUBS', 4), repRank: 4 },
        { card: makeCard('bc5', 'CLUBS', 5), repRank: 5 },
        { card: makeCard('bc6', 'CLUBS', 6), repRank: 6 },
        { card: makeCard('jk-c7', null, 0, true), repRank: 7, isWild: true },
        { card: makeCard('bc8', 'CLUBS', 8), repRank: 8 },
        { card: makeCard('bc9', 'CLUBS', 9), repRank: 9 },
        { card: makeCard('bc10', 'CLUBS', 10), repRank: 10 },
      ]);
      state.melds.A = [oppHeartsWithJK];
      state.melds.B = [teamBClubs10];

      const plan = decideFastChachiTurn(state, 1, createInitialBotMemory());
      expect(plan.discardAction.cardId).not.toBe('h7');
      const evalRes = evaluateDeadwoodAndDiscard(state.players[1].hand, new Set(), {
        preferredExtremeRuns: true,
        teamMelds: state.melds.B,
        opponentMelds: state.melds.A,
      });
      const h7Score = evalRes.discardScores.find((s) => s.card.id === 'h7')!;
      expect(h7Score.score).toBeGreaterThanOrEqual(1800);
      expect(h7Score.reason.toLowerCase()).toContain('joker');
    });

    it('penalizes feeding a Joker-heist card even on a 3-card or 4-card opponent run across all non-rushing bots', () => {
      const oppShortWithJK = makeRunMeld('meld-short-jk', 'A', 'DIAMONDS', [
        { card: makeCard('md5', 'DIAMONDS', 5), repRank: 5 },
        { card: makeCard('jk-d6', null, 0, true), repRank: 6, isWild: true },
        { card: makeCard('md7', 'DIAMONDS', 7), repRank: 7 },
      ]);
      const hand = [
        makeCard('d6', 'DIAMONDS', 6), // Steals JK from opponent's 3-card run
        makeCard('c10', 'CLUBS', 10),
        makeCard('c11', 'CLUBS', 11), // Connected pair in hand, but still safer than handing over a JK
      ];

      const evalRes = evaluateDeadwoodAndDiscard(hand, new Set(), {
        opponentMelds: [oppShortWithJK],
        teamMelds: [],
      });
      expect(evalRes.recommendedDiscard?.id).not.toBe('d6');
      const d6Score = evalRes.discardScores.find((s) => s.card.id === 'd6')!;
      expect(d6Score.score).toBeGreaterThanOrEqual(1000);
      expect(d6Score.reason.toLowerCase()).toContain('joker');
    });

    it('still allows Cheetah to tolerate a Joker-heist discard only when rushing close to Pukar (<= 4 cards) if all other cards are higher risk', () => {
      const oppShortWithJK = makeRunMeld('meld-short-jk', 'A', 'DIAMONDS', [
        { card: makeCard('md5', 'DIAMONDS', 5), repRank: 5 },
        { card: makeCard('jk-d6', null, 0, true), repRank: 6, isWild: true },
        { card: makeCard('md7', 'DIAMONDS', 7), repRank: 7 },
      ]);
      const oppPure12 = makeRunMeld('meld-pure-12', 'A', 'SPADES', [
        { card: makeCard('ms2', 'SPADES', 2), repRank: 2 },
        { card: makeCard('ms3', 'SPADES', 3), repRank: 3 },
        { card: makeCard('ms4', 'SPADES', 4), repRank: 4 },
        { card: makeCard('ms5', 'SPADES', 5), repRank: 5 },
        { card: makeCard('ms6', 'SPADES', 6), repRank: 6 },
        { card: makeCard('ms7', 'SPADES', 7), repRank: 7 },
        { card: makeCard('ms8', 'SPADES', 8), repRank: 8 },
        { card: makeCard('ms9', 'SPADES', 9), repRank: 9 },
        { card: makeCard('ms10', 'SPADES', 10), repRank: 10 },
        { card: makeCard('ms11', 'SPADES', 11), repRank: 11 },
        { card: makeCard('ms12', 'SPADES', 12), repRank: 12 },
        { card: makeCard('ms13', 'SPADES', 13), repRank: 13 },
      ]);

      const state = makeBaseState(1, [
        makeCard('d6', 'DIAMONDS', 6), // Joker heist
        makeCard('s14', 'SPADES', 14), // Completes 500-pt Pure 13! Must never discard!
      ]);
      state.melds.A = [oppShortWithJK, oppPure12];

      const plan = decideCheetahTurn(state, 1, createInitialBotMemory());
      expect(plan.discardAction.cardId).toBe('d6');
    });

    it('handles multi-meld precedence, empty oppMeld.cards fallback, and 6-card SET Joker replacement without inflating completesOpponent7', () => {
      // 1. Empty cards array with populated slots still detects Joker heist + purity restoration
      const emptyCardsRun: Meld = {
        ...makeRunMeld('meld-empty-cards', 'A', 'HEARTS', [
          { card: makeCard('eh3', 'HEARTS', 3), repRank: 3 },
          { card: makeCard('eh4', 'HEARTS', 4), repRank: 4 },
          { card: makeCard('eh5', 'HEARTS', 5), repRank: 5 },
          { card: makeCard('eh6', 'HEARTS', 6), repRank: 6 },
          { card: makeCard('jk-eh7', null, 0, true), repRank: 7, isWild: true },
          { card: makeCard('eh8', 'HEARTS', 8), repRank: 8 },
        ]),
        cards: [],
      };
      const emptyCardsEval = evaluateDeadwoodAndDiscard(
        [makeCard('h7', 'HEARTS', 7), makeCard('c9', 'CLUBS', 9)],
        new Set(),
        { opponentMelds: [emptyCardsRun], teamMelds: [] }
      );
      const h7EmptyScore = emptyCardsEval.discardScores.find((s) => s.card.id === 'h7')!;
      expect(h7EmptyScore.score).toBeGreaterThanOrEqual(1800);
      expect(h7EmptyScore.reason.toLowerCase()).toContain('joker');

      // 2. 6-card SET with Natural Joker: replacing JK keeps SET at 6 cards (not 7!), so score is 1000-level (not 1200+ completesOpponent7)
      const jkSet = makeCard('jk-set9', null, 0, true);
      const oppSet6WithJK: Meld = {
        id: 'meld-opp-set6-jk',
        team: 'A',
        type: 'SET',
        rank: 9,
        cards: [
          makeCard('s9a', 'SPADES', 9),
          makeCard('h9a', 'HEARTS', 9),
          makeCard('c9a', 'CLUBS', 9),
          makeCard('d9a', 'DIAMONDS', 9),
          makeCard('s9b', 'SPADES', 9),
          jkSet,
        ],
        slots: [
          { card: makeCard('s9a', 'SPADES', 9), representedRank: 9, representedSuit: 'SPADES', isWildcard: false },
          { card: makeCard('h9a', 'HEARTS', 9), representedRank: 9, representedSuit: 'HEARTS', isWildcard: false },
          { card: makeCard('c9a', 'CLUBS', 9), representedRank: 9, representedSuit: 'CLUBS', isWildcard: false },
          { card: makeCard('d9a', 'DIAMONDS', 9), representedRank: 9, representedSuit: 'DIAMONDS', isWildcard: false },
          { card: makeCard('s9b', 'SPADES', 9), representedRank: 9, representedSuit: 'SPADES', isWildcard: false },
          { card: jkSet, representedRank: 9, isWildcard: true },
        ],
        isPure: false,
        isClean: false,
        isPure13: false,
        points: 0,
      };
      const setEval = evaluateDeadwoodAndDiscard(
        [makeCard('h9-rep', 'HEARTS', 9), makeCard('c3', 'CLUBS', 3)],
        new Set(),
        { opponentMelds: [oppSet6WithJK], teamMelds: [] }
      );
      const h9SetScore = setEval.discardScores.find((s) => s.card.id === 'h9-rep')!;
      expect(h9SetScore.score).toBeGreaterThanOrEqual(1000);
      expect(h9SetScore.score).toBeLessThan(1200);

      // 3. Multi-meld precedence: Clean 7 + Joker heist beats Clean 7 alone, and rushing Cheetah keeps +80 over +60
      const oppPure6Clubs = makeRunMeld('meld-opp-c6', 'A', 'CLUBS', [
        { card: makeCard('mc3', 'CLUBS', 3), repRank: 3 },
        { card: makeCard('mc4', 'CLUBS', 4), repRank: 4 },
        { card: makeCard('mc5', 'CLUBS', 5), repRank: 5 },
        { card: makeCard('mc6', 'CLUBS', 6), repRank: 6 },
        { card: makeCard('mc7', 'CLUBS', 7), repRank: 7 },
        { card: makeCard('mc8', 'CLUBS', 8), repRank: 8 },
      ]);
      const oppDirty5Clubs = makeRunMeld('meld-opp-c5-jk', 'A', 'CLUBS', [
        { card: makeCard('dc7', 'CLUBS', 7), repRank: 7 },
        { card: makeCard('dc8', 'CLUBS', 8), repRank: 8 },
        { card: makeCard('jk-dc9', null, 0, true), repRank: 9, isWild: true },
        { card: makeCard('dc10', 'CLUBS', 10), repRank: 10 },
        { card: makeCard('dc11', 'CLUBS', 11), repRank: 11 },
      ]);
      const comboEval = evaluateDeadwoodAndDiscard(
        [makeCard('c9', 'CLUBS', 9), makeCard('d3', 'DIAMONDS', 3)],
        new Set(),
        { opponentMelds: [oppPure6Clubs, oppDirty5Clubs], teamMelds: [] }
      );
      const cleanOnlyEval = evaluateDeadwoodAndDiscard(
        [makeCard('c9', 'CLUBS', 9), makeCard('d3', 'DIAMONDS', 3)],
        new Set(),
        { opponentMelds: [oppPure6Clubs], teamMelds: [] }
      );
      expect(comboEval.discardScores.find((s) => s.card.id === 'c9')!.score).toBeGreaterThan(
        cleanOnlyEval.discardScores.find((s) => s.card.id === 'c9')!.score
      );
      const cheetahRushEval = evaluateDeadwoodAndDiscard(
        [makeCard('c9', 'CLUBS', 9), makeCard('d3', 'DIAMONDS', 3)],
        new Set(),
        {
          personality: 'CHEETAH',
          isCloseToPukar: true,
          opponentMelds: [oppPure6Clubs, oppDirty5Clubs],
          teamMelds: [],
        }
      );
      expect(cheetahRushEval.discardScores.find((s) => s.card.id === 'c9')!.score).toBeGreaterThanOrEqual(80);
    });
  });

  describe('Fix #2: sameRankCount counts distinct suits (not exact same-suit duplicates)', () => {
    it('gives zero pair/triplet bonus to identical same-suit duplicate cards [11♦, 11♦]', () => {
      const hand = [
        makeCard('d11a', 'DIAMONDS', 11),
        makeCard('d11b', 'DIAMONDS', 11),
        makeCard('s9', 'SPADES', 9),
        makeCard('h9', 'HEARTS', 9), // Real distinct-suit pair!
      ];

      const evalRes = evaluateDeadwoodAndDiscard(hand, new Set(), {
        teamMelds: [],
        opponentMelds: [],
      });

      const d11Score = evalRes.discardScores.find((s) => s.card.id === 'd11a')!;
      const s9Score = evalRes.discardScores.find((s) => s.card.id === 's9')!;

      expect(d11Score.reason.toLowerCase()).not.toContain('pair');
      expect(d11Score.reason.toLowerCase()).not.toContain('triplet');
      expect(s9Score.reason.toLowerCase()).toContain('pair');
      expect(d11Score.score).toBeLessThan(s9Score.score);
    });

    it('scores [13♣, 13♣, 13♦] as a pair (2 distinct suits), NOT a triplet/set', () => {
      const hand = [
        makeCard('c13a', 'CLUBS', 13),
        makeCard('c13b', 'CLUBS', 13),
        makeCard('d13', 'DIAMONDS', 13),
        makeCard('h8', 'HEARTS', 8),
        makeCard('s8', 'SPADES', 8),
        makeCard('c8', 'CLUBS', 8), // Real 3-distinct-suit triplet!
      ];

      const evalRes = evaluateDeadwoodAndDiscard(hand, new Set(), {
        teamMelds: [],
        opponentMelds: [],
      });

      const d13Score = evalRes.discardScores.find((s) => s.card.id === 'd13')!;
      const c13aScore = evalRes.discardScores.find((s) => s.card.id === 'c13a')!;
      const h8Score = evalRes.discardScores.find((s) => s.card.id === 'h8')!;

      expect(d13Score.reason.toLowerCase()).not.toContain('triplet');
      expect(d13Score.reason.toLowerCase()).toContain('pair');
      expect(c13aScore.reason.toLowerCase()).not.toContain('triplet');
      expect(c13aScore.reason.toLowerCase()).toContain('pair');
      expect(h8Score.reason.toLowerCase()).toContain('triplet');
    });

    it('prevents Harsh from preferring duplicate [11♦, 11♦] over denying Team A 5-card pure Hearts run with 9♥ (snap 68 regression)', () => {
      const oppHeartsPure5 = makeRunMeld('meld-r9-A-7', 'A', 'HEARTS', [
        { card: makeCard('mh10', 'HEARTS', 10), repRank: 10 },
        { card: makeCard('mh11', 'HEARTS', 11), repRank: 11 },
        { card: makeCard('mh12', 'HEARTS', 12), repRank: 12 },
        { card: makeCard('mh13', 'HEARTS', 13), repRank: 13 },
        { card: makeCard('mh14', 'HEARTS', 14), repRank: 14 },
      ]);
      const state = makeBaseState(3, [
        makeCard('h9', 'HEARTS', 9), // Directly feeds Team A's 5-card pure 10♥-14♥!
        makeCard('d11a', 'DIAMONDS', 11), // Exact duplicate — NOT a real set pair!
        makeCard('d11b', 'DIAMONDS', 11),
        makeCard('c9', 'CLUBS', 9),
      ]);
      const oppClubsPure7 = makeRunMeld('meld-r9-A-2', 'A', 'CLUBS', [
        { card: makeCard('mc2', 'CLUBS', 2), repRank: 2 },
        { card: makeCard('mc3', 'CLUBS', 3), repRank: 3 },
        { card: makeCard('mc4', 'CLUBS', 4), repRank: 4 },
        { card: makeCard('mc5', 'CLUBS', 5), repRank: 5 },
        { card: makeCard('mc6', 'CLUBS', 6), repRank: 6 },
        { card: makeCard('mc7', 'CLUBS', 7), repRank: 7 },
        { card: makeCard('mc8', 'CLUBS', 8), repRank: 8 },
      ]);
      const teamBHearts5 = makeRunMeld('meld-r9-B-3', 'B', 'HEARTS', [
        { card: makeCard('bh5', 'HEARTS', 5), repRank: 5 },
        { card: makeCard('bh6', 'HEARTS', 6), repRank: 6 },
        { card: makeCard('bh7', 'HEARTS', 7), repRank: 7 },
        { card: makeCard('bh8', 'HEARTS', 8), repRank: 8 },
        { card: makeCard('bh9', 'HEARTS', 9), repRank: 9 },
      ]);
      state.melds.A = [oppHeartsPure5, oppClubsPure7];
      state.melds.B = [teamBHearts5];

      const plan = decideTheLongTermGuyTurn(state, 3, createInitialBotMemory());
      expect(['d11a', 'd11b']).toContain(plan.discardAction.cardId);
    });
  });

  describe('Fix #6: Cross-bot bugs across fast_chachi, the_long_term_guy, cheetah, and the_jadugar', () => {
    const otherBots: Array<{
      name: string;
      decide: (state: GameState, botIndex: number, memory: ReturnType<typeof createInitialBotMemory>) => ReturnType<typeof decideFastChachiTurn>;
    }> = [
      { name: 'fast_chachi', decide: decideFastChachiTurn },
      { name: 'the_long_term_guy', decide: decideTheLongTermGuyTurn },
      { name: 'cheetah', decide: decideCheetahTurn },
      { name: 'the_jadugar', decide: decideTheJadugarTurn },
    ];

    for (const bot of otherBots) {
      it(`${bot.name}: excludes already-melded partner pickups from partnerKnownCards when deciding cross-suit 2`, () => {
        const memory = createInitialBotMemory();
        const meldedPartner9S = makeCard('p3-s9-melded', 'SPADES', 9);
        memory.bottomPickupsByPlayer[3] = [meldedPartner9S];

        const existingOpenHearts = makeRunMeld('meld-b-open-h', 'B', 'HEARTS', [
          { card: makeCard('mh7', 'HEARTS', 7), repRank: 7 },
          { card: makeCard('mh8', 'HEARTS', 8), repRank: 8 },
          { card: makeCard('mh9', 'HEARTS', 9), repRank: 9 },
        ]);
        const existingSpadesSetWithPartnerCard: Meld = {
          id: 'meld-b-set9',
          team: 'B',
          type: 'SET',
          rank: 9,
          cards: [
            meldedPartner9S,
            makeCard('mh9-set', 'HEARTS', 9),
            makeCard('mc9-set', 'CLUBS', 9),
          ],
          slots: [
            { card: meldedPartner9S, representedRank: 9, representedSuit: 'SPADES', isWildcard: false },
            { card: makeCard('mh9-set', 'HEARTS', 9), representedRank: 9, representedSuit: 'HEARTS', isWildcard: false },
            { card: makeCard('mc9-set', 'CLUBS', 9), representedRank: 9, representedSuit: 'CLUBS', isWildcard: false },
          ],
          isPure: false,
          isClean: false,
          isPure13: false,
          points: 0,
        };

        const state = makeBaseState(1, [
          makeCard('s10', 'SPADES', 10),
          makeCard('s11', 'SPADES', 11),
          makeCard('c2', 'CLUBS', 2), // Cross-suit 2 must NOT be used based on already-melded 9♠!
          makeCard('d6', 'DIAMONDS', 6),
          makeCard('d12', 'DIAMONDS', 12),
        ]);
        state.melds.B = [existingOpenHearts, existingSpadesSetWithPartnerCard];

        const plan = bot.decide(state, 1, memory);
        const usedCrossSuit2InNewSpadesRun = plan.meldActions.some(
          (a) =>
            a.type === 'PLAY_NEW_MELD' &&
            a.cardIds.includes('c2') &&
            a.cardIds.includes('s10') &&
            a.cardIds.includes('s11')
        );
        expect(usedCrossSuit2InNewSpadesRun).toBe(false);
      });
    }

    it('the_long_term_guy does not double-count pickedUpCard when replacing a Natural Joker in virtualMelds (stays 6 cards, does not falsely open duplicate run)', () => {
      const jk = makeCard('jk-s5', null, 0, true);
      // Team B has a 6-card Spades run with JK at slot 5.
      // Replacing JK with s5 keeps the run at 6 cards (INCOMPLETE < 7), NOT 7 cards!
      // If JK is double-counted in nextVirtualMeld.cards, cards.length becomes 7 (isLargestRunComplete = true),
      // causing Harsh to wrongly open the overlapping duplicate run [s4, s5b, s6] in the same turn!
      const teamBSpades6WithJK = makeRunMeld('meld-b-jk6', 'B', 'SPADES', [
        { card: makeCard('ms3', 'SPADES', 3), repRank: 3 },
        { card: makeCard('ms4', 'SPADES', 4), repRank: 4 },
        { card: jk, repRank: 5, isWild: true },
        { card: makeCard('ms6', 'SPADES', 6), repRank: 6 },
        { card: makeCard('ms7', 'SPADES', 7), repRank: 7 },
        { card: makeCard('ms8', 'SPADES', 8), repRank: 8 },
      ]);

      const state = makeBaseState(3, [
        makeCard('s5-rep', 'SPADES', 5), // Replaces JK -> run stays 6 cards (pure)
        makeCard('s4-dup', 'SPADES', 4),
        makeCard('s5-dup', 'SPADES', 5),
        makeCard('s6-dup', 'SPADES', 6),
        makeCard('c4', 'CLUBS', 4),
        makeCard('d9', 'DIAMONDS', 9),
      ]);
      state.melds.B = [teamBSpades6WithJK];

      const plan = decideTheLongTermGuyTurn(state, 3, createInitialBotMemory());
      expect(plan.meldActions.some((a) => a.type === 'ADD_TO_MELD' && a.meldId === 'meld-b-jk6')).toBe(true);
      const opensDuplicateRun = plan.meldActions.some(
        (a) =>
          a.type === 'PLAY_NEW_MELD' &&
          a.cardIds.includes('s4-dup') &&
          a.cardIds.includes('s5-dup') &&
          a.cardIds.includes('s6-dup')
      );
      expect(opensDuplicateRun).toBe(false);
    });

    it('collectTableCardIds and filterActivePartnerKnownCards handle slots-only melds, undefined melds, discards, and melded cards', () => {
      expect(collectTableCardIds(undefined).size).toBe(0);

      const slotOnlyCard = makeCard('slot-only', 'SPADES', 8);
      const cardOnly = makeCard('card-only', 'HEARTS', 4);
      const discarded = makeCard('disc-1', 'CLUBS', 7);
      const active = makeCard('active-1', 'DIAMONDS', 10);

      const tableIds = collectTableCardIds({
        A: [
          {
            id: 'm1',
            team: 'A',
            type: 'RUN',
            suit: 'SPADES',
            cards: [cardOnly],
            slots: [{ card: slotOnlyCard, representedRank: 8, isWildcard: false }],
          },
        ],
      });
      expect(tableIds.has('slot-only')).toBe(true);
      expect(tableIds.has('card-only')).toBe(true);

      const filtered = filterActivePartnerKnownCards(
        [slotOnlyCard, discarded, active],
        [discarded],
        tableIds
      );
      expect(filtered.map((c) => c.id)).toEqual(['active-1']);
    });
  });

  describe('Multi-bot simulation regression invariants', () => {
    it('completes multi-round simulations across all 5 bot personalities (4-bot and 6-bot) with zero draw/discard errors and zero voluntary Joker-heist feeds when safe alternatives exist', () => {
      const lineups: BotPersonality[][] = [
        ['smart_chacha', 'fast_chachi', 'cheetah', 'the_long_term_guy'],
        ['the_jadugar', 'fast_chachi', 'the_long_term_guy', 'cheetah'],
        ['smart_chacha', 'fast_chachi', 'the_jadugar', 'the_long_term_guy'],
        ['cheetah', 'the_long_term_guy', 'fast_chachi', 'the_jadugar'],
        ['smart_chacha', 'the_jadugar', 'fast_chachi', 'the_long_term_guy', 'cheetah', 'fast_chachi'],
      ];

      let totalTurns = 0;
      let totalVoluntaryJokerHeistsFed = 0;

      for (const lineup of lineups) {
        let state = dealInitialState(lineup.length as 4 | 6);
        let memory = createInitialBotMemory();

        for (let t = 0; t < 60 && !state.isRoundOver; t++) {
          const activeIdx = state.currentPlayerIndex;
          const personality = lineup[activeIdx];
          const team = state.players[activeIdx].team;
          const oppTeam = team === 'A' ? 'B' : 'A';

          if (state.phase === 'DRAW') {
            const plan = decideBotTurn(state, activeIdx, personality, memory);
            const prev = state;
            const res = pukarReducer(state, plan.drawAction);
            expect(res.error).toBeUndefined();
            state = res.state;
            memory = updateBotMemory(memory, prev, state, plan.drawAction, activeIdx);
          }

          if (state.phase === 'MELD') {
            const plan = decideBotTurn(state, activeIdx, personality, memory);
            for (const act of plan.meldActions) {
              const prev = state;
              const res = pukarReducer(state, act);
              if (!res.error) {
                state = res.state;
                memory = updateBotMemory(memory, prev, state, act, activeIdx);
              }
            }

            if (
              state.initialHandSizeThisTurn === 0 &&
              state.pukarPool.length >= 1 &&
              state.players[activeIdx].hand.length === 13
            ) {
              const idx = selectBotPukarDeck(state, activeIdx, personality);
              if (idx > 0) {
                const res = pukarReducer(state, { type: 'SELECT_PUKAR_DECK', deckIndex: idx });
                if (!res.error) state = res.state;
              }
            }
          }

          if (state.phase === 'MELD' || state.phase === 'DISCARD') {
            const plan = decideBotTurn(state, activeIdx, personality, memory);
            const prev = state;
            const discarded = state.players[activeIdx].hand.find(
              (c) => c.id === plan.discardAction.cardId
            );
            const oppMelds = state.melds[oppTeam];
            if (discarded && oppMelds.length > 0 && state.players[activeIdx].hand.length > 4) {
              const feedsJK = oppMelds.some((m) => {
                if (m.type !== 'RUN' || m.suit !== discarded.suit) return false;
                return m.slots.some(
                  (s) => s.isWildcard && s.card.isNaturalJoker && s.representedRank === discarded.rank
                );
              });
              const disallowedId =
                state.cardsPickedUpThisTurn?.length === 1 &&
                state.initialHandSizeThisTurn !== 1 &&
                state.players[activeIdx].hand.length > 1
                  ? state.cardsPickedUpThisTurn[0]
                  : undefined;
              const hasSafeAlt = state.players[activeIdx].hand.some((alt) => {
                if (alt.id === discarded.id || alt.id === disallowedId || alt.isJoker || alt.rank === 2) {
                  return false;
                }
                const altEval = evaluateDeadwoodAndDiscard([alt], new Set(), {
                  opponentMelds: oppMelds,
                  teamMelds: state.melds[team],
                });
                const altScore = altEval.discardScores[0];
                return altScore && altScore.score < 1000;
              });
              if (feedsJK && hasSafeAlt) {
                totalVoluntaryJokerHeistsFed++;
              }
            }

            const res = pukarReducer(state, plan.discardAction);
            expect(res.error).toBeUndefined();
            state = res.state;
            memory = updateBotMemory(memory, prev, state, plan.discardAction, activeIdx);
            totalTurns++;
          }
        }
      }

      expect(totalTurns).toBeGreaterThan(20);
      expect(totalVoluntaryJokerHeistsFed).toBe(0);
    });
  });

  describe('Fix #5: Intermediate denial bump for feeding opponent runs approaching milestones (5->6, 11->12)', () => {
    it('penalizes growing a pure 5-card opponent run to 6 cards (9♥ on 10♥-14♥) strictly more than extending a 7-card pure run (9♣ on 2♣-8♣)', () => {
      const oppHeartsPure5 = makeRunMeld('meld-h5', 'A', 'HEARTS', [
        { card: makeCard('mh10', 'HEARTS', 10), repRank: 10 },
        { card: makeCard('mh11', 'HEARTS', 11), repRank: 11 },
        { card: makeCard('mh12', 'HEARTS', 12), repRank: 12 },
        { card: makeCard('mh13', 'HEARTS', 13), repRank: 13 },
        { card: makeCard('mh14', 'HEARTS', 14), repRank: 14 },
      ]);
      const oppClubsPure7 = makeRunMeld('meld-c7', 'A', 'CLUBS', [
        { card: makeCard('mc2', 'CLUBS', 2), repRank: 2 },
        { card: makeCard('mc3', 'CLUBS', 3), repRank: 3 },
        { card: makeCard('mc4', 'CLUBS', 4), repRank: 4 },
        { card: makeCard('mc5', 'CLUBS', 5), repRank: 5 },
        { card: makeCard('mc6', 'CLUBS', 6), repRank: 6 },
        { card: makeCard('mc7', 'CLUBS', 7), repRank: 7 },
        { card: makeCard('mc8', 'CLUBS', 8), repRank: 8 },
      ]);

      const evalRes = evaluateDeadwoodAndDiscard(
        [makeCard('h9', 'HEARTS', 9), makeCard('c9', 'CLUBS', 9)],
        new Set(),
        { opponentMelds: [oppHeartsPure5, oppClubsPure7], teamMelds: [] }
      );
      const h9Score = evalRes.discardScores.find((s) => s.card.id === 'h9')!;
      const c9Score = evalRes.discardScores.find((s) => s.card.id === 'c9')!;
      expect(h9Score.score).toBeGreaterThan(c9Score.score);
      expect(h9Score.score).toBeGreaterThanOrEqual(450);
      expect(evalRes.recommendedDiscard?.id).toBe('c9');
    });

    it('ranks pure 11->12 > pure 5->6 > dirty 5->6 > normal run feed', () => {
      const oppPure11 = makeRunMeld(
        'meld-s11',
        'A',
        'SPADES',
        [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((r) => ({
          card: makeCard(`ms${r}`, 'SPADES', r as Rank),
          repRank: r,
        }))
      );
      const oppPure5 = makeRunMeld(
        'meld-h5',
        'A',
        'HEARTS',
        [5, 6, 7, 8, 9].map((r) => ({
          card: makeCard(`mh${r}`, 'HEARTS', r as Rank),
          repRank: r,
        }))
      );
      const oppDirty5 = makeRunMeld('meld-d5', 'A', 'DIAMONDS', [
        { card: makeCard('md3', 'DIAMONDS', 3), repRank: 3 },
        { card: makeCard('md4', 'DIAMONDS', 4), repRank: 4 },
        { card: makeCard('jk-d5', null, 0, true), repRank: 5, isWild: true },
        { card: makeCard('md6', 'DIAMONDS', 6), repRank: 6 },
        { card: makeCard('md7', 'DIAMONDS', 7), repRank: 7 },
      ]);
      const oppPure7 = makeRunMeld(
        'meld-c7',
        'A',
        'CLUBS',
        [7, 8, 9, 10, 11, 12, 13].map((r) => ({
          card: makeCard(`mc${r}`, 'CLUBS', r as Rank),
          repRank: r,
        }))
      );

      // Use distinct ranks and suits so hand-set bonuses do not confound run-feed penalties.
      const testHand = () => [
        makeCard('s13', 'SPADES', 13), // pure 11->12
        makeCard('h10', 'HEARTS', 10), // pure 5->6
        makeCard('d8', 'DIAMONDS', 8), // dirty 5->6
        makeCard('c6', 'CLUBS', 6), // pure 7->8 (already scored)
      ];

      // Default (non-Sid)
      const evalRes = evaluateDeadwoodAndDiscard(
        testHand(),
        new Set(),
        { opponentMelds: [oppPure11, oppPure5, oppDirty5, oppPure7], teamMelds: [] }
      );
      const scoreOf = (id: string) => evalRes.discardScores.find((s) => s.card.id === id)!.score;
      expect(scoreOf('s13')).toBeGreaterThan(scoreOf('h10'));
      expect(scoreOf('h10')).toBeGreaterThan(scoreOf('d8'));
      expect(scoreOf('d8')).toBeGreaterThan(scoreOf('c6'));

      // SMART_CHACHA (Sid) preserves the same ordering above his +450 baseline feed penalty
      const sidEval = evaluateDeadwoodAndDiscard(
        testHand(),
        new Set(),
        {
          personality: 'SMART_CHACHA',
          opponentMelds: [oppPure11, oppPure5, oppDirty5, oppPure7],
          teamMelds: [],
        }
      );
      const sidScoreOf = (id: string) => sidEval.discardScores.find((s) => s.card.id === id)!.score;
      expect(sidScoreOf('s13')).toBeGreaterThan(sidScoreOf('h10'));
      expect(sidScoreOf('h10')).toBeGreaterThan(sidScoreOf('d8'));
      expect(sidScoreOf('d8')).toBeGreaterThan(sidScoreOf('c6'));
    });

    it('keeps Cheetah rush-tolerant when close to Pukar (<= 4 cards) on 5->6 and 11->12 feeds', () => {
      const oppPure11 = makeRunMeld(
        'meld-s11',
        'A',
        'SPADES',
        [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((r) => ({
          card: makeCard(`ms${r}`, 'SPADES', r as Rank),
          repRank: r,
        }))
      );
      const evalRes = evaluateDeadwoodAndDiscard(
        [makeCard('s13', 'SPADES', 13), makeCard('d3', 'DIAMONDS', 3)],
        new Set(),
        {
          personality: 'CHEETAH',
          isCloseToPukar: true,
          opponentMelds: [oppPure11],
          teamMelds: [],
        }
      );
      expect(evalRes.discardScores.find((s) => s.card.id === 's13')!.score).toBeLessThan(200);
    });
  });
});
