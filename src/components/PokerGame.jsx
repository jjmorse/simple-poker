import React, { useState, useEffect } from 'react';
import Player from './Player';
import Card from './Card';
import BettingControls from './BettingControls';
import { createDeck, shuffleDeck, dealCards } from '../utils/deck';
import { evaluateHand, compareHands, getHandDescription } from '../utils/handEvaluator';
import { createAIPlayers, makeAIDecision } from '../utils/aiPlayer';
import './PokerGame.css';

const BLIND_SCHEDULE = [
  { small: 50, big: 100 },
  { small: 100, big: 200 },
  { small: 150, big: 300 },
  { small: 200, big: 400 },
  { small: 400, big: 800 },
  { small: 800, big: 1600 },
  { small: 1600, big: 3200 },
  { small: 3200, big: 6400 }
];

const HANDS_PER_BLIND_LEVEL = 6;

const PokerGame = () => {
  const [players, setPlayers] = useState([]);
  const [communityCards, setCommunityCards] = useState([]);
  const [pot, setPot] = useState(0);
  const [deck, setDeck] = useState([]);
  const [currentPlayerIndex, setCurrentPlayerIndex] = useState(0);
  const [dealerIndex, setDealerIndex] = useState(0);
  const [blindLevel, setBlindLevel] = useState(0);
  const [handCount, setHandCount] = useState(0);
  const [phase, setPhase] = useState('waiting'); // waiting, preflop, flop, turn, river, showdown
  const [currentBet, setCurrentBet] = useState(0);
  const [lastRaiseAmount, setLastRaiseAmount] = useState(0);
  const [message, setMessage] = useState('Welcome to Texas Hold\'em! Click "New Hand" to start.');
  const [lastToAct, setLastToAct] = useState(-1);
  const [gameOver, setGameOver] = useState(false);
  const [playersActed, setPlayersActed] = useState(new Set());
  const [fastMode, setFastMode] = useState(false);
  const [actionHistory, setActionHistory] = useState([]);

  // Initialize game
  useEffect(() => {
    const humanPlayer = {
      id: 0,
      name: 'You',
      chips: 10000,
      isAI: false,
      isActive: true,
      holeCards: [],
      currentBet: 0,
      hasFolded: false
    };

    const aiPlayers = createAIPlayers();
    setPlayers([humanPlayer, ...aiPlayers]);
  }, []);

  // Handle AI turns when currentPlayerIndex changes
  useEffect(() => {
    if (phase === 'waiting' || phase === 'showdown' || players.length === 0) return;

    const currentPlayer = players[currentPlayerIndex];
    if (currentPlayer && currentPlayer.isAI && !currentPlayer.hasFolded) {
      // Check if human player has folded
      const humanPlayer = players[0];
      const humanHasFolded = humanPlayer.hasFolded;

      // Use fast mode only if enabled AND human has folded
      const delay = (fastMode && humanHasFolded) ? 100 : 1000;
      const timer = setTimeout(() => {
        processAITurn();
      }, delay);

      return () => clearTimeout(timer);
    }
  }, [currentPlayerIndex, phase, players, fastMode]);

  const logAction = (playerName, action, amount = null, chips = null) => {
    const timestamp = new Date().toLocaleTimeString();
    const chipInfo = chips !== null ? ` (${chips} chips left)` : '';
    const amountInfo = amount !== null ? ` $${amount.toLocaleString()}` : '';
    const logEntry = `[${timestamp}] ${playerName} ${action}${amountInfo}${chipInfo}`;

    console.log(logEntry);
    setActionHistory(prev => [...prev, logEntry].slice(-20)); // Keep last 20 actions
  };

  const startNewHand = () => {
    // Clear action history for new hand
    setActionHistory([]);

    // Filter out eliminated players
    const activePlayers = players.filter(p => p.chips > 0 && p.isActive);

    if (activePlayers.length < 2) {
      setGameOver(true);
      if (activePlayers.length === 1 && activePlayers[0].id === 0) {
        setMessage('Congratulations! You won the tournament!');
      } else {
        setMessage('Game Over! You have been eliminated.');
      }
      return;
    }

    logAction('SYSTEM', `New hand #${handCount + 1} starting`);


    // Check if blinds should increase
    const newHandCount = handCount + 1;
    if (newHandCount % HANDS_PER_BLIND_LEVEL === 0 && blindLevel < BLIND_SCHEDULE.length - 1) {
      setBlindLevel(blindLevel + 1);
      setMessage(`Blinds increased to $${BLIND_SCHEDULE[blindLevel + 1].small}/$${BLIND_SCHEDULE[blindLevel + 1].big}!`);
    }
    setHandCount(newHandCount);

    // Shuffle deck
    const newDeck = shuffleDeck(createDeck());
    setDeck(newDeck);

    // Move dealer button
    let newDealerIndex = (dealerIndex + 1) % players.length;
    while (players[newDealerIndex].chips === 0 || !players[newDealerIndex].isActive) {
      newDealerIndex = (newDealerIndex + 1) % players.length;
    }
    setDealerIndex(newDealerIndex);

    // Reset player states
    const resetPlayers = players.map(p => ({
      ...p,
      holeCards: [],
      currentBet: 0,
      hasFolded: p.chips === 0 || !p.isActive
    }));

    // Deal hole cards
    const deckCopy = [...newDeck];
    resetPlayers.forEach(player => {
      if (player.chips > 0 && player.isActive) {
        player.holeCards = dealCards(deckCopy, 2);
      }
    });

    setPlayers(resetPlayers);
    setDeck(deckCopy);
    setCommunityCards([]);
    setPot(0);
    setCurrentBet(0);
    setLastRaiseAmount(0);

    // Post blinds
    const blinds = BLIND_SCHEDULE[blindLevel];
    const smallBlindIndex = (newDealerIndex + 1) % players.length;
    const bigBlindIndex = (newDealerIndex + 2) % players.length;

    setTimeout(() => {
      postBlinds(resetPlayers, smallBlindIndex, bigBlindIndex, blinds, deckCopy);
    }, 100);
  };

  const postBlinds = (resetPlayers, smallBlindIndex, bigBlindIndex, blinds, deckCopy) => {
    const updatedPlayers = [...resetPlayers];

    // Post small blind
    const smallBlindAmount = Math.min(blinds.small, updatedPlayers[smallBlindIndex].chips);
    updatedPlayers[smallBlindIndex].chips -= smallBlindAmount;
    updatedPlayers[smallBlindIndex].currentBet = smallBlindAmount;

    // Post big blind
    const bigBlindAmount = Math.min(blinds.big, updatedPlayers[bigBlindIndex].chips);
    updatedPlayers[bigBlindIndex].chips -= bigBlindAmount;
    updatedPlayers[bigBlindIndex].currentBet = bigBlindAmount;

    const potAmount = smallBlindAmount + bigBlindAmount;
    setPot(potAmount);
    setCurrentBet(bigBlindAmount);
    setLastRaiseAmount(bigBlindAmount);
    setPlayers(updatedPlayers);

    logAction(updatedPlayers[smallBlindIndex].name, 'posts small blind', smallBlindAmount, updatedPlayers[smallBlindIndex].chips);
    logAction(updatedPlayers[bigBlindIndex].name, 'posts big blind', bigBlindAmount, updatedPlayers[bigBlindIndex].chips);

    // Set first player to act (after big blind)
    let firstToAct = (bigBlindIndex + 1) % updatedPlayers.length;
    while (updatedPlayers[firstToAct].hasFolded || updatedPlayers[firstToAct].chips === 0) {
      firstToAct = (firstToAct + 1) % updatedPlayers.length;
    }

    setCurrentPlayerIndex(firstToAct);
    setLastToAct(bigBlindIndex);
    setPhase('preflop');
    setPlayersActed(new Set());
    setMessage(`Blinds posted: $${smallBlindAmount}/$${bigBlindAmount}. ${updatedPlayers[firstToAct].name}'s turn.`);
  };

  const handlePlayerAction = (action) => {
    const player = players[currentPlayerIndex];
    const updatedPlayers = [...players];
    let newPot = pot;
    let newCurrentBet = currentBet;
    let newLastRaise = lastRaiseAmount;

    switch (action.action) {
      case 'fold':
        updatedPlayers[currentPlayerIndex] = {
          ...updatedPlayers[currentPlayerIndex],
          hasFolded: true
        };
        logAction(player.name, 'folds', null, player.chips);
        setMessage(`${player.name} folds.`);
        break;

      case 'check':
        logAction(player.name, 'checks', null, player.chips);
        setMessage(`${player.name} checks.`);
        break;

      case 'call':
        const callAmount = currentBet - player.currentBet;
        const actualCall = Math.min(callAmount, player.chips);
        updatedPlayers[currentPlayerIndex] = {
          ...updatedPlayers[currentPlayerIndex],
          chips: updatedPlayers[currentPlayerIndex].chips - actualCall,
          currentBet: updatedPlayers[currentPlayerIndex].currentBet + actualCall
        };
        newPot += actualCall;
        const chipsAfterCall = updatedPlayers[currentPlayerIndex].chips;
        logAction(player.name, chipsAfterCall === 0 ? 'calls (ALL-IN)' : 'calls', actualCall, chipsAfterCall);
        setMessage(`${player.name} calls $${actualCall.toLocaleString()}.`);
        break;

      case 'raise':
        const raiseTotal = action.amount;
        const raiseAmount = raiseTotal - player.currentBet;
        updatedPlayers[currentPlayerIndex] = {
          ...updatedPlayers[currentPlayerIndex],
          chips: updatedPlayers[currentPlayerIndex].chips - raiseAmount,
          currentBet: raiseTotal
        };
        newPot += raiseAmount;
        newCurrentBet = raiseTotal;
        newLastRaise = raiseTotal - currentBet;
        setLastToAct(currentPlayerIndex);
        const chipsAfterRaise = updatedPlayers[currentPlayerIndex].chips;
        logAction(player.name, chipsAfterRaise === 0 ? 'raises (ALL-IN)' : 'raises to', raiseTotal, chipsAfterRaise);
        setMessage(`${player.name} raises to $${raiseTotal.toLocaleString()}.`);
        break;
    }

    // Track that this player has acted
    const newPlayersActed = new Set(playersActed);
    newPlayersActed.add(currentPlayerIndex);
    setPlayersActed(newPlayersActed);

    setPlayers(updatedPlayers);
    setPot(newPot);
    setCurrentBet(newCurrentBet);
    setLastRaiseAmount(newLastRaise);

    // Check if betting round is over
    const activePlayers = updatedPlayers.filter(p => !p.hasFolded && p.chips > 0);

    if (activePlayers.length === 1) {
      // Everyone else folded
      endHand(updatedPlayers, newPot);
      return;
    }

    // Check if all active players have acted and matched the current bet
    const allPlayersActed = activePlayers.every(p =>
      newPlayersActed.has(updatedPlayers.indexOf(p)) &&
      (p.currentBet === newCurrentBet || p.chips === 0)
    );

    if (allPlayersActed) {
      // Betting round complete
      advancePhase(updatedPlayers, newPot);
    } else {
      // Next player's turn
      moveToNextPlayer(updatedPlayers, newPot, newCurrentBet);
    }
  };

  const moveToNextPlayer = (updatedPlayers, newPot, newCurrentBet) => {
    let nextPlayer = (currentPlayerIndex + 1) % updatedPlayers.length;
    while (updatedPlayers[nextPlayer].hasFolded || updatedPlayers[nextPlayer].chips === 0) {
      nextPlayer = (nextPlayer + 1) % updatedPlayers.length;
    }

    setCurrentPlayerIndex(nextPlayer);
  };

  const processAITurn = () => {
    // Access current state directly - the currentPlayerIndex should be set correctly
    const aiPlayer = players[currentPlayerIndex];

    if (!aiPlayer || !aiPlayer.isAI) {
      console.error('processAITurn called for non-AI player', aiPlayer);
      return;
    }

    if (!aiPlayer.holeCards || aiPlayer.holeCards.length < 2) {
      console.error('AI player missing hole cards', aiPlayer);
      return;
    }

    const gameState = {
      communityCards,
      pot,
      currentBet,
      minRaise: currentBet + lastRaiseAmount,
      players: players
    };

    const decision = makeAIDecision(aiPlayer, gameState);

    // Convert AI decision to player action format
    let action;
    if (decision.action === 'check') {
      action = { action: 'check' };
    } else if (decision.action === 'call') {
      action = { action: 'call' };
    } else if (decision.action === 'raise') {
      action = { action: 'raise', amount: decision.amount };
    } else {
      action = { action: 'fold' };
    }

    handlePlayerAction(action);
  };

  const advancePhase = (updatedPlayers, newPot) => {
    // Reset current bets for next round
    const resetBetPlayers = updatedPlayers.map(p => ({ ...p, currentBet: 0 }));
    setPlayers(resetBetPlayers);
    setCurrentBet(0);

    const deckCopy = [...deck];

    if (phase === 'preflop') {
      // Deal flop
      const flop = dealCards(deckCopy, 3);
      setCommunityCards(flop);
      setDeck(deckCopy);
      setPhase('flop');
      setMessage('Flop dealt.');
      startNewBettingRound(resetBetPlayers, newPot, deckCopy);
    } else if (phase === 'flop') {
      // Deal turn
      const turn = dealCards(deckCopy, 1);
      setCommunityCards([...communityCards, ...turn]);
      setDeck(deckCopy);
      setPhase('turn');
      setMessage('Turn dealt.');
      startNewBettingRound(resetBetPlayers, newPot, deckCopy);
    } else if (phase === 'river') {
      // Showdown
      setPhase('showdown');
      determineWinner(resetBetPlayers, newPot);
    } else if (phase === 'turn') {
      // Deal river
      const river = dealCards(deckCopy, 1);
      setCommunityCards([...communityCards, ...river]);
      setDeck(deckCopy);
      setPhase('river');
      setMessage('River dealt.');
      startNewBettingRound(resetBetPlayers, newPot, deckCopy);
    }
  };

  const startNewBettingRound = (updatedPlayers, newPot, deckCopy) => {
    // Find first active player after dealer
    let firstPlayer = (dealerIndex + 1) % updatedPlayers.length;
    while (updatedPlayers[firstPlayer].hasFolded || updatedPlayers[firstPlayer].chips === 0) {
      firstPlayer = (firstPlayer + 1) % updatedPlayers.length;
    }

    setCurrentPlayerIndex(firstPlayer);
    setLastToAct(-1);
    setPlayersActed(new Set());
  };

  const determineWinner = (updatedPlayers, finalPot) => {
    const activePlayers = updatedPlayers.filter(p => !p.hasFolded);

    if (activePlayers.length === 1) {
      const winner = activePlayers[0];
      const winnerIndex = updatedPlayers.findIndex(p => p.id === winner.id);
      updatedPlayers[winnerIndex].chips += finalPot;
      setPlayers(updatedPlayers);
      setMessage(`${winner.name} wins $${finalPot.toLocaleString()}!`);
      setPhase('waiting');
      return;
    }

    // Evaluate all hands
    const handsWithPlayers = activePlayers.map(player => ({
      player,
      hand: evaluateHand(player.holeCards, communityCards)
    }));

    // Sort by hand strength
    handsWithPlayers.sort((a, b) => compareHands(b.hand, a.hand));

    // Find all players with the best hand (ties)
    const bestHand = handsWithPlayers[0].hand;
    const winners = handsWithPlayers.filter(h => compareHands(h.hand, bestHand) === 0);

    // Split pot among winners
    const splitAmount = Math.floor(finalPot / winners.length);
    const remainder = finalPot % winners.length;

    winners.forEach((winner, index) => {
      const winnerIndex = updatedPlayers.findIndex(p => p.id === winner.player.id);
      // Give remainder to first winner
      const winAmount = splitAmount + (index === 0 ? remainder : 0);
      updatedPlayers[winnerIndex].chips += winAmount;
    });

    setPlayers(updatedPlayers);

    // Create message
    if (winners.length === 1) {
      const handDesc = getHandDescription(winners[0].hand, winners[0].player.holeCards);
      setMessage(`${winners[0].player.name} wins $${finalPot.toLocaleString()} with ${handDesc}!`);
      logAction(winners[0].player.name, `wins with ${handDesc}`, finalPot);
    } else {
      const winnerNames = winners.map(w => w.player.name).join(', ');
      const handDesc = getHandDescription(winners[0].hand, winners[0].player.holeCards);
      setMessage(`Split pot! ${winnerNames} tie with ${handDesc}. Each wins $${splitAmount.toLocaleString()}.`);
      logAction('SYSTEM', `Split pot between ${winnerNames}`, splitAmount);
    }

    // Stay in showdown phase - will only return to waiting when user clicks "New Hand"
    // Phase stays as 'showdown' so cards remain visible
  };

  const endHand = (updatedPlayers, finalPot) => {
    const winner = updatedPlayers.find(p => !p.hasFolded && p.chips >= 0);
    const winnerIndex = updatedPlayers.findIndex(p => p.id === winner.id);
    updatedPlayers[winnerIndex].chips += finalPot;
    setPlayers(updatedPlayers);
    setMessage(`${winner.name} wins $${finalPot.toLocaleString()} (everyone else folded)!`);
    setPhase('waiting');
  };

  if (players.length === 0) {
    return <div className="loading">Loading game...</div>;
  }

  const currentPlayer = players[currentPlayerIndex];
  const humanPlayer = players[0];
  const isHumanTurn = currentPlayer && currentPlayer.id === 0 && phase !== 'waiting' && phase !== 'showdown';

  const callAmount = isHumanTurn ? currentBet - humanPlayer.currentBet : 0;
  const minRaiseAmount = currentBet + lastRaiseAmount;
  const maxBet = humanPlayer.chips;

  const blinds = BLIND_SCHEDULE[blindLevel];

  return (
    <div className="poker-game">
      <div className="game-header">
        <h1>Texas Hold'em Poker</h1>
        <div className="header-controls">
          <div className="game-info">
            <div className="info-box">
              <span className="label">Hand:</span>
              <span className="value">#{handCount}</span>
            </div>
            <div className="info-box">
              <span className="label">Blinds:</span>
              <span className="value">${blinds.small}/${blinds.big}</span>
            </div>
            <div className="info-box">
              <span className="label">Pot:</span>
              <span className="value">${pot.toLocaleString()}</span>
            </div>
          </div>
          <button
            className={`speed-toggle ${fastMode ? 'active' : ''}`}
            onClick={() => setFastMode(!fastMode)}
            title={fastMode ? "Fast Mode ON" : "Fast Mode OFF"}
          >
            {fastMode ? '⚡ Fast' : '🐢 Normal'}
          </button>
        </div>
      </div>

      <div className="message-bar">{message}</div>

      <div className="poker-table">
        <div className="table-felt">
          {/* Opponent players */}
          <div className="opponents-row">
            {players.slice(1, 4).map((player, idx) => (
              <Player
                key={player.id}
                player={player}
                isDealer={dealerIndex === idx + 1}
                isCurrentPlayer={currentPlayerIndex === idx + 1}
                showCards={phase === 'showdown' && !player.hasFolded}
              />
            ))}
          </div>

          {/* Community cards */}
          <div className="community-cards">
            <div className="community-label">Community Cards</div>
            <div className="cards">
              {communityCards.map((card, idx) => (
                <Card key={idx} suit={card.suit} rank={card.rank} />
              ))}
              {communityCards.length === 0 && phase !== 'waiting' && (
                <div className="empty-cards">Waiting for cards...</div>
              )}
            </div>
            {pot > 0 && (
              <div className="pot-display">
                💰 Pot: ${pot.toLocaleString()}
              </div>
            )}
          </div>

          {/* More opponents */}
          <div className="opponents-row">
            {players.slice(4).map((player, idx) => (
              <Player
                key={player.id}
                player={player}
                isDealer={dealerIndex === idx + 4}
                isCurrentPlayer={currentPlayerIndex === idx + 4}
                showCards={phase === 'showdown' && !player.hasFolded}
              />
            ))}
          </div>
        </div>
      </div>

      {/* Human player */}
      <div className="human-player-area">
        <Player
          player={humanPlayer}
          isDealer={dealerIndex === 0}
          isCurrentPlayer={currentPlayerIndex === 0}
          showCards={true}
        />
      </div>

      {/* Controls */}
      <div className="controls-area">
        {(phase === 'waiting' || phase === 'showdown') && !gameOver && (
          <button className="btn btn-new-hand" onClick={startNewHand}>
            {handCount === 0 ? 'Start Game' : 'New Hand'}
          </button>
        )}

        {gameOver && (
          <div className="game-over">
            <h2>{message}</h2>
            <button className="btn btn-new-hand" onClick={() => window.location.reload()}>
              New Game
            </button>
          </div>
        )}

        {isHumanTurn && !gameOver && (
          <BettingControls
            gameState={{
              currentPlayer: humanPlayer,
              callAmount,
              minRaise: minRaiseAmount,
              pot,
              maxBet
            }}
            onAction={handlePlayerAction}
          />
        )}
      </div>

      {/* Action History */}
      {actionHistory.length > 0 && (
        <div className="action-history">
          <div className="history-title">Action History</div>
          <div className="history-log">
            {actionHistory.map((entry, idx) => (
              <div key={idx} className="history-entry">{entry}</div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default PokerGame;
