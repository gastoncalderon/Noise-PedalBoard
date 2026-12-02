import React from "react";
import { CableConnection } from "../types";
interface CablesLayerProps {
  cables: CableConnection[];
  jackPositions: Record<string, { x: number; y: number }>;
  draggingCable: { fromJackId: string; fromType: "in" | "out"; currentPos: { x: number; y: number } } | null;
  onRemoveCable: (id: string) => void;
}
export function CablesLayer({ cables, jackPositions, draggingCable, onRemoveCable }: CablesLayerProps) {
  const getCurvePath = (x1: number, y1: number, x2: number, y2: number) => {
    const dist = Math.hypot(x2 - x1, y2 - y1);
    const sag = Math.max(40, Math.min(180, dist * 0.35));
    return "M " + x1 + " " + y1 + " C " + x1 + " " + (y1 + sag) + ", " + x2 + " " + (y2 + sag) + ", " + x2 + " " + y2;
  };
  return (
    <svg className="absolute inset-0 w-full h-full pointer-events-none z-20 overflow-visible">
      {cables.map((cable) => {
        const p1 = jackPositions[cable.fromPedalId === "player" ? "player-out" : cable.fromPedalId + "-out"];
        const p2 = jackPositions[cable.toPedalId === "master" ? "master-in" : cable.toPedalId + "-in"];
        if (!p1 || !p2) return null;
        const pathD = getCurvePath(p1.x, p1.y, p2.x, p2.y);
        const midX = (p1.x + p2.x) / 2; const midY = (p1.y + p2.y) / 2 + 40;
        return (
          <g key={cable.id} className="pointer-events-auto group cursor-pointer">
            <path d={pathD} fill="none" stroke="rgba(0,0,0,0.4)" strokeWidth="9" strokeLinecap="round" />
            <path d={pathD} fill="none" stroke={cable.color} strokeWidth="6" strokeLinecap="round" />
            <circle cx={p1.x} cy={p1.y} r="6" fill="#171717" stroke={cable.color} strokeWidth="2" />
            <circle cx={p2.x} cy={p2.y} r="6" fill="#171717" stroke={cable.color} strokeWidth="2" />
            <g transform={"translate(" + midX + ", " + midY + ")"} onClick={() => onRemoveCable(cable.id)} className="opacity-0 group-hover:opacity-100 transition-opacity">
              <rect x="-36" y="-11" width="72" height="22" rx="11" fill="#171717" stroke="#ef4444" strokeWidth="1.5" />
              <text x="0" y="4" fill="#fca5a5" fontSize="10" fontFamily="monospace" fontWeight="bold" textAnchor="middle">UNPLUG x</text>
            </g>
          </g>
        );
      })}
      {draggingCable && (() => {
        const startPos = jackPositions[draggingCable.fromJackId];
        if (!startPos) return null;
        const pathD = getCurvePath(startPos.x, startPos.y, draggingCable.currentPos.x, draggingCable.currentPos.y);
        return <g><path d={pathD} fill="none" stroke="#fbbf24" strokeWidth="5" strokeDasharray="6 4" strokeLinecap="round" /></g>;
      })()}
    </svg>
  );
}