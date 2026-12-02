export type PedalType = "pitchTempo" | "glitch" | "distortion" | "reverb" | "delay";
export interface JackPosition { x: number; y: number; }
export interface CableConnection {
  id: string;
  fromPedalId: string;
  fromJack: "out";
  toPedalId: string;
  toJack: "in";
  color: string;
}
export interface TrackItem {
  id: string;
  name: string;
  type: "procedural" | "custom";
  duration: number;
  description: string;
  buffer?: AudioBuffer;
}
export interface PedalState {
  id: string;
  type: PedalType;
  name: string;
  title: string;
  color: string;
  x: number;
  y: number;
  enabled: boolean;
  mix: number;
  params: Record<string, number | string | boolean>;
}
export interface ReverbPreset { name: string; decay: number; damping: number; preDelay: number; size: number; }
export interface DelayPreset { name: string; time: number; feedback: number; cutoff: number; }