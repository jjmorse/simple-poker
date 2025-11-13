import { RANK_VALUES } from './deck';

// Hand rankings (higher is better)
export const HAND_RANKINGS = {
  HIGH_CARD: 1,
  PAIR: 2,
  TWO_PAIR: 3,
  THREE_OF_A_KIND: 4,
  STRAIGHT: 5,
  FLUSH: 6,
  FULL_HOUSE: 7,
  FOUR_OF_A_KIND: 8,
  STRAIGHT_FLUSH: 9,
  ROYAL_FLUSH: 10
};

export const HAND_NAMES = {
  1: 'High Card',
  2: 'Pair',
  3: 'Two Pair',
  4: 'Three of a Kind',
  5: 'Straight',
  6: 'Flush',
  7: 'Full House',
  8: 'Four of a Kind',
  9: 'Straight Flush',
  10: 'Royal Flush'
};

// Evaluate the best 5-card hand from 7 cards (2 hole cards + 5 community cards)
export function evaluateHand(holeCards, communityCards) {
  const allCards = [...holeCards, ...communityCards];

  // Generate all possible 5-card combinations
  const combinations = getCombinations(allCards, 5);

  let bestHand = null;
  let bestRank = 0;

  for (const combo of combinations) {
    const handRank = rankHand(combo);
    if (handRank.rank > bestRank ||
        (handRank.rank === bestRank && compareKickers(handRank.kickers, bestHand.kickers) > 0)) {
      bestRank = handRank.rank;
      bestHand = handRank;
      bestHand.cards = combo;
    }
  }

  return bestHand;
}

// Get all combinations of size k from array
function getCombinations(array, k) {
  if (k === 1) return array.map(item => [item]);
  if (k === array.length) return [array];

  const combinations = [];
  for (let i = 0; i <= array.length - k; i++) {
    const head = array[i];
    const tailCombos = getCombinations(array.slice(i + 1), k - 1);
    for (const combo of tailCombos) {
      combinations.push([head, ...combo]);
    }
  }
  return combinations;
}

// Rank a 5-card hand
function rankHand(cards) {
  const sortedCards = [...cards].sort((a, b) => b.value - a.value);
  const ranks = sortedCards.map(c => c.rank);
  const suits = sortedCards.map(c => c.suit);
  const values = sortedCards.map(c => c.value);

  const isFlush = suits.every(suit => suit === suits[0]);
  const isStraight = checkStraight(values);
  const rankCounts = countRanks(ranks);

  // Royal Flush
  if (isFlush && isStraight && values[0] === 14) {
    return { rank: HAND_RANKINGS.ROYAL_FLUSH, kickers: values, name: 'Royal Flush' };
  }

  // Straight Flush
  if (isFlush && isStraight) {
    return { rank: HAND_RANKINGS.STRAIGHT_FLUSH, kickers: values, name: 'Straight Flush' };
  }

  // Four of a Kind
  if (rankCounts.four) {
    const kickers = [rankCounts.four, ...rankCounts.singles];
    return { rank: HAND_RANKINGS.FOUR_OF_A_KIND, kickers, name: 'Four of a Kind' };
  }

  // Full House
  if (rankCounts.three && rankCounts.pair) {
    const kickers = [rankCounts.three, rankCounts.pair];
    return { rank: HAND_RANKINGS.FULL_HOUSE, kickers, name: 'Full House' };
  }

  // Flush
  if (isFlush) {
    return { rank: HAND_RANKINGS.FLUSH, kickers: values, name: 'Flush' };
  }

  // Straight
  if (isStraight) {
    return { rank: HAND_RANKINGS.STRAIGHT, kickers: values, name: 'Straight' };
  }

  // Three of a Kind
  if (rankCounts.three) {
    const kickers = [rankCounts.three, ...rankCounts.singles];
    return { rank: HAND_RANKINGS.THREE_OF_A_KIND, kickers, name: 'Three of a Kind' };
  }

  // Two Pair
  if (rankCounts.pairs && rankCounts.pairs.length === 2) {
    const kickers = [...rankCounts.pairs.sort((a, b) => b - a), ...rankCounts.singles];
    return { rank: HAND_RANKINGS.TWO_PAIR, kickers, name: 'Two Pair' };
  }

  // Pair
  if (rankCounts.pair) {
    const kickers = [rankCounts.pair, ...rankCounts.singles];
    return { rank: HAND_RANKINGS.PAIR, kickers, name: 'Pair' };
  }

  // High Card
  return { rank: HAND_RANKINGS.HIGH_CARD, kickers: values, name: 'High Card' };
}

// Check if cards form a straight
function checkStraight(values) {
  // Check for regular straight
  for (let i = 0; i < values.length - 1; i++) {
    if (values[i] - values[i + 1] !== 1) {
      // Check for A-2-3-4-5 straight (wheel)
      if (i === 0 && values[0] === 14 && values[1] === 5 && values[2] === 4 && values[3] === 3 && values[4] === 2) {
        return true;
      }
      return false;
    }
  }
  return true;
}

// Count rank occurrences
function countRanks(ranks) {
  const counts = {};
  for (const rank of ranks) {
    counts[rank] = (counts[rank] || 0) + 1;
  }

  const result = { singles: [], pairs: [] };

  for (const [rank, count] of Object.entries(counts)) {
    const value = RANK_VALUES[rank];
    if (count === 4) result.four = value;
    else if (count === 3) result.three = value;
    else if (count === 2) {
      if (result.pair) result.pairs.push(value);
      else result.pair = value;
    }
    else result.singles.push(value);
  }

  result.singles.sort((a, b) => b - a);
  return result;
}

// Compare kicker arrays (returns positive if a > b, negative if a < b, 0 if equal)
function compareKickers(a, b) {
  for (let i = 0; i < Math.min(a.length, b.length); i++) {
    if (a[i] !== b[i]) return a[i] - b[i];
  }
  return 0;
}

// Compare two hands and return the winner
export function compareHands(hand1, hand2) {
  if (hand1.rank !== hand2.rank) {
    return hand1.rank - hand2.rank;
  }
  return compareKickers(hand1.kickers, hand2.kickers);
}

// Get the best hand description with high card
export function getHandDescription(hand, holeCards) {
  if (!hand) return '';

  const highCard = hand.kickers[0];
  const highCardRank = Object.keys(RANK_VALUES).find(key => RANK_VALUES[key] === highCard);

  return `${hand.name}${hand.rank === HAND_RANKINGS.HIGH_CARD ? ` (${highCardRank})` : ''}`;
}
