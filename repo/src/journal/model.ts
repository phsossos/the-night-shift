/**
 * The investigation journal, derived purely from each chapter's save: nothing is listed before it has
 * been found, and nothing extra needs saving except the player's own links (`jl_*`) and inspections (`in_*`).
 */
import type { GameData } from "../game/GameState";
import { speakerLabel, type Ch2Data } from "../chapter2/story";
import { tr } from "../chapter2/strings";
import { DOCS } from "../chapter3/docs";
import { OBJECTIVES, type Ch3Data, type L } from "../chapter3/story";
import { ITEMS } from "../story/Items";
import { translateText } from "../i18n/Localization";

export type Lang = "vi" | "en";
export type Kind = "evidence" | "document" | "person" | "event" | "question" | "link";
export interface Entry {
  id: string;
  kind: Kind;
  title: string;
  text: string;
  image?: string;
  /** what turning the object over reveals; only things worth examining have one */
  detail?: string;
}
export interface Link { id: string; a: string; b: string; insight: string }
export interface Journal { entries: Entry[]; links: Link[] }

export type JournalSource =
  | { chapter: 1; data: GameData }
  | { chapter: 2; data: Ch2Data }
  | { chapter: 3; data: Ch3Data };

export const linkFlag = (id: string) => "jl_" + id;
export const inspectFlag = (id: string) => "in_" + id;

type LinkDef = [id: string, a: string, b: string, insight: L];

const LINKS1: LinkDef[] = [
  ["map_log", "floor_plan", "access_log", ["Bản đồ cho khách không có tầng ngầm, nhưng sổ ra vào liệt kê cả một phân khu B. Ai cần giấu một tầng khỏi chính bệnh viện?", "The visitor map shows nothing below ground, yet the access log lists a whole Sublevel B. Who needs to hide a floor from its own hospital?"]],
  ["closed_patient", "closure_report", "patient07", ["Báo cáo đóng cửa và hồ sơ bệnh nhân kể hai câu chuyện về cùng một nơi. Bản nào được viết để người ngoài đọc?", "The closure report and the patient file describe the same building in two ways. Which one was written for outsiders?"]],
  ["vale_marsh", "evelyn_notes", "tape2", ["Vale muốn tiếp tục lắng nghe. Marsh tin rằng khởi động lại máy sẽ kết thúc tất cả. Cả hai đều nghe cùng một tín hiệu.", "Vale wanted to keep listening. Marsh believed restarting the machine would end everything. Both heard the same signal."]],
];
const LINKS2: LinkDef[] = [
  ["photo_tape", "kc_photo", "kc_tape", ["Giọng bé gái trong băng gọi “An”. Tấm ảnh ghi hai cái tên. Vì sao người ta phải tách hai đứa trẻ này ra?", "The girl on the cassette calls for “An”. The photograph carries two names. Why did those two children have to be separated?"]],
  ["drawing_letter", "kc_drawing", "kc_letter", ["Bức vẽ trẻ con và lá thư chưa gửi cùng nhắc đến Linh. Người viết thư vẫn chưa thôi tìm em.", "The child's drawing and the unsent letter both name Linh. Whoever wrote that letter never stopped looking."]],
  ["symbol_blueprint", "sc_symbol", "sc_blueprint", ["Ký hiệu trên tường và đường cống cũ cùng dẫn xuống dưới tòa nhà, về phía phân viện St. Aubrey. Thứ gì đã bị niêm phong ở đó?", "The painted symbol and the old outfall both lead under the tower, towards the St. Aubrey annex. What was sealed down there?"]],
  ["log_research", "ev_log", "ev_research", ["Quỹ Meridian trả tiền thuê nhà cho Voss, còn hồ sơ của Voss nằm ngay tầng trên. Ai đứng sau Meridian?", "Meridian pays Voss's rent, and Voss's files are upstairs. Who stands behind Meridian?"]],
];
const LINKS3: LinkDef[] = [
  ["diary_register", "diary", "register", ["Cậu bé giấu kẹo cho em gái, và hai cái tên bị gạch đỏ. Cô giáo đã để ý. Còn ai nữa biết mà im lặng?", "A boy who saved sweets for his sister, and two names struck in red. His teacher noticed. Who else knew, and said nothing?"]],
  ["register_drawing", "register", "drawing", ["Người gác đêm Lâm ký giấy chuyển viện. Bức tranh vẽ một người gác đứng chắn trước cửa. Ông ấy giữ trẻ lại, hay giữ thứ khác bên ngoài?", "Lâm the night guard signed the transfer. The drawing shows a guard barring a door. Was he keeping the children in, or something else out?"]],
  ["origin_memo", "origin", "memo", ["Tín hiệu từng đổi theo giọng người, rồi tự nói bằng giọng đã nghe. Giọng trên radio có phải người thật không?", "The signal once followed voices; later it spoke with them. Is the voice on the radio a person at all?"]],
  ["file_cassette", "file10", "cassette", ["Khóa Buồng 10 nhận câu Linh tự nói để trấn an. Cuộn băng này là lúc em đang tự trấn an.", "Cell 10 opens to the sentence Linh uses to calm herself. On this cassette, she is calming herself."]],
];

export function buildJournal(src: JournalSource, lang: Lang): Journal {
  const n = lang === "vi" ? 0 : 1;
  const L = (vi: string, en: string) => (lang === "vi" ? vi : en);
  const out: Entry[] = [];
  const add = (when: unknown, kind: Kind, id: string, title: string, text: string, extra: Partial<Entry> = {}) => {
    if (when) out.push({ id, kind, title, text, ...extra });
  };
  const flags = src.data.flags;
  const f = (k: string) => !!flags[k];

  if (src.chapter === 1) {
    const d = src.data;
    for (const id of d.inv) {
      const item = ITEMS[id];
      if (!item || (item.cat !== "Documents" && item.cat !== "Audio Logs")) continue;
      const body = (lang === "vi" ? item.textVi : item.text) ?? item.text ?? item.desc;
      add(true, "document", id, translateText(item.name, lang), body, id === "floor_plan" ? { detail: L("Bản đồ chỉ vẽ phần dành cho khách. Không có cầu thang nào xuống dưới.", "Only the public floor is drawn. No stairs lead down.") } : {});
    }
    add(f("saw_scratches"), "evidence", "scratches", L("Vết cào trên hành lang", "Gouges in the corridor"), L("Bốn vết song song, bắt đầu từ độ cao quá đầu người.", "Four parallel gouges, starting above head height."));
    add(f("saw_blood"), "evidence", "blood", L("Vệt máu bị kéo lê", "Drag trail"), L("Có người bị lôi từ phòng thí nghiệm vào khu cách ly. Lúc đó họ còn sống.", "Someone was dragged from the lab into Isolation, still alive."));
    add(f("got_evelyn_notes"), "person", "vale", L("Tiến sĩ Evelyn Vale", "Dr. Evelyn Vale"), L("Phụ trách chương trình Bộ xử lý. Tin rằng tín hiệu đang trả lời mình.", "Ran the processor program. Believed the signal was answering her."));
    add(f("got_staff_badge"), "person", "ortega", "T. Ortega", L("Trợ lý nghiên cứu. Thẻ của anh ta bị bỏ lại.", "Research assistant. His badge was left behind."));
    add(f("got_patient07"), "person", "patient07", L("Bệnh nhân 07", "Patient 07"), L("Chỉ còn một hồ sơ bị xé.", "Only a torn file remains."));
    add(f("first_reveal"), "person", "entity", L("Sinh vật", "The entity"), L("Thứ đang đi lại dưới tầng ngầm.", "What walks the sublevel."));
    add(f("fell"), "event", "fell", L("Sàn sập", "The collapse"), L("Bạn rơi xuống một tầng không có trên bản đồ.", "You fell into a floor that is on no map."));
    add(f("power_on"), "event", "power", L("Khôi phục điện", "Power restored"), L("Máy phát chạy, camera sống lại.", "The generator runs and the cameras are back."));
    add(f("escaped"), "event", "escaped", L("Thoát ra", "Escaped"), L("Bạn đã lên được mặt đất.", "You made it back to the surface."));
    add(f("fell"), "question", "q_floor", L("Tầng ngầm này dùng để làm gì?", "What was this sublevel for?"), f("got_access_log") ? L("Một cơ sở nghiên cứu. Nhưng nghiên cứu cái gì thì chưa rõ hết.", "A research facility. Exactly what it studied is still unclear.") : L("Chưa có câu trả lời.", "No answer yet."));
    add(f("got_evelyn_notes"), "question", "q_signal", L("Tín hiệu từ đâu đến?", "Where does the signal come from?"), L("Chưa có câu trả lời.", "No answer yet."));
  } else if (src.chapter === 2) {
    const d = src.data;
    const t = (k: string) => speakerLabel(tr(k, lang), d.flags);
    const named = f("confronted") || f("knows_name");
    for (const e of d.evidence) add(true, "evidence", e, t(e), t(e + "_d"), { image: d.photos[e], detail: e === "ev_door" ? L("Gỗ gãy vào trong: ai đó phá từ hành lang.", "The splinters point inward: it was forced from the corridor.") : e === "ev_van" ? L("Dấu sơn bệnh viện bị cạo dở trên cửa xe.", "A hospital stencil, half scraped off the door.") : undefined });
    const docs: [string, string, string?][] = [
      ["kc_drawing", "drawing", L("Mặt sau có ai đó tô đi tô lại chữ LINH đến rách giấy.", "On the back, LINH has been traced until the paper tore.")],
      ["kc_letter", "letter", L("Nét chữ đoạn cuối run hẳn đi.", "The handwriting breaks down in the last lines.")],
      ["kc_photo", "photo", L("Vết gấp đi ngang giữa hai đứa trẻ. Tấm ảnh từng được gấp rất nhiều lần.", "The crease runs between the two children. It has been folded many times.")],
      ["kc_tape", "tape", L("Nhãn băng viết tay: “nghe khi anh sợ”.", "Handwritten on the label: “for when you're scared”.")],
      ["sc_blueprint", "blueprint", L("Ở góc có dấu “KHÔNG NIÊM PHONG — yêu cầu của khách hàng”.", "In the corner: “DO NOT SEAL — client instruction”.")],
      ["sc_symbol", "symbol"], ["sc_recording", "recording"],
    ];
    for (const [id, key, detail] of docs) add(d.clues.includes(id) || d.secrets.includes(id), "document", id, t(key), t(key + "Text"), { detail });
    add(f("read_guard"), "document", "guard_note", t("guardNote"), t("guardText"));
    add(f("saw_map"), "document", "directory", t("directory"), t("mapText"));
    for (const id of ["look_drag", "look_shoe", "look_tracks", "look_mail"]) add(f(id), "evidence", id, t(id), t(id + "_t"));
    add(f("paid"), "person", "hale", "V. Hale", L("Halcyon Media. Trả một triệu đô để mua đứt câu chuyện của bạn.", "Halcyon Media. Paid a million dollars to own your story."));
    add(f("met_resident"), "person", "residents", L("Cư dân ở sảnh", "The residents in the lobby"), L("Họ nói hắn luôn gõ ba tiếng trước khi vào.", "They say he knocks three times before he enters."));
    add(f("saw_cctv") || f("first_contact"), "person", "raincoat", named ? "An" : L("Người mặc áo mưa", "The man in the raincoat"), named ? L("Người đàn ông mặc áo mưa. Đối tượng từng bị giữ ở St. Aubrey.", "The man in the raincoat, once held at St. Aubrey.") : L("Đi dọc tầng bảy, dừng nghe trước từng căn hộ.", "Walks the seventh floor, listening at every door."));
    add(d.clues.length > 0, "person", "linh", "Linh", L("Một cái tên lặp lại trong những thứ hắn giữ.", "A name that keeps returning in the things he keeps."));
    add(f("read_guard") || d.secrets.includes("sc_recording"), "person", "voss", L("Bác sĩ Voss", "Dr. Voss"), L("Sống trong tòa nhà. Có khách không được ghi sổ.", "Lives in the building. His visitors are not logged."));
    add(f("paid"), "event", "paid", L("Nhận tiền", "The payment"), L("Bạn ký, và tiền đã vào tài khoản.", "You signed, and the money arrived."));
    add(f("read_notice"), "event", "notice", L("Thông báo khẩn", "Emergency notice"), L("Ban quản lý yêu cầu ở yên trong nhà.", "Management told everyone to stay inside."));
    add(f("first_contact"), "event", "contact", L("Chạm mặt", "First contact"), L("Hắn đã ở ngay trên hành lang cùng bạn.", "He was in the corridor with you."));
    add(f("transmitted"), "event", "sent", L("Đã gửi bằng chứng", "Evidence sent"), f("transmitted_late") ? L("Gửi được, nhưng muộn.", "Sent, but late.") : L("Công an đã nhận được.", "The police have it."));
    add(f("confronted"), "event", "roof", L("Sân thượng", "The rooftop"), L("Bạn đã đối mặt với hắn.", "You faced him."));
    add(f("chase_started"), "event", "drain", L("Xuống cống", "Into the drain"), L("Lối đi dưới móng tòa nhà.", "The way under the foundations."));
    add(f("read_notice"), "question", "q_who", L("Kẻ nào đang đi lại trong tòa nhà?", "Who is moving through the building?"), named ? L("Tên hắn là An.", "His name is An.") : L("Chưa biết.", "Unknown."));
    add(f("saw_cctv"), "question", "q_why", L("Hắn đang tìm gì ở từng cánh cửa?", "What is he listening for at each door?"), L("Chưa có câu trả lời.", "No answer yet."));
    add(f("paid") && d.evidence.includes("ev_research"), "question", "q_hale", L("Vì sao Hale mua câu chuyện?", "Why did Hale buy the story?"), L("Chưa có câu trả lời.", "No answer yet."));
  } else {
    const d = src.data;
    for (const id of d.docs) if (DOCS[id]) add(true, "document", id, DOCS[id][0][n], DOCS[id][1][n], { detail: id === "photo" ? L("Dưới nét gạch vẫn đọc được: 09 và 10.", "Under the strike-through, 09 and 10 are still legible.") : id === "contract" ? L("Chữ ký của Hale đề ngày trước đêm ở Aurelia rất lâu.", "Hale's signature is dated long before the night at Aurelia.") : id === "drawing" ? L("Người gác quay lưng về phía bọn trẻ, mặt hướng ra những bàn tay.", "The guard has his back to the children and his face to the hands.") : undefined });
    add(true, "person", "an", "An", L("Đối tượng 09. Đi cùng bạn để tìm em gái.", "Subject 09. With you to find his sister."));
    add(f("radio"), "person", "linh", "Linh", f("linh_freed") ? L("Đối tượng 10. Bạn đã tìm thấy em.", "Subject 10. You found her.") : L("Đối tượng 10. Chưa tìm thấy.", "Subject 10. Still missing."));
    add(d.docs.includes("register"), "person", "lam", L("Lâm, người gác đêm", "Lâm, the night guard"), L("Tên ông ở cuối danh sách sơ tán.", "His name signs the evacuation register."));
    add(d.docs.includes("tape_lam"), "person", "voss", L("Bác sĩ Voss", "Dr. Voss"), L("Giọng trong băng quan sát 112.", "The voice on observation tape 112."));
    add(d.docs.includes("contract"), "person", "hale", "V. Hale", L("Phê duyệt tài trợ cho Cơ sở Hai.", "Approved the funding for Site Two."));
    for (const o of OBJECTIVES) add(d.flags[o.done], "event", "ob_" + o.id, o.text[n], L("Đã hoàn thành.", "Done."));
    add(f("radio"), "question", "q_voice", L("Ai đang gọi tên Linh trên radio?", "Who is saying Linh's name on the radio?"), d.docs.includes("memo") ? L("Có thể không phải “ai” cả.", "Perhaps not a who at all.") : L("Chưa biết.", "Unknown."));
    add(d.docs.includes("contract"), "question", "q_broadcast", L("Meridian cần một giọng nói để phát đi đâu?", "Where does Meridian want to broadcast that voice?"), L("Chưa có câu trả lời.", "No answer yet."));
  }

  const defs = src.chapter === 1 ? LINKS1 : src.chapter === 2 ? LINKS2 : LINKS3;
  const have = new Set(out.map((e) => e.id));
  // a link is only offered once both of its halves are in the journal
  const links = defs.filter(([, a, b]) => have.has(a) && have.has(b)).map(([id, a, b, insight]) => ({ id, a, b, insight: insight[n] }));
  return { entries: out, links };
}

/** the link joining two picked entries, in either order */
export const findLink = (j: Journal, x: string, y: string) => j.links.find((l) => (l.a === x && l.b === y) || (l.a === y && l.b === x)) ?? null;
