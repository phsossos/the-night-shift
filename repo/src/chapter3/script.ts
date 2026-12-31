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
      l("radio", "…Đừng cúp máy. Cô đang ở gần biển báo đầu thị trấn phải không? Đến đó một mình.", "…Don't hang up. You're near the town sign, aren't you? Come there alone.", { shot: "reveal", react: { me: "nervous+suspicious" }, pause: 1.2 }),
      l("me", "Giọng này… Không thể nào. Anh đang bị áp giải mà.", "That voice… No. You're supposed to be in custody.", { emo: "shock+fear", int: 0.8, shot: "xclose", act: { me: "lookdown", an: "step" }, pause: 0.8 }),
      l("an", "Đừng gọi cho ai cả. Nghe tao nói hết đã.", "Don't call anyone. Just hear me out.", { emo: "focused+nervous", act: { me: "back" }, shot: "two", react: { me: "fear+suspicious" } }),
      l("me", "Anh vừa trốn khỏi xe áp giải rồi gọi cho tôi. Anh nghĩ tôi sẽ bình tĩnh nghe anh nói chắc?", "You just escaped a prison transport and called me. You really think I'll calmly hear you out?", { emo: "angry+fear", int: 0.6, shot: "ots" }),
      l("an", "Xem cái này trước đã.", "Look at this first.", { emo: "guilt", act: { an: "photo" }, shot: "photo", react: { me: "focused" }, pause: 1.6 }),
      l("an", "…Linh. Em gái tao. Tao tưởng nó chết rồi. Nhưng hồ sơ nói nó vẫn có thể còn sống. Ngay bên dưới thị trấn này.", "…Linh. My sister. I thought she was dead. But the file says she might still be alive. Right beneath this town.", { emo: "guilt+sad", shot: "xclose", react: { me: "sad+suspicious" }, pause: 1.4 }),
      l("me", "Tại sao tôi phải tin lời một kẻ giết người?", "Why should I believe a murderer?", { emo: "suspicious+angry", act: { me: "shake" }, shot: "close", react: { an: "guilt" } }),
      l("an", "Đừng tin tao. Cứ nhớ lại tờ giấy người ta thấy trong túi vật chứng của cô. “Meridian — Cơ sở Hai.”", "Don't believe me. Remember the page they found in your evidence bag. “Meridian — Site Two.”", { emo: "determined", act: { an: "lookdown" }, shot: "ots" }),
      l("me", "Được. Tôi sẽ đi vì cô ấy, không phải vì anh.", "All right. I'll go for her. Not for you.", { emo: "determined+suspicious", act: { me: "nod" }, shot: "two", react: { an: "relief" } }),
    ],
  },
  opening_simp: {
    cast: ["me", "an"], gap: 1.6,
    card: ["Tin nhắn đến lúc 03:12: “Cơ sở Hai đã thức.” Thỏa thuận trên sân thượng vẫn còn hiệu lực. Hắn dẫn đường.", "The message came at 03:12: “Site Two is awake.” The deal made on the rooftop still held. He led the way."],
    lines: [
      l("an", "Tới rồi. Hollow Creek.", "We're here. Hollow Creek.", { emo: "focused", shot: "reveal", pause: 0.8 }),
      l("me", "Anh lái xe suốt đêm mà chẳng nói gì. Giờ nói cho tôi biết đi.", "You've driven all night without saying a word. Start talking.", { emo: "neutral+gentle", int: 0.5, act: { me: "walk", an: "walk" }, shot: "track" }),
      l("an", "Em gái tao tên Linh. Họ gây mê cả hai anh em. Tao tỉnh lại trước và trốn được. Còn nó thì bị giữ lại.", "My sister is Linh. They drugged both of us. I woke up first and got out. They kept her.", { emo: "sad+guilt", act: { me: "walk", an: "walk" }, shot: "track", react: { me: "sad" } }),
      l("an", "Đây là thứ duy nhất của nó mà tao còn giữ được.", "This is the only thing of hers I managed to keep.", { emo: "sad", act: { an: "photo" }, shot: "photo", react: { me: "gentle" }, pause: 1.6 }),
      l("me", "Trong băng nó bảo anh đừng trở thành giống họ. Nó vẫn nhớ anh.", "On the tape, she told you not to become like them. She still remembers you.", { emo: "gentle", act: { an: "release" }, shot: "ots", react: { an: "guilt+sad" } }),
      l("an", "…Chính vì thế tao mới không biết phải đối mặt với nó thế nào.", "…That's exactly why I don't know how to face her.", { emo: "guilt", act: { an: "lookdown" }, shot: "xclose", pause: 1.6 }),
      l("me", "Vậy tìm cô ấy trước đã. Đi thôi.", "Then we find her first. Come on.", { emo: "determined", act: { me: "walk", an: "walk" }, shot: "track", react: { an: "determined" } }),
    ],
  },
  opening_true: {
    cast: ["me", "an"], gap: 1.3, start: { me: "kneel", an: "kneel" },
    card: ["Tầng ngầm 4 sập. Nước cuốn cả hai vào đường ống xả. Không biết bao lâu sau…", "Sublevel 4 collapsed. The water swept them both into the drain. Some unknown time later…"],
    lines: [
      l("me", "Hộc… hộc… Tôi… không thở nổi…", "Hh… I… I can't breathe…", { emo: "pain+fear", act: { me: "tremble" }, shot: "xclose", react: { an: "pain" }, pause: 1.2 }),
      l("an", "Cứ ho ra đi… chậm thôi… khụ…", "Come on, cough it out… slowly… ngh…", { emo: "pain+focused", act: { an: "reach" }, shot: "two", react: { me: "pain" } }),
      l("me", "Sườn anh… máu chảy nhiều quá.", "Your side… you're bleeding badly.", { emo: "fear+gentle", act: { me: "stand" }, shot: "ots", react: { an: "pain" } }),
      l("an", "Kệ nó. Lo cho cô trước đi.", "Forget it. Worry about yourself.", { emo: "angry+pain", act: { an: "lookaway" }, shot: "close", pause: 0.6 }),
      l("me", "Đưa tay đây. Tôi kéo anh dậy.", "Give me your hand. I'll help you up.", { emo: "determined+gentle", act: { me: "help_up" }, shot: "two", react: { an: "suspicious" }, pause: 1.8 }),
      l("an", "Khoan… tấm ảnh… vẫn còn đây.", "Wait… the photo… I've still got it.", { emo: "relief+sad", act: { an: "photo" }, shot: "photo", react: { me: "gentle" }, pause: 1.6 }),
      l("me", "Em gái anh à?", "Your sister?", { emo: "gentle+sad", shot: "close", react: { an: "guilt" } }),
      l("an", "Nhìn kìa. Tháp chuông đó… Chúng ta bị cuốn thẳng tới Hollow Creek rồi.", "Look. That bell tower… The current brought us straight to Hollow Creek.", { emo: "shock+focused", act: { an: "release" }, shot: "reveal", react: { me: "fear+focused" }, pause: 1.4 }),
    ],
  },
  // =================================================================== Act I
  radio: {
    cast: ["me", "an"],
    lines: [
      l("radio", "…cư dân Hollow Creek phải sơ tán trước sáu giờ. Sự cố tại khu công nghiệp đã được kiểm soát…", "…residents of Hollow Creek must evacuate by six. The industrial incident has been contained…", { shot: "wide" }),
      l("radio", "…nhắc lại… Linh… Linh… đến giờ đi ngủ rồi…", "…repeating… Linh… Linh… it's time for bed…", { react: { an: "shock+pain", me: "fear" }, act: { an: "step" }, shot: "close" }),
      l("an", "Tắt nó đi.", "Turn it off.", { emo: "angry+pain", act: { an: "turnaway" }, shot: "xclose" }),
      l("me", "Đó là bản tin cũ. Sao lại có tên Linh trong đó?", "That's an old broadcast. Why is Linh's name in it?", { emo: "fear+focused", shot: "two" }),
      l("an", "Không ai cả. Nó tự học được cái tên đó.", "No one put it there. It learned the name.", { emo: "suspicious+fear", shot: "ots", pause: 1 }),
      l("an", "Trạm xử lý nước ở cuối thị trấn. Lối xuống nằm bên dưới đó. Muốn mở phải có điện và thẻ ra vào.", "The water plant at the edge of town. The entrance is beneath it. We'll need power and an access card.", { emo: "focused", shot: "two" }),
    ],
  },
  phone: {
    cast: ["me"],
    lines: [
      l("fake", "Con ơi, mẹ để cơm trên bàn. Đừng xuống tầng hầm nhé.", "Sweetheart, dinner's on the table. Don't go down to the basement.", { shot: "close", react: { me: "nervous" } }),
      l("fake", "Con ơi… cô phóng viên ơi… Cô được trả bao nhiêu để im lặng vậy?", "Sweetheart… Miss reporter… How much did they pay you to keep quiet?", { react: { me: "shock+fear" }, shot: "xclose", pause: 1.5 }),
      l("me", "…Nó biết mình là ai.", "…It knows who I am.", { emo: "fear", act: { me: "back" }, shot: "close" }),
    ],
  },
  card: {
    cast: ["me", "an"],
    lines: [
      l("an", "Tay cô đang run kìa.", "Your hands are shaking.", { emo: "focused", int: 0.5, act: { me: "tremble" }, shot: "two" }),
      l("me", "Trường tiểu học… Bàn ghế nhỏ xíu. Mà có thứ gì đó đang nghe lén.", "An elementary school… The desks are tiny. And something is listening.", { emo: "fear+sad", shot: "close" }),
      l("an", "Hồi đó tao cũng từng muốn được đi học.", "I used to wish I could go to school.", { emo: "sad", act: { an: "lookaway" }, shot: "xclose", pause: 1.4, react: { me: "sad+gentle" } }),
      l("an", "Đi thôi. Trạm xử lý nước.", "Come on. The water plant.", { emo: "focused", act: { an: "turnaway" }, shot: "two" }),
    ],
  },
  // =================================================================== Act II
  drained: {
    cast: ["me", "an"],
    lines: [
      l("me", "Nước rút rồi. Có cửa sập ở đây.", "The water's drained. There's a hatch here.", { emo: "relief", shot: "two" }),
      l("an", "Xuống dưới thì nói nhỏ thôi. Và đừng gọi tên tao.", "Keep your voice down down there. And don't say my name.", { emo: "nervous+determined", act: { an: "step" }, shot: "close" }),
      l("me", "Tại sao?", "Why?", { emo: "suspicious", shot: "close" }),
      l("an", "Vì nó sẽ nhớ giọng cô. Rồi lần sau nó sẽ gọi lại.", "Because it'll remember your voice. And next time, it'll call you back.", { emo: "fear", int: 0.6, shot: "xclose", pause: 1 }),
    ],
  },
  deep_power: {
    cast: ["me", "an"],
    lines: [
      l("an", "Có điện rồi. Thang máy ở phía trước.", "Power's back. The lift is up ahead.", { emo: "focused", shot: "two" }),
      l("me", "Từ lúc xuống đây, anh cứ chắn giữa tôi và thứ đó.", "You've been putting yourself between me and that thing since we got down here.", { emo: "gentle+suspicious", shot: "ots" }),
      l("an", "Quen rồi. Hồi trước tao cũng luôn đứng chắn trước mặt Linh.", "Habit. I used to do the same for Linh.", { emo: "sad", act: { an: "lookdown" }, shot: "xclose", pause: 1.2, react: { me: "sad" } }),
    ],
  },
  // =================================================================== Act III
  enter_laba: {
    cast: ["me", "an"],
    lines: [
      l("an", "Mùi này… thuốc sát trùng với kẹo dâu.", "That smell… disinfectant and strawberry candy.", { emo: "pain+fear", act: { an: "tremble" }, shot: "xclose" }),
      l("me", "Kẹo à?", "Candy?", { emo: "nervous", shot: "close" }),
      l("an", "Ngày nào ngoan, họ cũng cho nó một viên.", "They used to give her one when she behaved.", { emo: "angry+sad", act: { an: "turnaway" }, shot: "two", pause: 1, react: { me: "shock+sad" } }),
    ],
  },
  file10: {
    cast: ["me", "an"], gap: 1.3,
    lines: [
      l("me", "Đối tượng số 10. Chuyển đến Cơ sở Hai lúc bảy tuổi. “Khả năng tiếp nhận ổn định. Tiếp tục cách ly.” Lần cập nhật gần nhất… mới tháng trước.", "Subject 10. Transferred to Site Two at age seven. “Stable receiver. Maintain isolation.” The latest entry… was last month.", { emo: "shock+focused", shot: "close", react: { an: "shock" } }),
      l("an", "Đưa tao xem.", "Let me see.", { emo: "nervous", act: { an: "reach" }, shot: "hands" }),
      l("an", "Mười bốn năm rồi. Tao cứ tưởng nó chết. Tao đã… đã làm tất cả những chuyện đó vì nghĩ mình chẳng còn gì để mất.", "Fourteen years. I thought she was dead. I… I did all those things because I believed I had nothing left to lose.", { emo: "crying+guilt", int: 0.8, act: { an: "lookdown" }, shot: "xclose", pause: 2, react: { me: "sad+suspicious" } }),
      l("me", "Những gì anh đã làm, sau này anh phải chịu trách nhiệm. Nhưng lúc này Linh vẫn đang đợi.", "You'll have to answer for what you've done. But right now, Linh is waiting.", { emo: "determined+sad", act: { me: "step" }, shot: "ots" }),
      l("an", "…Ừ.", "…Yeah.", { emo: "guilt+determined", act: { an: "nod" }, shot: "close" }),
    ],
  },
  // =================================================================== Act IV
  reunion: {
    cast: ["me", "an", "linh"], gap: 2.4,
    lines: [
      l("linh", "Đừng lại gần… Các người là ai? Hay lại là thứ giả giọng nữa?", "Don't come closer… Who are you? Are you another one pretending to be human?", { emo: "fear+nervous", act: { linh: "back" }, shot: "close", pause: 0.8 }),
      l("me", "Tôi không phải thứ đó. Tôi là người thật. Nhìn tay tôi này… tôi cũng đang run.", "I'm not one of those things. I'm real. Look at my hands… I'm shaking too.", { emo: "gentle+nervous", act: { me: "kneel" }, shot: "ots", react: { linh: "suspicious+fear" } }),
      l("linh", "…Nó không run như vậy.", "…It never shakes like that.", { emo: "nervous", act: { linh: "lookat" }, shot: "close", pause: 1 }),
      l("an", "Linh…", "Linh…", { emo: "shock+crying", int: 0.7, act: { me: "stand", an: "step" }, shot: "xclose", pause: 1.8, react: { linh: "shock" } }),
      l("linh", "…Anh An?", "…An?", { emo: "shock+crying", shot: "xclose", pause: 1.2, react: { an: "crying+smile" } }),
      l("linh", "Anh cao quá… Trong trí nhớ của em, anh vẫn chỉ cao đến đây thôi.", "You're so tall… In my memory, you were still only this tall.", { emo: "crying+smile", shot: "ots" }),
      l("an", "Anh đã tìm em. Anh chưa từng thôi tìm em.", "I looked for you. I never stopped.", { emo: "crying+relief", act: { an: "reach" }, shot: "close", react: { linh: "crying" } }),
      l("linh", "Em biết… Em vẫn tin anh sẽ tìm được em.", "I know… I kept believing you'd find me.", { emo: "crying+relief", act: { linh: "hug_an" }, shot: "two", pause: 3.5, react: { me: "relief+sad" } }),
      l("an", "…Anh xin lỗi. Anh để em phải chờ lâu quá.", "…I'm sorry. I kept you waiting so long.", { emo: "crying+guilt", shot: "close", pause: 2.5, react: { linh: "crying+gentle" } }),
      l("me", "Cứ từ từ. Em thử đứng được không?", "Take your time. Do you think you can stand?", { emo: "gentle+smile", act: { linh: "release", me: "step" }, shot: "wide" }),
      l("linh", "Chân em yếu quá… Chị là ai vậy?", "My legs are weak… Who are you?", { emo: "nervous", act: { me: "help_up" }, shot: "two" }),
      l("me", "Chị đi cùng anh em. Chị từng làm phóng viên.", "I came here with your brother. I used to be a reporter.", { emo: "gentle", act: { me: "hold_hand" }, shot: "hands", react: { linh: "relief+nervous" } }),
      l("linh", "Tay chị ấm thật.", "Your hand is warm.", { emo: "smile+nervous", int: 0.6, shot: "xclose", pause: 1.5 }),
      l("linh", "Cửa mở rồi, nó sẽ biết ngay. Mình phải qua khu ngập nước. Lối lên duy nhất nằm ở khu Lõi.", "It'll know the door is open. We have to cross the flooded sector. The only way back up is through the Core.", { emo: "fear+focused", act: { linh: "release" }, shot: "close", react: { an: "determined", me: "focused" } }),
    ],
  },
  // =================================================================== Act V
  enter_flooded: {
    cast: ["me", "an", "linh"],
    lines: [
      l("linh", "Ở bên ngoài… mọi người vẫn ăn kem chứ chị?", "Outside… do people still eat ice cream?", { emo: "nervous+gentle", act: { linh: "lookat" }, shot: "two" }),
      l("me", "Có chứ. Nhiều vị lắm. Ra khỏi đây, chị mua cho em.", "They do. Lots of flavours. I'll get you some when we're out.", { emo: "smile+gentle", shot: "close", react: { linh: "smile" } }),
      l("linh", "Đừng mua vị dâu nhé.", "Just not strawberry.", { emo: "sad+smile", shot: "xclose", pause: 1.4, react: { me: "sad", an: "guilt" } }),
      l("an", "Đừng xuống nước. Có thứ gì đó ở dưới.", "Stay out of the water. There's something underneath.", { emo: "focused+suspicious", act: { an: "shield" }, shot: "wide" }),
    ],
  },
  linh_path: {
    cast: ["me", "linh"], gap: 1.2,
    lines: [
      l("linh", "Sau tấm lưới có lối dành cho y tá. Em từng đếm tiếng bước chân của họ qua tường: hai mươi mốt bước, rồi rẽ.", "There's a nurses' passage behind the mesh. I used to count their footsteps through the wall: twenty-one steps, then a turn.", { emo: "focused", shot: "close" }),
      l("me", "Em vẫn nhớ được sao?", "You still remember all that?", { emo: "shock+gentle", shot: "ots" }),
      l("linh", "Ở trong đó chẳng có gì để làm ngoài nghe ngóng. Em quen rồi.", "There was nothing to do in there except listen. I got used to it.", { emo: "sad+determined", shot: "two", react: { me: "sad+gentle" } }),
    ],
  },
  lastshift: {
    cast: ["me", "an", "linh"],
    lines: [
      l("lam", "“Ca trực số 9.412. Tôi là Lâm, người gác đêm. Bác sĩ nói bộ khung sẽ giữ tôi tỉnh táo. Tôi đã đồng ý. Phải có người giữ cánh cửa này, không để những thứ bên dưới chạm tới bọn trẻ.”", "“Shift 9,412. I'm Lâm, the night watchman. The doctor says the frame will keep me awake. I agreed. Someone has to hold this door so the things below can't reach the children.”", { shot: "wide" }),
      l("lam", "“…Nếu ai đó tìm thấy bản ghi này: hãy tắt Lõi, tín hiệu sẽ chấm dứt. Nhưng bộ khung của tôi sẽ không biết ca trực đã kết thúc. Đừng trách nó. Nó chỉ đang tiếp tục canh gác.”", "“…If anyone finds this recording: shut down the Core and the signal will stop. But my frame won't know the shift is over. Don't blame it. It's only trying to keep watch.”", { shot: "close", react: { me: "sad+fear", linh: "crying", an: "focused" }, pause: 1.5 }),
      l("linh", "Chú Lâm… Chú ấy từng hát cho em ngủ qua cánh cửa kia.", "Mr. Lâm… He used to sing me to sleep through that door.", { emo: "crying", act: { linh: "lookdown" }, shot: "xclose", pause: 1.6, react: { an: "sad" } }),
    ],
  },
  warden_wakes: {
    cast: ["me", "an", "linh"],
    lines: [
      l("lam", "…Hết… giờ thăm bệnh…", "…Visiting… hours are over…", { shot: "wide", pause: 1.5, react: { me: "shock+fear", linh: "fear", an: "shock" } }),
      l("linh", "Chú ấy không nhận ra em nữa rồi.", "He doesn't recognize me anymore.", { emo: "fear+crying", act: { linh: "back" }, shot: "xclose" }),
      l("an", "Đưa Linh đi. Ngay!", "Get Linh out. Now!", { emo: "determined+fear", act: { an: "shield", me: "hold_hand" }, shot: "close" }),
    ],
  },
  // =================================================================== Act VI
  sacrifice: {
    cast: ["me", "an", "linh"], gap: 2,
    lines: [
      l("an", "Cửa này không tự khóa được. Phải có người giữ cần gạt ở phía bên kia.", "This door won't lock by itself. Someone has to hold the lever on the other side.", { emo: "determined", shot: "wide", react: { linh: "shock", me: "shock+fear" } }),
      l("linh", "Không… Không, mình tìm đường khác đi. Chị nói với anh ấy đi!", "No… No, we can find another way. Please, tell him!", { emo: "fear+crying", act: { linh: "step" }, shot: "close", react: { an: "guilt" } }),
      l("an", "Linh, nghe anh nói. Anh không còn là người em vẫn nhớ nữa.", "Linh, listen to me. I'm not the person you remember.", { emo: "guilt+determined", act: { an: "lookdown" }, shot: "xclose", pause: 1.6 }),
      l("an", "Anh đã giết người.", "I've killed people.", { emo: "guilt", int: 1, act: { an: "lookat" }, shot: "xclose", pause: 3.5, react: { linh: "shock", me: "sad" } }),
      l("linh", "…Anh vừa nói gì cơ?", "…What did you just say?", { emo: "shock", int: 1, shot: "xclose", pause: 1.5 }),
      l("an", "Rất nhiều người. Không phải ai cũng là bác sĩ hay người của St. Aubrey. Có người chỉ vô tình ở nhầm chỗ. Có người đã van xin anh dừng lại.", "A lot of people. They weren't all doctors or St. Aubrey staff. Some were simply in the wrong place. Some begged me to stop.", { emo: "guilt+pain", act: { an: "lookaway" }, shot: "close", pause: 2, react: { linh: "crying+fear" } }),
      l("linh", "Vậy… không phải ai anh giết cũng làm cho St. Aubrey sao? Có những người hoàn toàn vô tội à?", "So… not everyone you killed worked for St. Aubrey? Some of them were innocent?", { emo: "crying", int: 1, act: { linh: "reach" }, shot: "ots" }),
      l("an", "Có thể thứ đó đã thì thầm trong đầu anh. Nhưng người ra tay là anh. Anh không thể đổ lỗi cho nó.", "Maybe that thing whispered in my head. But I was the one who did it. I can't blame the thing for my choices.", { emo: "guilt+crying", act: { an: "shake" }, shot: "hands", pause: 2.5, react: { linh: "crying", me: "sad" } }),
      l("linh", "Em đã từng bảo anh đừng trở thành giống họ…", "I told you not to become like them…", { emo: "crying+angry", int: 1, act: { linh: "back" }, shot: "xclose", pause: 2.5, react: { an: "crying+pain" } }),
      l("an", "Ừ. Em đã nói rồi. Anh không nghe. Đừng tha thứ cho anh.", "You did. I didn't listen. Don't forgive me.", { emo: "crying+guilt", shot: "close", pause: 1.5 }),
      l("an", "Làm ơn chăm sóc Linh giúp tao. Tao không còn gì để nhờ cô nữa.", "Please look after Linh for me. I have nothing else to ask of you.", { emo: "determined+crying", act: { an: "step" }, shot: "ots", react: { me: "crying+determined" } }),
      l("me", "Tôi không có quyền tha thứ thay những người anh đã làm hại. Nhưng tôi hứa sẽ chăm sóc Linh.", "I can't forgive you on behalf of the people you hurt. But I promise I'll take care of Linh.", { emo: "crying+determined", act: { me: "nod" }, shot: "close", pause: 1.5, react: { an: "relief" } }),
      l("linh", "Em giận anh… Em giận anh lắm. Nhưng em đã nhớ anh suốt mười bốn năm.", "I hate you… I'm so angry with you. But I missed you for fourteen years.", { emo: "crying", int: 1, act: { linh: "hug_an" }, shot: "two", pause: 4, react: { an: "crying+gentle" } }),
      l("an", "Em không cần phải gồng lên đâu. Đi đi, Linh. Sống tiếp nhé.", "You don't have to be brave for me. Go, Linh. Keep living.", { emo: "gentle+crying+smile", act: { linh: "release", me: "hold_hand" }, shot: "xclose", pause: 2 }),
    ],
  },
  // =================================================================== Epilogue
  home_arrive: {
    cast: ["me", "linh"],
    card: ["Cửa chống nổ đóng lại. An giữ cần từ phía trong cho đến khi Lõi sập xuống. Anh không lên nữa.\n\nMỘT THÁNG SAU\nTập tài liệu cuối cùng được bán với giá 5.000.000 USD. Tên của Linh đã được xóa khỏi mọi trang.\nCô bỏ nghề. Đây là câu chuyện cô sẽ không bao giờ viết.", "The blast door closed. An held the lever from the far side until the Core came down. He did not come up.\n\nONE MONTH LATER\nThe last of the files sold for $5,000,000. Linh's name was removed from every page.\nShe quit. This is the one story she will never write."],
    lines: [
      l("linh", "Chị dậy rồi à? Em định làm bữa sáng, nhưng hình như em không biết bật cái bếp.", "You're up? I was trying to make breakfast, but I can't seem to work the stove.", { emo: "nervous+smile", shot: "two" }),
      l("me", "Để chị chỉ cho. Mới có một tháng thôi, em không cần phải biết hết mọi thứ ngay đâu.", "I'll show you. It's only been a month. You don't have to figure everything out at once.", { emo: "gentle+smile", shot: "ots", react: { linh: "relief" } }),
    ],
  },
  breakfast: {
    cast: ["me", "linh"],
    lines: [
      l("linh", "Cái trứng này… em phải quát nó thì nó mới chịu lật à?", "This egg… do I have to yell at it to make it flip?", { emo: "smile+nervous", shot: "close" }),
      l("me", "Không. Nhưng nếu cháy thì em có quyền mắng nó.", "No. But if it burns, you can give it a telling-off.", { emo: "smile", shot: "close", react: { linh: "smile" } }),
      l("linh", "Cháy mất rồi chị ơi.", "It's burning, sis.", { emo: "shock+smile", shot: "two", react: { me: "smile" } }),
    ],
  },
  eat: {
    cast: ["me", "linh"],
    lines: [
      l("linh", "Em thích ăn sáng cạnh cửa sổ. Dưới đó chẳng bao giờ biết là sáng hay tối.", "I like having breakfast by the window. Down there, I could never tell morning from night.", { emo: "gentle+sad", shot: "close" }),
      l("me", "Vậy từ giờ chỗ cạnh cửa sổ là của em nhé.", "Then the seat by the window is yours.", { emo: "gentle+smile", shot: "ots", react: { linh: "smile+relief" } }),
      l("linh", "Em muốn học vẽ thật sự. Vẽ thứ em thích, chứ không phải để bác sĩ xem rồi ghi vào hồ sơ.", "I want to learn to draw for real. Things I like, not pictures for a doctor to inspect and write up.", { emo: "focused+smile", shot: "two" }),
      l("me", "Ở thị trấn có lớp vẽ tối thứ Năm. Chị có thể đưa em đi. Khi nào muốn tự đi thì cứ nói chị.", "There is an art class in town on Thursday evenings. I can take you, and when you feel ready to go alone, just tell me.", { emo: "gentle", shot: "close" }),
      l("linh", "…Em muốn thử tự đi. Tan học chị đến đón em nhé?", "…I want to try going on my own. Will you pick me up after class?", { emo: "determined+smile", shot: "close", react: { me: "smile+relief" } }),
    ],
  },
  garden: {
    cast: ["me", "linh"],
    lines: [
      l("linh", "Cây này em trồng tuần trước. Vẫn sống được này.", "I planted this one last week. Look, it is still alive.", { emo: "smile", shot: "two" }),
      l("me", "Em chăm cây còn khéo hơn chị. Cây chị chắc thấy chị là tự héo mất.", "You are better at this than I am. My plants probably wilt the moment they see me coming.", { emo: "smile", shot: "close", react: { linh: "smile" } }),
      l("linh", "Mình đi thêm một vòng nữa nhé? Em thích nghe tiếng sỏi dưới chân.", "One more lap? I like the sound of the gravel under our feet.", { emo: "gentle", shot: "wide" }),
    ],
  },
  tv: {
    cast: ["me", "linh"],
    lines: [
      l("radio", "…Quỹ Meridian đang bị điều tra. Cựu giám đốc Halcyon, V. Hale, đã bị tạm giữ…", "…The Meridian Fund is under investigation. Former Halcyon director V. Hale has been detained…", { shot: "wide" }),
      l("linh", "Chị đổi kênh được không? Kênh có mấy con rái cá ấy.", "Can we change the channel? The one with the otters, please.", { emo: "nervous+smile", shot: "close" }),
      l("me", "Được rồi, rái cá thắng.", "All right. Otters win.", { emo: "smile", shot: "close", react: { linh: "smile" } }),
    ],
  },
  book: {
    cast: ["me", "linh"],
    lines: [
      l("linh", "Đến đoạn người chị bỏ đi rồi. Mình dừng ở đây nhé.", "This is the part where the older sister leaves. Can we stop here?", { emo: "nervous+sad", shot: "close" }),
      l("me", "Chị đọc trước rồi. Sang chương sau chị ấy quay về mà.", "I read ahead. She comes back in the next chapter.", { emo: "gentle", shot: "ots", react: { linh: "relief" } }),
      l("linh", "Chị đọc trước là gian lận đó.", "Reading ahead is cheating.", { emo: "smile", shot: "close", react: { me: "smile" } }),
    ],
  },
  insomnia: {
    cast: ["me", "linh"], gap: 1.1,
    lines: [
      l("me", "Lại khó ngủ à em?", "Can't sleep again?", { emo: "gentle", shot: "two" }),
      l("linh", "Yên tĩnh quá. Em cứ có cảm giác sắp nghe ai đó hát qua khe cửa.", "It is too quiet. I keep expecting to hear someone singing through the door.", { emo: "sad+nervous", act: { linh: "lookdown" }, shot: "xclose", pause: 1.2 }),
      l("me", "Chị hát dở tệ. Nhưng chị có thể ngồi đây với em.", "I am a terrible singer. But I can sit here with you.", { emo: "gentle+smile", act: { me: "step" }, shot: "ots", react: { linh: "relief" } }),
      l("linh", "Chị ngồi đây là được rồi.", "Just having you here is enough.", { emo: "relief+smile", act: { linh: "hug_me" }, shot: "two", pause: 3 }),
      l("me", "Ngủ đi nhé. Cửa không khóa đâu, em cần chị thì cứ gọi.", "Try to sleep. The door is not locked. Call me if you need anything.", { emo: "gentle", act: { linh: "release" }, shot: "close" }),
    ],
  },
  boxes: {
    cast: ["me", "linh"],
    lines: [
      l("linh", "Cái áo mưa này…", "This raincoat…", { emo: "shock+sad", act: { linh: "lookdown" }, shot: "close", pause: 1.5 }),
      l("me", "Chị không biết nên giữ lại hay cất đi. Em muốn thế nào thì chị làm thế ấy.", "I did not know whether to keep it or put it away. It is up to you.", { emo: "gentle+sad", shot: "ots" }),
      l("linh", "Cất nó đi chị. Hôm nay em chưa muốn nhìn thấy.", "Put it away, please. I am not ready to see it today.", { emo: "sad+determined", shot: "close", react: { me: "sad" } }),
    ],
  },
  memorial: {
    cast: ["me", "linh"], gap: 1,
    lines: [
      l("linh", "Em không biết nên đặt gì ở đây. Người ta thường mang hoa đến cho người tốt, phải không chị?", "I do not know what to leave here. People usually bring flowers for good people, right?", { emo: "sad", act: { linh: "lookdown" }, shot: "close" }),
      l("me", "Người ta cũng mang hoa đến cho người mình nhớ. Hai chuyện đó không nhất thiết phải giống nhau.", "People also bring flowers for someone they miss. Those are not necessarily the same thing.", { emo: "gentle+sad", shot: "ots" }),
      l("linh", "Những người anh ấy… gia đình họ có biết không chị? Có đến thăm mộ họ không?", "The people he… do their families know? Do they get to visit their graves?", { emo: "crying+guilt", shot: "xclose", pause: 1.4 }),
      l("me", "Một số gia đình đã biết. Chị lập một quỹ hỗ trợ họ. Tiền không thể trả lại người thân cho họ, nhưng ít nhất họ sẽ không phải xoay xở một mình.", "Some of the families know. I set up a fund to help them. Money cannot bring anyone back, but at least they will not have to face everything alone.", { emo: "sad+determined", shot: "close", react: { linh: "crying+relief" } }),
    ],
  },
  finale: {
    cast: ["me", "linh"], gap: 1.1,
    lines: [
      l("linh", "Em vẫn không thể quên những gì anh ấy đã làm.", "I still can't forget what he did.", { emo: "sad", act: { linh: "lookaway" }, shot: "two", pause: 2 }),
      l("me", "Em không cần ép mình phải quên.", "You don't have to force yourself to forget.", { emo: "gentle+sad", shot: "close", pause: 1.8 }),
      l("linh", "Nhưng em cũng không muốn quên anh ấy.", "But I don't want to forget him either.", { emo: "crying", int: 0.7, shot: "xclose", pause: 2, react: { me: "sad+gentle" } }),
      l("me", "Chị hiểu.", "I understand.", { emo: "gentle", act: { me: "hold_hand" }, shot: "hands", pause: 3 }),
      l("linh", "Cảm ơn chị vì đã ở lại bên em.", "Thank you for staying with me.", { emo: "relief+smile+crying", act: { linh: "hug_me" }, shot: "two", pause: 5, react: { me: "smile+crying" } }),
    ],
  },
  bad_room: {
    cast: ["me"],
    card: ["KẾT CỤC XẤU — Sau đêm ở Aurelia", "BAD ENDING — After the night at Aurelia"],
    lines: [
      l("me", "Ba trăm mười hai người. Mình đã cầm máy quay suốt đêm đó… mà vẫn không cứu được tất cả.", "Three hundred and twelve people. I kept the camera rolling all night… and still could not save them all.", { emo: "sad+guilt", act: { me: "lookdown" }, shot: "xclose", pause: 2 }),
      l("me", "Câu chuyện chưa kết thúc. Chỉ là… mình vẫn chưa đủ can đảm để quay lại.", "The story is not over. I just… have not found the courage to go back yet.", { emo: "sad", shot: "close" }),
    ],
  },
};

/** Short spoken reactions during play, not cinematics. */
export const BARKS: Record<string, [Who, string, string]> = {
  an_warn_listener: ["an", "Đứng lại. Nó nghe rất thính. Cúi thấp xuống, đừng gây tiếng động.", "Stop. Its hearing is sharp. Stay low and keep quiet."],
  an_warn: ["an", "Có thứ đang theo sau. Đừng quay đầu nhìn lâu. Cứ đi sát tao.", "Something is following us. Do not keep looking back. Stay close to me."],
  an_protect: ["an", "Nằm xuống! Chạy đi!", "Get down! Move!"],
  an_pull: ["an", "Dậy đi! Tao không giữ chân nó được lâu đâu!", "Get up! I cannot hold it off much longer!"],
  an_tired: ["an", "…Tao không đỡ nổi thêm cú nào nữa.", "…I cannot take another hit."],
  an_check: ["an", "Linh, em ổn chứ? Có bị thương không?", "Linh, are you all right? Are you hurt?"],
  linh_warn: ["linh", "Chị… nghe thấy không? Có tiếng ở phía bên kia.", "Sis… do you hear that? Something is on the other side."],
  linh_fake: ["linh", "Đừng nghe nó. Giọng nghe giống người, nhưng nhịp thở không đúng.", "Do not listen. It sounds human, but its breathing is wrong."],
  linh_fear: ["linh", "Em sợ… chị nắm tay em nhé. Đừng buông.", "I am scared… Please hold my hand. Do not let go."],
  linh_hide: ["linh", "Em trốn ở đây nhé. Chị gọi thì em ra.", "I will hide here. Call me when it is safe."],
  linh_water: ["linh", "Khoan! Có thứ đang động dưới nước. Đừng bước xuống!", "Wait! Something is moving under the water. Do not step in!"],
  linh_behind: ["linh", "Chị ơi, đợi em với!", "Please wait for me!"],
  linh_sea: ["linh", "Biển thật sự rộng hơn cả thị trấn này sao chị?", "Is the sea really bigger than this whole town?"],
  me_sea: ["me", "Rộng hơn nhiều. Khi nào em sẵn sàng, chị đưa em đi xem.", "Much bigger. When you feel ready, I will take you to see it."],
  an_argue: ["an", "Chụp xong chưa, phóng viên? Hay muốn tao bảo nó đứng yên cho cô chụp?", "Got the shot, reporter? Want me to ask it to stand still for you?"],
  me_argue: ["me", "Tôi đang làm việc. Còn anh thì bớt mỉa mai đi.", "I am working. You can save the commentary."],
  fake_1: ["fake", "Chị ơi… em ở trong này…", "Sis… I am in here…"],
  fake_2: ["fake", "Anh An… cứu em với…", "An… please help me…"],
  lam_hunt: ["lam", "Về phòng đi… các cháu…", "Back to your rooms… children…"],
  lam_close: ["lam", "Hết giờ… thăm bệnh rồi…", "Visiting hours… are over…"],
};
