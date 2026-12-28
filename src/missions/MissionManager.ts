import type { GameData } from "../game/GameState";
import { MISSIONS, Objective, ROUTE_A, ROUTE_B } from "./MissionDefinitions";

export interface MissionView {
  id: string;
  title: string;
  desc: string;
  groups: { label?: string; items: { text: string; done: boolean }[] }[];
}

/**
 * Mission progress is derived purely from flags, so a mission can never complete
 * twice, never skips an unmet objective, and items collected early still count.
 */
export class MissionManager {
  private last = 0;
  private lastDone = new Set<string>();
  private data: () => GameData;
  private onObjective: () => void;
  private onMission: (title: string) => void;

  constructor(data: () => GameData, onObjective: () => void, onMission: (title: string) => void) {
    this.data = data;
    this.onObjective = onObjective;
    this.onMission = onMission;
  }

  private done(o: Objective) {
    return o.flags.every((f) => this.data().flags[f]);
  }

  /** Index of the first mission with unmet objectives (MISSIONS.length = final choice). */
  index() {
    const i = MISSIONS.findIndex((m) => !m.objectives.every((o) => this.done(o)));
    return i < 0 ? MISSIONS.length : i;
  }

  reset() {
    this.last = this.index();
    this.lastDone = this.doneKeys();
  }

  private doneKeys() {
    const out = new Set<string>();
    [...MISSIONS.flatMap((m) => m.objectives), ...ROUTE_A, ...ROUTE_B].forEach((o) => {
      if (this.done(o)) out.add(o.text);
    });
    return out;
  }

  refresh() {
    const now = this.doneKeys();
    const fresh = [...now].some((k) => !this.lastDone.has(k));
    this.lastDone = now;
    const i = this.index();
    if (i > this.last) {
      this.last = i;
      this.onMission(i < MISSIONS.length ? MISSIONS[i].title : "CHOOSE YOUR FATE");
    } else if (fresh) this.onObjective();
  }

  /** Missing flags for the first incomplete objective only. The locator must never
   * jump ahead and reveal an item belonging to a later step. */
  hintCandidates(): string[] {
    const i = this.index();
    if (i < MISSIONS.length) {
      const current = MISSIONS[i].objectives.find((objective) => !this.done(objective));
      return current ? current.flags.filter((flag) => !this.data().flags[flag]) : [];
    }

    // Once the player reaches the ending choice, only guide the route they have
    // started investigating. Before that, let them discover either route unaided.
    const f = this.data().flags;
    const routeAStarted = !!(f.got_processor_warning || f.got_operating_procedure || f.got_core1 || f.got_core2 || f.got_core3 || f.got_tape2);
    const routeBStarted = !!(f.got_sewer_blueprint || f.got_pump_key || f.got_valve_handle || f.drained);
    const route = routeAStarted ? ROUTE_A : routeBStarted ? ROUTE_B : [];
    const current = route.find((objective) => !this.done(objective));
    return current ? current.flags.filter((flag) => !this.data().flags[flag]) : [];
  }

  view(): MissionView {
    const fmt = (o: Objective) => {
      const n = o.flags.filter((f) => this.data().flags[f]).length;
      return { text: o.count ? `${o.text} (${n}/${o.flags.length})` : o.text, done: this.done(o) };
    };
    const i = this.index();
    if (i >= MISSIONS.length)
      return {
        id: "final", title: "CHOOSE YOUR FATE", desc: "Restart the machine, or find another way out.",
        groups: [
          { label: "A · THE NUCLEAR PROCESSOR", items: ROUTE_A.map(fmt) },
          { label: "B · THE SEWER ESCAPE", items: ROUTE_B.map(fmt) },
        ],
      };
    const m = MISSIONS[i];
    return { id: m.id, title: m.title, desc: m.desc, groups: [{ items: m.objectives.map(fmt) }] };
  }
}
