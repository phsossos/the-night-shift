import type { Language } from "../game/GameState";

const VI: Record<string, string> = {
  "PA: \"Attention. Containment has failed on Sublevel B. All staff, remain where you are and wait for instructions.\"": "LOA: “Chú ý. Hệ thống phong tỏa tại tầng ngầm B đã thất bại. Toàn bộ nhân viên ở nguyên vị trí và chờ chỉ thị.”",
  // Revised Chapter 1 dialogue and first-person subtitles.
  "St. Aubrey Memorial. Closed for thirty years. This should be a simple assignment. Get the footage and leave.": "St. Aubrey Memorial. Đã đóng cửa ba mươi năm. Chỉ là một chuyến ghi hình bình thường thôi. Lấy đủ tư liệu rồi rời khỏi đây.",
  "Flashlight. Phone. Camera. That's everything. [Click to skip]": "Đèn pin. Điện thoại. Máy ảnh. Chỉ có vậy thôi. [Nhấn để bỏ qua]",
  "What was that sound...? The floor just moved—": "Tiếng gì vậy...? Sàn nhà vừa chuyển động—",
  "Where am I...? This place isn't on the floor plan. The flashlight… [F]": "Mình đang ở đâu...? Chỗ này không có trên sơ đồ. Đèn pin… [F]",
  "Come on… start. Please work.": "Nào… khởi động đi. Làm ơn hoạt động đi.",
  "The readings aren't going down. They're getting higher.": "Chỉ số không giảm. Nó còn đang tăng lên.",
  "It's not dying.": "Nó không chết đi.",
  "“Thank you.” That voice… it sounds like mine.": "“Cảm ơn.” Giọng nói đó… giống hệt giọng của mình.",
  "It's getting inside me. I can feel it—": "Nó đang chui vào người mình. Mình cảm nhận được—",
  "In the dark, a voice whispers: “Your shift starts now.”": "Trong bóng tối, có giọng nói thì thầm: “Ca trực của bạn bắt đầu rồi.”",
  "The lobby. Just as I left it. The camera is still recording.": "Sảnh bệnh viện. Vẫn y như lúc mình rời đi. Máy ảnh vẫn đang ghi hình.",
  "Outside, the gate creaks open. Someone is coming in.": "Bên ngoài, cánh cổng kêu cót két rồi mở ra. Có người đang bước vào.",
  "Fresh air. The open sky. I actually made it out.": "Không khí ngoài trời… bầu trời rộng mở. Mình thật sự thoát ra rồi.",
  "It is right beneath the grate.": "Nó ở ngay bên dưới tấm song chắn.",
  "Sirens. Far away, but getting closer.": "Tiếng còi xe. Ở xa, nhưng đang đến gần.",
  "On the third floor… someone is standing at the window. Watching.": "Tầng ba… có người đang đứng bên cửa sổ. Hắn đang nhìn xuống.",
  "Something heavy is moving through the water behind you. Keep going. If you have to stop, find somewhere to hide.": "Có thứ gì đó rất nặng đang lội nước phía sau. Cứ đi tiếp. Nếu phải dừng lại, hãy tìm chỗ trốn.",
  "Footsteps… right behind me.": "Tiếng bước chân… ngay phía sau mình.",
  "Something just hit the other side of the glass.": "Có thứ gì đó vừa đập vào mặt bên kia của tấm kính.",
  "A metal object just hit the floor. Right behind me.": "Có vật kim loại vừa rơi xuống sàn. Ngay sau lưng mình.",
  "It's gone. It was waiting for me to look away.": "Nó biến mất rồi. Nó chỉ chờ mình quay đi.",
  "A shadow passes the observation window…": "Có bóng gì đó vừa lướt qua cửa kính quan sát…",
  "CONTAINMENT ALERT. It heard you. Run, break its line of sight, and hide!": "CẢNH BÁO PHONG TỎA. Nó nghe thấy bạn rồi. Chạy đi, cắt tầm nhìn của nó rồi tìm chỗ trốn!",
  "Something is splashing behind me.": "Có thứ gì đó đang khuấy nước phía sau mình.",
  "It has seen me!": "Nó nhìn thấy mình rồi!",
  "It has spotted another player.": "Nó phát hiện một người chơi khác rồi.",
  "Attention. Containment has failed on Sublevel B. All staff, remain where you are and wait for instructions.": "Chú ý. Hệ thống phong tỏa tại tầng ngầm B đã thất bại. Toàn bộ nhân viên ở nguyên vị trí và chờ chỉ thị.",
  "The shutter is open. It's loose on this floor now. Keep your voice down.": "Cửa chắn đã mở. Nó đang ở cùng tầng với chúng ta. Giữ im lặng.",
  "Multiplayer": "Chơi nhiều người", "MULTIPLAYER": "CHƠI NHIỀU NGƯỜI", "Player name": "Tên người chơi", "Server address": "Địa chỉ máy chủ",
  "Room code": "Mã phòng", "Join": "Vào phòng", "Connecting…": "Đang kết nối…", "Connection to the server was lost.": "Mất kết nối với máy chủ.",
  "Could not join. Check that the server is running and the room is not full.": "Không vào được. Hãy kiểm tra máy chủ đang chạy và phòng chưa đầy.",
  "Up to 4 players. Shared objectives, collected items and doors sync for the room. Keep the same room code to play together.": "Tối đa 4 người. Nhiệm vụ, vật phẩm đã nhặt và trạng thái cửa được đồng bộ trong phòng. Hãy dùng cùng mã phòng để chơi cùng nhau.",
  "Connection interrupted — reconnecting…": "Kết nối bị gián đoạn — đang kết nối lại…",
  "Secret settings": "Cài đặt bí mật", "Battery is still charged.": "Pin vẫn còn đầy.", "UNLOCK": "MỞ KHÓA", "Incorrect password.": "Sai mật khẩu.",
  "Design, code, procedural models & audio: built with Three.js and WebAudio.": "Thiết kế, mã nguồn, mô hình và âm thanh: được xây dựng bằng Three.js và WebAudio.",
  "Step back [Esc]": "Lùi lại [Esc]", "RELEASE ": "MỞ ",
  "It sees me!": "Nó thấy mình rồi!",
  'PA: "Attention. Containment failure on Sublevel B. All staff remain at your stations."': 'Loa: "Chú ý. Sự cố rò rỉ tại tầng hầm B. Toàn bộ nhân viên giữ nguyên vị trí."',
  "Shutter released. It's loose on this floor now. Stay quiet.": "Cửa chắn đã mở. Giờ nó đang lảng vảng ở tầng này. Giữ im lặng.",
  "Only the room host can change this setting.": "Chỉ chủ phòng mới đổi được cài đặt này.",
  "The storm drain. Straight on, then left, right, right.": "Cống thoát nước. Đi thẳng, rồi trái, phải, phải.",
  "Connection restored.": "Đã khôi phục kết nối.",
  "CHAT · ENTER": "TRÒ CHUYỆN · ENTER", "TEAM COMMS": "KÊNH ĐỒNG ĐỘI", "SEND": "GỬI", "Message your team…": "Nhắn cho đồng đội…",
  "A team mate found the way out!": "Một đồng đội đã tìm được lối thoát!",
  "Your whole team is moving to Chapter 2…": "Cả đội đang được dịch chuyển sang Chương 2…",
  "Could not join. Check your connection and that the room is not full.": "Không vào được. Hãy kiểm tra mạng và đảm bảo phòng chưa đầy.",
  // Menus and settings
  "THE LAST SHIFT": "CA TRỰC CUỐI CÙNG", "Chapter 1: The Abandoned Hospital": "Chương 1: Bệnh viện bỏ hoang",
  "Chapter Selection": "Chọn chương", "BLOCK": "ĐỠ", "New Game": "Trò chơi mới", "Continue": "Tiếp tục", "Settings": "Cài đặt", "Credits": "Đội ngũ phát triển", "Exit": "Thoát",
  "Resume": "Tiếp tục chơi", "Restart Checkpoint": "Chơi lại từ điểm lưu", "Main Menu": "Menu chính", "Back": "Quay lại", "PAUSED": "TẠM DỪNG",
  "SETTINGS": "CÀI ĐẶT", "Graphics quality": "Chất lượng đồ họa", "Resolution": "Độ phân giải", "Resolution sets the target render height. GPU limits and automatic performance scaling may reduce the actual render size.": "Độ phân giải này đặt chiều cao render mục tiêu. Giới hạn GPU và cơ chế tự tối ưu hiệu năng có thể làm giảm độ phân giải thực tế.", "Master volume": "Âm lượng tổng", "Music volume": "Âm lượng nhạc", "SFX volume": "Âm lượng hiệu ứng",
  "Mouse sensitivity": "Độ nhạy chuột", "Field of view": "Góc nhìn (FOV)", "Brightness": "Độ sáng", "Language": "Ngôn ngữ", "English": "Tiếng Anh", "Vietnamese": "Tiếng Việt",
  "Quest item locator": "Gợi ý vị trí vật phẩm nhiệm vụ", "Quest target locator": "Định vị mục tiêu nhiệm vụ", "Show the current objective target after 2 minutes of active play.": "Sau 2 phút chơi thực tế, hiện vị trí mục tiêu của nhiệm vụ hiện tại nếu bạn vẫn chưa tìm thấy.",
  "Accessibility: reduce camera shake, bob & distortion": "Trợ năng: giảm rung, nhấp nhô và méo hình camera",
  "Interface size": "Kích thước giao diện",
  "Enable mobile touch controls": "Bật điều khiển cảm ứng", "For phones and tablets: a virtual joystick, touch camera control and action buttons.": "Dành cho điện thoại và máy tính bảng: cần điều khiển ảo, vuốt camera và các nút hành động.",
  "Customize mobile buttons": "Tùy chỉnh nút điện thoại", "Reset save data": "Xóa dữ liệu lưu", "Save data erased.": "Đã xóa dữ liệu lưu.", "Back to Settings": "Quay lại cài đặt",
  "CUSTOMIZE TOUCH CONTROLS": "TÙY CHỈNH ĐIỀU KHIỂN CẢM ỨNG", "Drag each control to move it. The preview represents your phone screen. Changes are saved automatically.": "Kéo từng nút để thay đổi vị trí. Khung xem trước mô phỏng màn hình điện thoại. Thay đổi được tự động lưu.",
  "DRAG HERE TO LOOK": "VUỐT Ở ĐÂY ĐỂ XOAY CAMERA", "MOVE": "DI CHUYỂN", "USE": "DÙNG", "LIGHT": "ĐÈN", "CROUCH": "CÚI", "RUN": "CHẠY", "JUMP": "NHẢY", "BAG": "TÚI ĐỒ", "RELOAD": "THAY PIN", "Button size": "Kích thước nút", "Button opacity": "Độ trong suốt nút", "Reset layout": "Đặt lại bố cục",
  "CREDITS": "ĐỘI NGŨ PHÁT TRIỂN", "Close [Tab / Esc]": "Đóng [Tab / Esc]", "Close [E / Esc]": "Đóng [E / Esc]", "CASE FILE": "HỒ SƠ CÁ NHÂN", "Select an item from your case file.": "Chọn một vật phẩm trong hồ sơ.", "Play recording": "Phát bản ghi",
  "IT FOUND YOU": "NÓ ĐÃ TÌM THẤY BẠN", "Walk when it is near. Break its line of sight. A locker only works if it does not watch you climb in.": "Hãy đi bộ khi nó ở gần. Cắt tầm nhìn của nó. Tủ chỉ giúp bạn ẩn nấp nếu nó không nhìn thấy bạn chui vào.", "Replay Chapter": "Chơi lại chương",
  "BAD ENDING – ETERNAL CONVERGENCE": "KẾT THÚC XẤU – HỘI TỤ VĨNH HẰNG", "GOOD ENDING – THE WAY OUT": "KẾT THÚC TỐT – LỐI THOÁT",
  "The machine never could unmake it. You gave it the last breath it needed, and now the night shift begins again. Somewhere, someone is about to open the gate.": "Cỗ máy chưa bao giờ có thể xóa sổ nó. Bạn đã trao cho nó hơi thở cuối cùng mà nó cần. Ca trực đêm lại bắt đầu. Ở đâu đó, một người sắp mở cánh cổng.",
  "You left the lungs of the thing dark and crawled out under an open sky. The hospital keeps its silence. Something at an upper window keeps watching.": "Bạn để cỗ máy của thứ đó chìm trong bóng tối và bò lên dưới bầu trời rộng mở. Bệnh viện vẫn im lìm. Nhưng có thứ gì đó vẫn dõi theo từ ô cửa sổ tầng trên.",
  "Loading textures…": "Đang tải kết cấu…", "Loading world…": "Đang tải thế giới…", "Loading models…": "Đang tải mô hình…", "WebGL 2 is required": "Game yêu cầu WebGL 2", "Enable hardware acceleration in Chrome and reload.": "Hãy bật tăng tốc phần cứng trong Chrome rồi tải lại trang.",

  // HUD
  "OBJECTIVE": "NHIỆM VỤ", "QUEST ITEM": "VẬT PHẨM NHIỆM VỤ", "QUEST TARGET": "MỤC TIÊU NHIỆM VỤ", "NEW OBJECTIVE": "NHIỆM VỤ MỚI", "HINT AVAILABLE": "ĐÃ CÓ GỢI Ý", "DISTANCE": "KHOẢNG CÁCH",
  "FLASHLIGHT": "ĐÈN PIN", "OFF": "TẮT", "SPARES": "PIN DỰ PHÒNG", "HIDDEN": "ĐANG ẨN NẤP", "IT SEES THE LIGHT — PRESS F!": "NÓ THẤY ÁNH ĐÈN — NHẤN F!",
  "Press F — turn your light OFF · E to step out": "Nhấn F để TẮT đèn · E để rời chỗ trốn", "Stay still · E to step out": "Giữ yên · E để rời chỗ trốn",
  "Press E to pick up": "Nhấn E để nhặt", "Press E to read and take": "Nhấn E để đọc và lấy", "Press E to inspect": "Nhấn E để kiểm tra", "Press E to examine": "Nhấn E để xem xét", "Press E to open": "Nhấn E để mở", "Press E to hide": "Nhấn E để trốn", "Press E to lift the handset": "Nhấn E để nhấc ống nghe", "Press E to view cameras": "Nhấn E để xem camera", "Press E to enter code": "Nhấn E để nhập mã", "Press E to start": "Nhấn E để khởi động",
  "No spare batteries.": "Không còn pin dự phòng.", "Battery replaced.": "Đã thay pin.", "Checkpoint saved": "Đã lưu điểm kiểm tra.", "Flashlight battery low — [R] to reload.": "Pin đèn pin yếu — nhấn [R] để thay pin.", "Click the view to capture the mouse.": "Nhấn vào màn hình game để khóa chuột.", "Hand model failed to load — continuing without it.": "Không tải được mô hình bàn tay — tiếp tục mà không có mô hình này.",
  "Collected: ": "Đã thu thập: ", "NEW OBJECTIVE — ": "NHIỆM VỤ MỚI — ",

  // Mission names and descriptions
  "ENTER THE HOSPITAL": "TIẾN VÀO BỆNH VIỆN", "Just another abandoned building to document.": "Chỉ là một tòa nhà bỏ hoang khác cần ghi hình.",
  "EXPLORE THE PATIENT WARD": "KHÁM PHÁ KHU BỆNH NHÂN", "Someone has been here recently.": "Có vẻ gần đây đã có người ở đây.",
  "THE COLLAPSE": "VỤ SỤP ĐỔ", "The corridor the map says is closed.": "Hành lang mà bản đồ ghi là đã bị phong tỏa.",
  "UNKNOWN TERRITORY": "KHU VỰC CHƯA XÁC ĐỊNH", "This floor is not on any map.": "Tầng này không xuất hiện trên bất kỳ bản đồ nào.",
  "THE MISSING SCIENTISTS": "NHỮNG NHÀ KHOA HỌC MẤT TÍCH", "Find out what happened on the night shift.": "Tìm hiểu chuyện gì đã xảy ra trong ca trực đêm.",
  "RESTORE AUXILIARY POWER": "KHÔI PHỤC NGUỒN ĐIỆN PHỤ", "Nothing electronic will open without power.": "Không thiết bị điện tử nào hoạt động nếu không có điện.",
  "THE ENTITY": "THỰC THỂ", "The cameras are back. Something is moving.": "Camera đã hoạt động trở lại. Có thứ gì đó đang di chuyển.",
  "RESEARCH ACCESS": "TRUY CẬP KHU NGHIÊN CỨU", "The deep wing is behind the eastern security door.": "Khu nghiên cứu sâu nằm sau cánh cửa an ninh phía Đông.",
  "CHOOSE YOUR FATE": "TỰ QUYẾT ĐỊNH SỐ PHẬN", "Restart the machine, or find another way out.": "Khởi động lại cỗ máy, hoặc tìm một lối thoát khác.", "A · THE NUCLEAR PROCESSOR": "A · BỘ XỬ LÝ HẠT NHÂN", "B · THE SEWER ESCAPE": "B · LỐI THOÁT QUA CỐNG",

  // Objectives
  "Open the hospital gate": "Mở cổng bệnh viện", "Find the main entrance": "Tìm lối vào chính", "Explore the reception desk": "Khám phá quầy lễ tân", "Find the hospital floor plan": "Tìm sơ đồ mặt bằng bệnh viện",
  "Go to the patient ward": "Đi tới khu bệnh nhân", "Inspect patient rooms": "Kiểm tra các phòng bệnh", "Find the old patient file (Room 103)": "Tìm hồ sơ bệnh nhân cũ (Phòng 103)", "Examine the unusual traces in the corridor": "Kiểm tra những dấu vết bất thường trong hành lang", "Restore power (2 fuses, main breaker)": "Khôi phục điện (2 cầu chì và cầu dao chính)", "Unbar the West Corridor": "Mở lối vào hành lang phía Tây",
  "Explore the sealed corridor": "Khám phá hành lang bị phong tỏa", "Inspect the equipment room": "Kiểm tra phòng thiết bị", "Find the source of the noise": "Tìm nguồn phát ra tiếng động",
  "Check your flashlight (press F)": "Kiểm tra đèn pin (nhấn F)", "Leave the collapse area": "Rời khỏi khu vực sụp đổ", "Explore the first research lab": "Khám phá phòng nghiên cứu đầu tiên", "Pick up the abandoned staff badge": "Nhặt thẻ nhân viên bị bỏ lại",
  "Find the scientists' research notes": "Tìm ghi chép nghiên cứu của các nhà khoa học", "Examine the blood trail in the corridor": "Kiểm tra vệt máu trong hành lang", "Find Dr. Ortega (west end of the corridor)": "Tìm Tiến sĩ Ortega (cuối hành lang phía Tây)", "Find an audio recording": "Tìm một bản ghi âm", "Locate the control room (directory in Security)": "Tìm phòng điều khiển (xem sơ đồ tại phòng an ninh)",
  "Find the maintenance key": "Tìm chìa khóa bảo trì", "Collect the missing fuses": "Thu thập các cầu chì còn thiếu", "Open the fuse box": "Mở hộp cầu chì", "Insert both fuses": "Lắp cả hai cầu chì", "Fit the belt and start the generator": "Lắp dây curoa và khởi động máy phát điện",
  "Reach the Security room": "Đến phòng an ninh", "Check the camera terminal": "Kiểm tra bảng điều khiển camera", "Release the shutter on a route it is NOT watching": "Mở cửa chắn ở tuyến đường mà nó KHÔNG quan sát",
  "Take the senior access card (Control Room)": "Lấy thẻ truy cập cấp cao (Phòng điều khiển)", "Open the deep research door (code + card)": "Mở cửa khu nghiên cứu sâu (mã số + thẻ)", "Find the nuclear processor": "Tìm bộ xử lý hạt nhân",
  "Read the processor warning": "Đọc cảnh báo về bộ xử lý", "Read the operating procedure": "Đọc quy trình vận hành", "Collect isotope cells": "Thu thập các lõi đồng vị", "Obtain the authorization code (recording)": "Lấy mã xác thực (từ bản ghi âm)", "Seat the cells and engage the console": "Lắp các lõi và kích hoạt bảng điều khiển",
  "Find the drainage blueprint (Technical Office)": "Tìm bản vẽ hệ thống thoát nước (Văn phòng kỹ thuật)", "Find the pump room key": "Tìm chìa khóa phòng máy bơm", "Find the valve handle": "Tìm tay quay van", "Turn the valve and drain the flood gate": "Xoay van và tháo nước khỏi cửa chắn", "Cross the storm drain to the surface": "Đi qua cống thoát nước để lên mặt đất",

  // Inventory labels and items
  "Keys": "Chìa khóa", "Keycards": "Thẻ truy cập", "Batteries": "Pin", "Fuses": "Cầu chì", "Quest Items": "Vật phẩm nhiệm vụ", "Documents": "Tài liệu", "Audio Logs": "Bản ghi âm",
  "Ground-floor Fuse": "Cầu chì tầng trệt", "Hospital Floor Plan": "Sơ đồ bệnh viện", "Hospital Closure Report": "Báo cáo đóng cửa bệnh viện", "Patient 07 Observation Record": "Hồ sơ theo dõi bệnh nhân 07", "Dr. Evelyn's Research Notes": "Ghi chép nghiên cứu của Tiến sĩ Evelyn", "Security Incident Report": "Báo cáo sự cố an ninh", "Research Facility Access Log": "Nhật ký ra vào khu nghiên cứu", "Emergency Containment Protocol": "Quy trình phong tỏa khẩn cấp", "Nuclear Processor Warning": "Cảnh báo bộ xử lý hạt nhân", "Processor Operating Procedure": "Quy trình vận hành bộ xử lý", "Sewer Maintenance Blueprint": "Bản vẽ bảo trì hệ thống cống", "Audio Log — Dr. Vale": "Bản ghi âm — Tiến sĩ Vale", "Audio Log — Dr. Marsh": "Bản ghi âm — Tiến sĩ Marsh", "Maintenance Key": "Chìa khóa bảo trì", "Pump Room Key": "Chìa khóa phòng máy bơm", "Staff Badge": "Thẻ nhân viên", "Senior Access Card": "Thẻ truy cập cấp cao", "Spare Battery": "Pin dự phòng", "30A Fuse (A)": "Cầu chì 30A (A)", "30A Fuse (B)": "Cầu chì 30A (B)", "Generator Drive Belt": "Dây curoa máy phát điện", "Valve Handle": "Tay quay van", "Isotope Cell I": "Lõi đồng vị I", "Isotope Cell II": "Lõi đồng vị II", "Isotope Cell III": "Lõi đồng vị III",
  "A ceramic fuse left on the reception desk.": "Một cầu chì sứ bị bỏ lại trên quầy lễ tân.", "A spare fuse from a ward cabinet.": "Cầu chì dự phòng lấy từ tủ trong khu bệnh nhân.", "A visitor map torn from the lobby wall.": "Bản đồ dành cho khách bị xé khỏi tường sảnh.", "Official report found at reception.": "Báo cáo chính thức tìm thấy tại quầy lễ tân.", "A torn patient file from Room 103.": "Hồ sơ bệnh nhân bị xé tìm thấy ở phòng 103.", "Evelyn Vale's working notebook.": "Sổ ghi chép làm việc của Evelyn Vale.", "Filed by the night guard.": "Báo cáo do nhân viên bảo vệ ca đêm lập.", "A printed access log and directory.": "Nhật ký truy cập và sơ đồ được in ra.", "Procedures for power loss on Sublevel B.": "Quy trình xử lý khi mất điện ở tầng B.", "Dr. Marsh's handwritten warning, crossed out and rewritten.": "Cảnh báo viết tay của Tiến sĩ Marsh, có đoạn bị gạch và viết lại.", "Restart checklist from the processor hall.": "Danh sách kiểm tra khởi động lại tại phòng máy xử lý.", "Drainage schematic from the technical office.": "Sơ đồ thoát nước lấy từ văn phòng kỹ thuật.", "Cassette recording, 23:02.": "Băng ghi âm lúc 23:02.", "Cassette recording, 23:12.": "Băng ghi âm lúc 23:12.", "Opens the Generator Room.": "Dùng để mở phòng máy phát điện.", "Stamped PUMP — B WEST.": "Có đóng dấu PUMP — B WEST.", "Level-1 badge: T. ORTEGA, Research Assistant. Opens Security.": "Thẻ cấp 1: T. ORTEGA, trợ lý nghiên cứu. Mở phòng an ninh.", "E. VALE — full clearance.": "E. VALE — quyền truy cập đầy đủ.", "Press R to reload the flashlight.": "Nhấn R để thay pin đèn pin.", "A ceramic cartridge fuse.": "Một cầu chì dạng ống bằng sứ.", "A thick rubber belt.": "Một dây curoa cao su dày.", "A heavy iron hand-wheel.": "Một tay quay bằng sắt nặng.", "Warm. It hums when you hold it.": "Ấm nóng. Nó rung nhẹ khi bạn cầm.",

  // Main interactable names
  "OLD HOSPITAL GATE": "CỔNG BỆNH VIỆN CŨ", "ENTRANCE DOORS": "CỬA RA VÀO CHÍNH", "PATIENT WARD DOORS": "CỬA KHU BỆNH NHÂN", "MAIN BREAKER": "CẦU DAO ĐIỆN CHÍNH", "EQUIPMENT ROOM": "PHÒNG THIẾT BỊ", "BARRICADED CORRIDOR": "HÀNH LANG BỊ PHONG TỎA", "STEEL LOCKER": "TỦ SẮT ẨN NẤP", "DESK TELEPHONE": "ĐIỆN THOẠI BÀN", "DEEP SCRATCHES": "VẾT CÀO SÂU", "BED CURTAIN": "RÈM GIƯỜNG BỆNH", "BLOODIED WINDOW": "CỬA KÍNH DÍNH MÁU", "SOMETHING IS TRAPPED BENEATH THE TILE": "CÓ THỨ GÌ ĐÓ MẮC DƯỚI TẤM GẠCH", "FUSE BOX": "HỘP CẦU CHÌ", "AUXILIARY GENERATOR": "MÁY PHÁT ĐIỆN PHỤ", "SECURITY TERMINAL": "BẢNG ĐIỀU KHIỂN AN NINH", "ACCESS KEYPAD": "BÀN PHÍM TRUY CẬP", "MAIN DRAIN VALVE": "VAN THOÁT NƯỚC CHÍNH", "NUCLEAR PROCESSOR CONSOLE": "BẢNG ĐIỀU KHIỂN BỘ XỬ LÝ HẠT NHÂN", "ARCHIVE DRAWER": "NGĂN KÉO LƯU TRỮ", "DESK DRAWER": "NGĂN KÉO BÀN", "DRAG MARKS": "VẾT KÉO LÊ", "LAB ALARM TIMER": "ĐỒNG HỒ BÁO ĐỘNG PHÒNG THÍ NGHIỆM",
  // Physical signs, room directories, warning plates and door labels
  "ST. AUBREY": "ST. AUBREY", "MEMORIAL HOSPITAL": "BỆNH VIỆN TƯỞNG NIỆM",
  "DANGER — NO ENTRY": "NGUY HIỂM — CẤM VÀO", "CONDEMNED BUILDING": "CÔNG TRÌNH ĐÃ BỊ NIÊM PHONG",
  "EMERGENCY · MAIN ENTRANCE": "KHU CẤP CỨU · LỐI VÀO CHÍNH", "PATIENT WARD ↑": "KHU BỆNH NHÂN ↑",
  "ROOMS 101 – 106": "CÁC PHÒNG 101 – 106", "RECEPTION": "QUẦY LỄ TÂN",
  "WEST WING — CLOSED": "KHU CÁNH TÂY — ĐÃ ĐÓNG", "UNSAFE FLOOR": "SÀN NHÀ KHÔNG AN TOÀN",
  "BIO LAB": "PHÒNG THÍ NGHIỆM SINH HỌC", "ISOLATION": "PHÒNG CÁCH LY", "GENERATOR": "MÁY PHÁT ĐIỆN",
  "STORAGE": "KHO LƯU TRỮ", "CONTROL": "PHÒNG ĐIỀU KHIỂN", "TECH OFFICE": "VĂN PHÒNG KỸ THUẬT",
  "SECURITY": "PHÒNG AN NINH", "SHAFT": "GIẾNG KỸ THUẬT", "RESEARCH LAB": "PHÒNG NGHIÊN CỨU",
  "DATA ARCHIVE": "KHO DỮ LIỆU", "PUMP ROOM": "PHÒNG MÁY BƠM", "← PUMP ROOM": "← PHÒNG MÁY BƠM", "DEEP RESEARCH →": "KHU NGHIÊN CỨU SÂU →",
  "AUTHORIZED ONLY": "CHỈ DÀNH CHO NGƯỜI CÓ PHẬN SỰ", "FUEL → COOLANT → IGNITION": "NHIÊN LIỆU → LÀM MÁT → ĐÁNH LỬA",
  "PROCESSOR CONTROL": "ĐIỀU KHIỂN BỘ XỬ LÝ", "DO NOT ENGAGE": "KHÔNG ĐƯỢC KÍCH HOẠT", "OUTFLOW C": "CỬA XẢ C",
  "STORAGE DOOR": "CỬA KHO", "GENERATOR ROOM": "PHÒNG MÁY PHÁT ĐIỆN", "CONTROL ROOM": "PHÒNG ĐIỀU KHIỂN",
  "SECURITY DOOR — DEEP RESEARCH": "CỬA AN NINH — KHU NGHIÊN CỨU SÂU",
  // Environmental inspection messages and gameplay notifications
  "PATIENT'S BED — ROOM 101": "GIƯỜNG BỆNH — PHÒNG 101",
  "The pillow still holds the shape of a head. It is faintly warm.": "Chiếc gối vẫn còn in hằn dáng đầu người. Nó vẫn âm ấm.",
  "The line is dead. ...Someone is breathing on it.": "Đường dây đã ngắt... Có ai đó đang thở ở đầu dây bên kia.",
  "Four parallel gouges... starting higher than your head.": "Bốn vết cào song song... bắt đầu ở vị trí cao hơn đầu bạn.",
  "Nothing. The bed is empty.": "Không có gì cả. Chiếc giường trống không.",
  "The handprint is on the OTHER side of the glass.": "Dấu bàn tay nằm ở MẶT BÊN KIA của tấm kính.",
  "It is moving. Press E to pull it back": "Tấm rèm đang lay động. Nhấn E để kéo ra.",
  "Power restored to the ground floor.": "Đã khôi phục điện cho tầng trệt.",
  "No stairs. Only a long drop, and a hum from below.": "Không có cầu thang. Chỉ có một khoảng rơi sâu hun hút và tiếng ù vọng lên từ bên dưới.",
  "Notes, soaked through: \"It stands very still when you look at it.\"": "Những ghi chú đã ướt sũng: \"Nó đứng bất động mỗi khi ta nhìn vào nó.\"",
  "Someone was dragged from the lab into Isolation. Still alive — the fingers clawed the floor.": "Ai đó đã bị kéo lê từ phòng thí nghiệm vào phòng Cách ly. Người đó vẫn còn sống — những ngón tay cào cấu mặt sàn.",
  "Both fuses seated. Now the generator.": "Đã lắp đủ cả hai cầu chì. Tiếp theo là máy phát điện.",
  "Belt fitted.": "Đã lắp dây curoa.",
  "The water drains away. The flood gate unseals.": "Nước bắt đầu rút. Cửa chắn nước đã được mở khóa.",
  "You are standing in the doorway.": "Bạn đang đứng chắn ngay lối cửa.",
  "The alarm dies. For now, you have lost it.": "Tiếng báo động tắt dần. Tạm thời, bạn đã cắt được dấu vết của nó.",
  "Code accepted. The security door will open with the senior card.": "Mã được chấp nhận. Cửa an ninh sẽ mở khi bạn có thẻ truy cập cấp cao.",
  "That is the route it is watching. The shutter slams back. It heard.": "Đó là lối đi mà nó đang theo dõi. Cửa chắn đóng sầm lại. Nó đã nghe thấy bạn.",
  "The handle is missing.": "Đang thiếu tay quay.", "No power.": "Chưa có điện.", "The fuse box is incomplete.": "Hộp cầu chì chưa hoàn chỉnh.", "The drive belt is missing.": "Đang thiếu dây curoa.", "Press E to fit the drive belt": "Nhấn E để lắp dây curoa", "Press E to seat the isotope cells": "Nhấn E để lắp các lõi đồng vị", "Read the warning and the procedure first.": "Hãy đọc cảnh báo và quy trình trước.", "Press E to enter authorization": "Nhấn E để nhập mã xác thực", "Two fuses missing.": "Còn thiếu hai cầu chì.", "One fuse missing.": "Còn thiếu một cầu chì.", "Press E to insert the fuses": "Nhấn E để lắp cầu chì",
  "Endings unlocked: ": "Kết thúc đã mở khóa: ", "WASD move · Mouse look · Shift run · Ctrl/C crouch · Space jump": "WASD di chuyển · Chuột nhìn xung quanh · Shift chạy · Ctrl/C cúi · Space nhảy",
  "E interact · F flashlight · R reload · Tab/I inventory · Esc pause": "E tương tác · F đèn pin · R thay pin · Tab/I túi đồ · Esc tạm dừng", "Headphones recommended.": "Khuyến nghị sử dụng tai nghe.",
  "Explore the hospital": "Khám phá bệnh viện", "Find a way to restore the power.": "Tìm cách khôi phục nguồn điện.", "You can close this tab now.": "Bạn có thể đóng thẻ trình duyệt này.", "The night shift will wait.": "Ca trực đêm sẽ chờ bạn.",
};


const DOC_LINES: Record<string, string> = {
  "GROUND FLOOR": "TẦNG TRỆT",
  "Reception & Waiting Area ........ you are here": "Quầy lễ tân và khu chờ ........ bạn đang ở đây",
  "Patient Ward (Rooms 101–106) .... through the NORTH doors": "Khu bệnh nhân (Phòng 101–106) .... qua cửa phía BẮC",
  "West Corridor ................... end of the ward, turn left": "Hành lang phía Tây ........ cuối khu bệnh nhân, rẽ trái",
  "WEST CORRIDOR: CLOSED TO THE PUBLIC": "HÀNH LANG PHÍA TÂY: CẤM NGƯỜI KHÔNG PHẬN SỰ",
  'Someone has scratched a line underneath the West Corridor with something sharp, and written:': "Ai đó đã dùng vật sắc cào một dòng bên dưới chữ Hành lang phía Tây và viết:",
  '"there is no basement on this map. there is a basement."': '"Trên bản đồ không có tầng hầm. Nhưng thực sự có một tầng hầm."',
  "St. Aubrey Memorial Hospital ceased operations following a failure of the heating plant. No patients or staff were harmed. The building has been sealed pending structural review.": "Bệnh viện Tưởng niệm St. Aubrey ngừng hoạt động sau sự cố hệ thống sưởi. Không bệnh nhân hay nhân viên nào bị thương. Tòa nhà đã bị niêm phong để chờ đánh giá kết cấu.",
  "Addendum (handwritten):": "Phụ lục (viết tay):",
  '"Heating plant? The heating plant was replaced that spring. Forty-one people clocked in for the night shift on the 17th. I counted the cards. Nobody clocked out."': '"Hệ thống sưởi ư? Nó đã được thay vào mùa xuân năm đó. Có 41 người quẹt thẻ vào ca đêm ngày 17. Tôi đã đếm thẻ. Không ai quẹt thẻ ra."',
  'Day 3: Patient reports a "tall man standing inside the wall". Vitals normal.': 'Ngày 3: Bệnh nhân nói có "một người đàn ông cao lớn đứng bên trong bức tường". Các chỉ số sinh tồn bình thường.',
  'Day 9: Patient no longer sleeps. Says it is "learning the shape of us".': 'Ngày 9: Bệnh nhân không còn ngủ. Nói rằng nó đang "học hình dạng của chúng ta".',
  'Day 12: Scratches found on the inside of the door AND the outside. Room was locked all night.': 'Ngày 12: Phát hiện vết cào ở cả mặt trong VÀ mặt ngoài cửa. Căn phòng đã bị khóa suốt đêm.',
  "Day 15: Dr. Vale requests transfer of Patient 07 to the research level.": "Ngày 15: Tiến sĩ Vale yêu cầu chuyển Bệnh nhân 07 xuống khu nghiên cứu.",
  "Day 16: Transfer completed.": "Ngày 16: Hoàn tất việc chuyển bệnh nhân.",
  'Margin note: "He kept asking who turned the machine on before we built it."': 'Ghi chú bên lề: "Ông ta liên tục hỏi ai đã bật cỗ máy trước cả khi chúng ta chế tạo nó."',
  "The processor was meant to recover energy from spent isotopes. Instead the core registers a second signal — a mass with no volume, reading from beneath the foundations. It was here before the first brick.": "Bộ xử lý được thiết kế để thu hồi năng lượng từ các đồng vị đã qua sử dụng. Nhưng lõi máy lại ghi nhận tín hiệu thứ hai — một khối lượng không có thể tích, phát ra từ bên dưới nền móng. Nó đã ở đây trước cả viên gạch đầu tiên.",
  "We did not create it. We gave it a door.": "Chúng ta không tạo ra nó. Chúng ta đã mở cho nó một cánh cửa.",
  "I have changed the deep-lab keypad. So none of us forget:": "Tôi đã đổi mã bàn phím của phòng thí nghiệm sâu. Để không ai trong chúng ta quên:",
  "first two digits — the number of our patient.": "hai chữ số đầu — mã số bệnh nhân của chúng ta.",
  "last two digits — the hour the containment failed.": "hai chữ số cuối — giờ xảy ra sự cố phong tỏa.",
  "Do not let it persuade you that the machine can unmake it.": "Đừng để nó thuyết phục bạn rằng cỗ máy có thể xóa sổ nó.",
  "22:51  Camera 1 shows Dr. Marsh talking to an empty corner.": "22:51  Camera 1 ghi lại cảnh Tiến sĩ Marsh nói chuyện với một góc phòng trống.",
  "23:14  CONTAINMENT FAILURE. All lights red. Isolation door bent outward.": "23:14  SỰ CỐ PHONG TỎA. Tất cả đèn chuyển đỏ. Cửa cách ly bị bẻ cong ra ngoài.",
  "23:16  Sealed the deep wing. Three scientists still inside.": "23:16  Đã phong tỏa khu nghiên cứu sâu. Ba nhà khoa học vẫn còn bên trong.",
  "23:30  It does not see well in the dark. It HEARS. It heard me drop my keys from two rooms away.": "23:30  Nó nhìn không rõ trong bóng tối. Nhưng nó NGHE được. Nó nghe thấy tôi đánh rơi chìa khóa từ cách hai căn phòng.",
  "23:41  I hid in a locker. It stood outside breathing for nine minutes, then left. It did not see me go in.": "23:41  Tôi trốn trong tủ. Nó đứng bên ngoài thở suốt chín phút rồi rời đi. Nó không nhìn thấy tôi chui vào.",
  "If you find this: do not run unless it has already seen you.": "Nếu ai tìm thấy dòng này: đừng chạy trừ khi nó đã nhìn thấy bạn.",
  "NORTH SIDE (west to east): Bio Lab · Isolation · Generator Room · Storage · Control Room": "PHÍA BẮC (từ Tây sang Đông): Phòng sinh học · Cách ly · Máy phát điện · Kho · Phòng điều khiển",
  "SOUTH SIDE (west to east): Technical Office · Security · Fall Shaft · Research Lab · Data Archive": "PHÍA NAM (từ Tây sang Đông): Văn phòng kỹ thuật · An ninh · Giếng sụt · Phòng nghiên cứu · Kho dữ liệu",
  "EAST END: Security door → Processor Hall (senior card + code)": "PHÍA ĐÔNG: Cửa an ninh → Sảnh bộ xử lý (thẻ cấp cao + mã số)",
  "WEST END: Pump Room → storm drain": "PHÍA TÂY: Phòng máy bơm → cống thoát nước",
  "Last entries:": "Các lượt truy cập cuối:",
  "E. VALE      Control Room     23:09": "E. VALE      Phòng điều khiển     23:09",
  "T. MARSH     Processor Hall   23:12": "T. MARSH     Sảnh bộ xử lý       23:12",
  "D. REYES     Security         23:17": "D. REYES     Phòng an ninh       23:17",
  "???          ALL DOORS        23:14": "???          TẤT CẢ CÁC CỬA     23:14",
  "1. The maintenance key is held in the Data Archive cabinet. It opens the Generator Room.": "1. Chìa khóa bảo trì nằm trong tủ tại Kho dữ liệu. Chìa khóa này mở Phòng máy phát điện.",
  "2. Two 30A fuses are kept apart on purpose (Research Lab bench / Storage).": "2. Hai cầu chì 30A được cố ý cất ở hai nơi riêng biệt (bàn Phòng nghiên cứu / Kho).",
  "3. Fit BOTH fuses into the fuse box in the Generator Room.": "3. Lắp CẢ HAI cầu chì vào hộp cầu chì trong Phòng máy phát điện.",
  "4. The generator drive belt is removed during shutdown (spares in Storage).": "4. Dây curoa máy phát điện được tháo ra khi tắt máy (dây dự phòng nằm trong Kho).",
  "5. Start the generator in this order, and no other:": "5. Khởi động máy phát điện theo đúng thứ tự sau:",
  "A wrong sequence vents the manifold. It is very loud.": "Sai thứ tự sẽ làm xả áp đường ống. Âm thanh phát ra rất lớn.",
  "[crossed out] The processor will collapse the anomaly if restarted.": "[đã gạch bỏ] Bộ xử lý sẽ làm sụp đổ dị thường nếu được khởi động lại.",
  "I wrote that. I believed it because IT told me, in my daughter's voice.": "Tôi đã viết điều đó. Tôi tin nó vì CHÍNH NÓ nói với tôi bằng giọng con gái tôi.",
  "A restart does not collapse the anomaly. It completes the join. The machine is a lung and we are asking it to breathe for the thing below.": "Khởi động lại không làm dị thường sụp đổ. Nó hoàn tất sự hợp nhất. Cỗ máy là một lá phổi và chúng ta đang yêu cầu nó thở thay cho thứ ở bên dưới.",
  "If you want to live, leave it dark. The old storm drain runs from the Pump Room to the surface. Water keeps it slow.": "Nếu muốn sống, hãy để nó tắt. Đường cống cũ chạy từ Phòng máy bơm lên mặt đất. Nước khiến nó di chuyển chậm lại.",
  " 1. Restore auxiliary power.": " 1. Khôi phục nguồn điện phụ.",
  " 2. Seat three (3) isotope cells in the console. Cells are stored in the Data Archive, the Bio Lab, and the Processor Hall racks.": " 2. Lắp ba (3) lõi đồng vị vào bảng điều khiển. Các lõi nằm trong Kho dữ liệu, Phòng sinh học và giá chứa tại Sảnh bộ xử lý.",
  " 3. Enter the control authorization code. (See my last recording.)": " 3. Nhập mã xác thực điều khiển. (Xem bản ghi âm cuối cùng của tôi.)",
  " 4. Engage.": " 4. Kích hoạt.",
  '"It will end," Marsh has written under step 4. The pen went through the paper.': 'Bên dưới bước 4, Marsh viết: "Mọi chuyện sẽ kết thúc." Ngòi bút đã đâm xuyên qua tờ giấy.',
  "PUMP ROOM (west end of Sublevel B)": "PHÒNG MÁY BƠM (phía Tây tầng B)",
  "  * Locked. Key held by Security (desk drawer).": "  * Đang khóa. Chìa khóa do phòng An ninh giữ (ngăn kéo bàn).",
  "  * Flood gate is held shut by water pressure.": "  * Cửa chắn đang bị áp lực nước giữ chặt.",
  "  * Fit the VALVE HANDLE (last used in Isolation) to the main wheel and turn to drain.": "  * Lắp TAY QUAY VAN (lần cuối được dùng tại phòng Cách ly) vào bánh van chính rồi xoay để tháo nước.",
  "STORM DRAIN": "CỐNG THOÁT NƯỚC MƯA",
  "  From the gate: straight to the end, turn LEFT, then take the next RIGHT, then RIGHT again to the surface ladder.": "  Từ cửa chắn: đi thẳng tới cuối đường, rẽ TRÁI, sau đó rẽ PHẢI ở ngã tiếp theo, rồi rẽ PHẢI lần nữa để tới thang lên mặt đất.",
  'Pencil note: "Anything heavy moves slowly in water. So will you."': 'Ghi chú bằng bút chì: "Thứ gì nặng cũng di chuyển chậm trong nước. Bạn cũng vậy."',
  "\"...it's Evelyn. The signal is answering us now. I ask it a question and the core temperature changes. Marsh is delighted. Marsh says it wants to help us switch it off.": "\"...là Evelyn đây. Tín hiệu đang trả lời chúng ta. Tôi hỏi nó một câu và nhiệt độ lõi máy thay đổi. Marsh rất vui mừng. Marsh nói nó muốn giúp chúng ta tắt cỗ máy.",
  'Why would anything want that?': 'Tại sao bất cứ thứ gì lại muốn điều đó?',
  "If I don't come out of the control room, my access card stays in the console. Don't let it have the card.\"": "Nếu tôi không rời khỏi phòng điều khiển, thẻ truy cập của tôi vẫn nằm trong bảng điều khiển. Đừng để nó lấy được tấm thẻ.\"",
  "\"...Marsh. Processor hall. She is wrong, it ENDS if we restart it, it told me it ends. Authorization for the console is one, nine, eight, six. The year we first heard it breathing. One nine eight six.": "\"...Marsh đây. Sảnh bộ xử lý. Cô ấy sai rồi, mọi chuyện sẽ KẾT THÚC nếu chúng ta khởi động lại nó. Chính nó đã nói với tôi như vậy. Mã xác thực bảng điều khiển là một, chín, tám, sáu. Năm chúng tôi lần đầu nghe thấy tiếng nó thở. Một chín tám sáu.",
  "...who's there? ...Evelyn? Evelyn, why are you so tall—\"": "...ai đó? ...Evelyn? Evelyn, sao cô lại cao đến thế—\"",
  "Hint activated: ": "Đã bật gợi ý: ",
  "LOW": "THẤP", "MEDIUM": "TRUNG BÌNH", "HIGH": "CAO",
  "Control room": "Phòng điều khiển", "Security room": "Phòng an ninh", "Storage": "Kho", "Technical Office": "Văn phòng kỹ thuật",
};

const DOCS: Record<string, string> = {
  "ST. AUBREY MEMORIAL HOSPITAL — VISITOR MAP": "BỆNH VIỆN TƯỞNG NIỆM ST. AUBREY — SƠ ĐỒ DÀNH CHO KHÁCH",
  "REGIONAL HEALTH AUTHORITY — CLOSURE REPORT 94-118": "CƠ QUAN Y TẾ KHU VỰC — BÁO CÁO ĐÓNG CỬA 94-118",
  "OBSERVATION RECORD — PATIENT 07": "HỒ SƠ THEO DÕI — BỆNH NHÂN 07",
  "E. VALE — NOTES, PROCESSOR PROGRAM": "E. VALE — GHI CHÉP, CHƯƠNG TRÌNH BỘ XỬ LÝ",
  "SECURITY INCIDENT REPORT — Officer D. Reyes": "BÁO CÁO SỰ CỐ AN NINH — Nhân viên D. Reyes",
  "SUBLEVEL B — ACCESS LOG / DIRECTORY": "TẦNG HẦM B — NHẬT KÝ RA VÀO / SƠ ĐỒ",
  "EMERGENCY CONTAINMENT PROTOCOL — AUXILIARY POWER": "QUY TRÌNH PHONG TỎA KHẨN CẤP — NGUỒN ĐIỆN PHỤ",
  "WARNING — READ BEFORE OPERATING THE PROCESSOR": "CẢNH BÁO — ĐỌC TRƯỚC KHI VẬN HÀNH BỘ XỬ LÝ",
  "PROCESSOR RESTART CHECKLIST (signed T. Marsh)": "DANH SÁCH KIỂM TRA KHỞI ĐỘNG LẠI BỘ XỬ LÝ (ký tên T. Marsh)",
  "DRAINAGE BLUEPRINT — SHEET 7": "BẢN VẼ THOÁT NƯỚC — TỜ 7",
};

export function translateText(input: string, language: Language): string {
  if (language !== "vi" || !input) return input;
  if (VI[input] !== undefined) return VI[input];
  if (DOCS[input] !== undefined) return DOCS[input];
  if (DOC_LINES[input] !== undefined) return DOC_LINES[input];
  if (input.includes("\n")) {
    return input.split("\n").map((line) => {
      const exact = VI[line] ?? DOCS[line] ?? DOC_LINES[line];
      if (exact !== undefined) return exact;
      const leading = line.match(/^\s*/)?.[0] ?? "";
      const body = line.slice(leading.length);
      return leading + (VI[body] ?? DOCS[body] ?? DOC_LINES[body] ?? body);
    }).join("\n");
  }
  const counted = input.match(/^(.*) \((\d+\/\d+)\)$/);
  if (counted) return `${translateText(counted[1], language)} (${counted[2]})`;
  if (input.startsWith("RELEASE ")) return "MỞ " + translateText(input.slice(8), language);
  if (input.startsWith("Collected: ")) return "Đã thu thập: " + translateText(input.slice(11), language);
  if (input.startsWith("Endings unlocked: ")) return "Kết thúc đã mở khóa: " + input.slice(18);
  if (input.startsWith("Hint activated: ")) return "Đã bật gợi ý: " + translateText(input.slice(16), language);
  if (input.startsWith("NEW OBJECTIVE — ")) return "NHIỆM VỤ MỚI — " + translateText(input.slice(16), language);
  if (input.startsWith("ROOM ")) return "PHÒNG " + input.slice(5);
  if (input.startsWith("Press E ")) return input.replace("Press E", "Nhấn E");
  if (input.startsWith("Requires three isotope cells")) return input.replace("Requires three isotope cells", "Cần đủ ba lõi đồng vị");
  if (input.startsWith("FUEL  →  COOLANT  →  IGNITION")) return "NHIÊN LIỆU → LÀM MÁT → ĐÁNH LỬA";
  if (DOCS[input]) return DOCS[input];
  if (input === input.toUpperCase()) {
    const match = Object.entries(VI).find(([key]) => key.toUpperCase() === input);
    if (match) return match[1].toUpperCase();
  }
  return input;
}

const originalText = new WeakMap<Text, string>();

export function translateTree(root: Node, language: Language) {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const nodes: Text[] = [];
  while (walker.nextNode()) nodes.push(walker.currentNode as Text);
  for (const node of nodes) {
    if (!originalText.has(node)) originalText.set(node, node.textContent ?? "");
    const base = originalText.get(node) ?? "";
    const trimmed = base.trim();
    if (!trimmed) continue;
    const translated = language === "vi" ? translateText(trimmed, language) : trimmed;
    const value = base.replace(trimmed, translated);
    if (node.textContent !== value) node.textContent = value;
  }
}
