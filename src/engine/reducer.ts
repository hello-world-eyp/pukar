import {
  Card,
  GameAction,
  GameState,
  Meld,
  RoundStatus,
  TurnPhase,
  RoundHistoryEntry,
  isWildcard,
  isNaturalJoker,
  MatchStats,
  MeldCardAddition,
} from './types';
import { dealInitialState, shuffleDeck } from './deck';
import {
  validateNewMeld,
  canAddCardsToMeld,
  evaluateMeldScore,
  isPureRun,
  hasTeamOpened,
} from './meld-validator';
import {
  createInitialPlayerStats,
  createInitialMatchStats,
  describeSequence,
} from './match-analytics';

/**
 * Calculates end-of-round points for both teams based on melds on the table
 * and claimed Pukars (+50 points each).
 */
function calculateRoundEndScores(state: GameState): {
  roundScores: { A: number; B: number };
  totalScores: { A: number; B: number };
} {
  try {
    const pukarsA = state.pukarsClaimed?.A ?? 0;
    const pukarsB = state.pukarsClaimed?.B ?? 0;

    const meldPointsA = (state.melds?.A ?? []).reduce(
      (sum, m) => {
        try {
          return sum + (m.points ?? evaluateMeldScore(m).points);
        } catch {
          return sum;
        }
      },
      0
    );
    const meldPointsB = (state.melds?.B ?? []).reduce(
      (sum, m) => {
        try {
          return sum + (m.points ?? evaluateMeldScore(m).points);
        } catch {
          return sum;
        }
      },
      0
    );

    const roundScoreA = meldPointsA + pukarsA * 50;
    const roundScoreB = meldPointsB + pukarsB * 50;

    // Base total from prior rounds (subtracting any mid-round Pukars already added to totalScores during this round)
    const baseTotalA = state.totalScores ? state.totalScores.A - pukarsA * 50 : 0;
    const baseTotalB = state.totalScores ? state.totalScores.B - pukarsB * 50 : 0;

    return {
      roundScores: { A: roundScoreA, B: roundScoreB },
      totalScores: { A: baseTotalA + roundScoreA, B: baseTotalB + roundScoreB },
    };
  } catch (err) {
    console.error('Error calculating round end scores:', err);
    return {
      roundScores: { A: 0, B: 0 },
      totalScores: state.totalScores ? { ...state.totalScores } : { A: 0, B: 0 },
    };
  }
}

/**
 * Pure game engine reducer for Pukar Card Game.
 * Deterministic, immutable state transitions with zero DOM/React dependencies.
 */
export function pukarReducer(
  state: GameState,
  action: GameAction
): { state: GameState; error?: string } {
  try {
    if (!state) {
      return { state, error: 'Cannot reduce undefined game state' };
    }
    if (!action || !action.type) {
      return { state, error: 'Invalid or missing action' };
    }

    switch (action.type) {
      case 'DRAW_FROM_STOCK':
      case 'DRAW_CARD': {
        const source =
          action.type === 'DRAW_CARD' ? action.source ?? 'DECK' : 'DECK';

        if (source === 'BOTTOM' || source === 'DISCARD') {
          return handleTakeDiscard(state);
        } else {
          return handleDrawFromStock(state);
        }
      }

      case 'TAKE_DISCARD': {
        return handleTakeDiscard(state);
      }

      case 'PLAY_NEW_MELD': {
        return handlePlayNewMeld(
          state,
          action.cardIds,
          action.jokerRepresentedRank
        );
      }

      case 'ADD_TO_MELD': {
        return handleAddToMeld(
          state,
          action.meldId,
          action.cardIds,
          action.jokerRepresentedRank
        );
      }

      case 'DISCARD_CARD': {
        return handleDiscardCard(state, action.cardId);
      }

      case 'START_NEXT_ROUND': {
        return handleStartNextRound(state);
      }

      case 'RESET_GAME': {
        return handleResetGame(state, action.playerCount, action.playerNames);
      }

      case 'OPTIMIZE_DECK_ORDER': {
        return handleOptimizeDeckOrder(state);
      }

      case 'SELECT_PUKAR_DECK': {
        return handleSelectPukarDeck(state, action.deckIndex);
      }

      case 'TRIGGER_FRUSTRATION': {
        return handleTriggerFrustration(state, action.playerName);
      }

      case 'CLEAR_FRUSTRATION': {
        return handleClearFrustration(state);
      }

      default:
        return {
          state,
          error: `Unknown action type: ${(action as any).type}`,
        };
    }
  } catch (err) {
    const errorMsg = err instanceof Error ? err.message : String(err);
    console.error(`Reducer error processing action ${action?.type}:`, err);
    return {
      state,
      error: `Reducer error: ${errorMsg}`,
    };
  }
}

function handleDrawFromStock(state: GameState): {
  state: GameState;
  error?: string;
} {
  if (state.roundStatus === 'ROUND_OVER' || state.roundStatus === 'GAME_OVER') {
    return { state, error: 'Cannot draw: round is already over' };
  }
  if (state.phase !== 'DRAW') {
    return { state, error: `Cannot draw: current phase is ${state.phase}` };
  }
  if (state.stockDeck.length === 0) {
    if (state.discardPile.length === 0) {
      return {
        state: {
          ...state,
          roundStatus: 'ROUND_OVER',
          isRoundOver: true,
        },
      };
    }
    return { state, error: 'Stock deck is empty' };
  }

  const activePlayer = state.players[state.currentPlayerIndex];
  if (!activePlayer || !Array.isArray(activePlayer.hand)) {
    return { state, error: 'Active player not found' };
  }

  const initialHandSize = activePlayer.hand.length;
  const drawnCard = state.stockDeck[0];
  let remainingStock = state.stockDeck.slice(1);
  let pukarPool = [...state.pukarPool];
  let lastTurnTriggeredByDeckExhaust = state.lastTurnTriggeredByDeckExhaust ?? false;

  // When the last card is picked up from the stock deck, remainingStock becomes empty ([]).
  // The Pukar deck is NOT moved to the normal deck during this player's turn, so the player
  // still has the opportunity to show and claim a Pukar.
  // Replenishment occurs in handleDiscardCard once the player has finished their turn.

  const updatedPlayers = state.players.map((p, idx) => {
    if (idx !== state.currentPlayerIndex) return p;
    return {
      ...p,
      hand: [...p.hand, drawnCard],
    };
  });

  const nextState: GameState = {
    ...state,
    stockDeck: remainingStock,
    pukarPool,
    pukars: pukarPool,
    players: updatedPlayers,
    phase: 'MELD',
    turnPhase: 'MELD',
    lastTurnTriggeredByDeckExhaust,
    lastPickedUpCard: null,
    newlyPickedUpCardIds: [drawnCard.id],
    cardsPickedUpThisTurn: [],
    initialHandSizeThisTurn: initialHandSize,
  };

  return { state: nextState };
}

function handleTakeDiscard(state: GameState): {
  state: GameState;
  error?: string;
} {
  if (state.roundStatus === 'ROUND_OVER' || state.roundStatus === 'GAME_OVER') {
    return { state, error: 'Cannot draw: round is already over' };
  }
  if (state.phase !== 'DRAW') {
    return { state, error: `Cannot draw: current phase is ${state.phase}` };
  }
  if (state.discardPile.length === 0) {
    if (state.stockDeck.length === 0) {
      return {
        state: {
          ...state,
          roundStatus: 'ROUND_OVER',
          isRoundOver: true,
        },
      };
    }
    return { state, error: 'Discard pile is empty' };
  }

  const activePlayer = state.players[state.currentPlayerIndex];
  if (!activePlayer || !Array.isArray(activePlayer.hand)) {
    return { state, error: 'Active player not found' };
  }

  const initialHandSize = activePlayer.hand.length;
  const cardsFromDiscard = [...state.discardPile];
  const updatedPlayers = state.players.map((p, idx) => {
    if (idx !== state.currentPlayerIndex) return p;
    return {
      ...p,
      hand: [...p.hand, ...cardsFromDiscard],
    };
  });

  const nextState: GameState = {
    ...state,
    discardPile: [],
    players: updatedPlayers,
    phase: 'MELD',
    turnPhase: 'MELD',
    lastPickedUpCard: null,
    newlyPickedUpCardIds: cardsFromDiscard.map((c) => c.id),
    cardsPickedUpThisTurn: cardsFromDiscard.map((c) => c.id),
    initialHandSizeThisTurn: initialHandSize,
  };

  let updatedMatchStats = state.matchStats;
  if (updatedMatchStats) {
    const prevIdx = (state.currentPlayerIndex + state.playerCount - 1) % state.playerCount;
    const prevPlayer = state.players[prevIdx];
    if (prevPlayer && prevPlayer.team !== activePlayer.team) {
      const prevStats = updatedMatchStats.playerStats[prevIdx] || createInitialPlayerStats();
      updatedMatchStats = {
        ...updatedMatchStats,
        playerStats: {
          ...updatedMatchStats.playerStats,
          [prevIdx]: {
            ...prevStats,
            cardsFedToOpponents: prevStats.cardsFedToOpponents + cardsFromDiscard.length,
          },
        },
      };
      nextState.matchStats = updatedMatchStats;
    }
  }

  return { state: nextState };
}

function handlePlayNewMeld(
  state: GameState,
  cardIds: string[],
  jokerRepresentedRank?: number
): { state: GameState; error?: string } {
  if (state.roundStatus === 'ROUND_OVER' || state.roundStatus === 'GAME_OVER') {
    return { state, error: 'Cannot meld: round is already over' };
  }
  if (state.phase !== 'MELD') {
    return { state, error: `Cannot meld: current phase is ${state.phase}` };
  }
  if (!Array.isArray(cardIds) || cardIds.length < 3) {
    return { state, error: 'A meld requires at least 3 cards' };
  }
  if (new Set(cardIds).size !== cardIds.length) {
    return { state, error: 'Duplicate card IDs are not allowed' };
  }

  const activePlayer = state.players[state.currentPlayerIndex];
  if (!activePlayer || !Array.isArray(activePlayer.hand)) {
    return { state, error: 'Active player not found' };
  }

  const handCardMap = new Map<string, Card>(activePlayer.hand.map((c) => [c.id, c]));
  const cardsToMeld: Card[] = [];

  for (const id of cardIds) {
    const card = handCardMap.get(id);
    if (!card) {
      return { state, error: `Player hand does not contain card ${id}` };
    }
    cardsToMeld.push(card);
  }

  const team = activePlayer.team;
  // Each team needs to have a pure sequence first before they can open.
  // Once a pure sequence has been established for a team, they can play subsequent dirty runs and sets.
  const teamHasOpened = hasTeamOpened(state, team);
  const requirePure = !teamHasOpened;

  const meldValidation = validateNewMeld(cardsToMeld, jokerRepresentedRank, { requirePure });
  if (!meldValidation.valid || !meldValidation.slots || !meldValidation.type) {
    return { state, error: meldValidation.error || 'Cards do not form a valid meld' };
  }

  const cardIdSet = new Set(cardIds);
  const remainingHand = activePlayer.hand.filter((c) => !cardIdSet.has(c.id));

  if (remainingHand.length === 0) {
    return {
      state,
      error: 'Cannot meld all cards: you must keep at least 1 card in hand to discard to the pile',
    };
  }

  const meldId = `meld-r${state.round}-${team}-${(state.melds[team]?.length || 0) + 1}`;
  const scoreInfo = evaluateMeldScore({
    id: meldId,
    team,
    type: meldValidation.type,
    suit: meldValidation.suit,
    cards: cardsToMeld,
    slots: meldValidation.slots,
  });

  const isOpeningPureMeld = state.melds[team].length === 0 && Boolean(meldValidation.isPure);
  const openingTurnCount = state.turnCount ?? 1;

  const newMeld: Meld = {
    id: meldId,
    team,
    type: meldValidation.type,
    suit: meldValidation.suit,
    cards: cardsToMeld,
    slots: meldValidation.slots,
    isClean: scoreInfo.description.includes('Clean'),
    isPure: meldValidation.isPure,
    isPure13: scoreInfo.isPure13,
    points: scoreInfo.points,
    ...(isOpeningPureMeld ? { isOpeningPureMeld: true, openedOnTurn: openingTurnCount } : {}),
  };

  const updatedMelds = {
    ...state.melds,
    [team]: [...state.melds[team], newMeld],
  };

  let updatedMatchStats = state.matchStats;
  if (updatedMatchStats) {
    const currentIdx = state.currentPlayerIndex;
    const currentStats = updatedMatchStats.playerStats[currentIdx] || createInitialPlayerStats();
    let longestSeq = updatedMatchStats.longestSequence;
    if (newMeld.type === 'RUN' && (!longestSeq || newMeld.cards.length > longestSeq.cardCount)) {
      longestSeq = {
        cardCount: newMeld.cards.length,
        description: describeSequence(newMeld.cards),
        team,
        playerIndex: currentIdx,
        cards: [...newMeld.cards],
      };
    }
    updatedMatchStats = {
      ...updatedMatchStats,
      longestSequence: longestSeq,
      playerStats: {
        ...updatedMatchStats.playerStats,
        [currentIdx]: {
          ...currentStats,
          meldsCreated: currentStats.meldsCreated + 1,
          pointsContributed: currentStats.pointsContributed + (newMeld.points ?? 0),
        },
      },
    };
  }

  const currentTurn = state.turnCount ?? 1;
  const currentIdx = state.currentPlayerIndex;
  const newAdditions: MeldCardAddition[] = cardsToMeld.map((c) => ({
    cardId: c.id,
    turnNumber: currentTurn,
    playerIndex: currentIdx,
    addedAt: Date.now(),
  }));
  const updatedAdditions = [...(state.meldCardAdditions ?? []), ...newAdditions];

  return handlePostMeldState(state, remainingHand, updatedMelds, updatedMatchStats, updatedAdditions);
}

function handleAddToMeld(
  state: GameState,
  meldId: string,
  cardIds: string[],
  jokerRepresentedRank?: number
): { state: GameState; error?: string } {
  if (state.roundStatus === 'ROUND_OVER' || state.roundStatus === 'GAME_OVER') {
    return { state, error: 'Cannot meld: round is already over' };
  }
  if (state.phase !== 'MELD') {
    return { state, error: `Cannot add to meld: current phase is ${state.phase}` };
  }
  if (!Array.isArray(cardIds) || cardIds.length === 0) {
    return { state, error: 'Must select at least 1 card to add to meld' };
  }
  if (new Set(cardIds).size !== cardIds.length) {
    return { state, error: 'Duplicate card IDs are not allowed' };
  }

  const activePlayer = state.players[state.currentPlayerIndex];
  if (!activePlayer || !Array.isArray(activePlayer.hand)) {
    return { state, error: 'Active player not found' };
  }

  const team = activePlayer.team;
  const opponentTeam = team === 'A' ? 'B' : 'A';

  if (state.melds[opponentTeam].some((m) => m.id === meldId)) {
    return { state, error: "Cannot add cards to opponent team's meld" };
  }

  const existingMeld = state.melds[team].find((m) => m.id === meldId);
  if (!existingMeld) {
    return { state, error: `Meld ${meldId} not found on team ${team}'s board` };
  }

  const handCardMap = new Map<string, Card>(activePlayer.hand.map((c) => [c.id, c]));
  const cardsToAdd: Card[] = [];

  for (const id of cardIds) {
    const card = handCardMap.get(id);
    if (!card) {
      return { state, error: `Player hand does not contain card ${id}` };
    }
    cardsToAdd.push(card);
  }

  const validation = canAddCardsToMeld(existingMeld, cardsToAdd, jokerRepresentedRank);
  if (!validation.valid || !validation.updatedSlots) {
    return { state, error: validation.error || 'Cannot add cards to meld' };
  }

  const cardIdSet = new Set(cardIds);
  let remainingHand = activePlayer.hand.filter((c) => !cardIdSet.has(c.id));

  // If a Normal Joker was replaced in the meld, it is auto picked up into player's hand!
  if (validation.pickedUpCard) {
    remainingHand = [...remainingHand, validation.pickedUpCard];
  }

  if (remainingHand.length === 0) {
    return {
      state,
      error: 'Cannot meld all cards: you must keep at least 1 card in hand to discard to the pile',
    };
  }

  const meldCardsWithoutPickedUp = validation.pickedUpCard
    ? existingMeld.cards.filter((c) => c.id !== validation.pickedUpCard!.id)
    : existingMeld.cards;

  const currentTurn = state.turnCount ?? 1;
  const nextIsPure =
    existingMeld.type === 'RUN'
      ? isPureRun([...meldCardsWithoutPickedUp, ...cardsToAdd], validation.updatedSlots)
      : false;

  if (
    existingMeld.isOpeningPureMeld &&
    existingMeld.openedOnTurn !== undefined &&
    existingMeld.openedOnTurn === currentTurn &&
    !nextIsPure
  ) {
    return {
      state,
      error:
        "Cannot add a joker or wildcard to your team's opening pure sequence on the same turn it was created",
    };
  }

  const updatedMeld: Meld = {
    ...existingMeld,
    cards: [...meldCardsWithoutPickedUp, ...cardsToAdd],
    slots: validation.updatedSlots,
  };
  const scoreInfo = evaluateMeldScore(updatedMeld);
  updatedMeld.points = scoreInfo.points;
  updatedMeld.isClean = scoreInfo.description.includes('Clean');
  updatedMeld.isPure = nextIsPure;
  updatedMeld.isPure13 = scoreInfo.isPure13;

  const updatedMelds = {
    ...state.melds,
    [team]: state.melds[team].map((m) => (m.id === meldId ? updatedMeld : m)),
  };

  let updatedMatchStats = state.matchStats;
  if (updatedMatchStats) {
    const currentIdx = state.currentPlayerIndex;
    const currentStats = updatedMatchStats.playerStats[currentIdx] || createInitialPlayerStats();
    const pointsDiff = Math.max(0, updatedMeld.points - (existingMeld.points ?? 0));
    const jokersStolen =
      validation.pickedUpCard && isWildcard(validation.pickedUpCard)
        ? currentStats.jokersStolen + 1
        : currentStats.jokersStolen;

    let longestSeq = updatedMatchStats.longestSequence;
    if (updatedMeld.type === 'RUN' && (!longestSeq || updatedMeld.cards.length > longestSeq.cardCount)) {
      longestSeq = {
        cardCount: updatedMeld.cards.length,
        description: describeSequence(updatedMeld.cards),
        team,
        playerIndex: currentIdx,
        cards: [...updatedMeld.cards],
      };
    }

    updatedMatchStats = {
      ...updatedMatchStats,
      longestSequence: longestSeq,
      playerStats: {
        ...updatedMatchStats.playerStats,
        [currentIdx]: {
          ...currentStats,
          pointsContributed: currentStats.pointsContributed + pointsDiff,
          jokersStolen,
        },
      },
    };
  }

  const currentIdx = state.currentPlayerIndex;
  let updatedAdditions = state.meldCardAdditions ? [...state.meldCardAdditions] : [];
  if (validation.pickedUpCard) {
    updatedAdditions = updatedAdditions.filter((a) => a.cardId !== validation.pickedUpCard!.id);
  }
  const newAdditions: MeldCardAddition[] = cardsToAdd.map((c) => ({
    cardId: c.id,
    turnNumber: currentTurn,
    playerIndex: currentIdx,
    addedAt: Date.now(),
  }));
  updatedAdditions.push(...newAdditions);

  const postResult = handlePostMeldState(
    state,
    remainingHand,
    updatedMelds,
    updatedMatchStats,
    updatedAdditions
  );
  if (validation.pickedUpCard) {
    postResult.state = {
      ...postResult.state,
      lastPickedUpCard: validation.pickedUpCard,
      newlyPickedUpCardIds: [
        ...(postResult.state.newlyPickedUpCardIds ?? []),
        validation.pickedUpCard.id,
      ],
    };
  }
  return postResult;
}

/**
 * Handles post-meld transitions: updates player hand and melds on the table.
 * Note: Pukar claims can ONLY occur when a player discards their last card to the discard pile.
 */
function handlePostMeldState(
  state: GameState,
  remainingHand: Card[],
  updatedMelds: { A: Meld[]; B: Meld[] },
  newMatchStats?: MatchStats,
  updatedAdditions?: MeldCardAddition[]
): { state: GameState; error?: string } {
  const updatedPlayers = state.players.map((p, idx) => {
    if (idx !== state.currentPlayerIndex) return p;
    return {
      ...p,
      hand: remainingHand,
    };
  });

  const nextHasOpened = {
    A: Boolean(state.hasOpened?.A || updatedMelds.A.length > 0),
    B: Boolean(state.hasOpened?.B || updatedMelds.B.length > 0),
  };

  const nextState: GameState = {
    ...state,
    players: updatedPlayers,
    melds: updatedMelds,
    hasOpened: nextHasOpened,
    ...(updatedAdditions ? { meldCardAdditions: updatedAdditions } : {}),
    ...(newMatchStats ? { matchStats: newMatchStats } : {}),
  };

  return { state: nextState };
}

function handleDiscardCard(
  state: GameState,
  cardId: string
): { state: GameState; error?: string } {
  if (state.roundStatus === 'ROUND_OVER' || state.roundStatus === 'GAME_OVER') {
    return { state, error: 'Cannot discard: round is already over' };
  }
  if (state.phase === 'DRAW') {
    return { state, error: 'Cannot discard during DRAW phase' };
  }
  if (typeof cardId !== 'string' || !cardId.trim()) {
    return { state, error: 'Invalid or missing cardId to discard' };
  }

  const activePlayer = state.players[state.currentPlayerIndex];
  if (!activePlayer || !Array.isArray(activePlayer.hand)) {
    return { state, error: 'Active player not found' };
  }

  const cardIndex = activePlayer.hand.findIndex((c) => c.id === cardId);
  if (cardIndex === -1) {
    return { state, error: `Card ${cardId} is not in active player hand` };
  }

  // Rule: If player picked up only 1 card this turn, they cannot discard that same card,
  // unless they started with only 1 card in hand or are finishing for Pukar (discarding all their cards).
  const isFinishingForPukar = activePlayer.hand.length === 1;
  if (
    state.cardsPickedUpThisTurn &&
    state.cardsPickedUpThisTurn.length === 1 &&
    state.cardsPickedUpThisTurn[0] === cardId &&
    state.initialHandSizeThisTurn !== 1 &&
    !isFinishingForPukar
  ) {
    return {
      state,
      error:
        'Cannot discard the single card picked up this turn unless you started with only 1 card in hand or are finishing for Pukar',
    };
  }

  const discardedCard = activePlayer.hand[cardIndex];
  let remainingHand = [
    ...activePlayer.hand.slice(0, cardIndex),
    ...activePlayer.hand.slice(cardIndex + 1),
  ];
  const updatedDiscardPile = [...state.discardPile, discardedCard];
  const team = activePlayer.team;
  let pukarPool = [...state.pukarPool];
  let scores = { ...state.scores };
  let roundScores = {
    A: state.roundScores?.A ?? 0,
    B: state.roundScores?.B ?? 0,
  };
  let totalScores = state.totalScores ? { ...state.totalScores } : undefined;
  let pukarsClaimed = {
    A: state.pukarsClaimed?.A ?? 0,
    B: state.pukarsClaimed?.B ?? 0,
  };

  let roundStatus: RoundStatus = state.roundStatus;
  let isRoundOver = state.isRoundOver ?? false;

  let newlyPickedUpCardIds: string[] = [];
  let cardsPickedUpThisTurn: string[] = [];
  let initialHandSizeThisTurn: number | undefined = undefined;

  // Check if hand reaches 0 upon discard
  let claimedPukarMidDiscard = false;
  if (remainingHand.length === 0) {
    if (pukarPool.length >= 1) {
      // Claim Pukar into hand (+50 pts). Turn DOES NOT END!
      const claimedPukar = pukarPool[0];
      pukarPool = pukarPool.slice(1);
      remainingHand = [...claimedPukar];
      newlyPickedUpCardIds = claimedPukar.map((c) => c.id);
      cardsPickedUpThisTurn = claimedPukar.map((c) => c.id);
      initialHandSizeThisTurn = 0;

      scores[team] += 50;
      roundScores[team] += 50;
      if (totalScores) {
        totalScores[team] += 50;
      }
      pukarsClaimed[team] += 1;
      claimedPukarMidDiscard = true;
    } else {
      // Hand emptied with 0 Pukars remaining: Player went out!
      // Counted as claiming a Pukar (+50 pts), but no cards since all Pukars ran out.
      scores[team] += 50;
      roundScores[team] += 50;
      if (totalScores) {
        totalScores[team] += 50;
      }
      pukarsClaimed[team] += 1;
      roundStatus = 'ROUND_OVER';
      isRoundOver = true;
      newlyPickedUpCardIds = [];
    }
  }

  // Check final turn completion (only if player didn't claim a Pukar to continue)
  if (!isRoundOver && state.roundStatus === 'FINAL_TURN' && !claimedPukarMidDiscard) {
    roundStatus = 'ROUND_OVER';
    isRoundOver = true;
  }

  let nextPlayerIndex = state.currentPlayerIndex;
  let nextPhase: TurnPhase = state.phase;
  let finalTurnPlayerIndex = state.finalTurnPlayerIndex ?? null;
  let nextStockDeck = state.stockDeck;
  let lastTurnTriggeredByDeckExhaust = state.lastTurnTriggeredByDeckExhaust ?? false;

  if (!isRoundOver) {
    if (claimedPukarMidDiscard) {
      // Turn DOES NOT END when claiming a Pukar.
      // The player receives 13 cards and continues playing in MELD phase (no need to draw).
      // They must drop another card to finish their turn.
      nextPlayerIndex = state.currentPlayerIndex;
      nextPhase = 'MELD';
    } else {
      nextPlayerIndex = (state.currentPlayerIndex + 1) % state.playerCount;
      nextPhase = 'DRAW';

      // Stock deck replenishment after player finishes turn:
      // If the stock deck is empty, now that the player has finished their turn,
      // pop 1 Pukar deck to replenish the stock deck (shuffled).
      if (nextStockDeck.length === 0) {
        if (pukarPool.length >= 1) {
          nextStockDeck = shuffleDeck(pukarPool[0]);
          pukarPool = pukarPool.slice(1);
        } else {
          // Both stock deck and Pukar pool are exhausted: trigger final turn
          lastTurnTriggeredByDeckExhaust = true;
        }
      }

      if ((state.lastTurnTriggeredByDeckExhaust || lastTurnTriggeredByDeckExhaust) && roundStatus === 'PLAYING') {
        roundStatus = 'FINAL_TURN';
        finalTurnPlayerIndex = nextPlayerIndex;
      }
    }
  }

  const updatedPlayers = state.players.map((p, idx) => {
    if (idx !== state.currentPlayerIndex) return p;
    return {
      ...p,
      hand: remainingHand,
    };
  });

  let updatedMatchStats = state.matchStats;
  if (updatedMatchStats && (claimedPukarMidDiscard || remainingHand.length === 0)) {
    const currentIdx = state.currentPlayerIndex;
    const currentStats = updatedMatchStats.playerStats[currentIdx] || createInitialPlayerStats();
    updatedMatchStats = {
      ...updatedMatchStats,
      playerStats: {
        ...updatedMatchStats.playerStats,
        [currentIdx]: {
          ...currentStats,
          pukarsClaimed: currentStats.pukarsClaimed + 1,
          pointsContributed: currentStats.pointsContributed + 50,
        },
      },
    };
  }

  let nextState: GameState = {
    ...state,
    stockDeck: nextStockDeck,
    players: updatedPlayers,
    discardPile: updatedDiscardPile,
    pukarPool,
    pukars: pukarPool,
    scores,
    roundScores,
    ...(totalScores ? { totalScores } : {}),
    pukarsClaimed,
    currentPlayerIndex: nextPlayerIndex,
    phase: nextPhase,
    turnPhase: nextPhase,
    roundStatus,
    isRoundOver,
    finalTurnPlayerIndex,
    lastTurnTriggeredByDeckExhaust,
    lastPickedUpCard: null,
    newlyPickedUpCardIds,
    cardsPickedUpThisTurn,
    initialHandSizeThisTurn,
    turnCount: (state.turnCount ?? 1) + 1,
    lastTurnEndedAtTurnByPlayer: {
      ...(state.lastTurnEndedAtTurnByPlayer ?? {}),
      [state.currentPlayerIndex]: state.turnCount ?? 1,
    },
    ...(updatedMatchStats ? { matchStats: updatedMatchStats } : {}),
  };

  if (isRoundOver) {
    const finalScores = calculateRoundEndScores(nextState);
    if (updatedMatchStats) {
      const existingIdx = updatedMatchStats.scoreTimeline.findIndex(
        (t) => t.round === nextState.round
      );
      const roundEntry = {
        round: nextState.round,
        scoreA: finalScores.totalScores.A,
        scoreB: finalScores.totalScores.B,
      };
      const updatedTimeline =
        existingIdx >= 0
          ? updatedMatchStats.scoreTimeline.map((t, idx) => (idx === existingIdx ? roundEntry : t))
          : [...updatedMatchStats.scoreTimeline, roundEntry];

      updatedMatchStats = {
        ...updatedMatchStats,
        scoreTimeline: updatedTimeline,
      };
    }
    nextState = {
      ...nextState,
      roundScores: finalScores.roundScores,
      scores: finalScores.totalScores,
      totalScores: finalScores.totalScores,
      ...(updatedMatchStats ? { matchStats: updatedMatchStats } : {}),
    };
  }

  return { state: nextState };
}

function handleStartNextRound(state: GameState): {
  state: GameState;
  error?: string;
} {
  if (!state.isRoundOver && state.roundStatus !== 'ROUND_OVER') {
    return {
      state,
      error: 'Cannot start next round: current round is not over',
    };
  }

  const preservedScores = { ...state.scores };
  const existingPlayerNames = state.players?.map((p) => p.name);
  const freshState = dealInitialState(state.playerCount, undefined, existingPlayerNames);

  const roundScoresA = state.roundScores?.A ?? 0;
  const roundScoresB = state.roundScores?.B ?? 0;
  const finishedRoundHistory: RoundHistoryEntry = {
    round: state.round,
    scores: {
      A: roundScoresA,
      B: roundScoresB,
    },
    totalScores: {
      A: preservedScores.A ?? 0,
      B: preservedScores.B ?? 0,
    },
    pukarsClaimed: {
      A: state.pukarsClaimed?.A ?? 0,
      B: state.pukarsClaimed?.B ?? 0,
    },
    meldsCount: {
      A: state.melds?.A?.length ?? 0,
      B: state.melds?.B?.length ?? 0,
    },
    winner:
      roundScoresA > roundScoresB
        ? 'A'
        : roundScoresB > roundScoresA
        ? 'B'
        : 'TIE',
  };

  const nextRound = state.round + 1;
  const startingPlayerIndex = (nextRound - 1) % state.playerCount;

  const nextState: GameState = {
    ...freshState,
    round: nextRound,
    currentPlayerIndex: startingPlayerIndex,
    scores: preservedScores,
    totalScores: preservedScores,
    roundScores: { A: 0, B: 0 },
    pukarsClaimed: { A: 0, B: 0 },
    hasOpened: { A: false, B: false },
    roundHistory: [...(state.roundHistory || []), finishedRoundHistory],
    roundStatus: 'PLAYING',
    isRoundOver: false,
    phase: 'DRAW',
    turnPhase: 'DRAW',
    lastPickedUpCard: null,
    newlyPickedUpCardIds: [],
    cardsPickedUpThisTurn: [],
    initialHandSizeThisTurn: undefined,
    matchStats: state.matchStats
      ? {
          ...state.matchStats,
        }
      : createInitialMatchStats(state.playerCount),
  };

  return { state: nextState };
}

function handleResetGame(
  state: GameState,
  playerCount?: 4 | 6,
  playerNames?: string[]
): { state: GameState; error?: string } {
  const count = playerCount ?? state?.playerCount ?? 4;
  if (count !== 4 && count !== 6) {
    return {
      state,
      error: `Invalid player count: ${count}. Pukar requires 4 or 6 players.`,
    };
  }
  const freshState = dealInitialState(count, undefined, playerNames);

  const nextState: GameState = {
    ...freshState,
    round: 1,
    scores: { A: 0, B: 0 },
    totalScores: { A: 0, B: 0 },
    roundScores: { A: 0, B: 0 },
    pukarsClaimed: { A: 0, B: 0 },
    hasOpened: { A: false, B: false },
    roundHistory: [],
    roundStatus: 'PLAYING',
    isRoundOver: false,
    phase: 'DRAW',
    turnPhase: 'DRAW',
    lastPickedUpCard: null,
    newlyPickedUpCardIds: [],
    cardsPickedUpThisTurn: [],
    initialHandSizeThisTurn: undefined,
    matchStats: createInitialMatchStats(count),
  };

  return { state: nextState };
}

function handleOptimizeDeckOrder(state: GameState): {
  state: GameState;
  error?: string;
} {
  if (!state.stockDeck || state.stockDeck.length === 0) {
    return { state };
  }

  // If top card is already a wildcard (Natural Joker or rank 2), nothing to do
  if (isWildcard(state.stockDeck[0])) {
    return { state };
  }

  // Find a wildcard in stockDeck (prioritize Natural Joker first, otherwise rank 2)
  let targetIndex = state.stockDeck.findIndex((c) => isNaturalJoker(c));
  if (targetIndex === -1) {
    targetIndex = state.stockDeck.findIndex((c) => c.rank === 2);
  }

  // If no jokers or 2s exist in stockDeck, do nothing
  if (targetIndex === -1) {
    return { state };
  }

  // Move the wildcard to the top of stockDeck (index 0)
  const newStockDeck = [...state.stockDeck];
  const [wildCard] = newStockDeck.splice(targetIndex, 1);
  newStockDeck.unshift(wildCard);

  return {
    state: {
      ...state,
      stockDeck: newStockDeck,
    },
  };
}

function handleSelectPukarDeck(
  state: GameState,
  deckIndex: number
): { state: GameState; error?: string } {
  if (state.roundStatus === 'ROUND_OVER' || state.roundStatus === 'GAME_OVER') {
    return { state, error: 'Cannot select Pukar deck: round is already over' };
  }

  const activePlayer = state.players[state.currentPlayerIndex];
  if (!activePlayer) {
    return { state, error: 'Active player not found' };
  }

  // Index 0 means the player confirms keeping the first/default deck
  if (deckIndex === 0) {
    return {
      state: {
        ...state,
        newlyPickedUpCardIds: activePlayer.hand.map((c) => c.id),
      },
    };
  }

  if (deckIndex < 0) {
    return { state, error: `Invalid Pukar deck index: ${deckIndex}` };
  }

  // The alternative decks are in state.pukarPool (e.g., deckIndex 1 is pukarPool[0])
  const poolIndex = deckIndex - 1;
  const targetDeck = state.pukarPool?.[poolIndex];
  if (!targetDeck || targetDeck.length === 0) {
    return {
      state,
      error: `Pukar deck ${deckIndex + 1} is not available in the Pukar pool`,
    };
  }

  // Swap active player's hand with targetDeck
  const currentHandCards = [...activePlayer.hand];
  const newPukarPool = [...state.pukarPool];
  newPukarPool[poolIndex] = currentHandCards;

  const updatedPlayers = state.players.map((p, idx) => {
    if (idx !== state.currentPlayerIndex) return p;
    return {
      ...p,
      hand: [...targetDeck],
    };
  });

  const nextState: GameState = {
    ...state,
    players: updatedPlayers,
    pukarPool: newPukarPool,
    pukars: newPukarPool,
    newlyPickedUpCardIds: targetDeck.map((c) => c.id),
  };

  return { state: nextState };
}

function handleTriggerFrustration(
  state: GameState,
  playerName?: string
): { state: GameState; error?: string } {
  const now = Date.now();
  if (state.frustrationCooldownUntil && now < state.frustrationCooldownUntil) {
    const remainingSecs = Math.max(1, Math.ceil((state.frustrationCooldownUntil - now) / 1000));
    return {
      state,
      error: `Frustration is on cooldown. Please wait ${remainingSecs} second${remainingSecs === 1 ? '' : 's'}.`,
    };
  }

  const triggeringName =
    playerName ||
    state.players[state.currentPlayerIndex]?.name ||
    'Player';

  const nextState: GameState = {
    ...state,
    frustrationCooldownUntil: now + 60000,
    activeFrustration: {
      playerName: triggeringName,
      triggeredAt: now,
    },
  };

  return { state: nextState };
}

function handleClearFrustration(state: GameState): { state: GameState } {
  if (!state.activeFrustration) {
    return { state };
  }
  return {
    state: {
      ...state,
      activeFrustration: null,
    },
  };
}


