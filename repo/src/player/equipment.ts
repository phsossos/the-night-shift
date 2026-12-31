/** The inventory is the only source of truth for what may appear in her hands. */
export type EquipState = "none" | "stowed" | "equipped";

export function equipState(owned: boolean, handsNeeded: boolean): EquipState {
  return !owned ? "none" : handsNeeded ? "stowed" : "equipped";
}
