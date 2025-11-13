import React from 'react';
import Card from './Card';
import './Player.css';

const Player = ({ player, isDealer, isCurrentPlayer, showCards }) => {
  const { name, chips, holeCards, currentBet, hasFolded, isActive } = player;

  return (
    <div className={`player ${isCurrentPlayer ? 'current-player' : ''} ${hasFolded ? 'folded' : ''} ${!isActive ? 'eliminated' : ''}`}>
      <div className="player-info">
        <div className="player-name">
          {name}
          {isDealer && <span className="dealer-button">D</span>}
        </div>
        <div className="player-chips">💰 ${chips.toLocaleString()}</div>
        {currentBet > 0 && (
          <div className="player-bet">Bet: ${currentBet.toLocaleString()}</div>
        )}
      </div>
      <div className="player-cards">
        {holeCards && holeCards.length > 0 && (
          <>
            {showCards ? (
              <>
                <Card suit={holeCards[0].suit} rank={holeCards[0].rank} />
                <Card suit={holeCards[1].suit} rank={holeCards[1].rank} />
              </>
            ) : (
              <>
                <Card faceDown={true} />
                <Card faceDown={true} />
              </>
            )}
          </>
        )}
      </div>
      {hasFolded && <div className="fold-indicator">FOLDED</div>}
    </div>
  );
};

export default Player;
