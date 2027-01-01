/**
 * Fast Chachi Strategy Engine
 *
 * Characteristics:
 * - Most reckless player.
 * - Discard Hoarder: Whenever discard pile has 3 or more cards, she unconditionally picks up and hoards them!
 * - Run preference: Strongly favors extreme ends: A-2-3 (or 1-2-3) or A-K-Q (or Q-K-A) over middle sequences.
 * - Aggressive sequence opening: If running low on cards, opens more sequences.
 * - Reckless discard: Might throw cards helpful to opponents, but NEVER throws a wildcard (rank 2 or Natural Joker).
 */
import { GameAction, GameState, Team } from '../../types';
import { BotMemory, BotTurnPlan } from '../types';
import { canAddCardsToMeld } from '../../meld-validator';
import {
  findBestMeldPlan,
  evaluateDeadwoodAndDiscard,
  evaluateDiscardPilePickup,
  collectTableCardIds,
  filterActivePartnerKnownCards,
} from '../hand-analyzer';

export function decideFastChachiTurn(
  state: GameState,
  botIndex: number,
  memory?: BotMemory
): BotTurnPlan {
  const player = state.players[botIndex];
  const hand = player.hand || [];
  const team = player.team;
  const myTeamMelds = state.melds[team] || [];
  const opponentTeam: Team = team === 'A' ? 'B' : 'A';
  const opponentMelds = state.melds[opponentTeam] || [];
  const allTableMelds = [...myTeamMelds, ...opponentMelds];
  const isBoardOpen = allTableMelds.length > 0;
  const isTeamOpen = Boolean(state.hasOpened?.[team] || myTeamMelds.length > 0 || myTeamMelds.some((m) => m.isPure));

  // 1. DRAW PHASE DECISION
  let drawAction: { type: 'DRAW_FROM_STOCK' } | { type: 'TAKE_DISCARD' } = {
    type: 'DRAW_FROM_STOCK',
  };

  if (state.phase === 'DRAW' && state.discardPile.length > 0) {
    if (
      evaluateDiscardPilePickup(hand, state.discardPile, myTeamMelds, {
        personality: 'FAST_CHACHI',
        pukarPoolCount: state.pukarPool.length,
        allTableMelds,
        isBoardOpen,
        isTeamOpen,
        stockDeckCount: state.stockDeck.length,
        botTeam: team,
      })
    ) {
      drawAction = { type: 'TAKE_DISCARD' };
    } else {
      drawAction = { type: 'DRAW_FROM_STOCK' };
    }
  }

  // Fallback: If stock deck is exhausted and discard pile has cards, must take discard pile
  if (state.stockDeck.length === 0 && state.discardPile.length > 0) {
    drawAction = { type: 'TAKE_DISCARD' };
  } else if (state.discardPile.length === 0 && state.stockDeck.length > 0) {
    drawAction = { type: 'DRAW_FROM_STOCK' };
  }

  // 2. MELD PHASE DECISION (Favor extreme runs A-2-3 and A-K-Q)
  const isFinishingForPukar = hand.length === 1;
  const disallowedCardId =
    (state.cardsPickedUpThisTurn &&
    state.cardsPickedUpThisTurn.length === 1 &&
    state.initialHandSizeThisTurn !== 1 &&
    !isFinishingForPukar
      ? state.cardsPickedUpThisTurn[0]
      : undefined) ??
    (drawAction.type === 'TAKE_DISCARD' && state.discardPile.length === 1 && !isFinishingForPukar
      ? state.discardPile[0]?.id
      : undefined);

  const partnerIndex = state.players.findIndex(
    (p, idx) => idx !== botIndex && p.team === team
  );
  const partner = partnerIndex >= 0 ? state.players[partnerIndex] : undefined;
  const partnerCardCount = partner
    ? ((partner as any).cardCount ?? partner.hand?.length ?? 0)
    : undefined;
  const tableCardIds = collectTableCardIds(state.melds);
  const partnerPickups = partnerIndex >= 0 && memory ? (memory.bottomPickupsByPlayer[partnerIndex] || []) : [];
  const partnerDiscards = partnerIndex >= 0 && memory ? (memory.discardsByPlayer[partnerIndex] || []) : [];
  const partnerKnownCards = filterActivePartnerKnownCards(
    partnerPickups,
    partnerDiscards,
    tableCardIds
  );

  const isCloseToPukar = hand.length <= 3;
  const isFinalTurn =
    state.roundStatus === 'FINAL_TURN' || Boolean(state.lastTurnTriggeredByDeckExhaust);
  const meldPlan = findBestMeldPlan(hand, myTeamMelds, {
    disallowedCardId,
    preserveDiscardCard: true,
    isCloseToPukar,
    isFinalTurn,
    allTableMelds,
    requirePure: !isTeamOpen,
    partnerKnownCards,
    partnerCardCount,
  });

  // Sort candidate melds: pure runs always take precedence over dirty melds!
  // Among runs of same purity, extreme runs (containing Ace/3 or Ace/King) come first.
  meldPlan.meldsToPlay.sort((a, b) => {
    if (a.isPure && !b.isPure) return -1;
    if (!a.isPure && b.isPure) return 1;
    const aIsExtreme = a.cards.some((c) => c.rank === 14 || c.rank === 3 || c.rank === 13);
    const bIsExtreme = b.cards.some((c) => c.rank === 14 || c.rank === 3 || c.rank === 13);
    if (aIsExtreme && !bIsExtreme) return -1;
    if (!aIsExtreme && bIsExtreme) return 1;
    return b.score - a.score;
  });

  const meldActions: GameAction[] = [];
  for (const newMeld of meldPlan.meldsToPlay) {
    meldActions.push({
      type: 'PLAY_NEW_MELD',
      cardIds: newMeld.cards.map((c) => c.id),
    });
  }

  for (const addition of meldPlan.additionsToPlay) {
    meldActions.push({
      type: 'ADD_TO_MELD',
      meldId: addition.meldId,
      cardIds: addition.cardIds,
    });
  }

  // 3. DISCARD PHASE DECISION
  const remainingHand = hand.filter((c) => !meldPlan.usedCardIds.has(c.id));
  const nextPlayerIndex = (botIndex + 1) % state.playerCount;
  const nextPlayer = state.players[nextPlayerIndex];
  const isNextPlayerOpponent = nextPlayer && nextPlayer.team === opponentTeam;
  const nextOpponentCardCount = isNextPlayerOpponent
    ? ((nextPlayer as any).cardCount ?? nextPlayer.hand?.length ?? 0)
    : undefined;
  const anyOpponentOnTwoOrFewer = state.players.some(
    (p) => p.team === opponentTeam && (((p as any).cardCount ?? p.hand?.length ?? 0) <= 2)
  );
  const opponentNeedsLockdown =
    (nextOpponentCardCount !== undefined && nextOpponentCardCount <= 2) || anyOpponentOnTwoOrFewer;

  const discardEval = evaluateDeadwoodAndDiscard(
    remainingHand.length > 0 ? remainingHand : hand,
    new Set(),
    {
      disallowedCardId,
      preferredExtremeRuns: true, // bias: protect low sequence (A, 2, 3, 4, 5) and high sequence (10..A)
      teamMelds: myTeamMelds,
      opponentMelds: state.melds[opponentTeam] || [],
      isCloseToPukar,
      isFinalTurn,
      nextOpponentCardCount,
      opponentNeedsLockdown,
      discardPile: state.discardPile,
    }
  );

  // Personality nuance: Fast Chachi really hates the rank 3 card!
  // Unless a 3 directly connects in her own hand/team sequence or an opponent's sequence,
  // she prefers throwing it out over other discards.
  const candidatePool = remainingHand.length > 0 ? remainingHand : hand;
  const hatedThreeToDiscard = candidatePool.find((c) => {
    if (c.rank !== 3) return false;
    if (disallowedCardId && c.id === disallowedCardId) return false;

    const connectsInOwnHand = candidatePool.some(
      (other) =>
        other.id !== c.id &&
        other.suit === c.suit &&
        Math.abs(other.rank - 3) <= 1
    );
    const connectsToTeamMeld = myTeamMelds.some((m) =>
      canAddCardsToMeld(m, [c]).valid
    );
    const connectsToOpponentMeld = opponentMelds.some((m) =>
      canAddCardsToMeld(m, [c]).valid
    );

    return !connectsInOwnHand && !connectsToTeamMeld && !connectsToOpponentMeld;
  });

  const cardToDiscard =
    hatedThreeToDiscard ||
    discardEval.recommendedDiscard ||
    remainingHand.find((c) => !disallowedCardId || c.id !== disallowedCardId) ||
    hand.find((c) => !disallowedCardId || c.id !== disallowedCardId) ||
    hand[0];

  return {
    drawAction,
    meldActions,
    discardAction: {
      type: 'DISCARD_CARD',
      cardId: cardToDiscard.id,
    },
    pukarDeckIndex: 0,
    reasoning: 'Chachi: Reckless hoarder with extreme run (A-2-3/A-K-Q) bias',
  };
}
