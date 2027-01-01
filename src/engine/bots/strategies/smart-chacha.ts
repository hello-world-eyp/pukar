/**
 * Smart Chacha Strategy Engine
 *
 * Characteristics:
 * - Logs all cards picked up from bottom and discarded.
 * - Predicts opponent card needs and strictly avoids discarding wanted cards.
 * - If discard pile does not add value to opponents, lets it slide; otherwise takes it to deny them.
 * - If next opponent is close to Pukar and selective, tries to pass helpful cards to partner through discard.
 */
import { GameAction, GameState, Team, Meld, Card, isWildcard, isNaturalJoker } from '../../types';
import { BotMemory, BotTurnPlan } from '../types';
import {
  canAddCardsToMeld,
  evaluateMeldScore,
  getRunCandidateOptions,
  getAddToRunCandidateOptions,
} from '../../meld-validator';
import {
  findBestMeldPlan,
  findPotentialNewMelds,
  evaluateDeadwoodAndDiscard,
  evaluateDiscardPilePickup,
} from '../hand-analyzer';

function collectTableCardIds(state: GameState): Set<string> {
  const tableCardIds = new Set<string>();
  if (state.melds) {
    Object.values(state.melds).forEach((meldList) => {
      (meldList as Meld[]).forEach((m) => {
        m.cards?.forEach((c) => tableCardIds.add(c.id));
        m.slots?.forEach((s) => s.card && tableCardIds.add(s.card.id));
      });
    });
  }
  return tableCardIds;
}

function getPlayerCardCount(player: GameState['players'][number] | undefined): number {
  if (!player) return 0;
  return (player as { cardCount?: number }).cardCount ?? player.hand?.length ?? 0;
}

/**
 * Counts how many copies of a specific natural card (suit, rank) are already visible
 * across table melds, discard pile, and the bot's own hand.
 * Pukar uses 3 decks for 4 players and 4 decks for 6 players.
 */
export function countVisibleCardCopies(
  state: GameState,
  hand: Card[],
  suit: Card['suit'],
  rank: number
): number {
  if (!suit) return 0;
  let count = 0;
  const checkCard = (c: Card | undefined) => {
    if (c && c.suit === suit && c.rank === rank) {
      count++;
    }
  };
  for (const meldList of Object.values(state.melds || {})) {
    for (const m of meldList as Meld[]) {
      const meldCards =
        m.cards && m.cards.length > 0
          ? m.cards
          : (m.slots || []).map((s) => s.card);
      for (const c of meldCards) checkCard(c);
    }
  }
  for (const c of state.discardPile || []) checkCard(c);
  for (const c of hand) checkCard(c);
  return count;
}

export function predictOpponentWants(
  memory: BotMemory,
  state: GameState,
  botTeam: Team
): Set<string> {
  const wants = new Set<string>();
  const opponentTeam: Team = botTeam === 'A' ? 'B' : 'A';
  const tableCardIds = collectTableCardIds(state);
  const activePickupRanksByPlayer = new Map<number, Set<number>>();

  // 1. Analyze cards opponents picked up from the bottom pile (recency-weighted: last 8 unmelded)
  state.players.forEach((player, pIdx) => {
    if (player.team === opponentTeam) {
      const discardedIds = new Set((memory.discardsByPlayer[pIdx] || []).map((c) => c.id));
      const discardedSuitRanks = new Set(
        (memory.discardsByPlayer[pIdx] || [])
          .filter((c) => c.suit !== null)
          .map((c) => `${c.suit}_${c.rank}`)
      );
      const activePickups = (memory.bottomPickupsByPlayer[pIdx] || [])
        .filter((c) => !tableCardIds.has(c.id) && !discardedIds.has(c.id))
        .slice(-8);
      const activeRanks = new Set<number>();
      activePickups.forEach((card, idx) => {
        const isRecent = idx >= activePickups.length - 4;
        const cardKey = card.suit ? `${card.suit}_${card.rank}` : null;
        if (cardKey && discardedSuitRanks.has(cardKey)) {
          return;
        }
        if (card.suit) {
          // Opponent is building around this card's rank and suit
          wants.add(`${card.suit}_${card.rank}`);
          if (card.rank > 2) wants.add(`${card.suit}_${card.rank - 1}`);
          if (card.rank < 14) wants.add(`${card.suit}_${card.rank + 1}`);
          if (isRecent && card.rank < 13) wants.add(`${card.suit}_${card.rank + 2}`);
          if (isRecent && card.rank > 3) wants.add(`${card.suit}_${card.rank - 2}`);
        }
        // Only infer broad cross-suit set connectors from recent pickups
        if (isRecent) {
          wants.add(`RANK_${card.rank}`);
          activeRanks.add(card.rank);
        }
      });
      activePickupRanksByPlayer.set(pIdx, activeRanks);
    }
  });

  // 2. Analyze opponents' table sequences and sets
  const oppMelds = state.melds[opponentTeam] || [];
  const oppSetRanks = new Set<number>();
  for (const meld of oppMelds) {
    if (meld.type === 'RUN' && meld.suit) {
      const ranks = meld.slots.map((s) => s.representedRank).sort((a, b) => a - b);
      if (ranks.length > 0) {
        const minRank = ranks[0];
        const maxRank = ranks[ranks.length - 1];
        if (minRank > 2) wants.add(`${meld.suit}_${minRank - 1}`);
        if (maxRank < 14) wants.add(`${meld.suit}_${maxRank + 1}`);
        if (minRank > 3) wants.add(`${meld.suit}_${minRank - 2}`);
        if (maxRank < 13) wants.add(`${meld.suit}_${maxRank + 2}`);
        if (minRank === 2) wants.add(`${meld.suit}_14`);
        if (maxRank === 14) wants.add(`${meld.suit}_2`);
        // If there's a replaceable normal joker in this run, opponent wants that specific card
        for (const slot of meld.slots) {
          if (slot.isWildcard && isNaturalJoker(slot.card)) {
            wants.add(`${meld.suit}_${slot.representedRank}`);
          }
        }
        // Note: Do NOT add generic RANK_${r} for table runs across other suits!
      }
    } else if (meld.type === 'SET') {
      const setRank =
        meld.rank ??
        meld.slots?.find((s) => !s.isWildcard)?.representedRank ??
        meld.cards?.find((c) => !isWildcard(c))?.rank;
      if (setRank !== undefined) {
        wants.add(`RANK_${setRank}`);
        oppSetRanks.add(setRank);
      }
    }
  }

  // 3. Remove cards that opponents discarded (they threw them away as deadwood!)
  state.players.forEach((player, pIdx) => {
    if (player.team === opponentTeam) {
      const discards = memory.discardsByPlayer[pIdx] || [];
      for (const card of discards) {
        if (card.suit) {
          wants.delete(`${card.suit}_${card.rank}`);
        }
        wants.delete(card.id);
        const stillNeededBySet = oppSetRanks.has(card.rank);
        const stillActiveForAnyOpp = Array.from(activePickupRanksByPlayer.values()).some((s) =>
          s.has(card.rank)
        );
        if (!stillNeededBySet && !stillActiveForAnyOpp) {
          wants.delete(`RANK_${card.rank}`);
        }
      }
    }
  });

  return wants;
}

export function predictPartnerNeeds(
  memory: BotMemory,
  state: GameState,
  botTeam: Team,
  botIndex: number
): { partnerNeeds: Set<string>; partnerDiscards: Set<string> } {
  const partnerNeeds = new Set<string>();
  const partnerDiscards = new Set<string>();

  const partnerIndices: number[] = [];
  state.players.forEach((player, idx) => {
    if (idx !== botIndex && player.team === botTeam) {
      partnerIndices.push(idx);
    }
  });

  const tableCardIds = collectTableCardIds(state);

  for (const partnerIdx of partnerIndices) {
    // 1. Cards partner discarded (deadwood partner does NOT want)
    const discards = memory.discardsByPlayer[partnerIdx] || [];
    for (const card of discards) {
      if (card.suit) {
        partnerDiscards.add(`${card.suit}_${card.rank}`);
      }
      partnerDiscards.add(`RANK_${card.rank}`);
    }

    // 2. Cards partner picked up from bottom (recency-weighted: last 8 unmelded)
    const activePickups = (memory.bottomPickupsByPlayer[partnerIdx] || [])
      .filter((c) => !tableCardIds.has(c.id))
      .slice(-8);
    activePickups.forEach((card, idx) => {
      const isRecent = idx >= activePickups.length - 4;
      if (card.suit) {
        // Run connectors (narrower window for older pickups to reduce noise)
        const runRanks = isRecent
          ? [card.rank - 2, card.rank - 1, card.rank + 1, card.rank + 2]
          : [card.rank - 1, card.rank + 1];
        for (const r of runRanks) {
          if (r >= 2 && r <= 14) {
            partnerNeeds.add(`${card.suit}_${r}`);
          }
        }
        partnerNeeds.add(`${card.suit}_${card.rank}`);
      }
      // Set connectors only from recent pickups
      if (isRecent) {
        partnerNeeds.add(`RANK_${card.rank}`);
      }
    });
  }

  // Remove known discards from partner needs
  for (const discardKey of partnerDiscards) {
    partnerNeeds.delete(discardKey);
  }

  return { partnerNeeds, partnerDiscards };
}

export function decideSmartChachaTurn(
  state: GameState,
  botIndex: number,
  memory: BotMemory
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
  const opponentWants = predictOpponentWants(memory, state, team);

  const nextPlayerIndex = (botIndex + 1) % state.playerCount;
  const nextPlayer = state.players[nextPlayerIndex];
  const isNextPlayerOpponent = nextPlayer && nextPlayer.team === opponentTeam;
  const nextOpponentCardCount = isNextPlayerOpponent
    ? getPlayerCardCount(nextPlayer)
    : undefined;
  const lastPlayerIndex = (botIndex + state.playerCount - 1) % state.playerCount;
  const lastPlayer = state.players[lastPlayerIndex];
  const lastDiscarderTeam = lastPlayer?.team;

  const actualPukarPoolCount = state.pukarPool ? state.pukarPool.length : ((state as any).pukarPoolCount ?? 0);
  const actualStockDeckCount = state.stockDeck ? state.stockDeck.length : ((state as any).stockDeckCount ?? 0);

  // 1. DRAW PHASE DECISION
  let drawAction: { type: 'DRAW_FROM_STOCK' } | { type: 'TAKE_DISCARD' } = {
    type: 'DRAW_FROM_STOCK',
  };

  if (state.phase === 'DRAW' && state.discardPile.length > 0) {
    const myRecentDiscards = (memory.discardsByPlayer[botIndex] || []).slice(-3);
    if (
      evaluateDiscardPilePickup(hand, state.discardPile, myTeamMelds, {
        personality: 'SMART_CHACHA',
        pukarPoolCount: actualPukarPoolCount,
        opponentWants,
        allTableMelds,
        isBoardOpen,
        isTeamOpen,
        stockDeckCount: actualStockDeckCount,
        nextOpponentCardCount,
        lastDiscarderTeam,
        botTeam: team,
        myRecentDiscards,
      })
    ) {
      drawAction = { type: 'TAKE_DISCARD' };
    } else {
      drawAction = { type: 'DRAW_FROM_STOCK' };
    }
  }

  // Fallback: If stock deck is exhausted and discard pile has cards, must take discard pile
  if (actualStockDeckCount === 0 && state.discardPile.length > 0) {
    drawAction = { type: 'TAKE_DISCARD' };
  } else if (state.discardPile.length === 0 && actualStockDeckCount > 0) {
    drawAction = { type: 'DRAW_FROM_STOCK' };
  }

  // 2. MELD PHASE DECISION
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
  const partnerCardCount = partner ? getPlayerCardCount(partner) : undefined;
  const tableCardIds = collectTableCardIds(state);
  const partnerPickups = partnerIndex >= 0 ? (memory.bottomPickupsByPlayer[partnerIndex] || []) : [];
  const partnerDiscards = partnerIndex >= 0 ? (memory.discardsByPlayer[partnerIndex] || []) : [];
  const partnerDiscardIds = new Set(partnerDiscards.map((c) => c.id));
  const partnerKnownCards = partnerPickups.filter(
    (c) => !partnerDiscardIds.has(c.id) && !tableCardIds.has(c.id)
  );
  const activePartnerKnownCards = partnerKnownCards.filter((c) => !isWildcard(c));

  const isDiscardPhase = state.phase === 'DISCARD' || state.turnPhase === 'DISCARD';
  const isCloseToPukar = hand.length <= 3;
  const isFinalTurn =
    state.roundStatus === 'FINAL_TURN' || Boolean(state.lastTurnTriggeredByDeckExhaust);
  const meldPlan = isDiscardPhase
    ? { meldsToPlay: [], additionsToPlay: [], usedCardIds: new Set<string>() }
    : findBestMeldPlan(hand, myTeamMelds, {
        disallowedCardId,
        preserveDiscardCard: true,
        isCloseToPukar,
        isFinalTurn,
        allTableMelds,
        requirePure: !isTeamOpen,
        partnerKnownCards,
        partnerCardCount,
      });
  const meldActions: GameAction[] = [];
  const usedCardIdsAfterFilter = new Set<string>(meldPlan.usedCardIds);

  for (const newMeld of meldPlan.meldsToPlay) {
    let jokerRepresentedRank: number | undefined;
    if (newMeld.type === 'RUN' && activePartnerKnownCards.length > 0) {
      const jokerOptions = getRunCandidateOptions(newMeld.cards);
      if (jokerOptions.length > 1) {
        const partnerMatch = jokerOptions.find((opt) =>
          activePartnerKnownCards.some((pc) => pc.suit === opt.suit && pc.rank === opt.rank)
        );
        if (partnerMatch) {
          jokerRepresentedRank = partnerMatch.rank;
        }
      }
    }
    meldActions.push({
      type: 'PLAY_NEW_MELD',
      cardIds: newMeld.cards.map((c) => c.id),
      ...(jokerRepresentedRank !== undefined ? { jokerRepresentedRank } : {}),
    });
  }

  // Clone team melds into virtualMelds so chained same-turn additions evaluate against
  // updated slots/cards (and exclude any replaced Natural Joker from scoreAfter).
  const virtualMelds: Meld[] = myTeamMelds.map((m) => ({
    ...m,
    cards: [...m.cards],
    slots: [...m.slots],
  }));

  for (const addition of meldPlan.additionsToPlay) {
    const targetMeldIndex = virtualMelds.findIndex((m) => m.id === addition.meldId);
    const targetMeld = targetMeldIndex >= 0 ? virtualMelds[targetMeldIndex] : undefined;
    let jokerRepresentedRank: number | undefined;

    if (targetMeld && targetMeld.type === 'RUN') {
      const addCards = addition.cards;
      if (activePartnerKnownCards.length > 0) {
        const jokerOptions = getAddToRunCandidateOptions(targetMeld, addCards);
        if (jokerOptions.length > 1) {
          const partnerMatch = jokerOptions.find((opt) =>
            activePartnerKnownCards.some((pc) => pc.suit === opt.suit && pc.rank === opt.rank)
          );
          if (partnerMatch) {
            jokerRepresentedRank = partnerMatch.rank;
          }
        }
      }

      const validation = canAddCardsToMeld(targetMeld, addCards, jokerRepresentedRank);
      if (validation.valid && validation.updatedSlots) {
        const meldCardsWithoutPickedUp = validation.pickedUpCard
          ? targetMeld.cards.filter((c) => c.id !== validation.pickedUpCard!.id)
          : targetMeld.cards;
        const nextCards = [...meldCardsWithoutPickedUp, ...addCards];

        // Ace-on-2 hold rule: Sid avoids locking a natural suited 2 by playing Ace-low on it
        // unless it achieves a guaranteed 100/200/500 pt score, close to Pukar, or final turn.
        const addsAce = addCards.some((c) => c.rank === 14 && !isWildcard(c));
        if (addsAce && !isFinalTurn && !isCloseToPukar) {
          const hasNaturalTwo = targetMeld.slots.some(
            (s) => s.card.rank === 2 && s.representedRank === 2 && !s.isWildcard
          );
          const placesAceLow = validation.updatedSlots.some(
            (s) => s.card.rank === 14 && s.representedRank === 1 && !s.isWildcard
          );
          if (hasNaturalTwo && placesAceLow) {
            const scoreAfter = evaluateMeldScore({
              ...targetMeld,
              cards: nextCards,
              slots: validation.updatedSlots,
            }).points;
            if (scoreAfter < 100) {
              // Hold the Ace for longer and preserve the flying 2!
              addition.cardIds.forEach((id) => usedCardIdsAfterFilter.delete(id));
              continue;
            }
          }
        }

        virtualMelds[targetMeldIndex] = {
          ...targetMeld,
          cards: nextCards,
          slots: validation.updatedSlots,
        };
      }
    }

    meldActions.push({
      type: 'ADD_TO_MELD',
      meldId: addition.meldId,
      cardIds: addition.cardIds,
      ...(jokerRepresentedRank !== undefined ? { jokerRepresentedRank } : {}),
    });
  }

  // 3. DISCARD PHASE DECISION
  const remainingHand = hand.filter((c) => !usedCardIdsAfterFilter.has(c.id));
  const candidatePool = remainingHand.length > 0 ? remainingHand : hand;
  const partnerLikelyWants = new Set<string>();
  const protectedCardIds = new Set<string>();
  const anyOpponentNearOut = state.players.some(
    (p) =>
      p.team === opponentTeam &&
      getPlayerCardCount(p) <= (actualPukarPoolCount === 0 ? 3 : 2)
  );
  const opponentNeedsLockdown =
    (nextOpponentCardCount !== undefined &&
      nextOpponentCardCount <= (actualPukarPoolCount === 0 ? 3 : 2)) ||
    anyOpponentNearOut;

  const isZeroPukarEndgame = actualPukarPoolCount === 0 && actualStockDeckCount <= 4;
  const totalDeckCopies = state.playerCount === 6 ? 4 : 3;

  const currentDiscardPileLen = state.discardPile.length;
  const isDiscardPileCleanForPartner = currentDiscardPileLen <= 1;
  const partnerHandCount = partnerCardCount ?? 0;
  const isPartnerOnLessThan3Cards = partnerHandCount > 0 && partnerHandCount < 3;
  const isNextOpponentDangerousForPass =
    isNextPlayerOpponent &&
    nextOpponentCardCount !== undefined &&
    (nextOpponentCardCount === 1 ||
      (actualPukarPoolCount === 0 &&
        nextOpponentCardCount > 0 &&
        nextOpponentCardCount <= 3 &&
        !isPartnerOnLessThan3Cards));

  const { partnerNeeds } = predictPartnerNeeds(memory, state, team, botIndex);

  // Protect cards in candidatePool that form a valid new meld together (e.g. a 3-card run like 6♠-7♠-2♣)
  // so Sid doesn't break up a playable sequence just to pass cards to his partner via discard.
  const potentialMeldCardIds = new Set<string>();
  const playableHandMelds = findPotentialNewMelds(candidatePool, {
    requirePure: !isTeamOpen,
  });
  for (const pm of playableHandMelds) {
    pm.cards.forEach((c) => potentialMeldCardIds.add(c.id));
  }

  // Track cards already covered on the team's table runs (redundant duplicates with lower value)
  const coveredTeamCardIds = new Set<string>();
  for (const card of candidatePool) {
    if (!card.suit || isWildcard(card) || potentialMeldCardIds.has(card.id)) continue;
    const coveredOnTeamRun = myTeamMelds.some(
      (tm) =>
        tm.type === 'RUN' &&
        tm.suit === card.suit &&
        tm.slots.some((s) => !s.isWildcard && s.representedRank === card.rank)
    );
    const canAddToAnyTeamMeld = myTeamMelds.some((tm) => canAddCardsToMeld(tm, [card]).valid);
    if (coveredOnTeamRun && !canAddToAnyTeamMeld) {
      coveredTeamCardIds.add(card.id);
    }
  }

  for (const card of candidatePool) {
    const cardKey = card.suit ? `${card.suit}_${card.rank}` : `RANK_${card.rank}`;
    const rankKey = `RANK_${card.rank}`;

    // Can opponent intercept or benefit from this card?
    const opponentCanIntercept =
      opponentWants.has(cardKey) ||
      opponentWants.has(rankKey) ||
      (state.melds[opponentTeam] || []).some((m) => canAddCardsToMeld(m, [card]).valid) ||
      (state.melds[opponentTeam] || []).some((m) => {
        if (m.type === 'RUN' && m.suit === card.suit) {
          const ranks = m.slots.map((s) => s.representedRank).sort((a, b) => a - b);
          if (ranks.length > 0) {
            const minR = ranks[0];
            const maxR = ranks[ranks.length - 1];
            return (
              card.rank === minR - 1 ||
              card.rank === maxR + 1 ||
              (card.rank === 14 && minR === 2)
            );
          }
        } else if (m.type === 'SET') {
          const setRank =
            m.rank ??
            m.slots.find((s) => !s.isWildcard)?.representedRank ??
            m.cards?.find((c) => !isWildcard(c))?.rank;
          return setRank !== undefined && card.rank === setRank;
        }
        return false;
      });

    // Does card connect to team table melds?
    const isTeamMeldAdd = myTeamMelds.some((m) => canAddCardsToMeld(m, [card]).valid);
    let isTeamMeldNeighbor = false;
    let isTeamMeldGapNeighbor = false;
    let isEndgameMilestonePassCandidate = false;
    let isDeadGapCard = false;

    if (card.suit) {
      for (const tm of myTeamMelds) {
        if (tm.type === 'RUN' && tm.suit === card.suit) {
          const ranks = tm.slots.map((s) => s.representedRank).sort((a, b) => a - b);
          if (ranks.length > 0) {
            const minR = ranks[0];
            const maxR = ranks[ranks.length - 1];
            const meldLen = tm.cards?.length ?? tm.slots.length;
            if (
              card.rank === minR - 1 ||
              card.rank === maxR + 1 ||
              (card.rank === 14 && minR === 2) ||
              (card.rank === 2 && maxR === 14)
            ) {
              isTeamMeldNeighbor = true;
              if (isZeroPukarEndgame && meldLen >= 4 && meldLen <= 6) {
                isEndgameMilestonePassCandidate = true;
              }
              break;
            } else if (
              card.rank === minR - 2 ||
              card.rank === maxR + 2 ||
              (card.rank === 14 && minR === 3)
            ) {
              // Check if the bridge rank between the table run and this card is completely exhausted
              const bridgeRank =
                card.rank === minR - 2
                  ? minR - 1
                  : card.rank === maxR + 2
                  ? maxR + 1
                  : 2;
              const bridgeCopiesVisible = countVisibleCardCopies(state, hand, card.suit, bridgeRank);
              if (bridgeCopiesVisible >= totalDeckCopies) {
                isDeadGapCard = true;
              } else {
                isTeamMeldGapNeighbor = true;
                if (isZeroPukarEndgame && meldLen >= 4 && meldLen <= 6) {
                  isEndgameMilestonePassCandidate = true;
                }
              }
            }
          }
        }
      }
    }

    const partnerNeedsCard =
      partnerNeeds.has(cardKey) ||
      partnerNeeds.has(rankKey) ||
      isTeamMeldAdd ||
      isTeamMeldNeighbor ||
      isTeamMeldGapNeighbor;

    // Endgame milestone pass (e.g. 8♠ for 5-card pure 10♠-11♠-12♠-13♠-14♠ when stock <= 4 & pukar === 0):
    // Only pass when the discard pile is clean and the next opponent is not dangerous.
    if (
      isEndgameMilestonePassCandidate &&
      !isTeamMeldAdd &&
      !opponentCanIntercept &&
      !potentialMeldCardIds.has(card.id) &&
      isDiscardPileCleanForPartner &&
      !isNextOpponentDangerousForPass &&
      partner
    ) {
      partnerLikelyWants.add(cardKey);
      partnerLikelyWants.add(card.id);
      continue;
    }

    if (opponentCanIntercept) {
      // Opponent would intercept: strictly avoid giving it! Hold in hand.
      protectedCardIds.add(card.id);
    } else if (isDeadGapCard && !potentialMeldCardIds.has(card.id)) {
      // Bridge card is exhausted across decks — safe deadwood, don't protect it!
    } else if (partnerNeedsCard) {
      if (!isDiscardPileCleanForPartner || isNextOpponentDangerousForPass) {
        // Discard pile is dirty (>= 2 cards) OR next opponent is close to going out (<= 3 cards):
        // Seat-aware guard — do not blindly pass into the next opponent's seat!
        protectedCardIds.add(card.id);
      } else if (isPartnerOnLessThan3Cards) {
        // Partner is on < 3 cards: only pass if it can be added to a table sequence so partner goes out!
        if (isTeamMeldAdd && partner) {
          partnerLikelyWants.add(cardKey);
          partnerLikelyWants.add(card.id);
        } else {
          protectedCardIds.add(card.id);
        }
      } else {
        // Partner has >= 3 cards (building hand):
        // Do NOT pass table sequence cards or cards belonging to a playable meld in Sid's own hand.
        if (
          isTeamMeldAdd ||
          isTeamMeldNeighbor ||
          isTeamMeldGapNeighbor ||
          potentialMeldCardIds.has(card.id)
        ) {
          protectedCardIds.add(card.id);
        } else if (partner) {
          partnerLikelyWants.add(cardKey);
          partnerLikelyWants.add(card.id);
          if (partnerNeeds.has(rankKey)) {
            partnerLikelyWants.add(rankKey);
          }
        }
      }
    } else {
      // Not specifically flagged as partner need:
      // Protect table sequence cards from discard
      if (isTeamMeldAdd || isTeamMeldNeighbor || isTeamMeldGapNeighbor) {
        protectedCardIds.add(card.id);
      }
    }
  }

  const discardEval = evaluateDeadwoodAndDiscard(
    candidatePool,
    new Set(),
    {
      disallowedCardId,
      personality: 'SMART_CHACHA',
      opponentWants,
      partnerLikelyWants,
      protectedCardIds,
      teamMelds: myTeamMelds,
      opponentMelds: state.melds[opponentTeam] || [],
      isCloseToPukar,
      isFinalTurn,
      nextOpponentCardCount,
      opponentNeedsLockdown,
      discardPile: state.discardPile,
    }
  );

  // Prefer shedding an already-covered team-table duplicate (safe from opponents) when not
  // executing a deliberate partner pass or final forced discard.
  let preferredCoveredDiscard = undefined;
  const recommended = discardEval.recommendedDiscard;
  const isRecommendedPartnerPass =
    recommended &&
    (partnerLikelyWants.has(recommended.id) ||
      (recommended.suit && partnerLikelyWants.has(`${recommended.suit}_${recommended.rank}`)) ||
      partnerLikelyWants.has(`RANK_${recommended.rank}`));
  if (recommended && !isRecommendedPartnerPass && !coveredTeamCardIds.has(recommended.id)) {
    preferredCoveredDiscard = candidatePool.find(
      (c) =>
        coveredTeamCardIds.has(c.id) &&
        !protectedCardIds.has(c.id) &&
        (!disallowedCardId || c.id !== disallowedCardId) &&
        !isWildcard(c)
    );
  }

  const cardToDiscard =
    preferredCoveredDiscard ||
    recommended ||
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
    reasoning: 'Sid: Strategic discard avoidance and opponent denial',
  };
}
