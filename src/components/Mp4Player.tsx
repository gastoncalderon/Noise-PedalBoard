import React, { useEffect, useRef, useState } from "react";
import { Play, Pause, SkipBack, SkipForward, Upload, Waves, Radio, Mic, MicOff } from "lucide-react";
import { audioEngine } from "../audioEngine";
import { TrackItem } from "../types";
import { Jack } from "./Jack";
interface Mp4PlayerProps { onStartDragCable?: any; onFinishDragCable?: any; onJackClick?: any; activeFromJackId?: string | null; connectedJacks: Set<string>; }
export function Mp4Player({ onStartDragCable, onFinishDragCable, onJackClick, activeFromJackId, connectedJacks }: Mp4PlayerProps) {
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [tracks, setTracks] = useState<TrackItem[]>([]);
  const [currentTime, setCurrentTime] = useState(0);
  const [showMenu, setShowMenu] = useState(false);
  const [micOn, setMicOn] = useState(false);
  const [micLevel, setMicLevel] = useState(1);
  const [micError, setMicError] = useState("");
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  useEffect(() => {
    setTracks([...audioEngine.getTracks()]);
    audioEngine.addPlayStateListener(setIsPlaying);
    audioEngine.addMicStateListener(setMicOn);
    audioEngine.addTrackChangeListener((idx) => { setCurrentIdx(idx); setTracks([...audioEngine.getTracks()]); });
    let animId: number;
    const update = () => { setCurrentTime(audioEngine.getCurrentTime()); animId = requestAnimationFrame(update); };
    animId = requestAnimationFrame(update); return () => cancelAnimationFrame(animId);
  }, []);
  useEffect(() => {
    let animId: number; const canvas = canvasRef.current; if (!canvas) return;
    const ctx = canvas.getContext("2d"); if (!ctx) return; const dataArray = new Uint8Array(128);
    const draw = () => {
      const analyser = audioEngine.getAnalyser(); const midY = canvas.height / 2;
      ctx.fillStyle = "#0c1017"; ctx.fillRect(0, 0, canvas.width, canvas.height);
      if (analyser && (isPlaying || micOn)) {
        analyser.getByteTimeDomainData(dataArray); ctx.lineWidth = 2.5; ctx.strokeStyle = "#34d399"; ctx.beginPath();
        const sliceWidth = canvas.width / dataArray.length; let x = 0;
        for (let i = 0; i < dataArray.length; i++) { const y = midY + ((dataArray[i] / 128.0) - 1.0) * (canvas.height * 0.44); if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y); x += sliceWidth; }
        ctx.stroke();
      } else { ctx.lineWidth = 2; ctx.strokeStyle = "#059669"; ctx.beginPath(); ctx.moveTo(0, midY); ctx.lineTo(canvas.width, midY); ctx.stroke(); }
      animId = requestAnimationFrame(draw);
    };
    animId = requestAnimationFrame(draw); return () => cancelAnimationFrame(animId);
  }, [isPlaying, micOn]);
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => { const file = e.target.files?.[0]; if (file) { await audioEngine.loadUserTrack(file); setTracks([...audioEngine.getTracks()]); } };
  const toggleMic = async () => {
    if (micOn) { audioEngine.disableMic(); setMicError(""); return; }
    try { setMicError(""); await audioEngine.enableMic(); audioEngine.setMicLevel(micLevel); }
    catch (err: any) { setMicError(err && err.message === "unsupported" ? "Mic no disponible" : "Permiso de mic denegado"); }
  };
  const currentTrack = tracks[currentIdx] || { name: "Noise Track", description: "", duration: 12 };
  const formatTime = (s: number) => Math.floor(s / 60) + ":" + (Math.floor(s % 60) < 10 ? "0" : "") + Math.floor(s % 60);
  return (
    <div className="w-64 rounded-[28px] p-3 flex flex-col items-center select-none border-2 border-neutral-400" style={{ background: "linear-gradient(135deg, #f0f2f5 0%, #c4cbd4 100%)" }}>
      <div className="w-full flex items-center justify-between px-3 pb-2 border-b border-black/10">
        <div className="flex items-center gap-1.5"><Radio className="w-3.5 h-3.5 text-neutral-600" /><span className="text-[10px] font-bold text-neutral-700">NOISE MP4</span></div>
        <div className="flex items-center gap-1.5"><span className="text-[8px] font-mono text-neutral-600 font-bold">AUDIO OUT</span>
          <Jack id="player-out" type="out" isConnected={connectedJacks.has("player-out")} isConnecting={activeFromJackId !== null && activeFromJackId !== "player-out"} onClick={onJackClick} onJackMouseDown={(e: any) => onStartDragCable?.("player-out", "out")} onJackMouseUp={() => onFinishDragCable?.("player-out", "out")} />
        </div>
      </div>
      <div className="w-full bg-black rounded-xl p-2.5 mt-2.5 border border-neutral-800 flex flex-col">
        <div className="flex justify-between text-[10px] font-mono text-neutral-300 pb-1 border-b border-neutral-800"><span>08:00</span><span>{micOn ? (isPlaying ? "PLAY + MIC" : "MIC") : (isPlaying ? "PLAY" : "PAUSE")}</span><span>100%</span></div>
        {showMenu ? (
          <div className="h-32 overflow-y-auto py-1 space-y-1 font-mono text-xs">
            {tracks.map((t, idx) => <button key={t.id} onClick={() => { audioEngine.selectTrack(idx); setShowMenu(false); }} className={"w-full text-left px-2 py-1 rounded text-[11px] truncate " + (currentIdx === idx ? "bg-amber-500 text-black font-bold" : "text-neutral-300")}>{t.name}</button>)}
          </div>
        ) : (
          <div className="flex flex-col items-center pt-1.5 pb-1">
            <div className="w-full h-20 rounded bg-neutral-950 border border-neutral-800 relative overflow-hidden"><canvas ref={canvasRef} width={220} height={80} className="w-full h-full block" /></div>
            <div className="w-full mt-2 text-center text-[11px] font-bold text-neutral-100 font-mono truncate">{currentTrack.name}</div>
            <div className="w-full flex justify-between text-[9px] font-mono text-neutral-400 mt-1"><span>{formatTime(currentTime)}</span><span>{formatTime(currentTrack.duration)}</span></div>
          </div>
        )}
      </div>
      <div className="w-full mt-2.5 px-1">
        <div className="flex items-center gap-2">
          <button onClick={toggleMic} className={"flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold font-mono border " + (micOn ? "bg-red-500 text-white border-red-600" : "bg-neutral-200 text-neutral-700 border-neutral-400")}>
            {micOn ? <Mic className="w-3 h-3" /> : <MicOff className="w-3 h-3" />}MIC {micOn ? "ON" : "OFF"}
          </button>
          <input type="range" min={0} max={2} step={0.01} value={micLevel} onChange={(e) => { const v = Number(e.target.value); setMicLevel(v); audioEngine.setMicLevel(v); }} className="flex-1 h-1 accent-red-500" title="Volumen del micrófono" />
        </div>
        {micError ? <div className="text-[9px] font-mono text-red-600 mt-1 text-center">{micError}</div> : micOn ? <div className="text-[9px] font-mono text-neutral-600 mt-1 text-center">Usá auriculares para evitar acople</div> : null}
      </div>
      <input ref={fileInputRef} type="file" accept="audio/*" className="hidden" onChange={handleFileUpload} />
      <div className="mt-4 mb-2 relative w-36 h-36 rounded-full bg-white border border-neutral-300 flex items-center justify-center">
        <button onClick={() => setShowMenu(!showMenu)} className="absolute top-2.5 text-[11px] font-bold text-neutral-600">MENU</button>
        <button onClick={() => fileInputRef.current?.click()} className="absolute bottom-2.5 text-[10px] font-bold text-neutral-600 flex items-center gap-0.5"><Upload className="w-2.5 h-2.5" /> SUBIR</button>
        <button onClick={() => audioEngine.prevTrack()} className="absolute left-2.5 p-1 text-neutral-600"><SkipBack className="w-4 h-4 fill-current" /></button>
        <button onClick={() => audioEngine.nextTrack()} className="absolute right-2.5 p-1 text-neutral-600"><SkipForward className="w-4 h-4 fill-current" /></button>
        <button onClick={() => audioEngine.togglePlay()} className="w-14 h-14 rounded-full bg-neutral-300 border border-neutral-400 flex items-center justify-center">{isPlaying ? <Pause className="w-5 h-5 text-neutral-800" /> : <Play className="w-5 h-5 text-neutral-800" />}</button>
      </div>
    </div>
  );
}