import type { Object3D, Vector2, Vector3 } from "three";

export type MeterKey = "waterHealth" | "heatRisk" | "pollution" | "trust" | "preparedness";
export type Chapter = 1 | 2 | 3;
export type GraphicsQuality = "low" | "medium" | "high";
export type ScenarioId = "story" | "drought" | "spill" | "flood";
export type CameraMode = "third-person" | "first-person";

export interface Meters {
  waterHealth: number;
  heatRisk: number;
  pollution: number;
  trust: number;
  preparedness: number;
}

export type MeterEffects = Partial<Record<MeterKey, number>>;

export interface GameSettings {
  muted: boolean;
  quality: GraphicsQuality;
  hints: boolean;
  reducedMotion: boolean;
}

export interface MeterSnapshot extends Meters {
  label: string;
  timestamp: number;
}

export interface GameState {
  version: 3;
  started: boolean;
  chapter: Chapter;
  scenario: ScenarioId;
  meters: Meters;
  talkedNpcIds: string[];
  choices: Record<string, string>;
  leads: string[];
  completedActionIds: string[];
  worldMutations: string[];
  meterHistory: MeterSnapshot[];
  settings: GameSettings;
  endingId: string | null;
}

export interface DialogueChoice {
  id: string;
  text: string;
  reply: string;
  effects: MeterEffects;
  lead?: string;
}

export interface DialogueNode {
  id: string;
  text: string;
  choices: DialogueChoice[];
}

export interface NpcDefinition {
  id: string;
  name: string;
  role: string;
  zone: string;
  position: [number, number, number];
  color: number;
  dialogue: DialogueNode;
  afterAction: string;
}

export interface ActionRequirement {
  leads?: string[];
  meter?: { key: MeterKey; minimum: number };
  chapter?: Chapter;
  actions?: string[];
}

export interface ActionDefinition {
  id: string;
  name: string;
  shortLabel: string;
  zone: string;
  position: [number, number, number];
  color: number;
  requirement?: ActionRequirement;
  lockedText: string;
  description: string;
  result: string;
  effects: MeterEffects;
  mutation: string;
}

export interface MissionDefinition {
  chapter: Chapter;
  title: string;
  summary: string;
  objective: string;
  requiredTalks: number;
  requiredActions: number;
}

export interface EndingDefinition {
  id: string;
  title: string;
  strapline: string;
  summary: string;
  color: string;
}

export interface InputSnapshot {
  movement: Vector2;
  cameraDelta: Vector2;
  sprint: boolean;
  interact: boolean;
  pause: boolean;
  toggleView: boolean;
}

export interface InputProvider {
  update(): InputSnapshot;
  dispose(): void;
}

export interface CameraController {
  update(delta: number, target: Vector3): void;
  applyLookDelta(delta: Vector2): void;
  focus(target: Vector3, duration?: number): void;
  getForward(): Vector3;
  getMode(): CameraMode;
  setMode(mode: CameraMode): void;
}

export interface InteractionTarget {
  id: string;
  kind: "npc" | "action" | "review";
  label: string;
  object: Object3D;
  range: number;
  enabled: boolean;
}

export interface InteractionProvider {
  findNearest(position: Vector3, targets: InteractionTarget[]): InteractionTarget | null;
}

export interface GraphicsProfile {
  pixelRatio: number;
  shadows: boolean;
  shadowSize: number;
  vegetation: number;
  particles: number;
  waterSegments: number;
}
