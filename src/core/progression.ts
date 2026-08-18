import type { ActionDefinition, GameState } from "../types";

export function getActionAvailability(state: GameState, action: ActionDefinition): { available: boolean; reason: string } {
  const requirement = action.requirement;
  if (!requirement) return { available: true, reason: "" };
  if (requirement.chapter && state.chapter < requirement.chapter) return { available: false, reason: action.lockedText };
  if (requirement.leads && !requirement.leads.some((lead) => state.leads.includes(lead))) return { available: false, reason: action.lockedText };
  if (requirement.actions && !requirement.actions.every((required) => state.completedActionIds.includes(required))) return { available: false, reason: action.lockedText };
  if (requirement.meter && state.meters[requirement.meter.key] < requirement.meter.minimum) return { available: false, reason: action.lockedText };
  return { available: true, reason: "" };
}
