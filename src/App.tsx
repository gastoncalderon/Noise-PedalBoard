import React, { useState, useEffect, useRef, useCallback } from "react";
import { audioEngine } from "./audioEngine";
import { PedalState, CableConnection } from "./types";
import { Mp4Player } from "./components/Mp4Player";
import { PedalBox } from "./components/PedalBox";
import { CablesLayer } from "./components/CablesLayer";
import { Jack } from "./components/Jack";
import { Knob } from "./components/Knob";
import { RefreshCw, Cable, Volume2 } from "lucide-react";
const INITIAL_PEDALS: PedalState[] = [
  { id: "pedal-pitch", type: "pitchTempo", name: "pitchTempo", title: "SPECTRAL WARP", color: "#f59e0b", x: 320, y: 30, enabled: false, mix: 0.85, params: { pitch: 0, tempo: 1.0, linked: false } },
  { id: "pedal-glitch", type: "glitch", name: "glitch", title: "CIRCUIT SLICER", color: "#06b6d4", x: 630, y: 30, enabled: false, mix: 0.75, params: { mode: "stutter", rate: 0.65, depth: 0.8, feedback: 0.35 } },
  { id: "pedal-dist", type: "distortion", name: "distortion", title: "HARSH OVERLOAD", color: "#ef4444", x: 940, y: 30, enabled: false, mix: 0.9, params: { drive: 0.65, tone: 0.55, fuzz: 0.3 } },
  { id: "pedal-delay", type: "delay", name: "delay", title: "MAGNETIC ECHO", color: "#10b981", x: 470, y: 450, enabled: false, mix: 0.55, params: { preset: "tape", time: 0.28, feedback: 0.6, cutoff: 3500 } },
  { id: "pedal-reverb", type: "reverb", name: "reverb", title: "DARK CAVERN", color: "#a855f7", x: 780, y: 450, enabled: false, mix: 0.45, params: { preset: "hall", decay: 3.5, damping: 3200, preDelay: 0.03, size: 0.7 } }
];
const CABLE_COLORS = ["#eab308", "#06b6d4", "#ef4444", "#10b981", "#a855f7", "#f97316"];
export default function App() {
  const [pedals, setPedals] = useState<PedalState[]>(INITIAL_PEDALS);
  const [cables, setCables] = useState<CableConnection[]>([]);
  const [jackPositions, setJackPositions] = useState<Record<string, { x: number; y: number }>>({});
  const [masterVolume, setMasterVolume] = useState(0.85);
  const [draggingCable, setDraggingCable] = useState<{ fromJackId: string; fromType: "in" | "out"; currentPos: { x: number; y: number } } | null>(null);
  const draggingCableRef = useRef(draggingCable); draggingCableRef.current = draggingCable;
  const dragPedalRef = useRef<any>(null); const boardRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => { audioEngine.init(); INITIAL_PEDALS.forEach(p => audioEngine.registerPedal(p)); setupDefaultChain(); }, []);
  useEffect(() => { pedals.forEach(p => audioEngine.updatePedalState(p)); }, [pedals]);
  useEffect(() => { audioEngine.updateCables(cables); }, [cables]);
  const updateJackPositions = useCallback(() => {
    if (!boardRef.current) return; const r = boardRef.current.getBoundingClientRect(); const np: any = {};
    boardRef.current.querySelectorAll("[data-jack-id]").forEach(el => { const id = el.getAttribute("data-jack-id"); if (id) { const jr = el.getBoundingClientRect(); np[id] = { x: jr.left - r.left + jr.width / 2, y: jr.top - r.top + jr.height / 2 }; } });
    setJackPositions(np);
  }, []);
  useEffect(() => {
    const up = (e: PointerEvent) => {
      dragPedalRef.current = null;
      if (draggingCableRef.current) {
        const el = document.elementFromPoint(e.clientX, e.clientY)?.closest("[data-jack-id]");
        if (el) { const id = el.getAttribute("data-jack-id"), tp = el.getAttribute("data-jack-type") as "in" | "out"; if (id && tp && id !== draggingCableRef.current.fromJackId) finishConnection(draggingCableRef.current.fromJackId, draggingCableRef.current.fromType, id, tp); }
        setDraggingCable(null);
      }
    };
    window.addEventListener("pointerup", up); return () => window.removeEventListener("pointerup", up);
  }, [cables, jackPositions]);
  const setupDefaultChain = () => {
    setCables([
      { id: "c1", fromPedalId: "player", fromJack: "out", toPedalId: "pedal-pitch", toJack: "in", color: CABLE_COLORS[0] },
      { id: "c2", fromPedalId: "pedal-pitch", fromJack: "out", toPedalId: "pedal-glitch", toJack: "in", color: CABLE_COLORS[1] },
      { id: "c3", fromPedalId: "pedal-glitch", fromJack: "out", toPedalId: "pedal-dist", toJack: "in", color: CABLE_COLORS[2] },
      { id: "c4", fromPedalId: "pedal-dist", fromJack: "out", toPedalId: "pedal-delay", toJack: "in", color: CABLE_COLORS[3] },
      { id: "c5", fromPedalId: "pedal-delay", fromJack: "out", toPedalId: "pedal-reverb", toJack: "in", color: CABLE_COLORS[4] },
      { id: "c6", fromPedalId: "pedal-reverb", fromJack: "out", toPedalId: "master", toJack: "in", color: CABLE_COLORS[5] }
    ]);
    setTimeout(updateJackPositions, 100);
  };
  const finishConnection = (fId: string, fT: "in" | "out", tId: string, tT: "in" | "out") => {
    if (fT === tT) return;
    const outJ = fT === "out" ? fId : tId, inJ = fT === "in" ? fId : tId;
    const s = outJ === "player-out" ? "player" : outJ.replace("-out", ""), tgt = inJ === "master-in" ? "master" : inJ.replace("-in", "");
    if (s !== tgt && !cables.some(c => c.fromPedalId === s && c.toPedalId === tgt)) setCables(prev => [...prev, { id: "c-" + Date.now(), fromPedalId: s, fromJack: "out", toPedalId: tgt, toJack: "in", color: CABLE_COLORS[prev.length % CABLE_COLORS.length] }]);
    setTimeout(updateJackPositions, 50);
  };
  const connectedJacks = new Set<string>();
  cables.forEach(c => { connectedJacks.add(c.fromPedalId === "player" ? "player-out" : c.fromPedalId + "-out"); connectedJacks.add(c.toPedalId === "master" ? "master-in" : c.toPedalId + "-in"); });
  return (
    <div className="min-h-screen w-full flex flex-col bg-[#0d0f12] text-white" onPointerMove={(e) => { if (dragPedalRef.current) { const { pedalId, startX, startY, px, py } = dragPedalRef.current; setPedals(prev => prev.map(p => p.id === pedalId ? { ...p, x: Math.max(280, Math.min(1250, px + e.clientX - startX)), y: Math.max(15, Math.min(680, py + e.clientY - startY)) } : p)); updateJackPositions(); } if (draggingCable && boardRef.current) { const r = boardRef.current.getBoundingClientRect(); setDraggingCable(prev => prev ? { ...prev, currentPos: { x: e.clientX - r.left, y: e.clientY - r.top } } : null); } }}>
      <header className="w-full bg-[#171a21] border-b border-neutral-800 px-4 py-2.5 flex justify-between items-center text-xs font-mono">
        <span className="text-sm font-black text-amber-400 font-serif">ANALOG NOISE LAB • MODULAR PEDALBOARD</span>
        <div className="flex gap-2">
          <button onClick={setupDefaultChain} className="flex items-center gap-1 px-3 py-1.5 rounded bg-amber-500/10 text-amber-400 border border-amber-500/40 font-bold"><Cable className="w-3.5 h-3.5" />Cableado en Serie</button>
          <button onClick={() => setCables([])} className="px-2.5 py-1.5 rounded bg-neutral-800 text-neutral-300">Desconectar Cables</button>
          <button onClick={() => setPedals(INITIAL_PEDALS)} className="p-1.5 rounded bg-neutral-800"><RefreshCw className="w-4 h-4" /></button>
        </div>
      </header>
      <div ref={boardRef} className="w-full flex-1 min-h-[920px] relative overflow-auto p-6 bg-[#11141a]">
        <CablesLayer cables={cables} jackPositions={jackPositions} draggingCable={draggingCable} onRemoveCable={(id) => setCables(prev => prev.filter(c => c.id !== id))} />
        <div className="absolute left-6 top-6 flex flex-col gap-5 z-20">
          <Mp4Player connectedJacks={connectedJacks} activeFromJackId={draggingCable?.fromJackId} onStartDragCable={(id: string, tp: "in"|"out") => setDraggingCable({ fromJackId: id, fromType: tp, currentPos: jackPositions[id] || {x:0,y:0} })} onFinishDragCable={(id: string, tp: "in"|"out") => draggingCable && finishConnection(draggingCable.fromJackId, draggingCable.fromType, id, tp)} onJackClick={(id: string) => { const c = cables.find(x => (x.fromPedalId === "player" ? "player-out" : x.fromPedalId+"-out") === id || (x.toPedalId === "master" ? "master-in" : x.toPedalId+"-in") === id); if (c) setCables(prev => prev.filter(x => x.id !== c.id)); }} />
          <div className="w-64 rounded-2xl bg-neutral-950 border-2 border-neutral-700 p-3 flex flex-col items-center">
            <div className="w-full flex justify-between text-xs font-mono font-bold text-amber-400 pb-1.5 mb-2 border-b border-neutral-800"><span className="flex items-center gap-1"><Volume2 className="w-3.5 h-3.5" />STUDIO MONITORS</span></div>
            <div className="w-full flex justify-around"><Jack id="master-in" type="in" label="MAIN IN" isConnected={connectedJacks.has("master-in")} isConnecting={draggingCable !== null} onJackMouseDown={() => setDraggingCable({ fromJackId: "master-in", fromType: "in", currentPos: jackPositions["master-in"] || {x:0,y:0} })} onJackMouseUp={() => draggingCable && finishConnection(draggingCable.fromJackId, draggingCable.fromType, "master-in", "in")} /><Knob label="VOLUME" size="sm" value={masterVolume} min={0} max={1} onChange={setMasterVolume} /></div>
          </div>
        </div>
        {pedals.map(p => <PedalBox key={p.id} pedal={p} connectedJacks={connectedJacks} activeFromJackId={draggingCable?.fromJackId} onUpdate={(u) => setPedals(prev => prev.map(x => x.id === u.id ? u : x))} onStartDragPedal={(id: string, e: any) => { const pd = pedals.find(x => x.id === id); if (pd) dragPedalRef.current = { pedalId: id, startX: e.clientX, startY: e.clientY, px: pd.x, py: pd.y }; }} onStartDragCable={(id: string, tp: "in"|"out") => setDraggingCable({ fromJackId: id, fromType: tp, currentPos: jackPositions[id] || {x:0,y:0} })} onFinishDragCable={(id: string, tp: "in"|"out") => draggingCable && finishConnection(draggingCable.fromJackId, draggingCable.fromType, id, tp)} />)}
      </div>
    </div>
  );
}