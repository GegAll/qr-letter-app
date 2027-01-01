import type { CSSProperties } from "react";

const COLORS = ["#c89d54", "#9d3238", "#e6b8b0", "#7c9473", "#f0e3d1", "#d98a6c"];

const PIECES = Array.from({ length: 30 }, (_, index) => {
  const angle = (index / 30) * Math.PI * 2 + ((index % 3) - 1) * 0.14;
  const distance = 90 + (index % 5) * 34;
  const dx = Math.cos(angle) * distance;
  const dy = Math.sin(angle) * distance - 55;
  const rot = (index % 2 === 0 ? 1 : -1) * (180 + (index % 4) * 90);
  const delay = (index % 6) * 0.025;
  return {
    id: index,
    style: {
      "--dx": `${dx.toFixed(1)}px`,
      "--dy": `${dy.toFixed(1)}px`,
      "--rot": `${rot}deg`,
      "--delay": `${delay}s`,
      backgroundColor: COLORS[index % COLORS.length],
      width: index % 3 === 0 ? "10px" : "7px",
      height: index % 3 === 0 ? "6px" : "7px",
      borderRadius: index % 4 === 0 ? "50%" : "2px",
    } as CSSProperties,
  };
});

export function ConfettiBurst() {
  return (
    <div className="confetti-layer" aria-hidden="true">
      {PIECES.map((piece) => (
        <span key={piece.id} className="confetti-piece" style={piece.style} />
      ))}
    </div>
  );
}
