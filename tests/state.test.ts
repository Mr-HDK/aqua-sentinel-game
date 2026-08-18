import { describe, expect, it } from "vitest";
import { actions, endings, missions, npcs } from "../src/content/gameContent";
import { getActionAvailability } from "../src/core/progression";
import { applyEffects, calculateEnding, updateChapter } from "../src/core/state";
import type { GameState } from "../src/types";

const fixture = (): GameState => ({
  version: 3,
  started: true,
  chapter: 1,
  scenario: "story",
  meters: { waterHealth: 42, heatRisk: 68, pollution: 60, trust: 20, preparedness: 18 },
  talkedNpcIds: [],
  choices: {},
  leads: [],
  completedActionIds: [],
  worldMutations: [],
  meterHistory: [],
  settings: { muted: false, quality: "medium", hints: true, reducedMotion: false },
  endingId: null
});

describe("watershed state", () => {
  it("clamps meter changes and records history", () => {
    const state = fixture();
    applyEffects(state, { waterHealth: 100, heatRisk: -100 }, "test action");
    expect(state.meters.waterHealth).toBe(100);
    expect(state.meters.heatRisk).toBe(0);
    expect(state.meterHistory).toHaveLength(1);
    expect(state.meterHistory[0].label).toBe("test action");
  });

  it("advances through all three acts", () => {
    const state = fixture();
    state.talkedNpcIds = npcs.slice(0, 3).map((npc) => npc.id);
    state.completedActionIds = actions.slice(0, 2).map((action) => action.id);
    expect(updateChapter(state)).toBe(2);
    state.talkedNpcIds = npcs.slice(0, 6).map((npc) => npc.id);
    state.completedActionIds = actions.slice(0, 8).map((action) => action.id);
    expect(updateChapter(state)).toBe(3);
  });

  it("awards the resilient ending only to a balanced full run", () => {
    const state = fixture();
    state.completedActionIds = actions.map((action) => action.id);
    state.talkedNpcIds = npcs.map((npc) => npc.id);
    state.meters = { waterHealth: 82, heatRisk: 22, pollution: 18, trust: 72, preparedness: 78 };
    expect(calculateEnding(state).id).toBe("resilient-watershed");
  });

  it("returns crisis normalized for an abandoned run", () => {
    const state = fixture();
    expect(calculateEnding(state).id).toBe("crisis-normalized");
  });
});

describe("campaign content", () => {
  it("contains the planned content volume with unique ids", () => {
    expect(npcs).toHaveLength(8);
    expect(actions).toHaveLength(12);
    expect(missions).toHaveLength(3);
    expect(endings).toHaveLength(5);
    expect(new Set(npcs.map((npc) => npc.id)).size).toBe(npcs.length);
    expect(new Set(actions.map((action) => action.id)).size).toBe(actions.length);
  });

  it("references only valid prerequisite actions", () => {
    const ids = new Set(actions.map((action) => action.id));
    actions.flatMap((action) => action.requirement?.actions ?? []).forEach((id) => expect(ids.has(id)).toBe(true));
  });

  it("supports a complete no-soft-lock resilient playthrough", () => {
    const state = fixture();
    npcs.forEach((npc) => {
      const choice = npc.dialogue.choices[0];
      state.talkedNpcIds.push(npc.id);
      if (choice.lead) state.leads.push(choice.lead);
      applyEffects(state, choice.effects, npc.name);
    });

    for (let pass = 0; pass < actions.length; pass += 1) {
      actions.forEach((action) => {
        if (state.completedActionIds.includes(action.id)) return;
        if (!getActionAvailability(state, action).available) return;
        state.completedActionIds.push(action.id);
        applyEffects(state, action.effects, action.name);
        state.chapter = updateChapter(state);
      });
    }

    expect(state.completedActionIds).toHaveLength(12);
    expect(state.chapter).toBe(3);
    expect(calculateEnding(state).id).toBe("resilient-watershed");
  });
});
