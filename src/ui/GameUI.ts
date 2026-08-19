import { actions, missions, npcs, zoneNames } from "../content/gameContent";
import type { CameraMode, EndingDefinition, GameState, InteractionTarget, NpcDefinition, ScenarioId } from "../types";

interface UIHandlers {
  start: (scenario: ScenarioId) => void;
  dialogueChoice: (npc: NpcDefinition, choiceId: string) => void;
  closeDialogue: () => void;
  review: () => void;
  resume: () => void;
  continueExploring: () => void;
  restart: (scenario: ScenarioId) => void;
  camera: () => void;
  settings: (key: "muted" | "hints" | "quality" | "reducedMotion", value: boolean | string) => void;
}

export class GameUI {
  private state: GameState | null = null;
  private handlers: UIHandlers | null = null;
  private currentNpc: NpcDefinition | null = null;
  private toastTimer = 0;
  private cinematicTimer = 0;
  private cinematicStage = 0;

  constructor(private readonly root: HTMLElement) {
    this.renderShell();
  }

  bind(handlers: UIHandlers): void {
    this.handlers = handlers;
    this.bindStaticEvents();
    this.runCinematic();
  }

  update(state: GameState): void {
    this.state = state;
    const meterEntries: [string, number, boolean][] = [
      ["water", state.meters.waterHealth, false],
      ["heat", state.meters.heatRisk, true],
      ["pollution", state.meters.pollution, true],
      ["trust", state.meters.trust, false],
      ["preparedness", state.meters.preparedness, false]
    ];
    for (const [id, value, inverse] of meterEntries) {
      const displayValue = inverse ? 100 - value : value;
      this.text(`#meter-${id}`, `${displayValue}%`);
      const fill = this.get<HTMLElement>(`#meter-${id}-fill`);
      if (fill) {
        fill.style.width = `${displayValue}%`;
        fill.dataset.level = displayValue < 35 ? "danger" : displayValue < 60 ? "warn" : "good";
      }
    }

    const mission = missions[state.chapter - 1];
    this.text("#chapter-number", `ACT 0${state.chapter}`);
    this.text("#chapter-title", mission.title);
    this.text("#objective-text", mission.objective);
    this.text("#progress-value", `${state.completedActionIds.length} / ${actions.length}`);
    const progress = this.get<HTMLElement>("#progress-fill");
    if (progress) progress.style.width = `${state.completedActionIds.length / actions.length * 100}%`;
    this.renderChecklist(state);

    const review = this.get<HTMLButtonElement>("#review-button");
    if (review) review.classList.toggle("is-visible", state.chapter === 3);
    const muted = this.get<HTMLInputElement>("#setting-muted");
    const hints = this.get<HTMLInputElement>("#setting-hints");
    const motion = this.get<HTMLInputElement>("#setting-motion");
    const quality = this.get<HTMLSelectElement>("#setting-quality");
    if (muted) muted.checked = state.settings.muted;
    if (hints) hints.checked = state.settings.hints;
    if (motion) motion.checked = state.settings.reducedMotion;
    if (quality) quality.value = state.settings.quality;
    this.root.querySelectorAll(".hud").forEach((element) => element.classList.toggle("is-hidden", !state.started));
    this.get("#touch-controls")?.classList.toggle("is-hidden", !state.started);
  }

  setLoading(progress: number, label: string): void {
    const fill = this.get<HTMLElement>("#loading-fill");
    if (fill) fill.style.width = `${progress}%`;
    this.text("#loading-label", label);
    if (progress >= 100) window.setTimeout(() => this.get("#loading")?.classList.add("is-hidden"), 350);
  }

  setZone(zone: string): void {
    this.text("#zone-name", zone.toUpperCase());
  }

  setCameraMode(mode: CameraMode): void {
    const firstPerson = mode === "first-person";
    const button = this.get<HTMLButtonElement>("#camera-toggle");
    if (button) {
      button.textContent = firstPerson ? "3P" : "1P";
      button.title = firstPerson ? "Switch to third-person view (V)" : "Switch to first-person view (V)";
      button.setAttribute("aria-label", button.title);
    }
    const touchButton = this.get<HTMLButtonElement>("#touch-view");
    if (touchButton) touchButton.textContent = firstPerson ? "3P" : "1P";
    this.get("#first-person-reticle")?.classList.toggle("is-visible", firstPerson);
    this.get("#game-canvas")?.setAttribute("aria-label", `Interactive ${firstPerson ? "first" : "third"}-person watershed world`);
  }

  setInteraction(target: InteractionTarget | null): void {
    const prompt = this.get("#interaction-prompt");
    if (!prompt) return;
    prompt.classList.toggle("is-visible", Boolean(target));
    if (target) this.text("#interaction-label", target.label);
  }

  showDialogue(npc: NpcDefinition, revisiting: boolean): void {
    this.currentNpc = npc;
    this.text("#dialogue-zone", npc.zone);
    this.text("#dialogue-name", npc.name);
    this.text("#dialogue-role", npc.role);
    this.text("#dialogue-text", revisiting ? npc.afterAction : npc.dialogue.text);
    const choices = this.get<HTMLElement>("#dialogue-choices");
    if (!choices) return;
    choices.replaceChildren();
    if (revisiting) {
      choices.append(this.button("Continue exploring", "dialogue-close"));
    } else {
      npc.dialogue.choices.forEach((choice, index) => {
        const button = this.button(choice.text, "dialogue-choice");
        button.dataset.choice = choice.id;
        button.innerHTML = `<span>${String(index + 1).padStart(2, "0")}</span>${choice.text}`;
        choices.append(button);
      });
    }
    this.get("#dialogue")?.classList.remove("is-hidden");
  }

  showDialogueReply(reply: string): void {
    this.text("#dialogue-text", reply);
    const choices = this.get<HTMLElement>("#dialogue-choices");
    if (!choices) return;
    choices.replaceChildren(this.button("Return to the watershed", "dialogue-close"));
  }

  closeDialogue(): void {
    this.currentNpc = null;
    this.get("#dialogue")?.classList.add("is-hidden");
  }

  toast(title: string, body: string, tone: "info" | "good" | "warn" = "info"): void {
    window.clearTimeout(this.toastTimer);
    const toast = this.get("#toast");
    if (!toast) return;
    toast.dataset.tone = tone;
    this.text("#toast-title", title);
    this.text("#toast-body", body);
    toast.classList.add("is-visible");
    this.toastTimer = window.setTimeout(() => toast.classList.remove("is-visible"), 5000);
  }

  showChapter(chapter: number, title: string): void {
    const overlay = this.get("#chapter-overlay");
    this.text("#chapter-overlay-number", `ACT 0${chapter}`);
    this.text("#chapter-overlay-title", title);
    overlay?.classList.add("is-visible");
    window.setTimeout(() => overlay?.classList.remove("is-visible"), 2800);
  }

  showPause(show: boolean): void {
    this.get("#pause-menu")?.classList.toggle("is-hidden", !show);
  }

  showCompatibility(message: string): void {
    this.text("#compat-detail", message);
    this.get("#compatibility")?.classList.remove("is-hidden");
  }

  showEnding(state: GameState, ending: EndingDefinition): void {
    this.state = state;
    this.text("#ending-title", ending.title);
    this.text("#ending-strapline", ending.strapline);
    this.text("#ending-summary", ending.summary);
    const title = this.get<HTMLElement>("#ending-title");
    if (title) title.style.color = ending.color;
    const stats = this.get<HTMLElement>("#ending-stats");
    if (stats) {
      const m = state.meters;
      stats.innerHTML = [
        ["Water Health", m.waterHealth], ["Heat Safety", 100 - m.heatRisk], ["Clean Water", 100 - m.pollution],
        ["Trust", m.trust], ["Preparedness", m.preparedness], ["Actions", `${state.completedActionIds.length}/${actions.length}`]
      ].map(([label, value]) => `<article><span>${label}</span><strong>${value}${typeof value === "number" ? "%" : ""}</strong></article>`).join("");
    }
    this.get("#ending")?.classList.remove("is-hidden");
  }

  hideEnding(): void {
    this.get("#ending")?.classList.add("is-hidden");
  }

  private renderShell(): void {
    this.root.innerHTML = `
      <main id="game" aria-label="Aqua Sentinel V3 game">
        <canvas id="game-canvas" aria-label="Interactive third-person watershed world"></canvas>
        <div class="world-vignette" aria-hidden="true"></div>

        <section id="loading" class="loading-screen" aria-live="polite">
          <div class="loading-mark"><i></i><i></i><i></i></div>
          <p>AQUA SENTINEL / FIELD SYSTEM</p>
          <div class="loading-track"><div id="loading-fill"></div></div>
          <span id="loading-label">Preparing watershed...</span>
        </section>

        <section id="cinematic" class="cinematic" aria-label="Story introduction">
          <div class="cinematic-grid" aria-hidden="true"></div>
          <div class="cinematic-stage is-active" data-stage="0"><p>WATERSHED FIELD NETWORK</p><h1>AQUA<br>SENTINEL</h1><span>V3 / COMMUNITY RESILIENCE SIMULATION</span></div>
          <div class="cinematic-stage" data-stage="1"><p>CLIMATE SIGNAL 07</p><h2>THE RIVER IS<br>RUNNING WARM.</h2><span>Heat, leaks and runoff are converging.</span></div>
          <div class="cinematic-stage" data-stage="2"><p>72 HOURS TO HEAVY RAIN</p><h2>EVERY STREET<br>FLOWS SOMEWHERE.</h2><span>What happens upstream arrives downstream.</span></div>
          <div class="cinematic-stage" data-stage="3"><p>YOUR ROLE</p><h2>LISTEN. CONNECT.<br>PREPARE.</h2><span>Technical fixes matter. Shared decisions make them last.</span></div>
          <div class="cinematic-stage cinematic-brief" data-stage="4">
            <p>FIELD BRIEFING / ACT 01</p><h2>THE WARNING</h2>
            <span>Walk the watershed. Hear the people living with the signals. Choose what the town protects first.</span>
            <div class="scenario-row">
              <button class="scenario-card is-selected" data-scenario="story"><b>STORY CAMPAIGN</b><small>Three acts / 10-15 min</small></button>
              <button class="scenario-card is-locked" disabled><b>CHALLENGE FILES</b><small>Unlock after the story</small></button>
            </div>
            <button id="start-game" class="primary-button">ENTER THE WATERSHED <span>→</span></button>
          </div>
          <button id="skip-cinematic" class="text-button cinematic-skip">SKIP INTRO</button>
        </section>

        <header id="hud" class="hud is-hidden">
          <div class="brand-block"><span>AQUA SENTINEL</span><strong>WATERSHED / V3</strong></div>
          <div class="chapter-block"><span id="chapter-number">ACT 01</span><strong id="chapter-title">The Warning</strong></div>
          <div class="header-actions">
            <button id="camera-toggle" class="icon-button view-button" title="Switch to first-person view (V)" aria-label="Switch to first-person view (V)">1P</button>
            <button id="checklist-toggle" class="icon-button" title="Field checklist" aria-label="Field checklist">☷</button>
            <button id="settings-toggle" class="icon-button" title="Settings" aria-label="Settings">⚙</button>
          </div>
        </header>

        <section id="meters" class="meters hud is-hidden" aria-label="Watershed indicators">
          ${this.meterMarkup("water", "Water Health")}
          ${this.meterMarkup("heat", "Heat Safety")}
          ${this.meterMarkup("pollution", "Clean Water")}
          ${this.meterMarkup("trust", "Community Trust")}
          ${this.meterMarkup("preparedness", "Preparedness")}
        </section>

        <section id="objective" class="objective hud is-hidden">
          <div><span id="zone-name">TOWN CENTER</span><i></i><span id="progress-value">0 / 12</span></div>
          <strong id="objective-text">Speak with residents and investigate urgent signals.</strong>
          <div class="progress-track"><div id="progress-fill"></div></div>
        </section>

        <div id="interaction-prompt" class="interaction-prompt"><kbd>E</kbd><span id="interaction-label">Talk</span></div>
        <div id="first-person-reticle" class="first-person-reticle" aria-hidden="true"><i></i></div>
        <button id="review-button" class="review-button">RUN STORM REVIEW <span>→</span></button>

        <aside id="checklist" class="side-panel is-hidden" aria-label="Field checklist">
          <div class="panel-header"><div><span>FIELD LOG</span><strong>Watershed actions</strong></div><button class="panel-close" data-close="checklist">×</button></div>
          <div id="checklist-content" class="checklist-content"></div>
        </aside>

        <aside id="settings" class="side-panel settings-panel is-hidden" aria-label="Settings">
          <div class="panel-header"><div><span>SYSTEM</span><strong>Field settings</strong></div><button class="panel-close" data-close="settings">×</button></div>
          <label><span>Mute sound</span><input id="setting-muted" type="checkbox"><i></i></label>
          <label><span>World hints</span><input id="setting-hints" type="checkbox" checked><i></i></label>
          <label><span>Reduced motion</span><input id="setting-motion" type="checkbox"><i></i></label>
          <label class="select-row"><span>Graphics</span><select id="setting-quality"><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option></select></label>
          <div class="controls-reference"><b>CONTROLS</b><span>WASD / Arrows — Move</span><span>Drag mouse — Look around</span><span>V — First / third person</span><span>Shift — Sprint</span><span>E — Talk / Act</span><span>Esc — Pause</span></div>
        </aside>

        <section id="dialogue" class="dialogue is-hidden" aria-live="polite">
          <div class="portrait"><div class="portrait-lines"></div><span id="dialogue-zone">ZONE</span></div>
          <div class="dialogue-copy"><span id="dialogue-role">ROLE</span><h2 id="dialogue-name">Name</h2><p id="dialogue-text">Dialogue.</p><div id="dialogue-choices" class="dialogue-choices"></div></div>
        </section>

        <section id="pause-menu" class="modal-overlay is-hidden"><div class="pause-card"><span>FIELD SESSION PAUSED</span><h2>The watershed waits.</h2><p>Press Escape or resume when you are ready.</p><button id="resume-button" class="primary-button">RESUME</button></div></section>
        <section id="compatibility" class="modal-overlay is-hidden"><div class="pause-card"><span>GRAPHICS NOTICE</span><h2>This device may run slowly.</h2><p id="compat-detail"></p><button id="compat-continue" class="primary-button">USE LOW QUALITY</button></div></section>

        <section id="ending" class="ending is-hidden">
          <div class="ending-grid"></div><div class="ending-content"><span>WATERSHED STEWARD REPORT / V3</span><h2 id="ending-title">Result</h2><strong id="ending-strapline"></strong><p id="ending-summary"></p><div id="ending-stats" class="ending-stats"></div>
          <div class="ending-actions"><button id="download-report" class="primary-button">DOWNLOAD REPORT</button><button id="continue-game" class="secondary-button">KEEP EXPLORING</button></div>
          <div class="scenario-replay"><span>REPLAY A CLIMATE FILE</span><button data-restart="drought">DROUGHT</button><button data-restart="spill">POLLUTION SPILL</button><button data-restart="flood">FLASH FLOOD</button></div></div>
        </section>

        <div id="chapter-overlay" class="chapter-overlay"><span id="chapter-overlay-number">ACT 02</span><h2 id="chapter-overlay-title">Shared Decisions</h2></div>
        <div id="toast" class="toast"><span id="toast-title">UPDATE</span><p id="toast-body"></p></div>

        <div id="touch-controls" class="touch-controls is-hidden"><div id="joystick-zone" class="joystick-zone"><div id="joystick-knob"></div></div><button id="touch-interact">ACT</button><button id="touch-view" aria-label="Switch camera view">1P</button><button id="touch-pause">Ⅱ</button></div>
      </main>`;
  }

  private meterMarkup(id: string, label: string): string {
    return `<article><div><span>${label}</span><strong id="meter-${id}">0%</strong></div><div class="meter-track"><i id="meter-${id}-fill"></i></div></article>`;
  }

  private bindStaticEvents(): void {
    this.get("#skip-cinematic")?.addEventListener("click", () => this.setCinematicStage(4));
    this.get("#start-game")?.addEventListener("click", () => {
      window.clearInterval(this.cinematicTimer);
      this.get("#cinematic")?.classList.add("is-hidden");
      this.handlers?.start("story");
    });
    this.get("#checklist-toggle")?.addEventListener("click", () => this.get("#checklist")?.classList.toggle("is-hidden"));
    this.get("#settings-toggle")?.addEventListener("click", () => this.get("#settings")?.classList.toggle("is-hidden"));
    this.get("#camera-toggle")?.addEventListener("click", () => this.handlers?.camera());
    document.querySelectorAll<HTMLElement>("[data-close]").forEach((button) => button.addEventListener("click", () => this.get(`#${button.dataset.close}`)?.classList.add("is-hidden")));
    this.get("#dialogue-choices")?.addEventListener("click", (event) => {
      const button = (event.target as HTMLElement).closest<HTMLButtonElement>("button");
      if (!button) return;
      if (button.classList.contains("dialogue-close")) this.handlers?.closeDialogue();
      else if (button.dataset.choice && this.currentNpc) this.handlers?.dialogueChoice(this.currentNpc, button.dataset.choice);
    });
    this.get("#review-button")?.addEventListener("click", () => this.handlers?.review());
    this.get("#resume-button")?.addEventListener("click", () => this.handlers?.resume());
    this.get("#compat-continue")?.addEventListener("click", () => {
      this.get("#compatibility")?.classList.add("is-hidden");
      this.handlers?.settings("quality", "low");
    });
    this.get<HTMLInputElement>("#setting-muted")?.addEventListener("change", (event) => this.handlers?.settings("muted", (event.target as HTMLInputElement).checked));
    this.get<HTMLInputElement>("#setting-hints")?.addEventListener("change", (event) => this.handlers?.settings("hints", (event.target as HTMLInputElement).checked));
    this.get<HTMLInputElement>("#setting-motion")?.addEventListener("change", (event) => this.handlers?.settings("reducedMotion", (event.target as HTMLInputElement).checked));
    this.get<HTMLSelectElement>("#setting-quality")?.addEventListener("change", (event) => this.handlers?.settings("quality", (event.target as HTMLSelectElement).value));
    this.get("#continue-game")?.addEventListener("click", () => this.handlers?.continueExploring());
    this.get("#download-report")?.addEventListener("click", () => this.downloadReport());
    document.querySelectorAll<HTMLButtonElement>("[data-restart]").forEach((button) => button.addEventListener("click", () => this.handlers?.restart(button.dataset.restart as ScenarioId)));
  }

  private runCinematic(): void {
    this.cinematicTimer = window.setInterval(() => {
      if (this.cinematicStage < 4) this.setCinematicStage(this.cinematicStage + 1);
      else window.clearInterval(this.cinematicTimer);
    }, 1750);
  }

  private setCinematicStage(stage: number): void {
    this.cinematicStage = stage;
    this.root.querySelectorAll(".cinematic-stage").forEach((element) => element.classList.toggle("is-active", element.getAttribute("data-stage") === String(stage)));
    this.get("#skip-cinematic")?.classList.toggle("is-hidden", stage === 4);
  }

  private renderChecklist(state: GameState): void {
    const content = this.get<HTMLElement>("#checklist-content");
    if (!content) return;
    content.innerHTML = zoneNames.map((zone) => {
      const zoneActions = actions.filter((action) => action.zone === zone);
      if (!zoneActions.length) return "";
      return `<section><h3>${zone}</h3>${zoneActions.map((action) => `<div class="check-row ${state.completedActionIds.includes(action.id) ? "is-done" : ""}"><i>${state.completedActionIds.includes(action.id) ? "✓" : ""}</i><span>${action.name}</span></div>`).join("")}</section>`;
    }).join("");
  }

  private downloadReport(): void {
    if (!this.state) return;
    const ending = this.state.endingId ?? "field-report";
    const canvas = document.createElement("canvas");
    canvas.width = 1400;
    canvas.height = 990;
    const context = canvas.getContext("2d");
    if (!context) return;
    const gradient = context.createLinearGradient(0, 0, 1400, 990);
    gradient.addColorStop(0, "#071914");
    gradient.addColorStop(1, "#0b2b2d");
    context.fillStyle = gradient;
    context.fillRect(0, 0, 1400, 990);
    context.strokeStyle = "#63e1ce";
    context.lineWidth = 5;
    context.strokeRect(55, 55, 1290, 880);
    context.fillStyle = "#63e1ce";
    context.font = "700 28px Arial";
    context.fillText("AQUA SENTINEL / WATERSHED STEWARD REPORT", 100, 130);
    context.fillStyle = "#ffffff";
    context.font = "800 72px Arial";
    context.fillText(ending.replaceAll("-", " ").toUpperCase(), 100, 245);
    context.font = "500 28px Arial";
    context.fillStyle = "#b9d7d2";
    context.fillText(`Scenario: ${this.state.scenario.toUpperCase()}  •  Actions: ${this.state.completedActionIds.length}/${actions.length}`, 100, 315);
    const rows: [string, number][] = [["WATER HEALTH", this.state.meters.waterHealth], ["HEAT SAFETY", 100 - this.state.meters.heatRisk], ["CLEAN WATER", 100 - this.state.meters.pollution], ["COMMUNITY TRUST", this.state.meters.trust], ["PREPAREDNESS", this.state.meters.preparedness]];
    rows.forEach(([label, value], index) => {
      const y = 420 + index * 88;
      context.fillStyle = "#95b9b3";
      context.font = "600 24px Arial";
      context.fillText(label, 100, y);
      context.fillStyle = "#ffffff";
      context.font = "800 34px Arial";
      context.fillText(`${value}%`, 1080, y);
      context.fillStyle = "#173c37";
      context.fillRect(390, y - 25, 620, 22);
      context.fillStyle = "#63e1ce";
      context.fillRect(390, y - 25, 620 * value / 100, 22);
    });
    context.fillStyle = "#b9d7d2";
    context.font = "500 24px Arial";
    context.fillText("Water awareness is climate action. Systems change when communities can act together.", 100, 890);
    const link = document.createElement("a");
    link.download = `aqua-sentinel-${ending}.png`;
    link.href = canvas.toDataURL("image/png");
    link.click();
  }

  private button(label: string, className: string): HTMLButtonElement {
    const button = document.createElement("button");
    button.type = "button";
    button.className = className;
    button.textContent = label;
    return button;
  }

  private get<T extends HTMLElement = HTMLElement>(selector: string): T | null {
    return this.root.querySelector<T>(selector);
  }

  private text(selector: string, text: string): void {
    const element = this.get(selector);
    if (element) element.textContent = text;
  }
}

export const npcById = (id: string): NpcDefinition | undefined => npcs.find((npc) => npc.id === id);
