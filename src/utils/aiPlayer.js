import { evaluateHand } from './handEvaluator';

// AI Player Personalities
export const PERSONALITIES = {
  TIGHT_AGGRESSIVE: 'tight_aggressive',    // Plays few hands but bets aggressively
  LOOSE_AGGRESSIVE: 'loose_aggressive',    // Plays many hands and bets aggressively
  TIGHT_PASSIVE: 'tight_passive',          // Plays few hands and rarely raises
  LOOSE_PASSIVE: 'loose_passive',          // Plays many hands but rarely raises
  BALANCED: 'balanced'                     // Balanced strategy
};

// Hand strength evaluation (pre-flop)
function evaluatePreFlopHand(card1, card2) {
  if (!card1 || !card2) return 0.20; // Default weak hand if cards not available

  const value1 = card1.value;
  const value2 = card2.value;
  const suited = card1.suit === card2.suit;

  const highCard = Math.max(value1, value2);
  const lowCard = Math.min(value1, value2);
  const isPair = value1 === value2;
  const gap = highCard - lowCard;

  // Premium hands
  if (isPair && highCard >= 10) return 0.95; // Pocket 10s or better
  if (isPair && highCard >= 7) return 0.80;  // Pocket 7s-9s
  if (highCard === 14 && lowCard >= 10) return 0.90; // AK, AQ, AJ, AT
  if (highCard === 13 && lowCard >= 11) return 0.75; // KQ, KJ

  // Good hands
  if (isPair) return 0.60; // Lower pairs
  if (highCard >= 11 && lowCard >= 10) return 0.70; // High Broadway
  if (suited && gap <= 2 && highCard >= 9) return 0.65; // Suited connectors high
  if (highCard === 14 && lowCard >= 8) return 0.60; // Ax suited/offsuit

  // Mediocre hands
  if (suited && gap <= 1) return 0.50; // Suited connectors
  if (suited && gap <= 3 && highCard >= 7) return 0.45; // Suited one-gappers
  if (highCard >= 10) return 0.40; // Any high card

  // Weak hands
  return 0.20;
}

// Estimate hand strength post-flop
function estimateHandStrength(holeCards, communityCards) {
  if (!holeCards || holeCards.length < 2) return 0.20; // Default weak hand if no cards

  if (communityCards.length === 0) {
    return evaluatePreFlopHand(holeCards[0], holeCards[1]);
  }

  const hand = evaluateHand(holeCards, communityCards);

  // Convert hand rank to strength (0-1)
  const baseStrength = hand.rank / 10;

  // Adjust based on kickers
  const kickerBonus = hand.kickers[0] / 100;

  return Math.min(baseStrength + kickerBonus, 1.0);
}

// Get personality parameters
function getPersonalityParams(personality) {
  switch (personality) {
    case PERSONALITIES.TIGHT_AGGRESSIVE:
      return {
        preFlopThreshold: 0.55,    // Play decent hands
        raiseFrequency: 0.7,       // Raise often with good hands
        bluffFrequency: 0.25,      // More frequent bluffs
        bluffCallFrequency: 0.20,  // Sometimes bluff when facing bets
        aggressionMultiplier: 2.5,  // Large bets
        postFlopAggression: 0.35   // Bet/raise post-flop regardless of hand
      };
    case PERSONALITIES.LOOSE_AGGRESSIVE:
      return {
        preFlopThreshold: 0.30,
        raiseFrequency: 0.65,
        bluffFrequency: 0.35,
        bluffCallFrequency: 0.30,
        aggressionMultiplier: 2.0,
        postFlopAggression: 0.45
      };
    case PERSONALITIES.TIGHT_PASSIVE:
      return {
        preFlopThreshold: 0.60,
        raiseFrequency: 0.2,
        bluffFrequency: 0.05,
        bluffCallFrequency: 0.05,
        aggressionMultiplier: 1.2,
        postFlopAggression: 0.10
      };
    case PERSONALITIES.LOOSE_PASSIVE:
      return {
        preFlopThreshold: 0.25,
        raiseFrequency: 0.25,
        bluffFrequency: 0.15,
        bluffCallFrequency: 0.15,
        aggressionMultiplier: 1.3,
        postFlopAggression: 0.15
      };
    case PERSONALITIES.BALANCED:
    default:
      return {
        preFlopThreshold: 0.45,
        raiseFrequency: 0.50,
        bluffFrequency: 0.25,
        bluffCallFrequency: 0.20,
        aggressionMultiplier: 1.8,
        postFlopAggression: 0.30
      };
  }
}

// Calculate pot odds
function calculatePotOdds(callAmount, potSize) {
  return callAmount / (potSize + callAmount);
}

// AI decision making
export function makeAIDecision(player, gameState) {
  const { holeCards, chips, currentBet } = player;
  const { communityCards, pot, currentBet: highestBet, minRaise, players } = gameState;

  const params = getPersonalityParams(player.personality);
  const handStrength = estimateHandStrength(holeCards, communityCards);
  const callAmount = highestBet - currentBet;
  const potOdds = calculatePotOdds(callAmount, pot);

  // If player is all-in (has 0 chips), they can only check (they're already committed)
  if (chips === 0) {
    return { action: 'check' };
  }

  // If no bet to call
  if (callAmount === 0) {
    // Check or bet
    const shouldBet = Math.random() < (handStrength * params.raiseFrequency);

    if (shouldBet || (Math.random() < params.bluffFrequency)) {
      const betSize = Math.floor(pot * 0.5 * params.aggressionMultiplier);
      const actualBet = Math.min(Math.max(betSize, minRaise), chips);
      return { action: 'raise', amount: actualBet };
    }

    return { action: 'check' };
  }

  // Pre-flop decisions
  if (communityCards.length === 0) {
    if (handStrength < params.preFlopThreshold) {
      // Sometimes bluff-raise even with weak hands
      if (Math.random() < params.bluffCallFrequency && callAmount < chips * 0.15) {
        const raiseSize = Math.floor(highestBet * params.aggressionMultiplier);
        const actualRaise = Math.min(Math.max(raiseSize, minRaise + highestBet), chips);
        return { action: 'raise', amount: actualRaise };
      }
      return { action: 'fold' };
    }

    // Consider raising with decent hands
    if (handStrength > 0.60 && Math.random() < params.raiseFrequency) {
      const raiseSize = Math.floor(highestBet * params.aggressionMultiplier);
      const actualRaise = Math.min(Math.max(raiseSize, minRaise + highestBet), chips);
      return { action: 'raise', amount: actualRaise };
    }

    // Sometimes raise with medium hands too
    if (handStrength > 0.45 && Math.random() < (params.raiseFrequency * 0.5)) {
      const raiseSize = Math.floor(highestBet * params.aggressionMultiplier * 0.7);
      const actualRaise = Math.min(Math.max(raiseSize, minRaise + highestBet), chips);
      return { action: 'raise', amount: actualRaise };
    }

    return { action: 'call' };
  }

  // Post-flop decisions
  // Sometimes apply aggression regardless of hand strength
  if (Math.random() < params.postFlopAggression) {
    const raiseSize = Math.floor((pot + callAmount) * params.aggressionMultiplier * 0.8);
    const actualRaise = Math.min(Math.max(raiseSize, minRaise + highestBet), chips);
    return { action: 'raise', amount: actualRaise };
  }

  // Fold if hand is weak and pot odds are bad and not bluffing
  if (handStrength < 0.25 && potOdds > 0.35) {
    // But sometimes bluff-call anyway
    if (Math.random() < params.bluffCallFrequency && callAmount < chips * 0.20) {
      return { action: 'call' };
    }
    return { action: 'fold' };
  }

  // Call if pot odds are favorable or hand is decent
  if (handStrength > potOdds || handStrength > 0.35) {
    // Consider raising with strong hands
    if (handStrength > 0.65 && Math.random() < params.raiseFrequency) {
      const raiseSize = Math.floor((pot + callAmount) * params.aggressionMultiplier);
      const actualRaise = Math.min(Math.max(raiseSize, minRaise + highestBet), chips);
      return { action: 'raise', amount: actualRaise };
    }

    // Sometimes raise with medium-strong hands
    if (handStrength > 0.50 && Math.random() < (params.raiseFrequency * 0.4)) {
      const raiseSize = Math.floor((pot + callAmount) * params.aggressionMultiplier * 0.7);
      const actualRaise = Math.min(Math.max(raiseSize, minRaise + highestBet), chips);
      return { action: 'raise', amount: actualRaise };
    }

    return { action: 'call' };
  }

  // Bluff occasionally even with weak hands
  if (Math.random() < params.bluffCallFrequency && callAmount < chips * 0.25) {
    return { action: 'call' };
  }

  return { action: 'fold' };
}

// Create AI players with different personalities
export function createAIPlayers() {
  const personalities = [
    { name: 'Alice', personality: PERSONALITIES.TIGHT_AGGRESSIVE },
    { name: 'Bob', personality: PERSONALITIES.LOOSE_AGGRESSIVE },
    { name: 'Charlie', personality: PERSONALITIES.TIGHT_PASSIVE },
    { name: 'Diana', personality: PERSONALITIES.LOOSE_PASSIVE },
    { name: 'Eve', personality: PERSONALITIES.BALANCED }
  ];

  return personalities.map((p, index) => ({
    id: index + 1,
    name: p.name,
    personality: p.personality,
    chips: 10000,
    isAI: true,
    isActive: true,
    holeCards: [],
    currentBet: 0,
    hasFolded: false
  }));
}
