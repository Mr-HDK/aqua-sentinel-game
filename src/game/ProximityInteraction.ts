import type { InteractionProvider, InteractionTarget } from "../types";
import type { Vector3 } from "three";

export class ProximityInteraction implements InteractionProvider {
  findNearest(position: Vector3, targets: InteractionTarget[]): InteractionTarget | null {
    let nearest: InteractionTarget | null = null;
    let nearestDistance = Number.POSITIVE_INFINITY;
    for (const target of targets) {
      if (!target.enabled) continue;
      const distance = target.object.position.distanceTo(position);
      if (distance <= target.range && distance < nearestDistance) {
        nearest = target;
        nearestDistance = distance;
      }
    }
    return nearest;
  }
}
