import React, { useState, useEffect } from "react";
import { Move } from "lucide-react";
import { PedalState } from "../types";
import { Knob } from "./Knob";
import { Jack } from "./Jack";
import { REVERB_PRESETS, DELAY_PRESETS, audioEngine } from "../audioEngine";
interface PedalBoxProps { pedal: PedalState; onUpdate: (u: PedalState) => void; onStartDragPedal: any; onStartDragCable: any; onFinishDragCable: any; onJackClick?: any; activeFromJackId?: string | null; connectedJacks: Set<string>; }
export function PedalBox({ pedal, onUpdate, onStartDragPedal, onStartDragCable, onFinishDragCable, onJackClick, activeFromJackId, connectedJacks }: PedalBoxProps) {
  const inJackId = pedal.id + "-in", outJackId = pedal.id + "-out";
  const [meter, setMeter] = useState(0.2);
  useEffect(() => {
    let id: number;
    const up = () => { const a = audioEngine.getAnalyser(); if (a && pedal.enabled && audioEngine.getIsPlaying()) { const d = new Uint8Array(32); a.getByteFrequencyData(d); let s = 0; for (let i=0;i<16;i++) s+=d[i]; setMeter(0.2 + (s/4080)*0.75); } else setMeter(0.08); id = requestAnimationFrame(up); };
    id = requestAnimationFrame(up); return () => cancelAnimationFrame(id);
  }, [pedal.enabled]);
  const updateParam = (k: string, v: any) => onUpdate({ ...pedal, params: { ...pedal.params, [k]: v } });
  const themes: Record<string, any> = {
    pitchTempo: { title: "SPECTRAL WARP", sub: "TEMPO & PITCH TRANSLATOR", border: "border-[#4c1d95]", bg: "linear-gradient(180deg, #2e1065 0%, #0f172a 100%)", led: "#c084fc" },
    distortion: { title: "HARSH OVERLOAD", sub: "ANALOG FUZZ & OVERDRIVE", border: "border-[#b91c1c]", bg: "linear-gradient(180deg, #7f1d1d 0%, #171717 100%)", led: "#ef4444" },
    glitch: { title: "CIRCUIT SLICER", sub: "STUTTER • CRUSH • FREEZE", border: "border-[#0e7490]", bg: "linear-gradient(180deg, #164e63 0%, #030712 100%)", led: "#22d3ee" },
    delay: { title: "MAGNETIC ECHO", sub: "ANALOG TAPE & NOISE ECHO", border: "border-[#047857]", bg: "linear-gradient(180deg, #064e3b 0%, #09090b 100%)", led: "#34d399" },
    reverb: { title: "DARK CAVERN", sub: "DRONE & CAVERN SPACE", border: "border-[#9333ea]", bg: "linear-gradient(180deg, #581c87 0%, #030712 100%)", led: "#f472b6" }
  };
  const d = themes[pedal.type] || themes.reverb;
  return (
    <div className={"absolute w-72 rounded-[22px] border-4 " + d.border + " shadow-2xl flex flex-col select-none touch-none overflow-hidden"} style={{ left: pedal.x + "px", top: pedal.y + "px", background: d.bg }}>
      <div className="w-full py-1.5 px-3 bg-neutral-950/70 border-b border-white/10 flex items-center justify-between cursor-grab active:cursor-grabbing" onPointerDown={(e) => onStartDragPedal(pedal.id, e)}>
        <div className="flex items-center gap-1 text-[9px] font-mono text-neutral-400 font-bold"><Move className="w-3 h-3" /><span>MOVE</span></div>
        <div className="px-2 py-0.5 rounded-full bg-black/60 border border-white/20 text-[9px] font-mono font-black text-amber-300">NOISE LAB</div>
      </div>
      <div className="px-6 py-2 flex items-center justify-between bg-black/30 border-b border-white/10">
        <Jack id={inJackId} type="in" label="INPUT" isConnected={connectedJacks.has(inJackId)} isConnecting={activeFromJackId !== null && activeFromJackId !== inJackId} onClick={onJackClick} onJackMouseDown={() => onStartDragCable(inJackId, "in")} onJackMouseUp={() => onFinishDragCable(inJackId, "in")} />
        <div className="flex flex-col items-center"><div className="w-4 h-4 rounded-full border-2 border-neutral-950" style={{ backgroundColor: pedal.enabled ? d.led : "#262626" }} /><span className="text-[7px] font-mono font-black text-neutral-300 mt-0.5">{pedal.enabled ? "ON" : "OFF"}</span></div>
        <Jack id={outJackId} type="out" label="OUTPUT" isConnected={connectedJacks.has(outJackId)} isConnecting={activeFromJackId !== null && activeFromJackId !== outJackId} onClick={onJackClick} onJackMouseDown={() => onStartDragCable(outJackId, "out")} onJackMouseUp={() => onFinishDragCable(outJackId, "out")} />
      </div>
      <div className="px-4 pt-2 pb-1 text-center"><h3 className="text-xl font-black uppercase font-serif text-white">{d.title}</h3><span className="text-[8px] font-mono font-bold text-amber-300 bg-black/40 px-2 py-0.5 rounded">{d.sub}</span></div>
      <div className="px-5 py-2 flex-1 flex flex-col justify-center">
        {pedal.type === "pitchTempo" && (
          <div className="flex flex-col gap-2">
            <div className="grid grid-cols-2 gap-3 justify-items-center">
              <Knob label="Pitch" value={Number(pedal.params.pitch || 0)} min={-12} max={12} step={0.5} formatValue={(v) => v + " st"} onChange={(v) => pedal.params.linked ? onUpdate({ ...pedal, params: { ...pedal.params, pitch: v, tempo: Math.round(Math.pow(2, v/12)*100)/100 } }) : updateParam("pitch", v)} />
              <Knob label="Tempo" value={Number(pedal.params.tempo || 1)} min={0.5} max={2.0} step={0.05} formatValue={(v) => v + "x"} onChange={(v) => pedal.params.linked ? onUpdate({ ...pedal, params: { ...pedal.params, tempo: v, pitch: Math.round(12*Math.log2(v)*2)/2 } }) : updateParam("tempo", v)} />
            </div>
            <button onClick={() => updateParam("linked", !pedal.params.linked)} className={"mx-auto px-3 py-1 rounded-full text-[9px] font-mono font-black border " + (pedal.params.linked ? "bg-amber-500 text-black" : "bg-neutral-900 text-neutral-300")}>{pedal.params.linked ? "LINKED (VARISPEED)" : "INDEPENDENT"}</button>
          </div>
        )}
        {pedal.type === "glitch" && (
          <div className="flex flex-col gap-2">
            <div className="grid grid-cols-5 gap-0.5 bg-black/60 p-1 rounded text-[8px] font-mono">
              {[{id:"stutter",l:"STUT"},{id:"crush",l:"CRUSH"},{id:"gate",l:"GATE"},{id:"sidechain",l:"SIDE"},{id:"freeze",l:"FRZ"}].map(x => <button key={x.id} onClick={() => updateParam("mode", x.id)} className={"py-1 rounded font-black " + (pedal.params.mode === x.id ? "bg-cyan-400 text-black" : "text-neutral-300")}>{x.l}</button>)}
            </div>
            <div className="grid grid-cols-3 gap-1 justify-items-center">
              <Knob label="Rate" value={Number(pedal.params.rate || 0.5)} min={0} max={1} onChange={(v) => updateParam("rate", v)} />
              <Knob label="Depth" value={Number(pedal.params.depth || 0.7)} min={0} max={1} onChange={(v) => updateParam("depth", v)} />
              <Knob label="Fdbk" value={Number(pedal.params.feedback || 0.3)} min={0} max={0.95} onChange={(v) => updateParam("feedback", v)} />
            </div>
          </div>
        )}
        {pedal.type === "distortion" && (
          <div className="flex flex-col gap-2">
            <div className="w-full h-12 bg-[#fffbeb] rounded-lg border-2 border-neutral-900 relative overflow-hidden flex items-end justify-center pb-1">
              <div className="w-0.5 h-10 bg-red-600 origin-bottom" style={{ transform: "rotate(" + (-40 + (pedal.enabled ? Math.min(80, meter * 100) : 0)) + "deg)" }} />
            </div>
            <div className="grid grid-cols-3 gap-1 justify-items-center">
              <Knob label="Drive" value={Number(pedal.params.drive || 0.7)} min={0} max={1} onChange={(v) => updateParam("drive", v)} />
              <Knob label="Tone" value={Number(pedal.params.tone || 0.5)} min={0} max={1} onChange={(v) => updateParam("tone", v)} />
              <Knob label="Fuzz" value={Number(pedal.params.fuzz || 0.3)} min={0} max={1} onChange={(v) => updateParam("fuzz", v)} />
            </div>
          </div>
        )}
        {pedal.type === "reverb" && (
          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap gap-1 justify-center bg-black/50 p-1 rounded text-[8px] font-mono">
              {Object.keys(REVERB_PRESETS).map(k => <button key={k} onClick={() => { const p = REVERB_PRESETS[k]; onUpdate({ ...pedal, params: { ...pedal.params, preset: k, decay: p.decay, damping: p.damping, preDelay: p.preDelay, size: p.size } }); }} className={"px-1.5 py-0.5 rounded uppercase font-black " + (pedal.params.preset === k ? "bg-pink-500 text-black" : "text-neutral-300")}>{k}</button>)}
            </div>
            <div className="grid grid-cols-3 gap-1 justify-items-center">
              <Knob label="Decay" value={Number(pedal.params.decay || 3.5)} min={0.2} max={12} step={0.1} onChange={(v) => updateParam("decay", v)} />
              <Knob label="Damp" value={Number(pedal.params.damping || 3500)} min={800} max={12000} step={100} onChange={(v) => updateParam("damping", v)} />
              <Knob label="PreDly" value={Number(pedal.params.preDelay || 0.03)} min={0.001} max={0.1} step={0.005} onChange={(v) => updateParam("preDelay", v)} />
            </div>
          </div>
        )}
        {pedal.type === "delay" && (
          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap gap-1 justify-center bg-black/50 p-1 rounded text-[8px] font-mono">
              {Object.keys(DELAY_PRESETS).map(k => <button key={k} onClick={() => { const p = DELAY_PRESETS[k]; onUpdate({ ...pedal, params: { ...pedal.params, preset: k, time: p.time, feedback: p.feedback, cutoff: p.cutoff } }); }} className={"px-1.5 py-0.5 rounded uppercase font-black " + (pedal.params.preset === k ? "bg-emerald-400 text-black" : "text-neutral-300")}>{k}</button>)}
            </div>
            <div className="grid grid-cols-3 gap-1 justify-items-center">
              <Knob label="Time" value={Number(pedal.params.time || 0.3)} min={0.02} max={1.5} step={0.01} onChange={(v) => updateParam("time", v)} />
              <Knob label="Repeats" value={Number(pedal.params.feedback || 0.5)} min={0} max={0.95} step={0.01} onChange={(v) => updateParam("feedback", v)} />
              <Knob label="Cutoff" value={Number(pedal.params.cutoff || 3500)} min={500} max={12000} step={100} onChange={(v) => updateParam("cutoff", v)} />
            </div>
          </div>
        )}
      </div>
      <div className="px-5 py-2.5 bg-black/40 border-t border-white/10 flex items-center justify-between">
        <Knob label="BLEND" size="sm" value={pedal.mix} min={0} max={1} step={0.01} onChange={(v) => onUpdate({ ...pedal, mix: v })} />
        <button onClick={() => onUpdate({ ...pedal, enabled: !pedal.enabled })} className="w-12 h-12 rounded-full bg-gradient-to-b from-neutral-300 to-neutral-500 border-2 border-neutral-800 shadow-lg active:scale-90 flex items-center justify-center"><div className="w-6 h-6 rounded-full bg-neutral-300 border border-neutral-500" /></button>
      </div>
    </div>
  );
}