import React from "react";
export interface JackProps {
  id: string; type: "in" | "out"; label?: string; isConnected: boolean; isConnecting?: boolean;
  onClick?: (id: string, type: "in" | "out") => void;
  onJackClick?: (id: string, type: "in" | "out") => void;
  onJackPointerDown?: (id: string, type: "in" | "out", e: React.PointerEvent) => void;
  onJackMouseDown?: (e: any) => void; onJackMouseUp?: () => void;
}
export function Jack({ id, type, label, isConnected, isConnecting, onClick, onJackClick, onJackPointerDown, onJackMouseDown, onJackMouseUp }: JackProps) {
  const isOut = type === "out";
  return (
    <div data-jack-id={id} data-jack-type={type} className="flex flex-col items-center select-none cursor-pointer group"
      onClick={(e) => { e.stopPropagation(); onClick?.(id, type); onJackClick?.(id, type); }}
      onPointerDown={(e) => { e.stopPropagation(); onJackPointerDown?.(id, type, e); onJackMouseDown?.(e); }}
      onPointerUp={(e) => { e.stopPropagation(); onJackMouseUp?.(); }}>
      {label && <span className="text-[9px] font-mono uppercase tracking-wider text-neutral-400 mb-0.5 font-bold pointer-events-none">{label}</span>}
      <div className={"w-7 h-7 rounded-full flex items-center justify-center border-2 transition-all relative " + (isConnecting ? "border-yellow-300 scale-125 animate-pulse bg-yellow-950/40" : isConnected ? (isOut ? "border-emerald-400 bg-neutral-900" : "border-sky-400 bg-neutral-900") : "border-neutral-600 bg-neutral-950 hover:border-yellow-400 hover:scale-110")}>
        <div className="w-5 h-5 rounded-sm bg-neutral-800 border border-neutral-700 flex items-center justify-center rotate-45 pointer-events-none">
          <div className="w-2.5 h-2.5 rounded-full bg-neutral-950 border border-neutral-900 shadow-inner flex items-center justify-center -rotate-45">
            {isConnected && <div className={"w-1.5 h-1.5 rounded-full animate-pulse " + (isOut ? "bg-emerald-400" : "bg-sky-400")} />}
          </div>
        </div>
      </div>
    </div>
  );
}