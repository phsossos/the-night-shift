/**
 * QA scenarios: real zones, real flags, real items. Each one only prepares save data for a test session;
 * the game's own rules then decide what happens. No ending condition is bypassed or altered.
 */
import { newGameData, type GameData, type ZoneId } from "../game/GameState";
import { MISSIONS as MISSIONS1, ROUTE_A, ROUTE_B } from "../missions/MissionDefinitions";
import { ITEMS } from "../story/Items";
import { KILLER_CLUES, OPTIONAL_EVIDENCE, REQUIRED_EVIDENCE, SECRETS, newData as newData2, type Ch2Data, type Zone2 } from "../chapter2/story";
import { SCENES } from "../chapter3/script";
import { apply, check, newData as newData3, ZONE_NAMES3, type Ch3Data, type L, type Premise, type Zone3 } from "../chapter3/story";

export type Group = "checkpoint" | "ending" | "cinematic" | "choice";
interface Base { id: string; group: Group; label: L; note?: L; /** run after loading */ action?: string }
export type Scenario = Base & (
  | { chapter: 1; data(): GameData }
  | { chapter: 2; data(): Ch2Data }
  | { chapter: 3; data(): Ch3Data; at?: string }
);

// ------------------------------------------------------------------ Chapter 1
const ch1Flags = [...new Set([...MISSIONS1.flatMap((m) => m.objectives), ...ROUTE_A, ...ROUTE_B].flatMap((o) => o.flags))];
/** flags the world sets on the way that no objective lists */
const EXTRA1: Record<number, string[]> = {
  2: ["room_103", "got_fuse_g1", "got_fuse_g2"],
  4: ["checked_light"],
  5: ["body_checked"],
  6: ["got_drive_belt", "belt_fitted", "drawer_key"],
  7: ["console_booted", "cam_seen_at"],
  8: ["code_ok"],
};
export const CH1_FLAGS = [...new Set([...ch1Flags, ...Object.values(EXTRA1).flat()])];
export const CH1_ITEMS = Object.keys(ITEMS);
export const CH1_QUESTS = MISSIONS1.map((m) => ({ id: m.id, title: m.title, flags: m.objectives.flatMap((o) => o.flags) }));

export function ch1State(missionsDone: number, zone: ZoneId, pos: [number, number], yaw: number, extra: string[] = []): GameData {
  const d = newGameData();
  const flags = [...MISSIONS1.slice(0, missionsDone).flatMap((m) => m.objectives.flatMap((o) => o.flags)),
    ...Object.entries(EXTRA1).filter(([n]) => +n <= missionsDone).flatMap(([, f]) => f), ...extra];
  for (const f of flags) {
    d.flags[f] = true;
    if (f.startsWith("got_") && ITEMS[f.slice(4)] && !d.inv.includes(f.slice(4))) d.inv.push(f.slice(4));
    if (f.startsWith("door_")) d.doors[f.slice(5)] = "open";
  }
  Object.assign(d, { zone, pos, yaw, checkpoint: "qa" });
  return d;
}

const routeFlags = (route: typeof ROUTE_A, upTo: number) => route.slice(0, upTo).flatMap((o) => o.flags);

const cp1 = (id: string, vi: string, en: string, data: () => GameData): Scenario => ({ id: "c1_" + id, chapter: 1, group: "checkpoint", label: [vi, en], data });
const ch1: Scenario[] = [
  cp1("start", "Cổng bệnh viện", "Hospital gate", () => ch1State(0, "surface", [0, 28.5], 0)),
  cp1("lobby", "Sảnh bệnh viện", "Hospital lobby", () => ch1State(0, "surface", [0, 7], 0, ["door_gate", "at_lobby"])),
  cp1("ward", "Khu bệnh nhân", "Patient ward", () => ch1State(1, "surface", [0, -6], 0)),
  cp1("west", "Hành lang tây (trước khi sập)", "West corridor (before the collapse)", () => ch1State(2, "surface", [-8, -30], Math.PI / 2)),
  cp1("fell", "Tầng ngầm sau khi rơi", "Sublevel after the fall", () => ch1State(3, "basement", [101, 3.2], 0)),
  cp1("science", "Những nhà khoa học mất tích", "The missing scientists", () => ch1State(4, "basement", [106, -6], -Math.PI / 2)),
  cp1("power", "Khôi phục điện phụ", "Restore auxiliary power", () => ch1State(5, "basement", [100, -6], -Math.PI / 2)),
  cp1("entity", "Camera và thực thể", "Cameras and the entity", () => ch1State(6, "basement", [92, -6], 0)),
  cp1("access", "Quyền vào khu nghiên cứu sâu", "Deep research access", () => ch1State(7, "basement", [122, -6], -Math.PI / 2)),
  cp1("reactor", "Phòng Bộ xử lý", "Processor hall", () => ch1State(8, "basement", [141, -6], -Math.PI / 2)),
  cp1("sewer", "Cống thoát nước (đường thoát)", "Storm drain (escape route)", () => ch1State(8, "sewer", [200, 4.5], 0, [...routeFlags(ROUTE_B, 4), "valve_mounted", "entered_sewer"])),
  { id: "c1_end_good", chapter: 1, group: "ending", label: ["Kết thúc Tốt — thoát ra", "Good ending — the way out"], action: "goodEnding", data: () => ch1State(8, "sewer", [200, 4.5], 0, [...routeFlags(ROUTE_B, 4), "valve_mounted", "entered_sewer"]) },
  { id: "c1_end_bad", chapter: 1, group: "ending", label: ["Kết thúc Xấu — Bộ xử lý", "Bad ending — the processor"], action: "badEnding", data: () => ch1State(8, "basement", [143.2, -6], -Math.PI / 2, [...routeFlags(ROUTE_A, 5), "cells_in"]) },
  ...([["opening", "Mở đầu", "Opening"], ["fall", "Sàn sập", "The collapse"], ["death", "Bị bắt", "Caught"]] as const).map(([k, vi, en]): Scenario => ({
    id: "c1_cine_" + k, chapter: 1, group: "cinematic", label: [vi, en], action: k,
    data: () => k === "death" ? ch1State(4, "basement", [106, -6], -Math.PI / 2) : k === "fall" ? ch1State(2, "surface", [-19, -30], Math.PI / 2, ["tile_lifted"]) : ch1State(0, "surface", [0, 28.5], 0),
  })),
];

// ------------------------------------------------------------------ Chapter 2
const SPAWN2 = {
  office: [0, 2.2, 0], flat: [-1.5, 0.5, 0.4], court: [0, -8.6, Math.PI], lobby: [0, 8.3, 0], f7: [-14.2, 0, -Math.PI / 2], f12: [-14.2, 0, -Math.PI / 2],
  stairs: [0, 2.4, 0], roof: [-11, -5, Math.PI], parking: [0.3, 13.2, 0], drain: [0, 2.6, 0], depths: [0, 10, 0],
} satisfies Record<Zone2, [number, number, number]>;

/** story order; reaching step n means every earlier step happened */
const STEPS2: [flags: string[], inv?: string[]][] = [
  [["paid"]],
  [["left_office", "seen_boxes", "seen_laptop", "seen_suitcase", "packed"]],
  [["read_notice"]],
  [["left_flat", "seen_court"], ["camera", "torch"]],
  [["at_lobby", "saw_map", "read_guard", "ding"]],
  [["security_open", "saw_cctv"]],
  [["at_f7", "glimpse", "slam_704", "first_contact"]],
  [["had_weapon"]],
  [["at_parking", "relay_on"]],
];
export const CH2_FLAGS = [...new Set([...STEPS2.flatMap(([f]) => f), "transmitted", "transmitted_late", "met_resident", "cam_hint", "roof_hint", "confronted", "knows_name", "chase_started",
  "braced_door_702", "ending_normal", "ending_bad", "ending_simp", "ending_true"])];
export const CH2_ITEMS = ["camera", "torch"];
export const CH2_WEAPONS = ["w_bat", "w_wrench", "w_extinguisher"];
export const CH2_EVIDENCE = [...REQUIRED_EVIDENCE, ...OPTIONAL_EVIDENCE];

export function ch2State(steps: number, zone: Zone2, o: Partial<Ch2Data> & { at?: [number, number, number] } = {}): Ch2Data {
  const d = newData2();
  for (const [flags, inv] of STEPS2.slice(0, steps)) {
    for (const f of flags) d.flags[f] = true;
    d.inv.push(...(inv ?? []));
  }
  if (d.flags.security_open) d.doors.security_door = "closed";
  const { at, ...rest } = o;
  const [x, z, yaw] = at ?? SPAWN2[zone];
  return { ...d, zone, pos: [x, z], yaw, elapsed: steps > 3 ? 300 : 0, checkpoint: "qa", ...rest, flags: { ...d.flags, ...rest.flags } };
}

const allEvidence = () => [...REQUIRED_EVIDENCE];
const sent = { relay_on: true, transmitted: true, at_parking: true };
/** standing at the main gate, facing it */
const GATE: [number, number, number] = [0, 29.6, Math.PI];
const normalData = () => ch2State(9, "court", { at: GATE, evidence: allEvidence(), flags: sent, elapsed: 600 });
const badData = () => ch2State(5, "court", { at: GATE, elapsed: 600 });
const simpData = () => ch2State(8, "roof", { at: [0, 5, 0], clues: [...KILLER_CLUES], strikes: 0 });
const trueData = () => ch2State(9, "parking", { at: [-17, -10, Math.PI / 2], secrets: [...SECRETS] });

const cp2 = (id: string, vi: string, en: string, data: () => Ch2Data): Scenario => ({ id: "c2_" + id, chapter: 2, group: "checkpoint", label: [vi, en], data });
const end2 = (id: string, vi: string, en: string, action: string, data: () => Ch2Data, note?: L): Scenario => ({ id: "c2_" + id, chapter: 2, group: "ending", label: [vi, en], action, data, note });
const cine2 = (action: string, vi: string, en: string, data: () => Ch2Data): Scenario => ({ id: "c2_cine_" + action, chapter: 2, group: "cinematic", label: [vi, en], action, data });

const ch2: Scenario[] = [
  cp2("office", "Văn phòng — ký hợp đồng", "Office — the contract", () => ch2State(0, "office")),
  cp2("flat", "Căn hộ — thu dọn", "Flat — packing", () => ch2State(1, "flat")),
  cp2("gear", "Căn hộ — lấy máy ảnh và đèn pin", "Flat — take camera and torch", () => ch2State(3, "flat")),
  cp2("court", "Sân chung cư", "Courtyard", () => ch2State(4, "court")),
  cp2("lobby", "Sảnh — tìm manh mối", "Lobby — first leads", () => ch2State(4, "lobby")),
  cp2("security", "Phòng an ninh — CCTV", "Security office — CCTV", () => ch2State(5, "lobby", { at: [17.5, -5, -Math.PI / 2] })),
  cp2("f7", "Tầng 7", "Seventh floor", () => ch2State(6, "f7")),
  cp2("f12", "Tầng 12", "Twelfth floor", () => ch2State(7, "f12")),
  cp2("stairs", "Cầu thang bộ", "Stairwell", () => ch2State(7, "stairs")),
  cp2("parking", "Hầm xe B1", "Car park B1", () => ch2State(8, "parking")),
  cp2("send", "Đủ ảnh — chờ gửi bằng chứng", "All photos — ready to transmit", () => ch2State(9, "lobby", { at: [17.5, -8, 0], evidence: allEvidence() })),
  cp2("roof", "Sân thượng", "Rooftop", () => ch2State(7, "roof")),
  cp2("depths", "Vực sâu — kho ngập nước", "The depths — flooded archive", () => ch2State(9, "depths", { secrets: [...SECRETS], flags: { chase_started: true } })),

  end2("end_normal", "Normal Ending — tại cổng", "Normal Ending — at the gate", "gate", normalData, ["Đủ 5 ảnh, đã gửi, còn hạn. Chọn “Bước ra”.", "All 5 photos sent in time. Choose “Walk out”."]),
  end2("end_bad", "Bad Ending — tại cổng", "Bad Ending — at the gate", "gate", badData, ["Chưa gửi bằng chứng. Chọn “Bước ra”.", "Nothing transmitted. Choose “Walk out”."]),
  end2("end_simp", "SIMP Ending — sân thượng", "SIMP Ending — rooftop", "", simpData, ["Đối chất tự bắt đầu. Chọn băng cassette, rồi đề nghị cùng tìm sự thật.", "The confrontation starts by itself. Play the cassette, then offer to work together."]),
  end2("end_true", "True Ending — cửa sập cống", "True Ending — the drain hatch", "hatch", trueData, ["Đủ 3 bí mật. Đi xuống, chạy thoát, rồi mở tủ hồ sơ.", "All 3 secrets. Go down, survive the chase, open the cabinet."]),
  end2("end_true_file", "True Ending — bỏ qua đoạn rượt đuổi", "True Ending — skip the chase", "deepFile", () => ch2State(9, "depths", { at: [10, -8.5, 0], secrets: [...SECRETS], flags: { chase_started: true } })),

  cine2("office", "Văn phòng Halcyon", "Halcyon office", () => ch2State(0, "office")),
  cine2("payment", "Xác nhận thanh toán", "Payment confirmation", () => ch2State(0, "office")),
  cine2("homecoming", "Trở về căn hộ", "Coming home", () => ch2State(1, "flat")),
  cine2("notice", "Thông báo khẩn", "Emergency notice", () => ch2State(3, "flat")),
  cine2("resident", "Cư dân ở sảnh", "The residents", () => ch2State(4, "lobby", { at: [-4.4, -1.4, 0] })),
  cine2("confront", "Đối chất trên sân thượng", "Rooftop confrontation", simpData),
  cine2("confrontTape", "Cuộn băng của Linh", "Linh's cassette", simpData),
  cine2("collapse", "Sàn sụp dưới cống", "The walkway collapses", () => ch2State(9, "drain", { secrets: [...SECRETS] })),
  cine2("wake", "Tỉnh dậy dưới vực", "Waking in the depths", () => ch2State(9, "depths", { secrets: [...SECRETS] })),
  cine2("end_normal", "Cảnh kết Normal", "Normal ending scene", normalData),
  cine2("end_bad", "Cảnh kết Bad", "Bad ending scene", badData),
  cine2("end_simp", "Cảnh kết SIMP", "SIMP ending scene", simpData),
  cine2("end_true", "Cảnh kết True", "True ending scene", () => ch2State(9, "depths", { at: [10, -8.5, 0], secrets: [...SECRETS] })),

  ...([["0:tape", "Lựa chọn 1: Bật băng của Linh", "Choice 1: Play the cassette"], ["0:strike", "Lựa chọn 1: Vung đánh", "Choice 1: Swing at him"], ["0:flee", "Lựa chọn 1: Bỏ chạy", "Choice 1: Run"], ["1:cooperate", "Lựa chọn 2: Hợp tác", "Choice 2: Work together"], ["1:flee", "Lựa chọn 2: Gọi cảnh sát", "Choice 2: Police"]] as const).map(
    ([c, vi, en]): Scenario => ({ id: "c2_choice_" + c, chapter: 2, group: "choice", label: [vi, en], action: "choice:" + c, data: simpData })),
];

// ------------------------------------------------------------------ Chapter 3
/** the critical path, in order: [interaction, zone it happens in, spawn there] */
export const WALKTHROUGH: [string, Zone3, string][] = [
  ["t_radio", "town", "start"], ["r_note", "residential", "start"], ["r_diary", "residential", "start"], ["r_toolbox", "residential", "start"],
  ["g_fuel", "gas", "start"], ["g_gen", "gas", "start"], ["t_keypad", "town", "start"], ["s_register", "school", "start"], ["s_card", "school", "start"],
  ["t_to_water", "town", "start"], ["w_log", "water", "start"], ["w_valves", "water", "start"], ["w_hatch", "water", "start"],
  ["v_handle_a", "service", "from_water"], ["v_handle_b", "service", "from_water"], ["v_panel", "service", "from_water"], ["v_lift", "service", "from_water"],
  ["a_origin", "laba", "from_service"], ["a_tape", "laba", "from_service"], ["a_drawer", "laba", "from_service"], ["a_to_labb", "laba", "from_service"],
  ["b_file10", "labb", "from_laba"], ["b_to_iso", "labb", "from_laba"], ["i_lock", "isolation", "from_labb"], ["i_tape", "isolation", "from_labb"], ["i_to_flood", "isolation", "from_labb"],
  ["f_pump_a", "flooded", "from_iso"], ["f_linh", "flooded", "from_iso"], ["f_pump_b", "flooded", "from_iso"], ["f_to_core", "flooded", "from_iso"],
  ["c_log", "core", "from_flood"], ["c_line_a", "core", "from_flood"], ["c_line_b", "core", "from_flood"], ["c_lever", "core", "from_flood"], ["c_to_escape", "core", "from_flood"],
  ["x_lever_1", "escape", "from_core"], ["x_lever_2", "escape", "from_core"], ["x_door", "escape", "from_core"],
  ["m_breakfast", "mansion", "start"], ["m_eat", "mansion", "start"], ["m_plants", "mansion", "start"], ["m_memorial", "mansion", "start"], ["m_final", "mansion", "start"],
];

/** replay the real interaction rules up to (not including) `stop` */
export function ch3State(premise: Premise, zone: Zone3, stop?: string): Ch3Data {
  const d = newData3(premise);
  const seen = new Set<string>(["opening_" + premise]);
  const first = stop ? WALKTHROUGH.findIndex((s) => s[0] === stop) : WALKTHROUGH.findIndex((s) => s[1] === zone);
  for (const [id] of WALKTHROUGH.slice(0, Math.max(0, first))) {
    const r = check(d, id);
    if (!r.ok) throw new Error(`QA walkthrough is out of date: ${id} is not usable`);
    apply(d, id);
    if (r.use.scene) seen.add(r.use.scene);
    if (r.use.to) seen.add("enter_" + r.use.to.zone);
  }
  d.zone = zone;
  d.seen = [...seen].filter((s) => SCENES[s]);
  d.w = true;
  return d;
}

export const CH3_FLAGS = (() => {
  const d = ch3State("normal", "mansion", "m_final");
  apply(d, "m_final");
  return Object.keys(d.flags).concat("ended");
})();
export const CH3_ITEMS = ["fuse", "fuel", "water_card", "handle_a", "handle_b", "archive_key"];

const spawnOf = (zone: Zone3) => WALKTHROUGH.find((s) => s[1] === zone)?.[2] ?? "start";
const ZONE_ORDER = [...new Set(WALKTHROUGH.map((s) => s[1]))];
/** which zone each scene is staged in */
export const SCENE_ZONE: Record<string, Zone3> = {
  opening_normal: "town", opening_simp: "town", opening_true: "town", radio: "town", phone: "residential", card: "school",
  drained: "water", deep_power: "service", enter_laba: "laba", file10: "labb", reunion: "isolation", enter_flooded: "flooded", linh_path: "flooded",
  lastshift: "core", warden_wakes: "core", sacrifice: "escape", home_arrive: "mansion", breakfast: "mansion", eat: "mansion", garden: "mansion",
  tv: "mansion", book: "mansion", insomnia: "mansion", boxes: "mansion", memorial: "mansion", finale: "mansion", bad_room: "room",
};

export function ch3Scene(id: string, premise: Premise = "normal"): Scenario {
  const zone = SCENE_ZONE[id] ?? "town";
  const p: Premise = id.startsWith("opening_") ? (id.slice(8) as Premise) : premise;
  return {
    id: "c3_cine_" + id, chapter: 3, group: "cinematic", label: [id, id], action: "scene:" + id, at: zone === "room" ? "start" : spawnOf(zone),
    data: () => {
      const d = zone === "room" ? { ...newData3(p), zone } : ch3State(p, zone);
      // the target scene must count as unseen; the zone's other automatic scenes as already seen
      d.seen = [...new Set([...d.seen, "opening_" + p, "enter_laba", "enter_flooded", "home_arrive"])].filter((s) => s !== id);
      return d;
    },
  };
}

const ch3: Scenario[] = [
  ...ZONE_ORDER.map((zone): Scenario => ({
    id: "c3_" + zone, chapter: 3, group: "checkpoint", label: ZONE_NAMES3[zone], at: spawnOf(zone), data: () => ch3State("normal", zone),
  })),
  ...(["normal", "simp", "true"] as const).map((p): Scenario => ({
    id: "c3_open_" + p, chapter: 3, group: "ending", label: [`Mở đầu Chương 3 sau ${p.toUpperCase()} ending`, `Chapter 3 opening after the ${p.toUpperCase()} ending`], at: "start",
    data: () => ({ ...newData3(p), seen: [] }),
  })),
  { id: "c3_badroom", chapter: 3, group: "ending", label: ["Căn phòng sau Bad Ending", "The room after the Bad Ending"], at: "start", data: () => ({ ...newData3(), zone: "room" }) },
  { id: "c3_choice_voice", chapter: 3, group: "choice", label: ["Khóa giọng nói Buồng 10", "Voice lock, Cell 10"], at: "from_labb", action: "use:i_lock", data: () => ch3State("normal", "isolation", "i_lock") },
  { id: "c3_choice_valves", chapter: 3, group: "choice", label: ["Trình tự van xả", "Valve sequence"], at: "start", action: "use:w_valves", data: () => ch3State("normal", "water", "w_valves") },
  { id: "c3_end_sacrifice", chapter: 3, group: "ending", label: ["Cao trào: cửa chống nổ (An ở lại)", "Climax: the blast door"], at: "from_core", action: "use:x_door", data: () => ch3State("normal", "escape", "x_door") },
  { id: "c3_end_home", chapter: 3, group: "ending", label: ["Epilogue: một tháng sau", "Epilogue: one month later"], at: "start", data: () => ({ ...ch3State("normal", "mansion"), seen: ["opening_normal"] }) },
  { id: "c3_end_final", chapter: 3, group: "ending", label: ["Ending cuối: ban công cùng Linh", "Final ending: the balcony"], at: "start", action: "use:m_final", data: () => ch3State("normal", "mansion", "m_final") },
  ...Object.keys(SCENES).map((id) => ch3Scene(id)),
];

export const SCENARIOS: Scenario[] = [...ch1, ...ch2, ...ch3];
