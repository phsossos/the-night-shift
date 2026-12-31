/**
 * The Chapter 3 screenplay. Every line carries its acting direction: emotion(s), intensity, body action,
 * camera shot and pause. The cinematic runner turns this data into facial animation, lip-sync and staging.
 * No voice acting is recorded: line length and mouth shapes are derived from the text.
 */
export type Who = "me" | "an" | "linh" | "lam" | "fake" | "radio" | "none";
export type Emotion =
  | "neutral" | "focused" | "suspicious" | "fear" | "shock" | "sad" | "angry" | "crying"
  | "smile" | "relief" | "guilt" | "determined" | "pain" | "nervous" | "gentle";
export type Action =
  | "step" | "back" | "turnaway" | "lookaway" | "lookdown" | "lookat" | "reach" | "nod" | "shake" | "shrug" | "think"
  | "hug_an" | "hug_me" | "release" | "hold_hand" | "help_up" | "kneel" | "stand" | "shield" | "hood" | "tremble" | "wipe" | "walk" | "photo";
export type ShotKind = "wide" | "two" | "close" | "xclose" | "ots" | "dolly" | "hands" | "reveal" | "track" | "photo" | "auto";

export interface Line {
  who: Who;
  vi: string;
  en: string;
  /** "fear+determined" blends two */
  emo?: string;
  int?: number;
  act?: Partial<Record<"me" | "an" | "linh", Action>>;
  shot?: ShotKind;
  /** silence after the line, seconds */
  pause?: number;
  /** what the listeners feel while hearing it */
  react?: Partial<Record<"me" | "an" | "linh", string>>;
}
export interface Scene {
  /** who must be standing in frame */
  cast: ("me" | "an" | "linh")[];
  /** posture already held when the scene opens */
  start?: Partial<Record<"me" | "an" | "linh", Action>>;
  /** staging: distance between the speakers in metres */
  gap?: number;
  /** black card shown before the first line */
  card?: [string, string];
  lines: Line[];
}

type X = Partial<Omit<Line, "who" | "vi" | "en">>;
const l = (who: Who, vi: string, en: string, x: X = {}): Line => ({ who, vi, en, ...x });

export const SCENES: Record<string, Scene> = {
  // =================================================================== openings (one per Chapter 2 ending)
  opening_normal: {
    cast: ["me", "an"], gap: 2.2,
    card: ["Ba tuần sau đêm ở Aurelia. Theo lộ trình vận chuyển trong hồ sơ vật chứng, cô lái xe đến Hollow Creek. 01:47, điện thoại đổ chuông.", "Three weeks after Aurelia. Following the transport route in the evidence file, she drove to Hollow Creek. At 01:47 her phone rang."],
    lines: [
      l("radio", "“…đừng cúp máy. Tấm biển đầu thị trấn. Đi một mình.”", "“…don't hang up. The sign at the edge of town. Come alone.”", { shot: "reveal", react: { me: "nervous+suspicious" }, pause: 1.2 }),
      l("me", "Giọng này… Không thể nào. Anh đang bị giam.", "That voice… No. You're in custody.", { emo: "shock+fear", int: 0.8, shot: "xclose", act: { me: "lookdown", an: "step" }, pause: 0.8 }),
      l("an", "Đừng gọi ai. Nghe tao nói đã.", "Don't call anyone. Listen first.", { emo: "focused+nervous", act: { me: "back" }, shot: "two", react: { me: "fear+suspicious" } }),
      l("me", "Anh trốn khỏi xe áp giải rồi gọi cho tôi. Anh nghĩ tôi sẽ làm gì?", "You broke out of a prison van and called me. What do you think I'll do?", { emo: "angry+fear", int: 0.6, shot: "ots" }),
      l("an", "Nhìn cái này trước.", "Look at this first.", { emo: "guilt", act: { an: "photo" }, shot: "photo", react: { me: "focused" }, pause: 1.6 }),
      l("an", "…Linh. Em gái tao. Tao tưởng nó chết rồi. Nó có thể vẫn còn sống, ngay dưới thị trấn này.", "…Linh. My sister. I thought she was dead. She may still be alive, right under this town.", { emo: "guilt+sad", shot: "xclose", react: { me: "sad+suspicious" }, pause: 1.4 }),
      l("me", "Sao tôi phải tin một kẻ giết người?", "Why should I believe a murderer?", { emo: "suspicious+angry", act: { me: "shake" }, shot: "close", react: { an: "guilt" } }),
      l("an", "Đừng tin tao. Tin trang giấy trong túi mày. “Meridian — Cơ sở Hai.”", "Don't believe me. Believe the page in your pocket. “Meridian — Site Two.”", { emo: "determined", act: { an: "lookdown" }, shot: "ots" }),
      l("me", "Được. Tôi đi. Vì con bé, không phải vì anh.", "All right. I'm going. For her. Not for you.", { emo: "determined+suspicious", act: { me: "nod" }, shot: "two", react: { an: "relief" } }),
    ],
  },
  opening_simp: {
    cast: ["me", "an"], gap: 1.6,
    card: ["Tin nhắn đến lúc 03:12: “Cơ sở Hai đã thức.” Thỏa thuận trên sân thượng vẫn còn hiệu lực. Hắn dẫn đường.", "The message came at 03:12: “Site Two is awake.” The deal made on the rooftop still held. He led the way."],
    lines: [
      l("an", "Đến rồi. Hollow Creek.", "We're here. Hollow Creek.", { emo: "focused", shot: "reveal", pause: 0.8 }),
      l("me", "Anh lái cả đêm không nói một câu. Giờ nói đi.", "You drove all night without a word. Talk.", { emo: "neutral+gentle", int: 0.5, act: { me: "walk", an: "walk" }, shot: "track" }),
      l("an", "Em tao tên Linh. Họ đưa hai anh em đi ngủ. Chỉ có tao thức dậy rồi trốn được.", "My sister's name is Linh. They put us both to sleep. Only I woke up and got out.", { emo: "sad+guilt", act: { me: "walk", an: "walk" }, shot: "track", react: { me: "sad" } }),
      l("an", "Tấm này là thứ duy nhất tao còn giữ.", "This is the only thing of hers I kept.", { emo: "sad", act: { an: "photo" }, shot: "photo", react: { me: "gentle" }, pause: 1.6 }),
      l("me", "Con bé bảo anh đừng trở thành giống họ. Nó nhớ anh.", "She told you not to become like them. She remembers you.", { emo: "gentle", act: { an: "release" }, shot: "ots", react: { an: "guilt+sad" } }),
      l("an", "…Đó mới là vấn đề.", "…That is the problem.", { emo: "guilt", act: { an: "lookdown" }, shot: "xclose", pause: 1.6 }),
      l("me", "Thì cứ tìm thấy nó trước đã. Đi.", "Then let's find her first. Come on.", { emo: "determined", act: { me: "walk", an: "walk" }, shot: "track", react: { an: "determined" } }),
    ],
  },
  opening_true: {
    cast: ["me", "an"], gap: 1.3, start: { me: "kneel", an: "kneel" },
    card: ["Tầng ngầm 4 sập. Nước cuốn cả hai vào đường ống xả. Không biết bao lâu sau…", "Sublevel 4 collapsed. The water swept them both into the drain. Some unknown time later…"],
    lines: [
      l("me", "Hộc… hộc… không… không thở được…", "Hh… hh… I can't… can't breathe…", { emo: "pain+fear", act: { me: "tremble" }, shot: "xclose", react: { an: "pain" }, pause: 1.2 }),
      l("an", "Ho ra. Cứ ho ra đi… ư…", "Cough it up. Just cough… ngh…", { emo: "pain+focused", act: { an: "reach" }, shot: "two", react: { me: "pain" } }),
      l("me", "Sườn anh. Anh đang chảy máu.", "Your side. You're bleeding.", { emo: "fear+gentle", act: { me: "stand" }, shot: "ots", react: { an: "pain" } }),
      l("an", "Kệ nó.", "Leave it.", { emo: "angry+pain", act: { an: "lookaway" }, shot: "close", pause: 0.6 }),
      l("me", "Đưa tay đây.", "Give me your hand.", { emo: "determined+gentle", act: { me: "help_up" }, shot: "two", react: { an: "suspicious" }, pause: 1.8 }),
      l("an", "Khoan… tấm ảnh… còn đây.", "Wait… the photo… still here.", { emo: "relief+sad", act: { an: "photo" }, shot: "photo", react: { me: "gentle" }, pause: 1.6 }),
      l("me", "Em gái anh.", "Your sister.", { emo: "gentle+sad", shot: "close", react: { an: "guilt" } }),
      l("an", "Nhìn kìa. Tháp chuông đó. Nước đổ ta đúng vào Hollow Creek.", "Look. That bell tower. The water spat us out in Hollow Creek.", { emo: "shock+focused", act: { an: "release" }, shot: "reveal", react: { me: "fear+focused" }, pause: 1.4 }),
    ],
  },
  // =================================================================== Act I
  radio: {
    cast: ["me", "an"],
    lines: [
      l("radio", "“…cư dân Hollow Creek rời thị trấn trước sáu giờ. Sự cố công nghiệp đã được khống chế…”", "“…residents of Hollow Creek must leave by six. The industrial incident is contained…”", { shot: "wide" }),
      l("radio", "“…nhắc lại… Linh… Linh… đến giờ đi ngủ rồi…”", "“…repeating… Linh… Linh… it's time for bed…”", { react: { an: "shock+pain", me: "fear" }, act: { an: "step" }, shot: "close" }),
      l("an", "Tắt đi.", "Turn it off.", { emo: "angry+pain", act: { an: "turnaway" }, shot: "xclose" }),
      l("me", "Đó là bản tin cũ. Ai chèn tên con bé vào?", "That's an old broadcast. Who put her name in it?", { emo: "fear+focused", shot: "two" }),
      l("an", "Không ai cả. Nó tự học.", "Nobody. It learned it.", { emo: "suspicious+fear", shot: "ots", pause: 1 }),
      l("an", "Trạm nước ở cuối thị trấn. Đường xuống nằm trong đó. Cần điện, và cần thẻ.", "The water plant at the edge of town. The way down is in there. It needs power, and a card.", { emo: "focused", shot: "two" }),
    ],
  },
  phone: {
    cast: ["me"],
    lines: [
      l("fake", "“Con ơi, mẹ để cơm trong lồng bàn. Đừng xuống giếng nhé.”", "“Sweetheart, dinner's under the cover. Don't go down the well.”", { shot: "close", react: { me: "nervous" } }),
      l("fake", "“Con ơi… con ơi… Cô nhà báo ơi. Cô bán được bao nhiêu?”", "“Sweetheart… sweetheart… Miss reporter. How much did you get?”", { react: { me: "shock+fear" }, shot: "xclose", pause: 1.5 }),
      l("me", "…Nó biết tôi.", "…It knows me.", { emo: "fear", act: { me: "back" }, shot: "close" }),
    ],
  },
  card: {
    cast: ["me", "an"],
    lines: [
      l("an", "Mày run kìa.", "You're shaking.", { emo: "focused", int: 0.5, act: { me: "tremble" }, shot: "two" }),
      l("me", "Trường tiểu học. Bàn ghế bé tí. Và có thứ gì đó đang nghe.", "A primary school. Tiny chairs. And something listening.", { emo: "fear+sad", shot: "close" }),
      l("an", "Tao từng muốn đi học. Một lần.", "I wanted to go to school. Once.", { emo: "sad", act: { an: "lookaway" }, shot: "xclose", pause: 1.4, react: { me: "sad+gentle" } }),
      l("an", "Đi. Trạm nước.", "Move. The water plant.", { emo: "focused", act: { an: "turnaway" }, shot: "two" }),
    ],
  },
  // =================================================================== Act II
  drained: {
    cast: ["me", "an"],
    lines: [
      l("me", "Nước rút rồi. Cửa sập.", "The water's gone. A hatch.", { emo: "relief", shot: "two" }),
      l("an", "Xuống đó thì đừng nói to. Đừng gọi tên tao.", "Down there, don't raise your voice. Don't say my name.", { emo: "nervous+determined", act: { an: "step" }, shot: "close" }),
      l("me", "Vì sao?", "Why?", { emo: "suspicious", shot: "close" }),
      l("an", "Vì nó sẽ nhớ.", "Because it will remember it.", { emo: "fear", int: 0.6, shot: "xclose", pause: 1 }),
    ],
  },
  deep_power: {
    cast: ["me", "an"],
    lines: [
      l("an", "Điện lên. Thang máy phía trước.", "Power's up. The lift is ahead.", { emo: "focused", shot: "two" }),
      l("me", "Anh đứng chắn cho tôi suốt từ lúc xuống.", "You've been standing between me and it since we got down here.", { emo: "gentle+suspicious", shot: "ots" }),
      l("an", "Thói quen. Hồi bé tao đứng chắn cho nó.", "Habit. I used to do it for her.", { emo: "sad", act: { an: "lookdown" }, shot: "xclose", pause: 1.2, react: { me: "sad" } }),
    ],
  },
  // =================================================================== Act III
  enter_laba: {
    cast: ["me", "an"],
    lines: [
      l("an", "Mùi này. Thuốc tẩy và kẹo dâu.", "That smell. Bleach and strawberry candy.", { emo: "pain+fear", act: { an: "tremble" }, shot: "xclose" }),
      l("me", "Kẹo?", "Candy?", { emo: "nervous", shot: "close" }),
      l("an", "Ngủ ngoan thì được một viên.", "Sleep well and you got one.", { emo: "angry+sad", act: { an: "turnaway" }, shot: "two", pause: 1, react: { me: "shock+sad" } }),
    ],
  },
  file10: {
    cast: ["me", "an"], gap: 1.3,
    lines: [
      l("me", "Đối tượng 10. Chuyển đến Cơ sở Hai lúc bảy tuổi. “Thụ thể ổn định. Giữ tại buồng cách ly.” Ngày ghi gần nhất… tháng trước.", "Subject 10. Moved to Site Two aged seven. “Stable receiver. Keep in isolation.” The latest entry… is from last month.", { emo: "shock+focused", shot: "close", react: { an: "shock" } }),
      l("an", "Đưa đây.", "Give it to me.", { emo: "nervous", act: { an: "reach" }, shot: "hands" }),
      l("an", "Mười bốn năm. Tao tưởng nó chết. Tao đã… tao đã làm những chuyện đó vì tưởng nó chết.", "Fourteen years. I thought she was dead. I did… I did all of that because I thought she was dead.", { emo: "crying+guilt", int: 0.8, act: { an: "lookdown" }, shot: "xclose", pause: 2, react: { me: "sad+suspicious" } }),
      l("me", "Những chuyện đó sau này anh phải trả lời. Bây giờ con bé đang đợi.", "You will answer for those things. Right now she's waiting.", { emo: "determined+sad", act: { me: "step" }, shot: "ots" }),
      l("an", "…Ừ.", "…Yes.", { emo: "guilt+determined", act: { an: "nod" }, shot: "close" }),
    ],
  },
  // =================================================================== Act IV
  reunion: {
    cast: ["me", "an", "linh"], gap: 2.4,
    lines: [
      l("linh", "Đừng lại gần… Các người là giọng nào?", "Don't come closer… Which voice are you?", { emo: "fear+nervous", act: { linh: "back" }, shot: "close", pause: 0.8 }),
      l("me", "Không phải giọng nào cả. Tôi là người thật. Nhìn tôi này, tay tôi đang run.", "Not a voice. I'm real. Look, my hands are shaking.", { emo: "gentle+nervous", act: { me: "kneel" }, shot: "ots", react: { linh: "suspicious+fear" } }),
      l("linh", "…Nó không run bao giờ.", "…It never shakes.", { emo: "nervous", act: { linh: "lookat" }, shot: "close", pause: 1 }),
      l("an", "Linh.", "Linh.", { emo: "shock+crying", int: 0.7, act: { me: "stand", an: "step" }, shot: "xclose", pause: 1.8, react: { linh: "shock" } }),
      l("linh", "…Anh An?", "…An?", { emo: "shock+crying", shot: "xclose", pause: 1.2, react: { an: "crying+smile" } }),
      l("linh", "Anh cao quá. Trong đầu em anh vẫn mười hai tuổi.", "You're so tall. In my head you're still twelve.", { emo: "crying+smile", shot: "ots" }),
      l("an", "Anh tìm. Anh đi tìm em suốt.", "I was looking. I never stopped looking.", { emo: "crying+relief", act: { an: "reach" }, shot: "close", react: { linh: "crying" } }),
      l("linh", "Em biết. Em biết anh sẽ tìm.", "I know. I knew you would.", { emo: "crying+relief", act: { linh: "hug_an" }, shot: "two", pause: 3.5, react: { me: "relief+sad" } }),
      l("an", "…Anh xin lỗi. Lâu quá.", "…I'm sorry. It took so long.", { emo: "crying+guilt", shot: "close", pause: 2.5, react: { linh: "crying+gentle" } }),
      l("me", "Hai anh em từ từ thôi. Em đứng được không?", "Take your time. Can you stand?", { emo: "gentle+smile", act: { linh: "release", me: "step" }, shot: "wide" }),
      l("linh", "Chân em yếu… Chị là ai?", "My legs are weak… Who are you?", { emo: "nervous", act: { me: "help_up" }, shot: "two" }),
      l("me", "Người đi cùng anh em. Một phóng viên. Từng là.", "I came with your brother. A reporter. I used to be.", { emo: "gentle", act: { me: "hold_hand" }, shot: "hands", react: { linh: "relief+nervous" } }),
      l("linh", "Tay chị ấm.", "Your hand is warm.", { emo: "smile+nervous", int: 0.6, shot: "xclose", pause: 1.5 }),
      l("linh", "Nó biết cửa đã mở. Phải đi xuống, qua khu ngập. Lối lên duy nhất mở từ Lõi.", "It knows the door is open. We have to go down, through the flooded sector. The only way up opens from the Core.", { emo: "fear+focused", act: { linh: "release" }, shot: "close", react: { an: "determined", me: "focused" } }),
    ],
  },
  // =================================================================== Act V
  enter_flooded: {
    cast: ["me", "an", "linh"],
    lines: [
      l("linh", "Chị ơi… ở ngoài kia, người ta có còn ăn kem không?", "Outside… do people still eat ice cream?", { emo: "nervous+gentle", act: { linh: "lookat" }, shot: "two" }),
      l("me", "Còn. Nhiều vị lắm. Ra khỏi đây chị mua cho.", "They do. Lots of flavours. I'll buy you some when we're out.", { emo: "smile+gentle", shot: "close", react: { linh: "smile" } }),
      l("linh", "Đừng vị dâu.", "Not strawberry.", { emo: "sad+smile", shot: "xclose", pause: 1.4, react: { me: "sad", an: "guilt" } }),
      l("an", "Lội ít thôi. Dưới nước có thứ.", "Stay out of the water. Something's in it.", { emo: "focused+suspicious", act: { an: "shield" }, shot: "wide" }),
    ],
  },
  linh_path: {
    cast: ["me", "linh"], gap: 1.2,
    lines: [
      l("linh", "Sau tấm lưới có lối của y tá. Em từng đếm bước chân họ qua tường. Hai mươi mốt bước, rồi rẽ.", "There's a nurses' passage behind the mesh. I used to count their steps through the wall. Twenty-one, then a turn.", { emo: "focused", shot: "close" }),
      l("me", "Em nhớ được hết?", "You remember all that?", { emo: "shock+gentle", shot: "ots" }),
      l("linh", "Ở trong đó không có gì làm ngoài nghe. Em giỏi nghe lắm.", "There was nothing to do in there but listen. I'm very good at it.", { emo: "sad+determined", shot: "two", react: { me: "sad+gentle" } }),
    ],
  },
  lastshift: {
    cast: ["me", "an", "linh"],
    lines: [
      l("lam", "“Ca trực số 9.412. Tôi là Lâm, gác đêm. Bác sĩ nói khung đỡ sẽ giữ tôi thức. Tôi đồng ý. Phải có người giữ cửa để bọn dưới sâu không lên chỗ lũ trẻ.”", "“Shift 9,412. My name is Lâm, night warden. The doctor says the frame will keep me awake. I agreed. Someone has to hold the door so the deep ones don't reach the children.”", { shot: "wide" }),
      l("lam", "“…Nếu có ai đọc: tắt Lõi thì tín hiệu chết. Nhưng khung của tôi sẽ không biết là hết ca. Đừng trách nó. Nó chỉ đang canh.”", "“…If anyone reads this: stop the Core and the signal dies. But my frame will not know the shift is over. Don't blame it. It is only keeping watch.”", { shot: "close", react: { me: "sad+fear", linh: "crying", an: "focused" }, pause: 1.5 }),
      l("linh", "Chú Lâm… Chú hay hát qua cửa cho em ngủ.", "Uncle Lâm… He used to sing me to sleep through the door.", { emo: "crying", act: { linh: "lookdown" }, shot: "xclose", pause: 1.6, react: { an: "sad" } }),
    ],
  },
  warden_wakes: {
    cast: ["me", "an", "linh"],
    lines: [
      l("lam", "…Hết giờ… thăm bệnh.", "…Visiting hours… are over.", { shot: "wide", pause: 1.5, react: { me: "shock+fear", linh: "fear", an: "shock" } }),
      l("linh", "Chú ấy không nhận ra em.", "He doesn't know me.", { emo: "fear+crying", act: { linh: "back" }, shot: "xclose" }),
      l("an", "Đưa nó đi. Ngay.", "Take her. Now.", { emo: "determined+fear", act: { an: "shield", me: "hold_hand" }, shot: "close" }),
    ],
  },
  // =================================================================== Act VI
  sacrifice: {
    cast: ["me", "an", "linh"], gap: 2,
    lines: [
      l("an", "Cửa này không tự giữ được. Phải có người kéo cần từ bên trong.", "This door won't hold itself. Someone has to hold the lever from this side.", { emo: "determined", shot: "wide", react: { linh: "shock", me: "shock+fear" } }),
      l("linh", "Không. Không, mình tìm cách khác. Chị ơi, nói anh đi.", "No. No, we find another way. Tell him.", { emo: "fear+crying", act: { linh: "step" }, shot: "close", react: { an: "guilt" } }),
      l("an", "Linh. Nghe anh. Anh không phải người em nhớ.", "Linh. Listen. I am not who you remember.", { emo: "guilt+determined", act: { an: "lookdown" }, shot: "xclose", pause: 1.6 }),
      l("an", "Anh đã giết người.", "I have killed people.", { emo: "guilt", int: 1, act: { an: "lookat" }, shot: "xclose", pause: 3.5, react: { linh: "shock", me: "sad" } }),
      l("linh", "…Anh nói gì?", "…What did you say?", { emo: "shock", int: 1, shot: "xclose", pause: 1.5 }),
      l("an", "Nhiều người. Không phải ai cũng là bọn bác sĩ. Có người chỉ đứng nhầm chỗ. Có người cầu xin anh.", "Many people. Not all of them doctors. Some were just in the wrong place. Some begged me.", { emo: "guilt+pain", act: { an: "lookaway" }, shot: "close", pause: 2, react: { linh: "crying+fear" } }),
      l("linh", "Không phải… tiếng ồn làm. Là nó làm, đúng không anh?", "It wasn't… it was the noise. It was the noise, wasn't it?", { emo: "crying", int: 1, act: { linh: "reach" }, shot: "ots" }),
      l("an", "Tiếng ồn hét. Tay là của anh.", "The noise screamed. The hands were mine.", { emo: "guilt+crying", act: { an: "shake" }, shot: "hands", pause: 2.5, react: { linh: "crying", me: "sad" } }),
      l("linh", "Em đã bảo anh đừng giống họ…", "I told you not to become like them…", { emo: "crying+angry", int: 1, act: { linh: "back" }, shot: "xclose", pause: 2.5, react: { an: "crying+pain" } }),
      l("an", "Ừ. Anh không nghe. Đừng tha cho anh.", "You did. I didn't listen. Don't forgive me.", { emo: "crying+guilt", shot: "close", pause: 1.5 }),
      l("an", "Chăm sóc nó. Tao không xin gì khác.", "Look after her. I'm not asking for anything else.", { emo: "determined+crying", act: { an: "step" }, shot: "ots", react: { me: "crying+determined" } }),
      l("me", "Tôi không tha cho anh thay những người đó. Nhưng tôi hứa.", "I can't forgive you for them. But I promise.", { emo: "crying+determined", act: { me: "nod" }, shot: "close", pause: 1.5, react: { an: "relief" } }),
      l("linh", "Em ghét anh. …Em nhớ anh suốt mười bốn năm.", "I hate you. …I missed you for fourteen years.", { emo: "crying", int: 1, act: { linh: "hug_an" }, shot: "two", pause: 4, react: { an: "crying+gentle" } }),
      l("an", "Không cần gào lên mới là dũng cảm. Đi đi, nhỏ.", "You don't have to shout to be brave. Go, little one.", { emo: "gentle+crying+smile", act: { linh: "release", me: "hold_hand" }, shot: "xclose", pause: 2 }),
    ],
  },
  // =================================================================== Epilogue
  home_arrive: {
    cast: ["me", "linh"],
    card: ["Cửa chống nổ đóng lại. An giữ cần từ phía trong cho đến khi Lõi sập xuống. Anh không lên nữa.\n\nMỘT THÁNG SAU\nTập tài liệu cuối cùng được bán với giá 5.000.000 USD. Tên của Linh đã được xóa khỏi mọi trang.\nCô bỏ nghề. Đây là câu chuyện cô sẽ không bao giờ viết.", "The blast door closed. An held the lever from the far side until the Core came down. He did not come up.\n\nONE MONTH LATER\nThe last of the files sold for $5,000,000. Linh's name was removed from every page.\nShe quit. This is the one story she will never write."],
    lines: [
      l("linh", "Chị dậy rồi à? Em… không biết dùng cái bếp.", "You're up? I… don't know how the stove works.", { emo: "nervous+smile", shot: "two" }),
      l("me", "Để chị chỉ. Không ai bắt em phải biết hết trong một tháng đâu.", "I'll show you. Nobody expects you to learn everything in a month.", { emo: "gentle+smile", shot: "ots", react: { linh: "relief" } }),
    ],
  },
  breakfast: {
    cast: ["me", "linh"],
    lines: [
      l("linh", "Trứng này… có cần gào lên mới lật được không?", "This egg… do I have to shout at it to flip it?", { emo: "smile+nervous", shot: "close" }),
      l("me", "Không. Nhưng cháy thì được phép gào.", "No. But if it burns, you're allowed.", { emo: "smile", shot: "close", react: { linh: "smile" } }),
      l("linh", "Cháy rồi.", "It's burning.", { emo: "shock+smile", shot: "two", react: { me: "smile" } }),
    ],
  },
  eat: {
    cast: ["me", "linh"],
    lines: [
      l("linh", "Em thích ăn sáng cạnh cửa sổ. Ở dưới đó không có buổi sáng.", "I like breakfast by the window. There were no mornings down there.", { emo: "gentle+sad", shot: "close" }),
      l("me", "Vậy từ giờ cái ghế đó của em.", "Then that chair is yours from now on.", { emo: "gentle+smile", shot: "ots", react: { linh: "smile+relief" } }),
      l("linh", "Em muốn học vẽ. Vẽ thật, không phải vẽ cho bác sĩ xem.", "I want to learn to draw. Properly. Not for a doctor to read.", { emo: "focused+smile", shot: "two" }),
      l("me", "Thị trấn dưới kia có lớp tối thứ Năm. Chị đưa đi, hoặc em tự đi nếu muốn.", "There's a class in town on Thursday evenings. I'll drive you, or go by yourself if you'd like.", { emo: "gentle", shot: "close" }),
      l("linh", "…Em tự đi. Chị đón.", "…I'll go by myself. You pick me up.", { emo: "determined+smile", shot: "close", react: { me: "smile+relief" } }),
    ],
  },
  garden: {
    cast: ["me", "linh"],
    lines: [
      l("linh", "Cây này em trồng tuần trước. Nó chưa chết.", "I planted this one last week. It isn't dead.", { emo: "smile", shot: "two" }),
      l("me", "Giỏi hơn chị. Cây của chị toàn tự sát.", "You're better than me. My plants give up on purpose.", { emo: "smile", shot: "close", react: { linh: "smile" } }),
      l("linh", "Đi một vòng nữa nhé. Em thích tiếng sỏi.", "One more lap? I like the sound of the gravel.", { emo: "gentle", shot: "wide" }),
    ],
  },
  tv: {
    cast: ["me", "linh"],
    lines: [
      l("radio", "“…Quỹ Meridian bị điều tra. Cựu giám đốc Halcyon, ông V. Hale, đã bị tạm giữ…”", "“…The Meridian Fund is under investigation. Former Halcyon director V. Hale has been detained…”", { shot: "wide" }),
      l("linh", "Đổi kênh được không chị? Kênh có con rái cá.", "Can we change it? The channel with the otters.", { emo: "nervous+smile", shot: "close" }),
      l("me", "Rái cá thắng.", "Otters win.", { emo: "smile", shot: "close", react: { linh: "smile" } }),
    ],
  },
  book: {
    cast: ["me", "linh"],
    lines: [
      l("linh", "Đoạn này người chị bỏ đi. Đừng đọc tiếp.", "In this part the older sister leaves. Stop there.", { emo: "nervous+sad", shot: "close" }),
      l("me", "Chị đọc trước rồi. Chương sau chị ấy quay lại.", "I read ahead. She comes back in the next chapter.", { emo: "gentle", shot: "ots", react: { linh: "relief" } }),
      l("linh", "Chị đọc trước là gian lận.", "Reading ahead is cheating.", { emo: "smile", shot: "close", react: { me: "smile" } }),
    ],
  },
  insomnia: {
    cast: ["me", "linh"], gap: 1.1,
    lines: [
      l("me", "Lại không ngủ được à?", "Can't sleep again?", { emo: "gentle", shot: "two" }),
      l("linh", "Yên tĩnh quá. Em cứ đợi có người hát qua cửa.", "It's too quiet. I keep waiting for someone to sing through the door.", { emo: "sad+nervous", act: { linh: "lookdown" }, shot: "xclose", pause: 1.2 }),
      l("me", "Chị hát dở lắm. Nhưng chị ngồi được.", "I'm a terrible singer. But I can sit.", { emo: "gentle+smile", act: { me: "step" }, shot: "ots", react: { linh: "relief" } }),
      l("linh", "Ngồi là được rồi.", "Sitting is enough.", { emo: "relief+smile", act: { linh: "hug_me" }, shot: "two", pause: 3 }),
      l("me", "Ngủ đi. Cửa không khóa đâu.", "Sleep. The door isn't locked.", { emo: "gentle", act: { linh: "release" }, shot: "close" }),
    ],
  },
  boxes: {
    cast: ["me", "linh"],
    lines: [
      l("linh", "Cái áo mưa này…", "This raincoat…", { emo: "shock+sad", act: { linh: "lookdown" }, shot: "close", pause: 1.5 }),
      l("me", "Chị không biết nên vứt hay giữ. Em quyết định.", "I didn't know whether to keep it. You decide.", { emo: "gentle+sad", shot: "ots" }),
      l("linh", "Cất đi. Chưa phải hôm nay.", "Put it away. Not today.", { emo: "sad+determined", shot: "close", react: { me: "sad" } }),
    ],
  },
  memorial: {
    cast: ["me", "linh"], gap: 1,
    lines: [
      l("linh", "Em không biết đặt gì ở đây. Người ta đặt hoa cho người tốt.", "I don't know what to leave here. People bring flowers for good people.", { emo: "sad", act: { linh: "lookdown" }, shot: "close" }),
      l("me", "Người ta đặt hoa cho người họ nhớ. Hai chuyện khác nhau.", "People bring flowers for people they miss. Those are different things.", { emo: "gentle+sad", shot: "ots" }),
      l("linh", "Những người anh ấy… gia đình họ có đặt hoa không chị?", "The people he… do their families leave flowers?", { emo: "crying+guilt", shot: "xclose", pause: 1.4 }),
      l("me", "Có. Chị đã lập quỹ cho họ. Tiền đó không sửa được gì, nhưng không ai phải lo một mình.", "Yes. I set up a fund for them. Money fixes nothing, but none of them will have to manage alone.", { emo: "sad+determined", shot: "close", react: { linh: "crying+relief" } }),
    ],
  },
  finale: {
    cast: ["me", "linh"], gap: 1.1,
    lines: [
      l("linh", "Em vẫn chưa thể quên những gì anh ấy đã làm.", "I still can't forget what he did.", { emo: "sad", act: { linh: "lookaway" }, shot: "two", pause: 2 }),
      l("me", "Em không cần phải ép bản thân quên.", "You don't have to force yourself to forget.", { emo: "gentle+sad", shot: "close", pause: 1.8 }),
      l("linh", "Nhưng em cũng không muốn quên anh ấy.", "But I don't want to forget him either.", { emo: "crying", int: 0.7, shot: "xclose", pause: 2, react: { me: "sad+gentle" } }),
      l("me", "Chị hiểu.", "I understand.", { emo: "gentle", act: { me: "hold_hand" }, shot: "hands", pause: 3 }),
      l("linh", "Cảm ơn chị vì đã ở lại.", "Thank you for staying.", { emo: "relief+smile+crying", act: { linh: "hug_me" }, shot: "two", pause: 5, react: { me: "smile+crying" } }),
    ],
  },
  bad_room: {
    cast: ["me"],
    card: ["KẾT CỤC XẤU — Sau đêm ở Aurelia", "BAD ENDING — After the night at Aurelia"],
    lines: [
      l("me", "Ba trăm mười hai người. Mình cầm máy ảnh suốt.", "Three hundred and twelve people. I held the camera the whole time.", { emo: "sad+guilt", act: { me: "lookdown" }, shot: "xclose", pause: 2 }),
      l("me", "Câu chuyện chưa kết thúc. Mình chỉ… chưa đủ can đảm đi tiếp.", "The story isn't over. I just… haven't had the courage to go on.", { emo: "sad", shot: "close" }),
    ],
  },
};

/** Short spoken reactions during play, not cinematics. */
export const BARKS: Record<string, [Who, string, string]> = {
  an_warn_listener: ["an", "Đứng lại. Nó nghe được. Khom xuống.", "Stop. It can hear you. Get low."],
  an_warn: ["an", "Có thứ gì đó. Sau lưng tao.", "Something's here. Behind me."],
  an_protect: ["an", "Tránh ra! Chạy đi!", "Move! Run!"],
  an_pull: ["an", "Dậy. Tao giữ nó rồi.", "Up. I've got it."],
  an_tired: ["an", "…Tao không đỡ thêm được cái nữa đâu.", "…I can't take another one of those."],
  an_check: ["an", "Ổn không, Linh?", "All right, Linh?"],
  linh_warn: ["linh", "Chị ơi — nghe kìa. Bên kia.", "Listen — over there."],
  linh_fake: ["linh", "Đó không phải người. Nó lấy hơi sai chỗ.", "That isn't a person. It breathes in the wrong places."],
  linh_fear: ["linh", "Em sợ… đừng buông tay.", "I'm scared… don't let go."],
  linh_hide: ["linh", "Em trốn đây.", "I'll hide here."],
  linh_water: ["linh", "Nước đang chuyển động. Đừng xuống!", "The water's moving. Don't go in!"],
  linh_behind: ["linh", "Chị đợi em với…", "Wait for me…"],
  linh_sea: ["linh", "Biển có to hơn cả thị trấn này không chị?", "Is the sea bigger than this whole town?"],
  me_sea: ["me", "To hơn nhiều. Rồi em sẽ thấy.", "Much bigger. You'll see."],
  an_argue: ["an", "Mày chụp đủ chưa?", "Got enough pictures?"],
  me_argue: ["me", "Lần này tôi không mang máy để bán.", "This time the camera isn't for selling."],
  fake_1: ["fake", "Chị ơi, em ở trong này…", "Over here, I'm in here…"],
  fake_2: ["fake", "Anh An… cứu em…", "An… help me…"],
  lam_hunt: ["lam", "Về phòng đi các cháu…", "Back to your rooms, children…"],
  lam_close: ["lam", "Hết giờ… thăm bệnh.", "Visiting hours… are over."],
};
