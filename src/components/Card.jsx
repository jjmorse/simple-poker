import React from 'react';
import './Card.css';

const Card = ({ suit, rank, faceDown = false }) => {
  const getSuitSymbol = (suit) => {
    switch (suit) {
      case 'hearts': return '♥';
      case 'diamonds': return '♦';
      case 'clubs': return '♣';
      case 'spades': return '♠';
      default: return '';
    }
  };

  const getSuitColor = (suit) => {
    return suit === 'hearts' || suit === 'diamonds' ? 'red' : 'black';
  };

  if (faceDown) {
    return (
      <div className="card face-down">
        <div className="card-back"></div>
      </div>
    );
  }

  return (
    <div className={`card ${getSuitColor(suit)}`}>
      <div className="card-corner top-left">
        <div className="rank">{rank}</div>
        <div className="suit">{getSuitSymbol(suit)}</div>
      </div>
      <div className="card-center">
        <span className="suit-large">{getSuitSymbol(suit)}</span>
      </div>
      <div className="card-corner bottom-right">
        <div className="rank">{rank}</div>
        <div className="suit">{getSuitSymbol(suit)}</div>
      </div>
    </div>
  );
};

export default Card;
