export type Category = "Keys" | "Keycards" | "Batteries" | "Fuses" | "Quest Items" | "Documents" | "Audio Logs";

export interface ItemDef {
  name: string;
  cat: Category;
  desc: string;
  /** Vietnamese body text for documents and recordings. Names/descriptions use Localization. */
  text?: string;
  textVi?: string;
}

export const ITEMS: Record<string, ItemDef> = {
  fuse_g1: { name: "Ground-floor Fuse", cat: "Fuses", desc: "A ceramic fuse left on the reception desk." },
  fuse_g2: { name: "Ground-floor Fuse", cat: "Fuses", desc: "A spare fuse from a ward cabinet." },
  floor_plan: {
    name: "Hospital Floor Plan", cat: "Documents", desc: "A visitor map torn from the lobby wall.",
    text: `ST. AUBREY MEMORIAL HOSPITAL — VISITOR MAP

GROUND FLOOR
  Reception & Waiting Area ........ you are here
  Patient Ward (Rooms 101–106) .... through the NORTH doors
  West Corridor ................... turn left at the end of the ward

WEST CORRIDOR: CLOSED TO THE PUBLIC

Someone has scratched a line beneath the warning. The note below it is written in a hurry:
“They keep saying there is no basement. Then why does this map show stairs going down?”`,
    textVi: `BỆNH VIỆN TƯỞNG NIỆM ST. AUBREY — SƠ ĐỒ DÀNH CHO KHÁCH

TẦNG TRỆT
  Quầy lễ tân và phòng chờ ........ Bạn đang ở đây
  Khu bệnh nhân (phòng 101–106) ... Qua cửa phía BẮC
  Hành lang phía Tây .............. Hết khu bệnh nhân thì rẽ trái

HÀNH LANG PHÍA TÂY: KHÔNG PHẬN SỰ MIỄN VÀO

Có ai đó cào một đường dưới dòng cảnh báo. Bên dưới là mấy dòng chữ viết vội:
“Họ cứ khăng khăng nói ở đây không có tầng hầm. Vậy sao trên bản đồ lại có cầu thang đi xuống?”`,
  },
  closure_report: {
    name: "Hospital Closure Report", cat: "Documents", desc: "Official report found at reception.",
    text: `REGIONAL HEALTH AUTHORITY — CLOSURE REPORT 94-118

St. Aubrey Memorial Hospital closed after a failure in the heating plant. All patients were transferred. No injuries or missing persons were reported. The building was sealed pending a structural inspection.

Handwritten note on the back:
“They made us sign this before anyone searched the wards. Forty-one staff clocked in for the night shift on the 17th. I checked the cards myself. Not one of them clocked out. Ask them where the patients went.”`,
    textVi: `SỞ Y TẾ KHU VỰC — BÁO CÁO ĐÓNG CỬA 94-118

Bệnh viện Tưởng niệm St. Aubrey đóng cửa sau sự cố tại hệ thống sưởi. Toàn bộ bệnh nhân được báo cáo là đã chuyển viện. Không ghi nhận người bị thương hay mất tích. Tòa nhà được niêm phong để chờ kiểm định kết cấu.

Ghi chú viết tay ở mặt sau:
“Họ bắt chúng tôi ký vào bản này trước khi có ai kiểm tra các khu bệnh. Đêm ngày 17 có 41 nhân viên quẹt thẻ vào ca. Tôi tự kiểm tra danh sách. Không một ai quẹt thẻ ra. Hỏi họ xem bệnh nhân đã được đưa đi đâu.”`,
  },
  patient07: {
    name: "Patient 07 Observation Record", cat: "Documents", desc: "A torn patient file from Room 103.",
    text: `OBSERVATION RECORD — PATIENT 07

DAY 03: Patient reports seeing “a tall man standing inside the wall.” Vitals normal. No visual source found.
DAY 09: Patient has stopped sleeping. Repeats: “It is learning our shape.”
DAY 12: Scratches found on both sides of the locked door. No staff entered overnight.
DAY 15: Dr. Vale requests transfer to the research level. Reason withheld.
DAY 16: Transfer marked complete. Receiving staff did not sign the form.

Margin note:
“He keeps asking who switched the machine on before we built it.”`,
    textVi: `HỒ SƠ THEO DÕI — BỆNH NHÂN 07

NGÀY 03: Bệnh nhân nói đã thấy “một người đàn ông cao lớn đứng bên trong bức tường”. Sinh hiệu bình thường. Không tìm thấy nguồn gây ảo giác.
NGÀY 09: Bệnh nhân không ngủ nữa. Liên tục nhắc: “Nó đang học cách mang hình dạng của chúng ta.”
NGÀY 12: Có vết cào ở cả hai mặt cánh cửa khóa. Không có nhân viên nào vào phòng trong đêm.
NGÀY 15: Tiến sĩ Vale yêu cầu chuyển bệnh nhân xuống khu nghiên cứu. Không ghi lý do.
NGÀY 16: Hồ sơ ghi đã chuyển xong, nhưng nhân viên tiếp nhận không ký xác nhận.

Ghi chú bên lề:
“Cậu ấy cứ hỏi ai đã bật cỗ máy trước cả khi chúng ta xây nó.”`,
  },
  evelyn_notes: {
    name: "Dr. Evelyn's Research Notes", cat: "Documents", desc: "Evelyn Vale's working notebook.",
    text: `E. VALE — PROCESSOR PROGRAM / FIELD NOTES

The processor was built to recover energy from spent isotopes. It now registers a second signal beneath the foundations: measurable, repeating, and impossible to locate in physical space.

The signal was here before the first brick. We did not create it. We only gave it a way to answer.

The deep-lab keypad has been changed. The code is not random:
  first two digits — Patient 07
  last two digits — the hour containment failed

Do not believe it when it says restarting the machine will undo what happened. It has learned exactly which promises we want to hear.`,
    textVi: `E. VALE — CHƯƠNG TRÌNH LÒ XỬ LÝ / GHI CHÉP HIỆN TRƯỜNG

Lò xử lý được chế tạo để thu hồi năng lượng từ các đồng vị đã qua sử dụng. Nhưng giờ nó ghi nhận một tín hiệu thứ hai bên dưới nền móng: có thể đo được, lặp lại theo chu kỳ, nhưng không thể xác định vị trí trong không gian vật lý.

Tín hiệu đã ở đây trước cả viên gạch đầu tiên. Chúng ta không tạo ra nó. Chúng ta chỉ cho nó một cách để đáp lời.

Mã bàn phím khu nghiên cứu sâu đã được đổi. Mã không phải số ngẫu nhiên:
  hai chữ số đầu — Bệnh nhân 07
  hai chữ số cuối — giờ xảy ra sự cố phong tỏa

Đừng tin khi nó nói khởi động lại máy sẽ xóa được mọi chuyện. Nó đã học chính xác chúng ta muốn nghe lời hứa nào nhất.`,
  },
  security_report: {
    name: "Security Incident Report", cat: "Documents", desc: "Filed by the night guard.",
    text: `SECURITY INCIDENT REPORT — OFFICER D. REYES

22:51  CAM 01: Dr. Marsh appears to be talking to an empty corner. No one else is visible.
23:14  CONTAINMENT FAILURE. Emergency lights come on. The isolation door is bent outward.
23:16  Deep wing sealed. Three researchers remain inside. No answer on the radio.
23:30  The subject sees poorly in the dark. It listens. It heard my keys hit the floor from two rooms away.
23:41  I hid in a locker. It stood outside and breathed for nine minutes. Then it left. I do not think it saw me get in.

If you find this: do not run just because you hear it. Your footsteps will tell it exactly where you are.`,
    textVi: `BÁO CÁO SỰ CỐ AN NINH — NHÂN VIÊN D. REYES

22:51  CAM 01: Bác sĩ Marsh có vẻ đang nói chuyện với một góc phòng trống. Không thấy ai khác.
23:14  SỰ CỐ PHONG TỎA. Đèn khẩn cấp bật sáng. Cửa khu cách ly bị bẻ cong từ bên trong.
23:16  Đã niêm phong khu nghiên cứu sâu. Còn ba nhà nghiên cứu bên trong. Không ai trả lời bộ đàm.
23:30  Đối tượng nhìn kém trong bóng tối. Nó nghe rất tốt. Nó nghe thấy chùm chìa khóa của tôi rơi từ cách hai phòng.
23:41  Tôi trốn trong tủ đồ. Nó đứng ngoài cửa và thở suốt chín phút rồi mới bỏ đi. Tôi không nghĩ nó thấy tôi chui vào.

Nếu ai tìm được tờ này: đừng chạy chỉ vì nghe thấy nó. Tiếng chân sẽ chỉ cho nó biết chính xác bạn đang ở đâu.`,
  },
  access_log: {
    name: "Research Facility Access Log", cat: "Documents", desc: "A printed access log and directory.",
    text: `SUBLEVEL B — ACCESS LOG / DIRECTORY

NORTH SIDE (west to east): Bio Lab · Isolation · Generator Room · Storage · Control Room
SOUTH SIDE (west to east): Technical Office · Security · Fall Shaft · Research Lab · Data Archive
EAST END: Security door → Processor Hall (senior card + code)
WEST END: Pump Room → storm drain

LAST RECORDED ENTRIES:
E. VALE       Control Room       23:09
T. MARSH      Processor Hall     23:12
D. REYES      Security           23:17
???           ALL DOORS          23:14

That final entry was recorded before the doors were opened.`,
    textVi: `TẦNG NGẦM B — NHẬT KÝ RA VÀO / SƠ ĐỒ KHU VỰC

PHÍA BẮC (từ Tây sang Đông): Phòng sinh học · Khu cách ly · Phòng máy phát · Kho · Phòng điều khiển
PHÍA NAM (từ Tây sang Đông): Phòng kỹ thuật · Phòng an ninh · Giếng rơi · Phòng nghiên cứu · Lưu trữ dữ liệu
ĐẦU ĐÔNG: Cửa an ninh → Hành lang lò xử lý (thẻ cấp cao + mã)
ĐẦU TÂY: Phòng bơm → Cống thoát nước

CÁC LƯỢT RA VÀO CUỐI CÙNG:
E. VALE       Phòng điều khiển       23:09
T. MARSH      Hành lang lò xử lý    23:12
D. REYES      Phòng an ninh          23:17
???           TẤT CẢ CÁC CỬA         23:14

Dòng cuối được ghi trước cả khi các cánh cửa mở ra.`,
  },
  containment_protocol: {
    name: "Emergency Containment Protocol", cat: "Documents", desc: "Procedures for power loss on Sublevel B.",
    text: `EMERGENCY CONTAINMENT PROTOCOL — AUXILIARY POWER

1. The maintenance key is in the Data Archive cabinet. It opens the Generator Room.
2. Two 30A fuses are stored separately: one on the Research Lab bench, the other in Storage.
3. Fit both fuses into the Generator Room fuse box.
4. The generator drive belt was removed during shutdown. The spare is in Storage.
5. Start the generator in this exact order:

        FUEL  →  COOLANT  →  IGNITION

Do not improvise. The wrong sequence will vent the manifold. The noise will carry through the whole sublevel.`,
    textVi: `QUY TRÌNH PHONG TỎA KHẨN CẤP — NGUỒN ĐIỆN PHỤ

1. Chìa khóa bảo trì nằm trong tủ Phòng lưu trữ dữ liệu. Chìa này mở được Phòng máy phát.
2. Hai cầu chì 30A được cất riêng: một trên bàn Phòng nghiên cứu, một trong Kho.
3. Lắp cả hai cầu chì vào hộp cầu chì trong Phòng máy phát.
4. Dây curoa máy phát đã được tháo khi tắt máy. Dây dự phòng nằm trong Kho.
5. Khởi động máy phát đúng thứ tự sau:

        NHIÊN LIỆU  →  LÀM MÁT  →  ĐÁNH LỬA

Đừng tự ý làm khác. Nếu sai thứ tự, đường ống sẽ xả áp. Tiếng động sẽ vang khắp tầng hầm.`,
  },
  processor_warning: {
    name: "Nuclear Processor Warning", cat: "Documents", desc: "Dr. Marsh's handwritten warning, crossed out and rewritten.",
    text: `WARNING — READ BEFORE OPERATING THE PROCESSOR

[crossed out] Restarting the processor will collapse the anomaly.

I wrote that because it told me to. It used my daughter's voice. I wanted to believe it.

Restarting will not destroy the signal. It will complete the connection. The processor is acting like a lung; every cycle gives the thing below another breath.

Leave it off. The old storm drain runs from the Pump Room to the surface. Water slows it down. That may be the only reason anyone made it out.`,
    textVi: `CẢNH BÁO — ĐỌC TRƯỚC KHI VẬN HÀNH LÒ XỬ LÝ

[Đã gạch] Khởi động lại lò sẽ làm sụp hiện tượng bất thường.

Chính tôi viết câu đó vì nó bảo tôi viết như vậy. Nó dùng giọng con gái tôi. Tôi đã muốn tin nó.

Khởi động lại không phá hủy tín hiệu. Nó sẽ hoàn tất kết nối. Lò xử lý đang hoạt động như một lá phổi; mỗi chu kỳ lại cho thứ bên dưới thêm một hơi thở.

Cứ để nó tắt. Cống thoát nước cũ nối Phòng bơm với mặt đất. Nước làm nó chậm lại. Có lẽ đó là lý do duy nhất khiến một số người thoát được.`,
  },
  operating_procedure: {
    name: "Processor Operating Procedure", cat: "Documents", desc: "Restart checklist from the processor hall.",
    text: `PROCESSOR RESTART CHECKLIST — T. MARSH

1. Restore auxiliary power.
2. Seat all three isotope cells in the console. They are stored in the Data Archive, Bio Lab and Processor Hall racks.
3. Enter the authorization code from my final recording.
4. Engage the processor.

Beneath step 4, Marsh has written the same sentence again and again:
“It will end. It promised. It will end.”`,
    textVi: `DANH SÁCH KHỞI ĐỘNG LÒ XỬ LÝ — T. MARSH

1. Khôi phục nguồn điện phụ.
2. Lắp đủ ba lõi đồng vị vào bàn điều khiển. Chúng nằm ở Phòng lưu trữ dữ liệu, Phòng sinh học và giá đỡ trong Hành lang lò xử lý.
3. Nhập mã xác nhận trong bản ghi âm cuối cùng của tôi.
4. Kích hoạt lò xử lý.

Bên dưới bước 4, Marsh đã viết đi viết lại cùng một câu:
“Nó sẽ kết thúc. Nó đã hứa. Mọi chuyện sẽ kết thúc.”`,
  },
  sewer_blueprint: {
    name: "Sewer Maintenance Blueprint", cat: "Documents", desc: "Drainage schematic from the technical office.",
    text: `DRAINAGE BLUEPRINT — SHEET 7

PUMP ROOM (west end of Sublevel B)
- Locked. The key is in the Security desk drawer.
- The flood gate is held shut by water pressure.
- Take the valve handle from Isolation, fit it to the main wheel and turn to drain the gate.

STORM DRAIN ROUTE
From the gate: go straight to the end, LEFT at the junction, then RIGHT, then RIGHT again to the surface ladder.

Pencil note:
“Anything heavy moves slowly in water. That includes you. Save your breath.”`,
    textVi: `BẢN VẼ BẢO TRÌ CỐNG THOÁT NƯỚC — TỜ SỐ 7

PHÒNG BƠM (đầu phía Tây tầng ngầm B)
- Đang khóa. Chìa khóa nằm trong ngăn kéo bàn Phòng an ninh.
- Cửa chắn nước bị giữ chặt bởi áp lực nước.
- Lấy tay van ở khu Cách ly, lắp vào bánh xe chính rồi xoay để xả nước.

LỘ TRÌNH CỐNG THOÁT NƯỚC
Từ cửa chắn: đi thẳng đến cuối đường, rẽ TRÁI ở ngã rẽ, sau đó rẽ PHẢI, rồi PHẢI lần nữa để tới thang lên mặt đất.

Ghi chú bằng bút chì:
“Thứ gì nặng cũng di chuyển chậm trong nước. Kể cả bạn. Đừng phí hơi sức.”`,
  },
  tape1: {
    name: "Audio Log — Dr. Vale", cat: "Audio Logs", desc: "Cassette recording, 23:02.",
    text: `“Evelyn here. The signal answered again tonight. I asked it a question, and the core temperature changed before I had finished speaking.

Marsh is excited. He says it wants to help us shut the processor down. I asked him why something trapped beneath the hospital would offer to help us. He had no answer.

If I do not make it back to the Control Room, my access card is still in the console. Take it, but do not restart the machine. And whatever you hear in the corridor… do not answer.”`,
    textVi: `“Evelyn đây. Tối nay tín hiệu lại trả lời. Tôi vừa đặt câu hỏi thì nhiệt độ lõi đã thay đổi, ngay cả trước khi tôi nói hết câu.

Marsh đang rất phấn khích. Anh ta bảo nó muốn giúp chúng tôi tắt lò xử lý. Tôi hỏi tại sao một thứ bị nhốt dưới bệnh viện lại chủ động đề nghị giúp chúng tôi. Anh ta không trả lời được.

Nếu tôi không quay lại Phòng điều khiển, thẻ ra vào của tôi vẫn nằm trong bảng điều khiển. Hãy lấy nó, nhưng đừng khởi động lại máy. Và dù nghe thấy gì ngoài hành lang… cũng đừng đáp lại.”`,
  },
  tape2: {
    name: "Audio Log — Dr. Marsh", cat: "Audio Logs", desc: "Cassette recording, 23:12.",
    text: `“Marsh. Processor Hall. Vale is wrong. The signal told me what will happen if we restart the machine. It said everything will end.

Authorization code: one-nine-eight-six. Nineteen eighty-six. The year we first heard it breathing beneath the floor.

Wait. Someone is in the corridor.

Evelyn? Is that you? Do not come closer. You are standing too tall—”`,
    textVi: `“Marsh đây. Hành lang lò xử lý. Vale đã sai. Tín hiệu nói cho tôi biết điều gì sẽ xảy ra nếu chúng tôi khởi động lại máy. Nó bảo mọi chuyện sẽ kết thúc.

Mã xác nhận: một-chín-tám-sáu. Năm 1986. Năm đầu tiên chúng tôi nghe thấy tiếng nó thở bên dưới sàn nhà.

Khoan đã. Có người ngoài hành lang.

Evelyn? Là cô à? Đừng lại gần. Cô… cao quá mức—”`,
  },
  maint_key: { name: "Maintenance Key", cat: "Keys", desc: "Opens the Generator Room." },
  pump_key: { name: "Pump Room Key", cat: "Keys", desc: "Stamped PUMP — B WEST." },
  staff_badge: { name: "Staff Badge", cat: "Keycards", desc: "Level-1 badge: T. ORTEGA, Research Assistant. Opens Security." },
  senior_card: { name: "Senior Access Card", cat: "Keycards", desc: "E. VALE — full clearance." },
  battery: { name: "Spare Battery", cat: "Batteries", desc: "Press R to reload the flashlight." },
  fuse1: { name: "30A Fuse (A)", cat: "Fuses", desc: "A ceramic cartridge fuse." },
  fuse2: { name: "30A Fuse (B)", cat: "Fuses", desc: "A ceramic cartridge fuse." },
  drive_belt: { name: "Generator Drive Belt", cat: "Quest Items", desc: "A thick rubber belt." },
  valve_handle: { name: "Valve Handle", cat: "Quest Items", desc: "A heavy iron hand-wheel." },
  core1: { name: "Isotope Cell I", cat: "Quest Items", desc: "Warm. It hums when you hold it." },
  core2: { name: "Isotope Cell II", cat: "Quest Items", desc: "Warm. It hums when you hold it." },
  core3: { name: "Isotope Cell III", cat: "Quest Items", desc: "Warm. It hums when you hold it." },
};

/** Ids of batteries placed in the world all resolve to the "battery" definition. */
export function itemDef(id: string): ItemDef {
  return ITEMS[id.startsWith("battery") ? "battery" : id];
}
