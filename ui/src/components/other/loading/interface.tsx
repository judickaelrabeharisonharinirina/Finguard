"use client"
import React, { useState, useEffect } from 'react';

interface FinguardLoadingProps {
  message?: string;
  onComplete?: () => void;
  durationPerFrame?: number; // Durée par image en millisecondes
}

const FRAMES_COUNT = 6;

export const FinguardLoading: React.FC<FinguardLoadingProps> = ({
  message = "Chargement en cours...",
  onComplete,
  durationPerFrame = 180,
}) => {
  const [currentFrame, setCurrentFrame] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentFrame((prevFrame) => {
        const nextFrame = (prevFrame + 1) % FRAMES_COUNT;
        return nextFrame;
      });
    }, durationPerFrame);

    return () => clearInterval(timer);
  }, [durationPerFrame]);

  return (
    <div className="finguard-loading-container">
      <div className="finguard-animation-wrapper">
        {/* Animation de bouclier / logo image par image (Frames 0 à 5) */}
        <div className="finguard-frame-display">
          <img
            src={`/finguard/frame-${currentFrame}.svg`}
            alt={`Loading frame ${currentFrame}`}
            className="finguard-frame-image"
          />
        </div>

        {/* Logo / Filigrane FinGuard */}
        <div className="finguard-wordmark">
          <img src="/finguard/wordmark.svg" alt="FinGuard Logo" />
        </div>
      </div>

      {/* Message & indicateur de progression */}
      {message && <p className="finguard-loading-message">{message}</p>}
      
      <div className="finguard-progress-bar">
        <div className="finguard-progress-pulse" />
      </div>
    </div>
  );
};

export default FinguardLoading;