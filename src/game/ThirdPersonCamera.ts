import { MathUtils, PerspectiveCamera, Raycaster, Vector2, Vector3 } from "three";
import type { CameraController, CameraMode } from "../types";

export class ThirdPersonCamera implements CameraController {
  private yaw = -0.7;
  private pitch = 0.72;
  private distance = 14;
  private firstPersonPitch = -0.04;
  private mode: CameraMode = "third-person";
  private focusTarget = new Vector3();
  private focusTime = 0;
  private raycaster = new Raycaster();

  constructor(
    private readonly camera: PerspectiveCamera,
    private readonly colliders: import("three").Object3D[]
  ) {}

  applyLookDelta(delta: Vector2): void {
    this.yaw -= delta.x * 0.004;
    if (this.mode === "first-person") {
      this.firstPersonPitch = MathUtils.clamp(this.firstPersonPitch - delta.y * 0.003, -1.05, 1.05);
    } else {
      this.pitch = MathUtils.clamp(this.pitch + delta.y * 0.003, 0.28, 1.05);
    }
  }

  focus(target: Vector3, duration = 1.8): void {
    this.focusTarget.copy(target);
    this.focusTime = duration;
  }

  update(delta: number, target: Vector3): void {
    if (this.mode === "first-person") {
      this.updateFirstPerson(delta, target);
      return;
    }

    this.camera.fov = MathUtils.lerp(this.camera.fov, 50, 1 - Math.pow(0.001, delta));
    this.camera.updateProjectionMatrix();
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

  getMode(): CameraMode {
    return this.mode;
  }

  setMode(mode: CameraMode): void {
    this.mode = mode;
    this.focusTime = 0;
  }

  private updateFirstPerson(delta: number, target: Vector3): void {
    const eye = target.clone().add(new Vector3(0, 2.08, 0));
    const horizontal = Math.cos(this.firstPersonPitch);
    const direction = new Vector3(
      -Math.sin(this.yaw) * horizontal,
      Math.sin(this.firstPersonPitch),
      -Math.cos(this.yaw) * horizontal
    ).normalize();
    const damping = 1 - Math.pow(0.0001, delta);
    this.camera.position.lerp(eye, damping);
    this.camera.fov = MathUtils.lerp(this.camera.fov, 68, damping);
    this.camera.updateProjectionMatrix();
    this.camera.lookAt(this.camera.position.clone().add(direction));
  }
}
