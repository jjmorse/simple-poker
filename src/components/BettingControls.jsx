import React, { useState } from 'react';
import './BettingControls.css';

const BettingControls = ({ gameState, onAction }) => {
  const [raiseAmount, setRaiseAmount] = useState('');
  const [showCustomRaise, setShowCustomRaise] = useState(false);

  const { currentPlayer, callAmount, minRaise, pot, maxBet } = gameState;

  const handleFold = () => {
    onAction({ action: 'fold' });
  };

  const handleCall = () => {
    onAction({ action: 'call' });
  };

  const handleCheck = () => {
    onAction({ action: 'check' });
  };

  const handleRaise = (amount) => {
    onAction({ action: 'raise', amount });
    setShowCustomRaise(false);
    setRaiseAmount('');
  };

  const handleAllIn = () => {
    onAction({ action: 'raise', amount: maxBet });
  };

  const handlePotBet = () => {
    const potBet = Math.min(pot + callAmount, maxBet);
    handleRaise(potBet);
  };

  const handleCustomRaise = () => {
    const amount = parseInt(raiseAmount);
    if (amount >= minRaise && amount <= maxBet) {
      handleRaise(amount);
    }
  };

  const canCheck = callAmount === 0;
  const canRaise = maxBet >= minRaise;

  return (
    <div className="betting-controls">
      <div className="betting-info">
        <div className="info-item">
          <span className="info-label">Pot:</span>
          <span className="info-value">${pot.toLocaleString()}</span>
        </div>
        {callAmount > 0 && (
          <div className="info-item">
            <span className="info-label">To Call:</span>
            <span className="info-value">${callAmount.toLocaleString()}</span>
          </div>
        )}
        {canRaise && (
          <div className="info-item">
            <span className="info-label">Min Raise:</span>
            <span className="info-value">${minRaise.toLocaleString()}</span>
          </div>
        )}
      </div>

      <div className="action-buttons">
        <button className="btn btn-fold" onClick={handleFold}>
          Fold
        </button>

        {canCheck ? (
          <button className="btn btn-check" onClick={handleCheck}>
            Check
          </button>
        ) : (
          <button className="btn btn-call" onClick={handleCall}>
            Call ${callAmount.toLocaleString()}
          </button>
        )}

        {canRaise && !showCustomRaise && (
          <>
            <button className="btn btn-raise" onClick={handlePotBet}>
              Pot (${Math.min(pot + callAmount, maxBet).toLocaleString()})
            </button>
            <button className="btn btn-raise" onClick={() => setShowCustomRaise(true)}>
              Raise
            </button>
          </>
        )}

        {showCustomRaise && (
          <div className="custom-raise">
            <input
              type="number"
              value={raiseAmount}
              onChange={(e) => setRaiseAmount(e.target.value)}
              min={minRaise}
              max={maxBet}
              placeholder={`Min: ${minRaise}`}
              className="raise-input"
            />
            <button className="btn btn-raise" onClick={handleCustomRaise}>
              Confirm
            </button>
            <button className="btn btn-secondary" onClick={() => setShowCustomRaise(false)}>
              Cancel
            </button>
          </div>
        )}

        <button className="btn btn-all-in" onClick={handleAllIn}>
          All In (${maxBet.toLocaleString()})
        </button>
      </div>
    </div>
  );
};

export default BettingControls;
