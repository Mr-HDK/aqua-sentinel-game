import { Object3D, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { ProximityInteraction } from "../src/game/ProximityInteraction";
import type { InputProvider, InputSnapshot, InteractionTarget } from "../src/types";
import { Vector2 } from "three";

class MockXrInput implements InputProvider {
  update(): InputSnapshot {
    return { movement: new Vector2(), cameraDelta: new Vector2(), sprint: false, interact: true, pause: false, toggleView: false };
  }
  dispose(): void {}
}

describe("VR-ready contracts", () => {
  it("allows a non-keyboard provider to emit interaction intent", () => {
    expect(new MockXrInput().update().interact).toBe(true);
  });

  it("selects the nearest enabled target in range", () => {
    const first = new Object3D();
    const second = new Object3D();
    first.position.set(2, 0, 0);
    second.position.set(3, 0, 0);
    const targets: InteractionTarget[] = [
      { id: "first", kind: "npc", label: "First", object: first, range: 4, enabled: true },
      { id: "second", kind: "action", label: "Second", object: second, range: 4, enabled: true }
    ];
    expect(new ProximityInteraction().findNearest(new Vector3(), targets)?.id).toBe("first");
  });
});
