/**
 * Chapter 3 story graph: zones, objectives, every interaction and puzzle, unlock rules and save sanitising.
 * Pure data and functions (no DOM, no three.js) so the whole chapter can be walked in a unit test.
 */
export type Zone3 =
  | "town" | "residential" | "gas" | "school" | "water" | "service" | "laba" | "labb"
  | "isolation" | "flooded" | "core" | "escape" | "mansion" | "room";
export const ZONES3: Zone3[] = ["town", "residential", "gas", "school", "water", "service", "laba", "labb", "isolation", "flooded", "core", "escape", "mansion", "room"];

/** Chapter 2 ending used as the premise. The bad ending never unlocks Chapter 3. */
export type Premise = "normal" | "simp" | "true";
export const PREMISES: Premise[] = ["normal", "simp", "true"];
export const premisesFor = (ch2Endings: readonly string[]): Premise[] => PREMISES.filter((p) => ch2Endings.includes(p));
export const badOnly = (ch2Endings: readonly string[]) => ch2Endings.includes("bad") && premisesFor(ch2Endings).length === 0;

export type L = [vi: string, en: string];
export const ZONE_NAMES3: Record<Zone3, L> = {
  town: ["Hollow Creek — Quảng trường", "Hollow Creek — Town Square"],
  residential: ["Khu dân cư Phố Liễu", "Willow Row"],
  gas: ["Trạm xăng Đèo Đông", "East Pass Gas Station"],
  school: ["Trường Tiểu học Hollow Creek", "Hollow Creek Elementary"],
  water: ["Trạm xử lý nước", "Water Treatment Plant"],
  service: ["Hầm kỹ thuật", "Underground Service"],
  laba: ["Cơ sở Hai — Khu A", "Site Two — Wing A"],
  labb: ["Cơ sở Hai — Kho lưu trữ B", "Site Two — Archive Wing B"],
  isolation: ["Khu cách ly", "Isolation Ward"],
  flooded: ["Khu ngập nước", "Flooded Sector"],
  core: ["Lõi Ru Ngủ", "The Lullaby Core"],
  escape: ["Đường thoát hiểm", "Escape Route"],
  mansion: ["Một tháng sau — Ngôi nhà bên đồi", "One month later — The house on the hill"],
  room: ["Căn phòng của bạn", "Your room"],
};

export interface Ch3Data {
  v: 1;
  premise: Premise;
  zone: Zone3;
  pos: [number, number];
  yaw: number;
  flags: Record<string, boolean>;
  inv: string[];
  docs: string[];
  /** ids of cinematics already watched */
  seen: string[];
  deaths: number;
  elapsed: number;
}

export const newData = (premise: Premise = "normal"): Ch3Data => ({
  v: 1, premise, zone: "town", pos: [0, 22], yaw: 0, flags: {}, inv: [], docs: [], seen: [], deaths: 0, elapsed: 0,
});

export function sanitize(raw: unknown): Ch3Data | null {
  const d = raw as Partial<Ch3Data> | null;
  if (!d || typeof d !== "object" || d.v !== 1) return null;
  if (!ZONES3.includes(d.zone as Zone3) || !PREMISES.includes(d.premise as Premise)) return null;
  if (!Array.isArray(d.pos) || d.pos.length !== 2 || !d.pos.every((n) => Number.isFinite(n))) return null;
  const list = (a: unknown) => (Array.isArray(a) ? a.filter((x): x is string => typeof x === "string").slice(0, 128) : []);
  const num = (n: unknown) => (typeof n === "number" && Number.isFinite(n) ? n : 0);
  const flags: Record<string, boolean> = {};
  if (d.flags && typeof d.flags === "object") for (const [k, v] of Object.entries(d.flags)) if (v === true) flags[k] = true;
  return {
    v: 1, premise: d.premise as Premise, zone: d.zone as Zone3, pos: [d.pos[0], d.pos[1]], yaw: num(d.yaw),
    flags, inv: list(d.inv), docs: list(d.docs), seen: list(d.seen), deaths: num(d.deaths), elapsed: num(d.elapsed),
  };
}

export interface Act { n: number; title: L }
export interface Objective { id: string; act: number; zone: Zone3; text: L; done: string; hints: L[] }

export const ACTS: Act[] = [
  { n: 1, title: ["HỒI I — HOLLOW CREEK", "ACT I — HOLLOW CREEK"] },
  { n: 2, title: ["HỒI II — ĐI XUỐNG", "ACT II — THE DESCENT"] },
  { n: 3, title: ["HỒI III — CÁC ĐỐI TƯỢNG", "ACT III — THE SUBJECTS"] },
  { n: 4, title: ["HỒI IV — ĐOÀN TỤ", "ACT IV — THE REUNION"] },
  { n: 5, title: ["HỒI V — LÕI", "ACT V — THE CORE"] },
  { n: 6, title: ["HỒI VI — HY SINH CUỐI CÙNG", "ACT VI — THE LAST SACRIFICE"] },
  { n: 7, title: ["VĨ THANH — MỘT THÁNG SAU", "EPILOGUE — ONE MONTH LATER"] },
];

const o = (id: string, act: number, zone: Zone3, vi: string, en: string, done: string, ...hints: L[]): Objective => ({ id, act, zone, text: [vi, en], done, hints });

export const OBJECTIVES: Objective[] = [
  o("radio", 1, "town", "Kiểm tra chiếc radio đang phát ở quảng trường", "Check the radio playing in the square", "radio",
    ["Tiếng phát ra từ chiếc bàn gần đài phun nước.", "It comes from the table by the fountain."]),
  o("fuse", 1, "residential", "Tìm cầu chì cho máy phát ở khu Phố Liễu", "Find the generator fuse on Willow Row", "got_fuse",
    ["Gara của người thợ điện nằm cuối phố.", "The electrician's garage is at the end of the row."],
    ["Đọc tờ giấy trên cửa tủ lạnh trong nhà số 4, rồi mở hộp đồ nghề trong gara.", "Read the note in house 4, then open the toolbox in the garage."]),
  o("gen", 1, "gas", "Khởi động máy phát ở trạm xăng", "Start the generator at the gas station", "power_town",
    ["Máy phát ở sau cửa hàng. Cần cầu chì và xăng.", "The generator is behind the shop. It needs a fuse and fuel."],
    ["Can xăng nằm cạnh trụ bơm số 2.", "The fuel can is beside pump 2."]),
  o("card", 1, "school", "Vào trường và tìm thẻ của trạm nước", "Get into the school and find the water plant card", "got_card",
    ["Mã cổng trường được viết trong nhật ký của cô giáo ở Phố Liễu: ngày khai giảng.", "The school gate code is in the teacher's diary on Willow Row: the first day of school."],
    ["Mã là 0509. Thẻ nằm trong phòng hiệu trưởng. Đi KHOM khi có thứ gì đó đang nghe.", "The code is 0509. The card is in the principal's office. CROUCH when something is listening."]),
  o("valves", 2, "water", "Mở van đúng trình tự để hạ mực nước và lộ cửa xuống", "Open the valves in the right order to drain the hatch", "hatch_open",
    ["Sổ trực trên bàn điều khiển ghi trình tự xả.", "The duty log on the control desk records the drain order."],
    ["Trình tự: LỌC → LẮNG → BƠM → XẢ.", "Order: FILTER → SETTLE → PUMP → DRAIN."]),
  o("breakers", 2, "service", "Gắn hai cần cầu dao và khôi phục điện hầm", "Fit both breaker handles and restore the tunnel power", "power_deep",
    ["Một cần ở xưởng bên trái, một cần ở kho bên phải.", "One handle is in the left workshop, one in the right store."],
    ["Thứ đó bò trên ống. Đứng yên và tắt đèn khi nó ở ngay trên đầu.", "It crawls on the pipes. Hold still with your light off when it is overhead."]),
  o("lullaby", 3, "laba", "Tìm hiểu Giao thức Ru Ngủ và lấy thẻ kho lưu trữ", "Learn what Protocol Lullaby was and take the archive card", "got_archive",
    ["Phòng giám đốc nghiên cứu nằm cuối hành lang.", "The research director's office is at the end of the corridor."],
    ["Nghe cuộn băng trong phòng quan sát, rồi mở ngăn kéo của giám đốc.", "Play the tape in the observation room, then open the director's drawer."]),
  o("file10", 3, "labb", "Tìm hồ sơ Đối tượng 10", "Find the file of Subject 10", "file10",
    ["Tủ hồ sơ có dấu vòng tròn đứt. Dãy trong cùng.", "Look for the broken-circle cabinet in the last row."]),
  o("voice", 4, "isolation", "Mở khóa giọng nói của buồng 10", "Open the voice lock of cell 10", "linh_freed",
    ["Kẻ bắt chước lặp lại mọi thứ — trừ điều chỉ Linh mới nói.", "The mimic repeats everything — except what only Linh would say."],
    ["Câu trong cuộn băng cũ: “Không cần gào lên mới là dũng cảm.”", "The line from the old tape: “You don't have to shout to be brave.”"]),
  o("drain", 5, "flooded", "Đưa cả ba qua khu ngập nước", "Get all three of you across the flooded sector", "pumps_on",
    ["Hai bơm thoát nước: một ở lối đi trái, một ở lối đi phải. Đừng lội khi nước động.", "Two drain pumps, one on each side walkway. Do not wade while the water moves."],
    ["Nhờ Linh: con bé nhớ lối đi của nhân viên phía sau tấm lưới.", "Ask Linh: she remembers the staff passage behind the mesh."]),
  o("core", 5, "core", "Đọc nhật ký ca trực cuối và tắt Lõi Ru Ngủ", "Read the last shift log and shut down the Lullaby Core", "core_off",
    ["Nhật ký của người gác đêm nằm ở bàn trực.", "The night warden's log is on the duty desk."],
    ["Đọc nhật ký, khóa hai đường dưỡng chất, rồi kéo cần chính.", "Read the log, close both nutrient lines, then pull the master lever."]),
  o("escape", 6, "escape", "CHẠY. Đóng cửa chắn sau lưng và đến cửa thoát", "RUN. Drop the shutters behind you and reach the blast door", "escaped",
    ["Kéo cần đỏ sau khi cả ba đã đi qua.", "Pull each red lever once all three are through."]),
  o("home", 7, "mansion", "Sống một buổi sáng bình thường cùng Linh", "Live an ordinary morning with Linh", "home_done",
    ["Bữa sáng ở bếp, tưới cây ngoài vườn, góc tưởng niệm, rồi phòng khách.", "Breakfast, the garden, the memorial, then the living room."]),
];

export type PuzzleKind = "sequence" | "choice" | "code";
export interface Use {
  label: L;
  /** every one of these flags must be set, otherwise `locked` is said */
  needs?: string[];
  locked?: L;
  sets?: string[];
  gives?: string;
  takes?: string;
  doc?: string;
  say?: L;
  sfx?: "pickup" | "power" | "metal" | "click" | "tape" | "splash" | "alarm";
  scene?: string;
  noise?: number;
  puzzle?: { kind: PuzzleKind; key: string };
  /** move to another zone */
  to?: { zone: Zone3; at: string };
  /** can be used again (documents, doors) */
  repeat?: boolean;
}

const door = (zone: Zone3, at: string, vi: string, en: string, needs?: string[], locked?: L): Use =>
  ({ label: [vi, en], to: { zone, at }, needs, locked, repeat: true });
const doc = (key: string, vi: string, en: string, sets?: string[]): Use => ({ label: [vi, en], doc: key, sets, repeat: true, sfx: "click" });

export const USES: Record<string, Use> = {
  // ---------------- town hub
  t_radio: { label: ["Nghe radio", "Listen to the radio"], sets: ["radio"], doc: "radio", sfx: "tape", repeat: true, scene: "radio" },
  t_notice: doc("notice", "Đọc thông báo sơ tán", "Read the evacuation notice"),
  t_to_res: door("residential", "from_town", "Đến Phố Liễu", "To Willow Row", ["radio"], ["Nghe radio trước đã — nó đang gọi tên ai đó.", "The radio first — it is calling someone's name."]),
  t_to_gas: door("gas", "from_town", "Đến trạm xăng", "To the gas station", ["radio"], ["Nghe radio trước đã.", "The radio first."]),
  t_to_school: door("school", "from_town", "Vào trường tiểu học", "Enter the school", ["power_town", "gate_school"], ["Cổng trường khóa điện. Cần điện thị trấn và mã cổng.", "The gate is electric. It needs town power and the code."]),
  t_keypad: { label: ["Bàn phím cổng trường", "School gate keypad"], needs: ["power_town"], locked: ["Bàn phím tối om. Không có điện.", "The keypad is dark. No power."], puzzle: { kind: "code", key: "school" }, sets: ["gate_school"] },
  t_to_water: door("water", "from_town", "Vào trạm xử lý nước", "Enter the water plant", ["got_card", "power_town"], ["Cửa cần thẻ nhân viên và điện.", "The door needs a staff card and power."]),
  // ---------------- residential
  r_back: door("town", "from_res", "Về quảng trường", "Back to the square"),
  r_note: doc("fridge", "Đọc giấy trên tủ lạnh", "Read the note on the fridge", ["read_fridge"]),
  r_diary: doc("diary", "Đọc nhật ký cô giáo", "Read the teacher's diary", ["read_diary"]),
  r_toolbox: { label: ["Mở hộp đồ nghề", "Open the toolbox"], gives: "fuse", sets: ["got_fuse"], sfx: "pickup", say: ["Cầu chì 60A. Vẫn còn trong bọc.", "A 60A fuse, still wrapped."] },
  r_phone: { label: ["Nhấc điện thoại", "Answer the phone"], scene: "phone", sets: ["phone"], sfx: "click" },
  // ---------------- gas station
  g_back: door("town", "from_gas", "Về quảng trường", "Back to the square"),
  g_fuel: { label: ["Lấy can xăng", "Take the fuel can"], gives: "fuel", sets: ["got_fuel"], sfx: "pickup" },
  g_gen: { label: ["Khởi động máy phát", "Start the generator"], needs: ["got_fuse", "got_fuel"], locked: ["Thiếu cầu chì hoặc xăng.", "It needs a fuse and fuel."], sets: ["power_town"], takes: "fuse", sfx: "power", noise: 25, say: ["Đèn đường sáng lại. Cả những thứ khác cũng thức.", "The street lamps come back. So do other things."] },
  g_receipt: doc("receipt", "Đọc sổ bán hàng", "Read the till book"),
  // ---------------- school
  s_back: door("town", "from_school", "Ra khỏi trường", "Leave the school"),
  s_register: doc("register", "Đọc danh sách sơ tán", "Read the evacuation register", ["read_register"]),
  s_drawing: doc("drawing", "Xem bức tranh trên bảng", "Look at the drawing on the board"),
  s_piano: { label: ["Chạm phím đàn", "Press a piano key"], sfx: "metal", noise: 30, repeat: true, say: ["Tiếng đàn vang khắp hành lang. Có thể dùng để dụ nó.", "The note rings down the corridor. It could be used as a lure."] },
  s_card: { label: ["Lấy thẻ trạm nước", "Take the water plant card"], gives: "water_card", sets: ["got_card"], sfx: "pickup", scene: "card" },
  // ---------------- water plant
  w_back: door("town", "from_water", "Về quảng trường", "Back to the square"),
  w_log: doc("duty", "Đọc sổ trực", "Read the duty log", ["read_duty"]),
  w_valves: { label: ["Bảng van xả", "Drain valve board"], puzzle: { kind: "sequence", key: "valves" }, sets: ["hatch_open"], scene: "drained", sfx: "splash" },
  w_hatch: door("service", "from_water", "Trèo xuống cửa sập", "Climb down the hatch", ["hatch_open"], ["Cửa sập nằm dưới hai mét nước.", "The hatch is under two metres of water."]),
  // ---------------- service tunnels
  v_back: door("water", "from_service", "Leo lên trạm nước", "Climb back up"),
  v_handle_a: { label: ["Lấy cần cầu dao (xưởng)", "Take the breaker handle (workshop)"], gives: "handle_a", sets: ["handle_a"], sfx: "pickup" },
  v_handle_b: { label: ["Lấy cần cầu dao (kho)", "Take the breaker handle (store)"], gives: "handle_b", sets: ["handle_b"], sfx: "pickup" },
  v_panel: { label: ["Gắn cần và đóng cầu dao", "Fit the handles and close the breakers"], needs: ["handle_a", "handle_b"], locked: ["Thiếu cần cầu dao. Cần đủ hai.", "Both handles are needed."], sets: ["power_deep"], sfx: "power", scene: "deep_power", noise: 30 },
  v_note: doc("tunnel", "Đọc chữ viết trên tường", "Read the writing on the wall"),
  v_lift: door("laba", "from_service", "Thang máy xuống Cơ sở Hai", "Lift down to Site Two", ["power_deep"], ["Thang máy không có điện.", "The lift has no power."]),
  // ---------------- wing A
  a_back: door("service", "from_laba", "Thang máy đi lên", "Lift up"),
  a_origin: doc("origin", "Đọc báo cáo phát hiện tín hiệu", "Read the signal discovery report", ["read_origin"]),
  a_tape: { label: ["Bật băng ghi âm quan sát", "Play the observation tape"], doc: "tape_lam", sets: ["heard_lam"], sfx: "tape", repeat: true },
  a_drawer: { label: ["Mở ngăn kéo giám đốc", "Open the director's drawer"], needs: ["heard_lam"], locked: ["Khóa mã. Giọng trong cuộn băng quan sát có nhắc đến nó.", "Locked. The observation tape mentions it."], gives: "archive_card", sets: ["got_archive"], sfx: "pickup", doc: "memo" },
  a_to_labb: door("labb", "from_laba", "Vào kho lưu trữ", "Enter the archive", ["got_archive"], ["Cửa cần thẻ kho lưu trữ.", "The door needs the archive card."]),
  // ---------------- archive
  b_back: door("laba", "from_labb", "Quay lại Khu A", "Back to Wing A"),
  b_file10: { label: ["Mở tủ Đối tượng 09–10", "Open cabinet 09–10"], doc: "file10", sets: ["file10"], scene: "file10", repeat: true, sfx: "metal" },
  b_hale: doc("contract", "Đọc hợp đồng Meridian", "Read the Meridian contract"),
  b_to_iso: door("isolation", "from_labb", "Đến khu cách ly", "To the isolation ward", ["file10"], ["Chưa biết Linh ở đâu. Tìm hồ sơ trước.", "You do not know where Linh is yet. Find the file."]),
  // ---------------- isolation
  i_back: door("labb", "from_iso", "Quay lại kho lưu trữ", "Back to the archive", ["linh_freed"], ["Cửa đã khóa sau lưng.", "The door locked behind you."]),
  i_tape: doc("cassette", "Nghe lại băng của Linh", "Replay Linh's cassette", ["heard_cassette"]),
  i_lock: { label: ["Khóa giọng nói — Buồng 10", "Voice lock — Cell 10"], puzzle: { kind: "choice", key: "voice" }, sets: ["linh_freed"], scene: "reunion" },
  i_to_flood: door("flooded", "from_iso", "Đi xuống khu ngập", "Down to the flooded sector", ["linh_freed"], ["Không rời đi khi chưa có con bé.", "Not without her."]),
  // ---------------- flooded
  f_pump_a: { label: ["Bật bơm thoát trái", "Start the left pump"], sets: ["pump_a"], sfx: "power", noise: 14 },
  f_pump_b: { label: ["Bật bơm thoát phải", "Start the right pump"], needs: ["linh_path"], locked: ["Lối bên phải bị lưới thép chắn. Có lẽ Linh biết đường.", "Mesh blocks the right walkway. Linh may know a way."], sets: ["pump_b"], sfx: "power", noise: 14 },
  f_linh: { label: ["Hỏi Linh về tấm lưới", "Ask Linh about the mesh"], sets: ["linh_path"], scene: "linh_path" },
  f_to_core: door("core", "from_flood", "Cửa vào Lõi", "Door to the Core", ["pumps_on"], ["Cửa thủy lực chìm trong nước. Cần cả hai bơm.", "The hydraulic door is submerged. Both pumps are needed."]),
  // ---------------- core
  c_log: { label: ["Đọc nhật ký ca trực cuối", "Read the last shift log"], doc: "lastshift", sets: ["read_lastshift"], scene: "lastshift", repeat: true },
  c_line_a: { label: ["Khóa đường dưỡng chất A", "Close nutrient line A"], needs: ["read_lastshift"], locked: ["Đọc nhật ký trực đã. Làm sai thứ tự có thể giải phóng nó.", "Read the duty log first."], sets: ["line_a"], sfx: "metal" },
  c_line_b: { label: ["Khóa đường dưỡng chất B", "Close nutrient line B"], needs: ["read_lastshift"], locked: ["Đọc nhật ký trực đã.", "Read the duty log first."], sets: ["line_b"], sfx: "metal" },
  c_lever: { label: ["Kéo cần tắt chính", "Pull the master shutdown"], needs: ["line_a", "line_b"], locked: ["Hai đường dưỡng chất vẫn đang bơm.", "Both nutrient lines are still pumping."], sets: ["core_off"], sfx: "alarm", scene: "warden_wakes" },
  c_to_escape: door("escape", "from_core", "Lối thoát hiểm", "Emergency route", ["core_off"], ["Cửa thoát hiểm chỉ mở khi Lõi ngừng.", "The emergency door opens only when the Core stops."]),
  // ---------------- escape
  x_lever_1: { label: ["Hạ cửa chắn 1", "Drop shutter 1"], sets: ["shutter_1"], sfx: "metal", noise: 20 },
  x_lever_2: { label: ["Hạ cửa chắn 2", "Drop shutter 2"], sets: ["shutter_2"], sfx: "metal", noise: 20 },
  x_door: { label: ["Mở cửa chống nổ", "Open the blast door"], needs: ["shutter_2"], locked: ["Nó đang ngay sau lưng. Hạ cửa chắn trước!", "It is right behind you. Drop the shutter first!"], sets: ["escaped"], scene: "sacrifice", sfx: "alarm" },
  // ---------------- epilogue
  m_breakfast: { label: ["Chuẩn bị bữa sáng", "Make breakfast"], sets: ["m_breakfast"], scene: "breakfast" },
  m_eat: { label: ["Ngồi ăn cùng Linh", "Sit and eat with Linh"], needs: ["m_breakfast"], locked: ["Làm bữa sáng đã.", "Make breakfast first."], sets: ["m_eat"], scene: "eat" },
  m_plants: { label: ["Tưới cây", "Water the plants"], sets: ["m_plants"], sfx: "splash", scene: "garden", repeat: true },
  m_tv: { label: ["Bật TV", "Turn on the TV"], scene: "tv", sets: ["m_tv"], repeat: true, sfx: "click" },
  m_book: { label: ["Đọc sách cùng nhau", "Read together"], scene: "book", sets: ["m_book"], repeat: true },
  m_sleep: { label: ["Gõ cửa phòng Linh", "Knock on Linh's door"], scene: "insomnia", sets: ["m_sleep"], repeat: true, sfx: "click" },
  m_boxes: { label: ["Sắp xếp đồ cùng Linh", "Unpack with Linh"], scene: "boxes", sets: ["m_boxes"], sfx: "pickup" },
  m_memorial: { label: ["Góc tưởng niệm An", "An's memorial"], scene: "memorial", sets: ["m_memorial"], repeat: true },
  m_photo: doc("photo", "Xem bức ảnh hai anh em", "Look at the photo of the two children"),
  m_study: doc("sale", "Xem hợp đồng trên bàn làm việc", "Read the contract on the desk"),
  m_final: { label: ["Ngồi ngoài ban công cùng Linh", "Sit on the balcony with Linh"], needs: ["m_breakfast", "m_eat", "m_plants", "m_memorial"], locked: ["Ngày còn dài: bữa sáng, khu vườn và góc tưởng niệm trước đã.", "The day is young: breakfast, the garden and the memorial first."], sets: ["home_done"], scene: "finale", repeat: true },
  // ---------------- bad-ending room
  n_window: doc("bad_window", "Nhìn ra cửa sổ", "Look out of the window"),
  n_camera: doc("bad_camera", "Cầm chiếc máy ảnh", "Pick up the camera"),
  n_phone: doc("bad_phone", "Đọc tin nhắn", "Read the message"),
};

/** answers to the three puzzles */
export const CODE_ANSWER = "0509";
export const VALVE_ORDER = ["filter", "settle", "pump", "drain"];
export const VALVE_LABELS: Record<string, L> = { drain: ["XẢ", "DRAIN"], filter: ["LỌC", "FILTER"], pump: ["BƠM", "PUMP"], settle: ["LẮNG", "SETTLE"] };
export const VOICE_CHOICES: { text: L; right: boolean }[] = [
  { text: ["“Anh An ơi, mở cửa cho em. Em sợ lắm.”", "“An, open the door. I'm so scared.”"], right: false },
  { text: ["“Không cần gào lên mới là dũng cảm.”", "“You don't have to shout to be brave.”"], right: true },
  { text: ["“Đối tượng 10, sẵn sàng tiếp nhận.”", "“Subject 10, ready to receive.”"], right: false },
];

export type Result = { ok: false; say?: L } | { ok: true; use: Use };

/** Can this interaction be used now? Does not mutate. */
export function check(d: Ch3Data, id: string): Result {
  const use = USES[id];
  if (!use) return { ok: false };
  if (use.needs?.some((f) => !d.flags[f])) return { ok: false, say: use.locked };
  return { ok: true, use };
}

/** Apply the effects of an interaction (after its puzzle, if any, has been solved). */
export function apply(d: Ch3Data, id: string): string[] {
  const use = USES[id];
  const fresh: string[] = [];
  for (const f of use.sets ?? []) if (!d.flags[f]) { d.flags[f] = true; fresh.push(f); }
  if (use.gives && !d.inv.includes(use.gives)) d.inv.push(use.gives);
  if (use.takes) d.inv = d.inv.filter((i) => i !== use.takes);
  if (use.doc && !d.docs.includes(use.doc)) d.docs.push(use.doc);
  if (d.flags.pump_a && d.flags.pump_b && !d.flags.pumps_on) { d.flags.pumps_on = true; fresh.push("pumps_on"); }
  return fresh;
}

export const spent = (d: Ch3Data, id: string) => {
  const use = USES[id];
  return !use.repeat && !!use.sets?.length && use.sets.every((f) => d.flags[f]);
};

export const currentObjective = (d: Ch3Data): Objective | null => OBJECTIVES.find((ob) => !d.flags[ob.done]) ?? null;
export const currentAct = (d: Ch3Data) => currentObjective(d)?.act ?? 7;
export const linhWithYou = (d: Ch3Data) => !!d.flags.linh_freed && !d.flags.escaped;
export const anWithYou = (d: Ch3Data) => !d.flags.escaped;

/** flags that are personal to one player and never shared through the co-op room */
export const personalFlag = (f: string) => /^(m_|home_done)/.test(f);
