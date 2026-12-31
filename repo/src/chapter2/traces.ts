/**
 * Environmental storytelling: marks left by the night's events, each telling one small thing.
 * Looking closer is optional and never gates progress; what she notes goes into the journal.
 */
import type { Level } from "./kit";
import type { Zone2 } from "./story";

export function addTraces(levels: Record<Zone2, Level>) {
  const look = (l: Level, id: string, x: number, y: number, z: number) => l.act(id, x, y, z, id, "inspect", 2.2);
  const { lobby, f7, f12, parking } = levels;

  // seventh floor: someone was taken from 702 towards the lift
  const door = f7.doors.door_702?.pos;
  if (door) {
    const inward = door.z > 0 ? -1 : 1;
    f7.b.decal("drag", door.x - 1.2, 0.013, door.z + inward * 0.9, 2.6, 0.8, "up", 0.25 * inward);
    f7.b.decal("drag", door.x - 3.6, 0.014, door.z + inward * 1.5, 2.8, 0.7, "up", 0.05);
    f7.b.decal("drops", door.x - 5.4, 0.015, door.z + inward * 1.5, 0.9, 0.9, "up");
    look(f7, "look_drag", door.x - 3.4, 0.35, door.z + inward * 1.5);
  }

  // twelfth floor: a shoe lost mid-stride, and bare footprints going the other way
  for (let i = 0; i < 5; i++) f12.b.decal("foot", 9 - i * 0.75, 0.013, (i % 2 ? 0.18 : -0.18) + 0.4, 0.2, 0.34, "up", Math.PI / 2);
  f12.b.box("rubber", 9.6, 0.05, 0.55, 0.26, 0.09, 0.11, 0.7);
  look(f12, "look_shoe", 9.6, 0.3, 0.55);

  // car park: something heavy was wheeled to the van
  for (let i = 0; i < 3; i++) parking.b.decal("drag", 7.4 + i * 2, 0.013, -6.2 - i * 1.5, 2.6, 0.5, "up", 0.65);
  look(parking, "look_tracks", 9.4, 0.3, -7.7);

  // lobby: the post nobody collected
  for (let i = 0; i < 9; i++) lobby.b.box("paper", 2.6 + ((i * 37) % 17) / 10, 0.006 + i * 0.001, 6.4 + ((i * 53) % 13) / 10, 0.24, 0.004, 0.16, i * 0.9);
  look(lobby, "look_mail", 3.3, 0.3, 7);
}

export const TRACE_IDS = ["look_drag", "look_shoe", "look_tracks", "look_mail"] as const;
