import type { Chapter, EndingDefinition, GameState, MeterEffects, MeterKey, ScenarioId } from "../types";
import { endings, missions } from "../content/gameContent";

export const initialState = (scenario: ScenarioId = "story"): GameState => ({
  version: 3,
  started: false,
  chapter: 1,
  scenario,
  meters: scenarioMeters(scenario),
  talkedNpcIds: [],
  choices: {},
  leads: [],
  completedActionIds: [],
  worldMutations: [],
  meterHistory: [],
  settings: {
    muted: false,
    quality: detectDefaultQuality(),
    hints: true,
    reducedMotion: window.matchMedia("(prefers-reduced-motion: reduce)").matches
  },
  endingId: null
});

function scenarioMeters(scenario: ScenarioId): GameState["meters"] {
  const base = { waterHealth: 42, heatRisk: 68, pollution: 60, trust: 20, preparedness: 18 };
  if (scenario === "drought") return { ...base, waterHealth: 30, heatRisk: 82 };
  if (scenario === "spill") return { ...base, pollution: 84, waterHealth: 28 };
  if (scenario === "flood") return { ...base, pollution: 68, preparedness: 10 };
  return base;
}

function detectDefaultQuality(): GameState["settings"]["quality"] {
  const cores = navigator.hardwareConcurrency ?? 4;
  const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 4;
  if (cores >= 8 && memory >= 8) return "high";
  if (cores >= 4 && memory >= 4) return "medium";
  return "low";
}

export function clampMeter(value: number): number {
  return Math.max(0, Math.min(100, Math.round(value)));
}

export function applyEffects(state: GameState, effects: MeterEffects, label: string): void {
  for (const [key, amount] of Object.entries(effects) as [MeterKey, number][]) {
    state.meters[key] = clampMeter(state.meters[key] + amount);
  }
  state.meterHistory.push({ ...state.meters, label, timestamp: Date.now() });
}

export function updateChapter(state: GameState): Chapter {
  const talks = state.talkedNpcIds.length;
  const actions = state.completedActionIds.length;
  if (talks >= missions[1].requiredTalks && actions >= missions[1].requiredActions) return 3;
  if (talks >= missions[0].requiredTalks && actions >= missions[0].requiredActions) return 2;
  return 1;
}

export function calculateEnding(state: GameState): EndingDefinition {
  const m = state.meters;
  const positive = m.waterHealth + (100 - m.heatRisk) + (100 - m.pollution) + m.trust + m.preparedness;
  const balance = Math.min(m.waterHealth, 100 - m.heatRisk, 100 - m.pollution, m.trust, m.preparedness);
  const completed = state.completedActionIds.length;
  if (completed <= 3 || positive < 205) return endings[0];
  if (completed <= 6 || positive < 280) return endings[1];
  if (m.trust < 38 || balance < 25) return endings[2];
  if (completed < 11 || positive < 390 || balance < 48) return endings[3];
  return endings[4];
}

export function endingById(id: string | null): EndingDefinition | null {
  return endings.find((ending) => ending.id === id) ?? null;
}
