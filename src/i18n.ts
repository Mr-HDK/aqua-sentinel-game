type TranslationKey = "game.title" | "game.subtitle" | "action.interact" | "action.review";

const english: Record<TranslationKey, string> = {
  "game.title": "Aqua Sentinel",
  "game.subtitle": "Watershed resilience simulation",
  "action.interact": "Interact",
  "action.review": "Run storm review"
};

export function t(key: TranslationKey): string {
  return english[key];
}
