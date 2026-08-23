import React from "react";

/**
 * MascotShield — a small shield-guardian that reacts to the analysis result.
 * state: "idle" | "high-risk" | "low-risk"
 */
export default function MascotShield({ state = "idle" }) {
  return (
    <div className={`mascot mascot--${state}`} aria-hidden="true">
      <svg
        className="mascot__svg"
        viewBox="0 0 200 220"
        xmlns="http://www.w3.org/2000/svg"
      >
        {/* Sword — only visible/animated in high-risk state, sits behind the shield */}
        <g className="mascot__sword">
          <rect x="94" y="-10" width="12" height="140" rx="3" className="mascot__sword-blade" />
          <rect x="78" y="118" width="44" height="14" rx="4" className="mascot__sword-guard" />
          <rect x="94" y="128" width="12" height="40" rx="3" className="mascot__sword-hilt" />
        </g>

        {/* Shield body */}
        <path
          d="M100 10
             L175 40
             L175 100
             C175 155 145 195 100 210
             C55 195 25 155 25 100
             L25 40
             Z"
          className="mascot__shield"
        />
        <path
          d="M100 24
             L163 48
             L163 100
             C163 148 138 182 100 196
             C62 182 37 148 37 100
             L37 48
             Z"
          className="mascot__shield-inner"
        />

        {/* Face */}
        <g className="mascot__face">
          <circle cx="80" cy="95" r="8" className="mascot__eye" />
          <circle cx="120" cy="95" r="8" className="mascot__eye" />
          <path className="mascot__eyebrow mascot__eyebrow--left" d="M68 78 L92 84" />
          <path className="mascot__eyebrow mascot__eyebrow--right" d="M132 78 L108 84" />
          <path className="mascot__mouth" d="M80 128 Q100 145 120 128" />
        </g>

        {/* Sparkle — only shown briefly in low-risk state */}
        <g className="mascot__sparkle">
          <path d="M155 55 L159 65 L169 69 L159 73 L155 83 L151 73 L141 69 L151 65 Z" />
        </g>
      </svg>
    </div>
  );
}
