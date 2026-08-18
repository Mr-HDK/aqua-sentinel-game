import "./styles.css";
import { Game } from "./game/Game";

const root = document.querySelector<HTMLElement>("#app");
if (!root) throw new Error("Aqua Sentinel could not find its application root.");

const game = new Game(root);
game.init().catch((error: unknown) => {
  console.error(error);
  root.innerHTML = `<main class="fatal-error"><h1>Watershed initialization failed</h1><p>${error instanceof Error ? error.message : "Unknown error"}</p><button onclick="location.reload()">Try again</button></main>`;
});
