import { PedalState, CableConnection, TrackItem, ReverbPreset, DelayPreset } from "./types";
import { DEFAULT_TRACKS, buildNoiseBuffer } from "./tracksData";
export const REVERB_PRESETS: Record<string, ReverbPreset> = {
  room: { name: "Studio Room", decay: 1.2, damping: 4500, preDelay: 0.015, size: 0.35 },
  hall: { name: "Industrial Hall", decay: 3.5, damping: 3000, preDelay: 0.04, size: 0.7 },
  drone: { name: "Infinite Drone", decay: 8.0, damping: 2000, preDelay: 0.08, size: 1.0 },
  chamber: { name: "Resonant Chamber", decay: 2.2, damping: 6500, preDelay: 0.02, size: 0.5 },
  void: { name: "Abyssal Void", decay: 12.0, damping: 1200, preDelay: 0.1, size: 1.0 }
};
export const DELAY_PRESETS: Record<string, DelayPreset> = {
  slap: { name: "Slapback", time: 0.09, feedback: 0.25, cutoff: 5000 },
  tape: { name: "Tape Echo", time: 0.28, feedback: 0.55, cutoff: 2800 },
  dub: { name: "Dub Noise", time: 0.44, feedback: 0.78, cutoff: 1800 },
  ping: { name: "Speed Burst", time: 0.04, feedback: 0.85, cutoff: 7000 },
  vortex: { name: "Alien Vortex", time: 0.65, feedback: 0.92, cutoff: 1200 }
};
interface PedalAudioNodes { inputGain: GainNode; dryGain: GainNode; wetGain: GainNode; outputGain: GainNode; effectIn: GainNode; effectOut: GainNode; cleanup?: () => void; updateParams?: (p: Record<string, any>) => void; }
export class AudioEngine {
  private ctx: AudioContext | null = null;
  private tracks: TrackItem[] = [...DEFAULT_TRACKS];
  private currentTrackIndex = 0; private isPlaying = false;
  private sourceNode: AudioBufferSourceNode | null = null;
  private startTime = 0; private pauseOffset = 0;
  private playerGain: GainNode | null = null; private masterGain: GainNode | null = null;
  private masterLimiter: DynamicsCompressorNode | null = null; private analyser: AnalyserNode | null = null;
  private isWorkletLoaded = false; private currentPlaybackRate = 1.0; private currentPitchRatio = 1.0;
  private pedalNodes: Map<string, PedalAudioNodes> = new Map(); private cables: CableConnection[] = [];
  private onTrackChangeListeners: ((idx: number) => void)[] = []; private onPlayStateListeners: ((p: boolean) => void)[] = [];
  private async loadPitchWorklet() {
    if (this.isWorkletLoaded || !this.ctx) return;
    const code = "class PitchShifterProcessor extends AudioWorkletProcessor { constructor() { super(); this.bufferSize = 8192; this.bufL = new Float32Array(8192); this.bufR = new Float32Array(8192); this.writeIdx = 0; this.ratio = 1.0; this.grain = 2048; this.p0 = 0.0; this.p1 = 0.5; this.port.onmessage = (e) => { if (e.data && e.data.pitchRatio !== undefined) this.ratio = Math.max(0.25, Math.min(4.0, Number(e.data.pitchRatio))); }; } process(inputs, outputs) { const input = inputs[0]; const output = outputs[0]; if (!input || !input[0] || !output || !output[0]) return true; const inL = input[0]; const inR = input[1] || input[0]; const outL = output[0]; const outR = output[1] || output[0]; for (let i = 0; i < inL.length; i++) { this.bufL[this.writeIdx] = inL[i]; this.bufR[this.writeIdx] = inR[i]; const pos0 = (this.writeIdx - this.p0 * this.grain + 8192) % 8192; const i0 = Math.floor(pos0); const f0 = pos0 - i0; const i0n = (i0 + 1) % 8192; const w0 = 0.5 * (1 - Math.cos(6.283185 * this.p0)); const pos1 = (this.writeIdx - this.p1 * this.grain + 8192) % 8192; const i1 = Math.floor(pos1); const f1 = pos1 - i1; const i1n = (i1 + 1) % 8192; const w1 = 0.5 * (1 - Math.cos(6.283185 * this.p1)); outL[i] = (this.bufL[i0]*(1-f0)+this.bufL[i0n]*f0)*w0 + (this.bufL[i1]*(1-f1)+this.bufL[i1n]*f1)*w1; outR[i] = (this.bufR[i0]*(1-f0)+this.bufR[i0n]*f0)*w0 + (this.bufR[i1]*(1-f1)+this.bufR[i1n]*f1)*w1; this.writeIdx = (this.writeIdx + 1) % 8192; const delta = (1.0 - this.ratio) / this.grain; this.p0 = (this.p0 + delta + 1.0) % 1.0; this.p1 = (this.p1 + delta + 1.0) % 1.0; } return true; } } registerProcessor(\"pitch-shifter-processor\", PitchShifterProcessor);";
    try { const url = URL.createObjectURL(new Blob([code], { type: "application/javascript" })); await this.ctx.audioWorklet.addModule(url); URL.revokeObjectURL(url); this.isWorkletLoaded = true; } catch (_) {}
  }
  public getAudioContext(): AudioContext {
    if (!this.ctx) { const Ctx = window.AudioContext || (window as any).webkitAudioContext; this.ctx = new Ctx(); }
    if (this.ctx.state === "suspended") this.ctx.resume(); return this.ctx;
  }
  public init() {
    const ctx = this.getAudioContext();
    if (!this.masterGain) {
      this.masterGain = ctx.createGain(); this.masterGain.gain.setValueAtTime(0.8, ctx.currentTime);
      this.masterLimiter = ctx.createDynamicsCompressor(); this.masterLimiter.threshold.setValueAtTime(-2, ctx.currentTime);
      this.analyser = ctx.createAnalyser(); this.analyser.fftSize = 256;
      this.masterGain.connect(this.masterLimiter); this.masterLimiter.connect(this.analyser); this.analyser.connect(ctx.destination);
      this.playerGain = ctx.createGain(); this.playerGain.gain.setValueAtTime(1.0, ctx.currentTime);
    }
    this.ensureTrackBuffer(this.currentTrackIndex);
    this.tracks.forEach((_, idx) => this.tryFetchCustomWav(idx));
  }
  private async tryFetchCustomWav(idx: number) {
    for (const ext of ["wav", "mp3", "ogg", "m4a"]) {
      try {
        const res = await fetch("./tracks/track" + (idx + 1) + "." + ext);
        if (!res.ok || (res.headers.get("content-type") || "").includes("text/html")) continue;
        const decoded = await this.getAudioContext().decodeAudioData(await res.arrayBuffer());
        this.tracks[idx].buffer = decoded; this.tracks[idx].duration = Math.round(decoded.duration);
        this.tracks[idx].name = "0" + (idx + 1) + ". Track " + (idx + 1) + " (" + ext.toUpperCase() + ")";
        this.tracks[idx].type = "custom"; this.notifyTrackChange(); return;
      } catch (_) {}
    }
  }
  public getAnalyser() { return this.analyser; }
  public getTracks() { return this.tracks; }
  public getIsPlaying() { return this.isPlaying; }
  public addTrackChangeListener(cb: (idx: number) => void) { this.onTrackChangeListeners.push(cb); }
  public addPlayStateListener(cb: (p: boolean) => void) { this.onPlayStateListeners.push(cb); }
  public async loadUserTrack(file: File): Promise<number> {
    const buf = await this.getAudioContext().decodeAudioData(await file.arrayBuffer());
    this.tracks[this.currentTrackIndex] = { id: "c-" + Date.now(), name: file.name.replace(/\.[^/.]+$/, ""), type: "custom", duration: Math.round(buf.duration), description: "Custom Audio", buffer: buf };
    if (this.isPlaying) this.playTrack(this.currentTrackIndex, 0);
    this.notifyTrackChange(); return this.currentTrackIndex;
  }
  private ensureTrackBuffer(idx: number) { if (this.tracks[idx]?.buffer) return this.tracks[idx].buffer!; const b = buildNoiseBuffer(this.getAudioContext(), idx); if (this.tracks[idx]) this.tracks[idx].buffer = b; return b; }
  public play() { this.playTrack(this.currentTrackIndex, this.pauseOffset); }
  public playTrack(idx: number, startOffset = 0) {
    const ctx = this.getAudioContext(); this.init();
    if (this.sourceNode) { try { this.sourceNode.stop(); this.sourceNode.disconnect(); } catch (_) {} }
    this.currentTrackIndex = Math.max(0, Math.min(this.tracks.length - 1, idx));
    const buf = this.ensureTrackBuffer(this.currentTrackIndex);
    this.sourceNode = ctx.createBufferSource(); this.sourceNode.buffer = buf; this.sourceNode.loop = true;
    if (this.playerGain) this.sourceNode.connect(this.playerGain);
    this.sourceNode.playbackRate.setValueAtTime(this.currentPlaybackRate, ctx.currentTime);
    const off = startOffset % buf.duration; this.sourceNode.start(0, off);
    this.startTime = ctx.currentTime - off; this.pauseOffset = off; this.isPlaying = true;
    this.notifyPlayState(); this.notifyTrackChange();
  }
  public pause() { if (!this.isPlaying) return; const ctx = this.getAudioContext(); if (this.sourceNode) { try { this.sourceNode.stop(); this.sourceNode.disconnect(); } catch (_) {} this.sourceNode = null; } this.pauseOffset = (ctx.currentTime - this.startTime) % (this.getCurrentTrackDuration() || 12); this.isPlaying = false; this.notifyPlayState(); }
  public togglePlay() { if (this.isPlaying) this.pause(); else this.play(); }
  public nextTrack() { this.playTrack((this.currentTrackIndex + 1) % this.tracks.length, 0); }
  public prevTrack() { this.playTrack((this.currentTrackIndex - 1 + this.tracks.length) % this.tracks.length, 0); }
  public selectTrack(idx: number) { this.playTrack(idx, 0); }
  public getCurrentTime() { if (!this.ctx || !this.isPlaying) return this.pauseOffset; return (this.ctx.currentTime - this.startTime) % (this.getCurrentTrackDuration() || 12); }
  public getCurrentTrackDuration() { return this.tracks[this.currentTrackIndex]?.buffer?.duration || this.tracks[this.currentTrackIndex]?.duration || 12; }
  private notifyPlayState() { this.onPlayStateListeners.forEach(cb => cb(this.isPlaying)); }
  private notifyTrackChange() { this.onTrackChangeListeners.forEach(cb => cb(this.currentTrackIndex)); }
  public registerPedal(pedal: PedalState) {
    const ctx = this.getAudioContext(); if (this.pedalNodes.has(pedal.id)) return;
    const inputGain = ctx.createGain(), dryGain = ctx.createGain(), wetGain = ctx.createGain(), outputGain = ctx.createGain(), effectIn = ctx.createGain(), effectOut = ctx.createGain();
    this.updatePedalGains(dryGain, wetGain, pedal.mix, pedal.enabled);
    inputGain.connect(dryGain); dryGain.connect(outputGain); inputGain.connect(effectIn); effectOut.connect(wetGain); wetGain.connect(outputGain);
    const { cleanup, updateParams } = this.buildEffectDSP(pedal.type, effectIn, effectOut, pedal.params);
    this.pedalNodes.set(pedal.id, { inputGain, dryGain, wetGain, outputGain, effectIn, effectOut, cleanup, updateParams });
  }
  public updatePedalState(pedal: PedalState) {
    const n = this.pedalNodes.get(pedal.id); if (!n) return;
    this.updatePedalGains(n.dryGain, n.wetGain, pedal.mix, pedal.enabled);
    if (n.updateParams) n.updateParams(pedal.params);
  }
  private updatePedalGains(dry: GainNode, wet: GainNode, mix: number, enabled: boolean) {
    if (!this.ctx) return; const t = this.ctx.currentTime;
    dry.gain.setTargetAtTime(enabled ? 1 - mix : 1, t, 0.01); wet.gain.setTargetAtTime(enabled ? mix : 0, t, 0.01);
  }
  private buildEffectDSP(type: string, effectIn: GainNode, effectOut: GainNode, params: Record<string, any>) {
    const ctx = this.getAudioContext();
    if (type === "pitchTempo") {
      let workletNode: AudioWorkletNode | null = null; const pass = ctx.createGain(); effectIn.connect(pass); pass.connect(effectOut);
      const attach = () => { if (!this.ctx || !this.isWorkletLoaded || workletNode) return; try { workletNode = new AudioWorkletNode(this.ctx, "pitch-shifter-processor", { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [2] }); pass.disconnect(); effectIn.connect(workletNode); workletNode.connect(effectOut); workletNode.port.postMessage({ pitchRatio: this.currentPitchRatio }); } catch (_) {} };
      if (this.isWorkletLoaded) attach(); else this.loadPitchWorklet().then(attach);
      const apply = (p: Record<string, any>) => {
        const pitch = Number(p.pitch ?? 0), tempo = Number(p.tempo ?? 1.0), linked = Boolean(p.linked);
        this.currentPlaybackRate = tempo;
        this.currentPitchRatio = linked ? 1.0 : Math.pow(2, pitch / 12) / tempo;
        if (this.sourceNode && this.ctx) this.sourceNode.playbackRate.setValueAtTime(this.currentPlaybackRate, this.ctx.currentTime);
        if (workletNode) workletNode.port.postMessage({ pitchRatio: this.currentPitchRatio });
      };
      apply(params); return { updateParams: apply };
    } else if (type === "distortion") {
      const pre = ctx.createGain(), shaper = ctx.createWaveShaper(), tone = ctx.createBiquadFilter(), post = ctx.createGain();
      tone.type = "lowpass"; shaper.oversample = "4x";
      const up = (p: Record<string, any>) => {
        const d = Number(p.drive ?? 0.6), t = Number(p.tone ?? 0.5), f = Number(p.fuzz ?? 0.2);
        pre.gain.setValueAtTime(1 + d * 4, ctx.currentTime); tone.frequency.setValueAtTime(200 + t * 12000, ctx.currentTime); post.gain.setValueAtTime(0.7 / (1 + d * 0.5), ctx.currentTime);
        const c = new Float32Array(1024), k = Math.max(1, d * 50);
        for (let i = 0; i < 1024; i++) { const x = (i * 2) / 1024 - 1; let y = ((3 + k) * x * 0.349) / (Math.PI + k * Math.abs(x)); if (f > 0.3) y = Math.sin(y * (1 + f * 4)); c[i] = Math.tanh(y * 1.5); }
        shaper.curve = c;
      };
      up(params); effectIn.connect(pre); pre.connect(shaper); shaper.connect(tone); tone.connect(post); post.connect(effectOut); return { updateParams: up };
    } else if (type === "glitch") {
      const gate = ctx.createGain(), delay = ctx.createDelay(2.0), fb = ctx.createGain(), shaper = ctx.createWaveShaper(), flt = ctx.createBiquadFilter();
      flt.type = "lowpass"; flt.Q.value = 4; fb.gain.value = 0.3; delay.delayTime.value = 0.12;
      effectIn.connect(delay); delay.connect(fb); fb.connect(delay); delay.connect(shaper); shaper.connect(flt); flt.connect(gate); gate.connect(effectOut);
      let m = String(params.mode || "stutter"), r = Number(params.rate || 0.5), d = Number(params.depth || 0.7), id: number;
      const upCrush = () => { if (m === "crush") { const steps = Math.max(2, Math.pow(2, 2 + (1 - d) * 9)); const c = new Float32Array(2048); for (let i = 0; i < 2048; i++) c[i] = Math.round(((i * 2) / 2048 - 1) * (steps / 2)) / (steps / 2); shaper.curve = c; flt.frequency.setValueAtTime(400 + r * 12000, ctx.currentTime); } else { shaper.curve = new Float32Array([-1, 0, 1]); flt.frequency.setValueAtTime(20000, ctx.currentTime); } };
      upCrush();
      const loop = () => { if (this.ctx) { const t = this.ctx.currentTime; if (m === "gate") gate.gain.setValueAtTime(Math.sin(t * (2 + r * 18) * 6.283) > (0.5 - d * 0.5) ? 1 : 1 - d, t); else if (m === "sidechain") gate.gain.setValueAtTime(0.05 + Math.pow((t * (1 + r * 3)) % 1, 1 + d * 3) * 0.95, t); else if (m === "crush") { gate.gain.setValueAtTime(1, t); delay.delayTime.setValueAtTime(0.02 + (1 - r) * 0.08, t); } else if (m === "freeze") { fb.gain.setValueAtTime(0.999, t); gate.gain.setValueAtTime(1, t); } else { delay.delayTime.setValueAtTime(0.03 + (1 - r) * 0.35, t); fb.gain.setValueAtTime(0.5 + d * 0.45, t); gate.gain.setValueAtTime(1, t); } } id = requestAnimationFrame(loop); };
      id = requestAnimationFrame(loop);
      return { cleanup: () => cancelAnimationFrame(id), updateParams: (p: Record<string, any>) => { m = String(p.mode || "stutter"); r = Number(p.rate || 0.5); d = Number(p.depth || 0.7); if (p.feedback !== undefined) fb.gain.setValueAtTime(Number(p.feedback), ctx.currentTime); upCrush(); } };
    } else if (type === "reverb") {
      const conv = ctx.createConvolver(), pre = ctx.createDelay(0.5), flt = ctx.createBiquadFilter(); flt.type = "lowpass";
      const gen = (p: Record<string, any>) => { const dec = Number(p.decay ?? 3.5); pre.delayTime.setValueAtTime(Math.max(0.001, Number(p.preDelay ?? 0.03)), ctx.currentTime); flt.frequency.setValueAtTime(Number(p.damping ?? 3500), ctx.currentTime); const len = Math.max(1, Math.floor(ctx.sampleRate * Math.min(10, dec))); const imp = ctx.createBuffer(2, len, ctx.sampleRate); const l = imp.getChannelData(0), r = imp.getChannelData(1); for (let i = 0; i < len; i++) { const e = Math.exp(-(i / ctx.sampleRate) / (dec * 0.3)); l[i] = (Math.random() * 2 - 1) * e; r[i] = (Math.random() * 2 - 1) * e; } conv.buffer = imp; };
      gen(params); effectIn.connect(pre); pre.connect(conv); conv.connect(flt); flt.connect(effectOut); return { updateParams: gen };
    } else if (type === "delay") {
      const d = ctx.createDelay(2.0), fb = ctx.createGain(), flt = ctx.createBiquadFilter(); flt.type = "lowpass";
      const up = (p: Record<string, any>) => { d.delayTime.setTargetAtTime(Math.max(0.01, Number(p.time ?? 0.3)), ctx.currentTime, 0.02); fb.gain.setTargetAtTime(Math.min(0.96, Number(p.feedback ?? 0.5)), ctx.currentTime, 0.02); flt.frequency.setTargetAtTime(Number(p.cutoff ?? 3500), ctx.currentTime, 0.02); };
      up(params); effectIn.connect(d); d.connect(flt); flt.connect(fb); fb.connect(d); flt.connect(effectOut); return { updateParams: up };
    }
    effectIn.connect(effectOut); return {};
  }
  public updateCables(cables: CableConnection[]) { this.cables = [...cables]; this.rebuildAudioGraph(); }
  private rebuildAudioGraph() {
    if (!this.playerGain || !this.masterGain) return;
    try { this.playerGain.disconnect(); } catch (_) {}
    this.pedalNodes.forEach(n => { try { n.outputGain.disconnect(); } catch (_) {} });
    if (this.cables.length === 0) { this.playerGain.connect(this.masterGain); return; }
    this.cables.forEach(c => {
      const src = c.fromPedalId === "player" ? this.playerGain : this.pedalNodes.get(c.fromPedalId)?.outputGain;
      const dst = c.toPedalId === "master" ? this.masterGain : this.pedalNodes.get(c.toPedalId)?.inputGain;
      if (src && dst) try { src.connect(dst); } catch (_) {}
    });
  }
}
export const audioEngine = new AudioEngine();