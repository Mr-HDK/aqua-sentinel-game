import type { GameState } from "../types";

const SAVE_KEY = "aqua-sentinel-v3-save";

export class SaveManager {
  load(): GameState | null {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as Partial<GameState>;
      if (parsed.version !== 3 || !parsed.meters || !parsed.settings) return null;
      return parsed as GameState;
    } catch {
      return null;
    }
  }

  save(state: GameState): void {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(state));
    } catch {
      // Private browsing and locked-down embeds may reject storage.
    }
  }

  clear(): void {
    localStorage.removeItem(SAVE_KEY);
  }
}
