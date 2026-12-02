import React, { useRef, useState, useCallback } from "react";
interface KnobProps { label: string; value: number; min: number; max: number; step?: number; unit?: string; color?: string; variant?: "bakelite" | "cream" | "brass" | "metallic"; size?: "sm" | "md" | "lg"; onChange: (val: number) => void; formatValue?: (val: number) => string; }
export function Knob({ label, value, min, max, step = 0.01, unit = "", color = "#f59e0b", variant = "cream", size = "md", onChange, formatValue }: KnobProps) {
  const [isDragging, setIsDragging] = useState(false);
  const startYRef = useRef(0); const startValRef = useRef(value);
  const normalized = Math.max(0, Math.min(1, (value - min) / (max - min)));
  const rotation = -135 + normalized * 270;
  const onPointerDown = useCallback((e: React.PointerEvent) => { e.currentTarget.setPointerCapture(e.pointerId); setIsDragging(true); startYRef.current = e.clientY; startValRef.current = value; }, [value]);
  const onPointerMove = useCallback((e: React.PointerEvent) => { if (!isDragging) return; const deltaY = startYRef.current - e.clientY; const newVal = Math.max(min, Math.min(max, startValRef.current + deltaY * (max - min) * (e.shiftKey ? 0.001 : 0.005))); onChange(Math.round(newVal / step) * step); }, [isDragging, max, min, step, onChange]);
  const onPointerUp = useCallback((e: React.PointerEvent) => { try { e.currentTarget.releasePointerCapture(e.pointerId); } catch (_) {} setIsDragging(false); }, []);
  const sizeDims = { sm: "w-8 h-8", md: "w-11 h-11", lg: "w-13 h-13" }[size];
  const displayVal = formatValue ? formatValue(value) : (Math.round(value * 100) / 100) + unit;
  return (
    <div className="flex flex-col items-center select-none group touch-none">
      <div className={sizeDims + " rounded-full relative flex items-center justify-center cursor-ns-resize bg-gradient-to-b from-neutral-800 to-neutral-950 border-2 border-neutral-600 shadow-lg"} onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp}>
        <div className="w-full h-full relative" style={{ transform: "rotate(" + rotation + "deg)" }}><div className="w-1 h-3 rounded-full bg-amber-400 absolute top-1 left-1/2 -translate-x-1/2" /></div>
        <div className="w-3.5 h-3.5 rounded-full absolute pointer-events-none bg-neutral-900 border border-neutral-700" />
      </div>
      <span className="text-[9px] uppercase font-bold tracking-wider text-neutral-300 mt-1 text-center truncate max-w-[64px]">{label}</span>
      <span className="text-[8px] font-mono text-neutral-400 font-semibold">{displayVal}</span>
    </div>
  );
}