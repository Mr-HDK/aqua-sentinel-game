import { MathUtils, PerspectiveCamera, Raycaster, Vector2, Vector3 } from "three";
import type { CameraController } from "../types";

export class ThirdPersonCamera implements CameraController {
  private yaw = -0.7;
  private pitch = 0.72;
  private distance = 14;
  private focusTarget = new Vector3();
  private focusTime = 0;
  private raycaster = new Raycaster();

  constructor(
    private readonly camera: PerspectiveCamera,
    private readonly colliders: import("three").Object3D[]
  ) {}

  applyLookDelta(delta: Vector2): void {
    this.yaw -= delta.x * 0.004;
    this.pitch = MathUtils.clamp(this.pitch + delta.y * 0.003, 0.28, 1.05);
  }

  focus(target: Vector3, duration = 1.8): void {
    this.focusTarget.copy(target);
    this.focusTime = duration;
  }

  update(delta: number, target: Vector3): void {
    const lookAt = target.clone().add(new Vector3(0, 1.55, 0));
    if (this.focusTime > 0) {
      this.focusTime -= delta;
      lookAt.lerp(this.focusTarget, MathUtils.clamp(this.focusTime / 1.8, 0, 0.45));
    }

    const horizontal = Math.cos(this.pitch) * this.distance;
    const offset = new Vector3(
      Math.sin(this.yaw) * horizontal,
      Math.sin(this.pitch) * this.distance + 1.5,
      Math.cos(this.yaw) * horizontal
    );
    const desired = lookAt.clone().add(offset);
    const direction = desired.clone().sub(lookAt);
    const fullDistance = direction.length();
    direction.normalize();
    this.raycaster.set(lookAt, direction);
    this.raycaster.far = fullDistance;
    const hit = this.raycaster.intersectObjects(this.colliders, true)[0];
    if (hit) desired.copy(lookAt).add(direction.multiplyScalar(Math.max(2.4, hit.distance - 0.5)));

    const damping = 1 - Math.pow(0.002, delta);
    this.camera.position.lerp(desired, damping);
    this.camera.lookAt(lookAt);
  }

  getForward(): Vector3 {
    return new Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw)).normalize();
  }
}
