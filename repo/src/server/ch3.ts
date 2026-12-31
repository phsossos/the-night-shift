/**
 * Chapter 3 co-op relay. The room keeps only shared story progress; one elected client (the entity
 * owner) simulates the companions and creatures, so there is never a second An or Linh.
 */
import { ZONES3, type Premise, type Zone3 } from "@/chapter3/story";

export type CompanionOrder = "follow" | "wait" | "hidden";
export interface Ch3Shared {
  premise: Premise | null;
  zone: Zone3;
  flags: Record<string, boolean>;
  inv: string[];
  evidence: string[];
  companions: { an: CompanionOrder; linh: CompanionOrder };
}
export const emptyCh3Shared = (): Ch3Shared => ({
  premise: null, zone: "town", flags: {}, inv: [], evidence: [],
  companions: { an: "hidden", linh: "hidden" },
});

const KEY = /^[a-zA-Z0-9_]{1,48}$/;
const safeKey = (k: unknown): k is string => typeof k === "string" && KEY.test(k) && !["__proto__", "prototype", "constructor"].includes(k);
export const isZone3 = (z: unknown): z is Zone3 => (ZONES3 as string[]).includes(z as string);
const num = (n: unknown, min: number, max: number) => (typeof n === "number" && Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : null);

export function mergeCh3Shared(target: Ch3Shared, raw: unknown): boolean {
  const m = raw as { flags?: Record<string, unknown>; inv?: unknown; evidence?: unknown; companions?: Record<string, unknown> } | null;
  if (!m || typeof m !== "object") return false;
  let changed = false;
  for (const [k, v] of Object.entries(m.flags ?? {}).slice(0, 128))
    // the epilogue is personal to each player
    if (v === true && safeKey(k) && !/^(m_|home_done)/.test(k) && !target.flags[k] && Object.keys(target.flags).length < 256) {
      target.flags[k] = true;
      changed = true;
    }
  for (const who of ["an", "linh"] as const) {
    const command = m.companions?.[who];
    if (who === "linh" && !target.flags.linh_freed && command !== "hidden") continue;
    if (target.flags.escaped && command !== "hidden") continue;
    if ((command === "follow" || command === "wait" || command === "hidden") && target.companions[who] !== command) {
      target.companions[who] = command;
      changed = true;
    }
  }
  for (const field of ["inv", "evidence"] as const) {
    const list = m[field];
    if (!Array.isArray(list)) continue;
    for (const item of list.slice(0, 64))
      if (safeKey(item) && !target[field].includes(item) && target[field].length < 64) {
        target[field].push(item);
        changed = true;
      }
  }
  return changed;
}

export interface Ch3Room {
  onMessage(type: string, handler: (client: { sessionId: string; send(type: string, payload: unknown): void }, raw: unknown) => void): void;
  has(sessionId: string): boolean;
  owner(): string;
  toOwner(type: string, payload: unknown): void;
  to(sessionId: string, type: string, payload: unknown): void;
  broadcast(type: string, payload: unknown): void;
}

export function registerCh3(room: Ch3Room, shared: Ch3Shared) {
  const companionRate = new Map<string, number>();
  room.onMessage("ch3:companion", (client, raw) => {
    if (!room.has(client.sessionId) || !raw || typeof raw !== "object") return;
    const m = raw as { who?: unknown; command?: unknown };
    if ((m.who !== "an" && m.who !== "linh") || (m.command !== "follow" && m.command !== "wait" && m.command !== "hidden")) return;
    // Linh cannot receive party orders before the reunion, and no companion may be recalled after the escape.
    if (m.who === "linh" && !shared.flags.linh_freed) return;
    if (shared.flags.escaped && m.command !== "hidden") return;
    const now = Date.now();
    const last = companionRate.get(client.sessionId) ?? 0;
    if (now - last < 450) return;
    companionRate.set(client.sessionId, now);
    shared.companions[m.who] = m.command;
    room.broadcast("ch3:companion", { who: m.who, command: m.command });
  });
  room.onMessage("ch3:request", (client, raw) => {
    if (!room.has(client.sessionId)) return;
    const premise = (raw as { premise?: unknown } | null)?.premise;
    // the first player to arrive decides which ending the team continues from
    if (!shared.premise && (premise === "normal" || premise === "simp" || premise === "true")) shared.premise = premise;
    client.send("ch3:state", shared);
  });
  room.onMessage("ch3:patch", (client, raw) => {
    if (room.has(client.sessionId) && mergeCh3Shared(shared, raw)) room.broadcast("ch3:state", shared);
  });
  room.onMessage("ch3:travel", (client, raw) => {
    const m = raw as { zone?: unknown; at?: unknown } | null;
    if (!room.has(client.sessionId) || !isZone3(m?.zone) || !safeKey(m.at)) return;
    shared.zone = m.zone;
    room.broadcast("ch3:travel", { zone: m.zone, at: m.at });
  });
  room.onMessage("ch3:world", (client, raw) => {
    const m = raw as { zone?: unknown; a?: unknown } | null;
    if (client.sessionId !== room.owner() || !isZone3(m?.zone) || !m.a || typeof m.a !== "object") return;
    const a: Record<string, number[]> = {};
    for (const [k, row] of Object.entries(m.a as Record<string, unknown>).slice(0, 12))
      if (safeKey(k) && Array.isArray(row) && row.length === 7 && row.every((n) => Number.isFinite(n))) a[k] = row as number[];
    room.broadcast("ch3:world", { zone: m.zone, a });
  });
  room.onMessage("ch3:noise", (client, raw) => {
    const m = raw as { x?: unknown; z?: unknown; radius?: unknown } | null;
    const x = num(m?.x, -500, 500), z = num(m?.z, -500, 500), radius = num(m?.radius, 0, 40);
    if (room.has(client.sessionId) && x !== null && z !== null && radius !== null) room.toOwner("ch3:noise", { x, z, radius });
  });
  room.onMessage("ch3:strike", (client, raw) => {
    const m = raw as { target?: unknown; damage?: unknown } | null;
    const damage = num(m?.damage, 0, 60);
    if (client.sessionId === room.owner() && typeof m?.target === "string" && damage !== null) room.to(m.target, "ch3:strike", { target: m.target, damage });
  });
}
