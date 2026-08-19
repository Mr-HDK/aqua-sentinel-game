import { Vector2 } from "three";
import type { InputProvider, InputSnapshot } from "../types";

export class DesktopInput implements InputProvider {
  private keys = new Set<string>();
  private movement = new Vector2();
  private look = new Vector2();
  private dragging = false;
  private lastPointer = new Vector2();
  private interactQueued = false;
  private pauseQueued = false;
  private toggleViewQueued = false;
  private joystickPointer: number | null = null;
  private joystickOrigin = new Vector2();
  private joystick = new Vector2();

  constructor(private readonly canvas: HTMLCanvasElement) {
    window.addEventListener("keydown", this.onKeyDown);
    window.addEventListener("keyup", this.onKeyUp);
    canvas.addEventListener("pointerdown", this.onPointerDown);
    window.addEventListener("pointermove", this.onPointerMove);
    window.addEventListener("pointerup", this.onPointerUp);
    canvas.addEventListener("contextmenu", this.preventContext);
    this.bindTouchControls();
  }

  update(): InputSnapshot {
    this.movement.set(
      Number(this.keys.has("d") || this.keys.has("arrowright")) - Number(this.keys.has("a") || this.keys.has("arrowleft")),
      Number(this.keys.has("w") || this.keys.has("arrowup")) - Number(this.keys.has("s") || this.keys.has("arrowdown"))
    );
    this.movement.add(this.joystick);
    if (this.movement.lengthSq() > 1) this.movement.normalize();

    const snapshot: InputSnapshot = {
      movement: this.movement.clone(),
      cameraDelta: this.look.clone(),
      sprint: this.keys.has("shift") || this.joystick.length() > 0.88,
      interact: this.interactQueued,
      pause: this.pauseQueued,
      toggleView: this.toggleViewQueued
    };
    this.look.set(0, 0);
    this.interactQueued = false;
    this.pauseQueued = false;
    this.toggleViewQueued = false;
    return snapshot;
  }

  dispose(): void {
    window.removeEventListener("keydown", this.onKeyDown);
    window.removeEventListener("keyup", this.onKeyUp);
    this.canvas.removeEventListener("pointerdown", this.onPointerDown);
    window.removeEventListener("pointermove", this.onPointerMove);
    window.removeEventListener("pointerup", this.onPointerUp);
  }

  private onKeyDown = (event: KeyboardEvent): void => {
    const key = event.key.toLowerCase();
    this.keys.add(key);
    if (key === "e" || key === "enter") {
      this.interactQueued = true;
      event.preventDefault();
    }
    if (key === "escape") this.pauseQueued = true;
    if (key === "v") this.toggleViewQueued = true;
  };

  private onKeyUp = (event: KeyboardEvent): void => {
    this.keys.delete(event.key.toLowerCase());
  };

  private onPointerDown = (event: PointerEvent): void => {
    if (event.pointerType === "touch") return;
    this.dragging = true;
    this.lastPointer.set(event.clientX, event.clientY);
    this.canvas.setPointerCapture?.(event.pointerId);
  };

  private onPointerMove = (event: PointerEvent): void => {
    if (!this.dragging || event.pointerType === "touch") return;
    this.look.x += event.clientX - this.lastPointer.x;
    this.look.y += event.clientY - this.lastPointer.y;
    this.lastPointer.set(event.clientX, event.clientY);
  };

  private onPointerUp = (): void => {
    this.dragging = false;
  };

  private preventContext = (event: Event): void => event.preventDefault();

  private bindTouchControls(): void {
    const zone = document.querySelector<HTMLElement>("#joystick-zone");
    const knob = document.querySelector<HTMLElement>("#joystick-knob");
    const interact = document.querySelector<HTMLButtonElement>("#touch-interact");
    const pause = document.querySelector<HTMLButtonElement>("#touch-pause");
    const view = document.querySelector<HTMLButtonElement>("#touch-view");
    if (!zone || !knob || !interact || !pause || !view) return;

    zone.addEventListener("pointerdown", (event) => {
      this.joystickPointer = event.pointerId;
      this.joystickOrigin.set(event.clientX, event.clientY);
      zone.setPointerCapture(event.pointerId);
    });
    zone.addEventListener("pointermove", (event) => {
      if (this.joystickPointer !== event.pointerId) return;
      const delta = new Vector2(event.clientX, event.clientY).sub(this.joystickOrigin).clampLength(0, 46);
      this.joystick.set(delta.x / 46, -delta.y / 46);
      knob.style.transform = `translate(${delta.x}px, ${delta.y}px)`;
    });
    const release = (event: PointerEvent) => {
      if (this.joystickPointer !== event.pointerId) return;
      this.joystickPointer = null;
      this.joystick.set(0, 0);
      knob.style.transform = "translate(0, 0)";
    };
    zone.addEventListener("pointerup", release);
    zone.addEventListener("pointercancel", release);
    interact.addEventListener("pointerdown", () => { this.interactQueued = true; });
    pause.addEventListener("pointerdown", () => { this.pauseQueued = true; });
    view.addEventListener("pointerdown", () => { this.toggleViewQueued = true; });

    this.canvas.addEventListener("pointermove", (event) => {
      if (event.pointerType === "touch" && event.isPrimary && this.joystickPointer === null) {
        this.look.x += event.movementX * 1.5;
        this.look.y += event.movementY * 1.5;
      }
    });
  }
}
