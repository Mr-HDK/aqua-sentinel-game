import {
  ACESFilmicToneMapping,
  Clock,
  Color,
  PerspectiveCamera,
  Scene,
  SRGBColorSpace,
  WebGLRenderer
} from "three";
import { AudioSystem } from "../audio/AudioSystem";
import { actions, missions, npcs } from "../content/gameContent";
import { EventBus } from "../core/EventBus";
import { getActionAvailability } from "../core/progression";
import { SaveManager } from "../core/SaveManager";
import { applyEffects, calculateEnding, initialState, updateChapter } from "../core/state";
import { DesktopInput } from "../input/DesktopInput";
import { WatershedWorld } from "../render/World";
import type { ActionDefinition, GameState, GraphicsQuality, NpcDefinition, ScenarioId } from "../types";
import { GameUI } from "../ui/GameUI";
import { ProximityInteraction } from "./ProximityInteraction";
import { ThirdPersonCamera } from "./ThirdPersonCamera";

export class Game {
  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(50, window.innerWidth / window.innerHeight, .1, 240);
  private readonly renderer: WebGLRenderer;
  private readonly clock = new Clock();
  private readonly events = new EventBus();
  private readonly saveManager = new SaveManager();
  private readonly ui: GameUI;
  private readonly audio: AudioSystem;
  private readonly interaction = new ProximityInteraction();
  private world: WatershedWorld;
  private cameraController: ThirdPersonCamera | null = null;
  private input: DesktopInput | null = null;
  private state: GameState;
  private paused = false;
  private modalOpen = false;
  private endingOpen = false;
  private currentTargetId: string | null = null;
  private currentZone = "";
  private visible = true;

  constructor(root: HTMLElement) {
    this.ui = new GameUI(root);
    const canvas = root.querySelector<HTMLCanvasElement>("#game-canvas");
    if (!canvas) throw new Error("Game canvas was not created.");
    const saved = this.saveManager.load();
    const requestedScenario = this.scenarioFromUrl();
    this.state = requestedScenario === "story" ? saved ?? initialState() : initialState(requestedScenario);
    this.renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance", alpha: false });
    this.renderer.outputColorSpace = SRGBColorSpace;
    this.renderer.toneMapping = ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.setClearColor(new Color(0x87b8ad));
    this.world = new WatershedWorld(this.scene, this.state.settings.quality);
    this.audio = new AudioSystem(() => this.state.settings);
    this.configureRenderer();
    this.bindUI();
    this.bindEvents();
    window.addEventListener("resize", this.resize);
    document.addEventListener("visibilitychange", this.onVisibility);
  }

  async init(): Promise<void> {
    await this.world.init((progress, label) => this.ui.setLoading(progress, label));
    this.cameraController = new ThirdPersonCamera(this.camera, this.world.colliders);
    const canvas = this.renderer.domElement;
    this.input = new DesktopInput(canvas);
    this.world.applyState(this.state);
    this.world.setCompactMode(window.innerWidth < 800);
    this.world.updateTargetStates(this.state, (id) => this.actionAvailability(id).available);
    this.ui.update(this.state);
    this.camera.position.set(12, 18, 24);
    this.camera.lookAt(this.world.player.root.position);
    this.probeGraphics();
    this.renderer.setAnimationLoop(this.tick);
  }

  private bindUI(): void {
    this.ui.bind({
      start: (scenario) => this.start(scenario),
      dialogueChoice: (npc, choiceId) => this.chooseDialogue(npc, choiceId),
      closeDialogue: () => this.closeDialogue(),
      review: () => this.reviewWatershed(),
      resume: () => this.setPaused(false),
      continueExploring: () => this.continueExploring(),
      restart: (scenario) => this.restart(scenario),
      camera: () => this.toggleCameraMode(),
      settings: (key, value) => this.updateSetting(key, value)
    });
  }

  private bindEvents(): void {
    this.events.on("message", ({ title, body, tone }) => this.ui.toast(title, body, tone));
    this.events.on("sound", ({ cue }) => this.audio.play(cue));
    this.events.on("chapterChanged", ({ chapter, title }) => this.ui.showChapter(chapter, title));
    this.events.on("stateChanged", () => {
      this.ui.update(this.state);
      this.world.updateTargetStates(this.state, (id) => this.actionAvailability(id).available);
      this.saveManager.save(this.state);
    });
  }

  private start(scenario: ScenarioId): void {
    const activeScenario = this.state.scenario !== "story" ? this.state.scenario : scenario;
    if (this.state.scenario !== activeScenario || this.state.endingId) this.state = initialState(activeScenario);
    this.state.started = true;
    this.paused = false;
    this.world.setActive(true);
    this.world.applyState(this.state);
    this.world.setHints(this.state.settings.hints);
    this.events.emit("sound", { cue: "start" });
    this.events.emit("message", { title: "FIELD NETWORK ONLINE", body: "Listen for lived experience, then connect each action to the whole watershed." });
    this.events.emit("stateChanged", undefined);
  }

  private tick = (): void => {
    if (!this.visible) return;
    const delta = Math.min(this.clock.getDelta(), .05);
    if (!this.cameraController || !this.input) {
      this.renderer.render(this.scene, this.camera);
      return;
    }
    const snapshot = this.input.update();
    if (snapshot.pause && this.state.started && !this.modalOpen && !this.endingOpen) this.setPaused(!this.paused);
    if (snapshot.toggleView && this.state.started && !this.modalOpen && !this.endingOpen) this.toggleCameraMode();
    this.cameraController.applyLookDelta(snapshot.cameraDelta);

    const canPlay = this.state.started && !this.paused && !this.modalOpen && !this.endingOpen;
    this.world.setActive(canPlay);
    const movement = this.world.update(delta, snapshot, this.cameraController.getForward(), this.state);
    this.cameraController.update(delta, this.world.player.root.position);

    if (canPlay) {
      if (movement.zone !== this.currentZone) {
        this.currentZone = movement.zone;
        this.ui.setZone(movement.zone);
      }
      if (movement.moved) this.audio.footstep(this.world.surfaceAt(this.world.player.root.position), movement.speed);
      this.audio.natureCue(movement.zone);
      const target = this.interaction.findNearest(this.world.player.root.position, this.world.targets);
      this.ui.setInteraction(target);
      if (target?.id !== this.currentTargetId) {
        this.currentTargetId = target?.id ?? null;
        if (target) this.audio.play("hover");
      }
      if (snapshot.interact && target) this.activateTarget(target.kind, target.id);
    } else {
      this.ui.setInteraction(null);
    }
    this.renderer.render(this.scene, this.camera);
  };

  private activateTarget(kind: "npc" | "action" | "review", id: string): void {
    if (kind === "npc") {
      const npc = npcs.find((entry) => entry.id === id);
      if (npc) this.openDialogue(npc);
      return;
    }
    if (kind === "action") {
      const action = actions.find((entry) => entry.id === id);
      if (action) this.completeAction(action);
      return;
    }
    this.reviewWatershed();
  }

  private openDialogue(npc: NpcDefinition): void {
    this.modalOpen = true;
    this.world.setActive(false);
    const revisiting = this.state.talkedNpcIds.includes(npc.id);
    this.ui.showDialogue(npc, revisiting);
    this.audio.play("talk");
  }

  private chooseDialogue(npc: NpcDefinition, choiceId: string): void {
    const choice = npc.dialogue.choices.find((entry) => entry.id === choiceId);
    if (!choice || this.state.talkedNpcIds.includes(npc.id)) return;
    this.state.talkedNpcIds.push(npc.id);
    this.state.choices[npc.id] = choice.id;
    if (choice.lead && !this.state.leads.includes(choice.lead)) this.state.leads.push(choice.lead);
    applyEffects(this.state, choice.effects, `Conversation with ${npc.name}`);
    this.ui.showDialogueReply(choice.reply);
    this.events.emit("sound", { cue: "choice" });
    this.checkChapterProgress();
    this.events.emit("stateChanged", undefined);
  }

  private closeDialogue(): void {
    this.modalOpen = false;
    this.ui.closeDialogue();
    this.world.setActive(!this.paused && !this.endingOpen);
  }

  private completeAction(action: ActionDefinition): void {
    if (this.state.completedActionIds.includes(action.id)) return;
    const availability = this.actionAvailability(action.id);
    if (!availability.available) {
      this.events.emit("sound", { cue: "locked" });
      this.events.emit("message", { title: "ACTION LOCKED", body: availability.reason, tone: "warn" });
      return;
    }
    this.state.completedActionIds.push(action.id);
    this.state.worldMutations.push(action.mutation);
    applyEffects(this.state, action.effects, action.name);
    this.world.applyMutation(action.mutation);
    this.events.emit("sound", { cue: "action", position: action.position });
    this.events.emit("message", { title: action.shortLabel + " / COMPLETE", body: action.result, tone: "good" });
    this.checkChapterProgress();
    this.events.emit("stateChanged", undefined);
  }

  private actionAvailability(id: string): { available: boolean; reason: string } {
    const action = actions.find((entry) => entry.id === id);
    if (!action) return { available: false, reason: "Unknown field action." };
    return getActionAvailability(this.state, action);
  }

  private checkChapterProgress(): void {
    const nextChapter = updateChapter(this.state);
    if (nextChapter === this.state.chapter) return;
    this.state.chapter = nextChapter;
    this.world.setChapter(nextChapter);
    const mission = missions[nextChapter - 1];
    this.events.emit("sound", { cue: nextChapter === 3 ? "storm" : "chapter" });
    this.events.emit("chapterChanged", { chapter: nextChapter, title: mission.title });
    this.events.emit("message", { title: mission.title.toUpperCase(), body: mission.summary });
  }

  private reviewWatershed(): void {
    if (this.state.chapter < 3) {
      this.events.emit("message", { title: "REVIEW NOT READY", body: "Build enough shared understanding and connected action to reach the storm test.", tone: "warn" });
      return;
    }
    const ending = calculateEnding(this.state);
    this.state.endingId = ending.id;
    this.endingOpen = true;
    this.world.setActive(false);
    this.audio.play("ending");
    this.ui.showEnding(this.state, ending);
    this.saveManager.save(this.state);
  }

  private continueExploring(): void {
    this.endingOpen = false;
    this.ui.hideEnding();
    this.world.setActive(!this.paused && !this.modalOpen);
  }

  private restart(scenario: ScenarioId): void {
    this.saveManager.clear();
    const url = new URL(window.location.href);
    url.searchParams.set("scenario", scenario);
    window.location.href = url.toString();
  }

  private updateSetting(key: "muted" | "hints" | "quality" | "reducedMotion", value: boolean | string): void {
    if (key === "quality") {
      this.state.settings.quality = value as GraphicsQuality;
      this.world.setQuality(this.state.settings.quality);
      this.configureRenderer();
    } else if (key === "muted") {
      this.state.settings.muted = Boolean(value);
      this.audio.setMuted(this.state.settings.muted);
    } else if (key === "hints") {
      this.state.settings.hints = Boolean(value);
      this.world.setHints(this.state.settings.hints);
    } else {
      this.state.settings.reducedMotion = Boolean(value);
      document.documentElement.classList.toggle("reduced-motion", this.state.settings.reducedMotion);
    }
    this.events.emit("stateChanged", undefined);
  }

  private setPaused(paused: boolean): void {
    this.paused = paused;
    this.world.setActive(!paused);
    this.ui.showPause(paused);
    this.clock.getDelta();
  }

  private toggleCameraMode(): void {
    if (!this.cameraController || !this.state.started) return;
    const nextMode = this.cameraController.getMode() === "third-person" ? "first-person" : "third-person";
    this.cameraController.setMode(nextMode);
    this.world.setPlayerFirstPerson(nextMode === "first-person");
    this.ui.setCameraMode(nextMode);
    this.events.emit("sound", { cue: "choice" });
    this.events.emit("message", {
      title: nextMode === "first-person" ? "FIRST-PERSON VIEW" : "THIRD-PERSON VIEW",
      body: nextMode === "first-person"
        ? "Move through the watershed at eye level. Press V to step back."
        : "Field camera restored. Press V for first-person view."
    });
  }

  private configureRenderer(): void {
    const profiles = { low: 1, medium: 1.5, high: 2 } as const;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, profiles[this.state.settings.quality]));
    this.renderer.shadowMap.enabled = this.state.settings.quality !== "low";
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  }

  private probeGraphics(): void {
    try {
      const context = this.renderer.getContext();
      const debug = context.getExtension("WEBGL_debug_renderer_info");
      const gpu = debug ? String(context.getParameter(debug.UNMASKED_RENDERER_WEBGL)) : "GPU details unavailable";
      const low = gpu.toLowerCase();
      if (["swiftshader", "llvmpipe", "software", "basic render"].some((name) => low.includes(name))) {
        this.ui.showCompatibility(`Software rendering detected: ${gpu}. Low quality is recommended.`);
      }
    } catch {
      this.ui.showCompatibility("Graphics capabilities could not be identified. Low quality is recommended.");
    }
  }

  private scenarioFromUrl(): ScenarioId {
    const scenario = new URLSearchParams(window.location.search).get("scenario");
    if (scenario === "drought" || scenario === "spill" || scenario === "flood") return scenario;
    return "story";
  }

  private resize = (): void => {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.world.setCompactMode(window.innerWidth < 800);
  };

  private onVisibility = (): void => {
    this.visible = !document.hidden;
    if (this.visible) this.clock.getDelta();
  };
}
