import React, { useEffect, useState } from "react";

/**
 * RiskGauge — circular progress ring that animates to the risk score,
 * color-shifting green -> amber -> red based on value.
 */
export default function RiskGauge({ score = 0, level = "Low" }) {
  const [displayScore, setDisplayScore] = useState(0);
  const radius = 70;
  const circumference = 2 * Math.PI * radius;

  useEffect(() => {
    // Animate the number counting up
    let frame;
    const duration = 700;
    const start = performance.now();

    function tick(now) {
      const progress = Math.min((now - start) / duration, 1);
      setDisplayScore(Math.round(progress * score));
      if (progress < 1) frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [score]);

  const offset = circumference - (displayScore / 100) * circumference;
  const levelClass = level.toLowerCase();

  return (
    <div className={`gauge gauge--${levelClass}`}>
      <svg width="180" height="180" viewBox="0 0 180 180">
        <circle
          cx="90"
          cy="90"
          r={radius}
          className="gauge__track"
          fill="none"
          strokeWidth="14"
        />
        <circle
          cx="90"
          cy="90"
          r={radius}
          className="gauge__fill"
          fill="none"
          strokeWidth="14"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          strokeLinecap="round"
          transform="rotate(-90 90 90)"
        />
      </svg>
      <div className="gauge__center">
        <span className="gauge__score">{displayScore}</span>
        <span className="gauge__badge">{level} Risk</span>
      </div>
    </div>
  );
}