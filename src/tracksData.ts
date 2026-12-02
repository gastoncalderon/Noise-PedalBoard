import { TrackItem } from "./types";
export const DEFAULT_TRACKS: TrackItem[] = [
  { id: "track-1", name: "01. Harsh Noise Wall", type: "procedural", duration: 12, description: "Clipped pink noise & sub rumblings" },
  { id: "track-2", name: "02. Cyber Drone", type: "procedural", duration: 14, description: "FM metallic modulation with sub-bass" },
  { id: "track-3", name: "03. Circuit Bent Glitch", type: "procedural", duration: 10, description: "Bitcrushed clicks and clock jitter" },
  { id: "track-4", name: "04. Radio Static Storm", type: "procedural", duration: 15, description: "Shortwave static and tape hiss" },
  { id: "track-5", name: "05. Sonic Feedback Shriek", type: "procedural", duration: 11, description: "High-gain resonant feedback" },
  { id: "track-6", name: "06. Sub-Earth Quake", type: "procedural", duration: 16, description: "Low-frequency tectonic waves" }
];
export function buildNoiseBuffer(ctx: AudioContext, trackIndex: number): AudioBuffer {
  const duration = DEFAULT_TRACKS[trackIndex]?.duration || 12;
  const sampleRate = ctx.sampleRate;
  const totalSamples = Math.floor(sampleRate * duration);
  const buffer = ctx.createBuffer(2, totalSamples, sampleRate);
  const left = buffer.getChannelData(0);
  const right = buffer.getChannelData(1);
  let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0, phaseL = 0, phaseR = 0;
  for (let i = 0; i < totalSamples; i++) {
    const t = i / sampleRate;
    const white = Math.random() * 2 - 1;
    b0 = 0.99886 * b0 + white * 0.0555179; b1 = 0.99332 * b1 + white * 0.0750759;
    b2 = 0.96900 * b2 + white * 0.1538520; b3 = 0.86650 * b3 + white * 0.3104856;
    b4 = 0.55000 * b4 + white * 0.5329522; b5 = -0.7616 * b5 - white * 0.0168980;
    const pink = b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362; b6 = white * 0.115926;
    let sL = 0, sR = 0;
    if (trackIndex === 0) { const lfo = Math.sin(t * 0.4) * 0.5 + 0.5; sL = Math.max(-0.85, Math.min(0.85, (pink * 0.2 + white * 0.4) * (0.8 + lfo * 0.6) * 2.5)); sR = sL; }
    else if (trackIndex === 1) { phaseL += (55 + Math.sin(t * 0.8) * 12) / sampleRate; phaseR += (58 + Math.cos(t * 0.7) * 10) / sampleRate; const fm = Math.sin(t * 220 + Math.sin(t * 110) * 3) * 0.25; sL = (Math.sin(phaseL * 6.283) * 0.6 + fm + pink * 0.15) * 0.8; sR = (Math.sin(phaseR * 6.283) * 0.6 + fm + white * 0.12) * 0.8; }
    else if (trackIndex === 2) { const step = Math.floor(t * 8) % 16; const isClick = (i % Math.floor(sampleRate / (4 + (step % 5) * 3))) < 120; sL = (isClick ? (Math.random() * 2 - 1) * 0.9 : 0) + Math.sign(Math.sin(t * (120 + step * 40) * 6.283)) * 0.25; sR = sL; }
    else if (trackIndex === 3) { const swell = Math.sin(t * 0.3) * Math.cos(t * 0.17) * 0.5 + 0.5; const crackle = Math.random() > 0.985 ? (Math.random() * 2 - 1) * 0.8 : 0; sL = (white * (0.2 + swell * 0.4) + crackle) * 0.7; sR = sL; }
    else if (trackIndex === 4) { const fMod = 1200 + Math.sin(t * 2.2) * 600; sL = Math.tanh(Math.sin(t * fMod * 6.283) * 1.0 + pink * 0.2) * 0.75; sR = sL; }
    else { sL = (Math.sin(t * 38 * 6.283) * 0.5 + Math.sin(t * 44 * 6.283) * 0.3 + pink * 0.3) * 0.85; sR = sL; }
    left[i] = Math.max(-0.95, Math.min(0.95, sL)); right[i] = Math.max(-0.95, Math.min(0.95, sR));
  }
  return buffer;
}