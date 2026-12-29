# THE LAST SHIFT V7.6 — Chapter 1: The Abandoned Hospital

**Chapter 2 — The Residential Complex:** see [CHAPTER-2.md](CHAPTER-2.md).

Game kinh dị tâm lý góc nhìn thứ nhất, chạy trên Chrome. Three.js + Vite + TypeScript.

## Bản build
Bản source V7.6 không kèm bundle `dist/index.html` cũ. Hãy dùng Node.js 22.18+ và chạy `npm ci && npm run build` để tạo bundle mới; không được dùng lại `dist` của các bản trước.

## Chạy và build bản V7.6
Yêu cầu Node.js 22.18 trở lên.
```bash
npm ci
npm run dev      # chạy bản web từ source
npm run build    # tạo dist/index.html mới đã gộp toàn bộ game vào một file
npm run server   # chạy server multiplayer ở port 2567
```
Sau khi build thành công, mở `dist/index.html` mới hoặc dùng `npm run dev` để kiểm thử. Khi triển khai, cần host trang web qua HTTPS và cấu hình WebSocket bảo mật (WSS) cho server multiplayer.

## Điều khiển
| Phím | Tác dụng |
|---|---|
| WASD / Chuột | Di chuyển / nhìn |
| Shift | Chạy (có thể lực, tạo tiếng động lớn) |
| Ctrl hoặc C | Cúi (im lặng, khó bị thấy). Nên dùng **C**: Ctrl+W trong Chrome sẽ đóng tab |
| Space | Nhảy |
| E | Tương tác / rời chỗ trốn |
| F | Bật/tắt đèn pin |
| R | Thay pin |
| Tab hoặc I | Hồ sơ vật phẩm |
| Esc | Tạm dừng / đóng bảng |

## Sinh tồn
- Đi bộ hoặc cúi khi thực thể ở gần. Nó nghe tiếng chạy, tiếng cửa sập và tiếng nước.
- Chỉ trốn tủ khi nó **không nhìn thấy** bạn chui vào, và **tắt đèn pin**.
- Đóng cửa sau lưng để làm chậm nó. Đồng hồ hẹn giờ trong tầng hầm dùng để đánh lạc hướng.

## Tính năng đã có
- **Ba khu vực, năm phân khu:** cổng và bãi xe, sảnh lễ tân, khu bệnh 101–106 và hành lang Tây, tổ hợp nghiên cứu (gồm lò phản ứng), hệ thống cống.
- **Đôi tay:** mesh có rig 25 khớp mỗi bên, thêm móng, da, cẳng tay, tay áo, đèn pin trong lòng bàn tay. Hoạt ảnh: idle, đi, chạy, mở cửa, nhặt, gõ phím, kéo ngăn, xoay van, leo thang, ngã, chống đỡ, trốn, thay pin, chết.
- **THE ENTITY:** thân liền khối sinh bằng SDF và gắn xương. Hoạt ảnh theo thủ tục: đi, chạy, nghiêng đầu điều tra, tìm kiếm, tấn công, nhìn theo người chơi.
- **AI:** IDLE, PATROL, INVESTIGATE, SEARCH, CHASE, ATTACK, RETURN, SCRIPTED. Tầm nhìn có góc và raycast vật cản, thính giác theo bán kính, A* trên lưới va chạm, tự mở cửa, gỡ kẹt.
- **Nội dung:** 8 nhiệm vụ và 2 tuyến kết thúc, 5 câu đố (cầu chì, mã số, camera, máy phát, van cống), 10 tài liệu đọc được và 2 băng ghi âm, 8 sự kiện kinh dị.
- **Kết thúc:** BAD và GOOD ENDING có cutscene riêng, credits, chơi lại, lưu ending đã mở.
- **Hệ thống:** checkpoint tự động, Continue, Reset Save, cài đặt Low/Medium/High, độ phân giải render 4K/2K (1440p)/1080p/720p, âm lượng, độ nhạy chuột, FOV, độ sáng, giảm rung.
- **Âm thanh:** tổng hợp bằng WebAudio (có định vị 3D). Lời thoại băng ghi âm dùng giọng đọc của trình duyệt kèm phụ đề.

## Cập nhật V7.6
- Settings có lựa chọn độ phân giải render 4K (2160p), 2K (1440p), 1080p và 720p; lựa chọn được lưu trong localStorage.
- Mỗi mức đặt chiều cao render mục tiêu (720/1080/1440/2160 px); giới hạn kích thước texture của GPU và dynamic resolution có thể hạ tỷ lệ render khi tải khung hình cao. Màn hình sẽ hiển thị ảnh đã render theo kích thước viewport của nó.
- Hạ pin trong khu lưu trữ tầng hầm về mặt sàn, đặt pin cống trên mặt nước, căn lại các tài liệu/pin ở mặt trên tủ ngăn kéo.
- Căn chân giá truyền dịch chạm sàn, bổ sung chân cho tủ ngăn kéo và ngàm treo tường cho bình chữa cháy.
- Có cấu hình Netlify (`netlify.toml`, `.nvmrc`) để Netlify cài dependencies và tự build thư mục `dist`.

## Cấu trúc
```
src/game        Game (vòng lặp, trạng thái), GameState, EventManager, Timeline
src/player      PlayerController, HandRig, HandAnimations, Flashlight
src/enemy       EntityModel, EntityAI, Perception (nhìn), Navigation (A*)
src/world       World, Hospital, Basement, Sewer, Builder, Props, Materials
src/interactions Interactable, Door
src/missions    MissionDefinitions, MissionManager
src/puzzles     Puzzles
src/horror      HorrorDirector, Cinematics
src/audio  src/ui  src/save  src/story
tests/          kịch bản kiểm thử Playwright
```

## Kiểm thử
Môi trường hiện tại cần Node.js 22.18+ và dependencies từ npm registry. Build mới cần được chạy ở môi trường có thể truy cập registry; không sử dụng bundle cũ thay thế.

```bash
npm ci
npm run build
```

- Chưa thể chạy build/tests trong môi trường tạo gói này vì truy cập `registry.npmjs.org` bị lỗi DNS (`EAI_AGAIN`). Hãy chạy build và các bài test ở môi trường Node.js 22.18+ có npm registry.

## Giới hạn đã biết
- **Chưa chơi trên GPU và Chrome thật.** FPS chưa đo được. Draw call khoảng 70–360, khoảng 90–170 nghìn tam giác.
- **Chưa nghe thử âm thanh.** Mới xác nhận mã chạy không lỗi; âm lượng và cảm giác cần bạn chỉnh bằng tai.
- **Chưa đo thời lượng 30–45 phút** bằng người chơi thật.
- Chưa có người chơi trọn game liên tục bằng chuột và phím.
- Ngón tay dùng tư thế dựng sẵn, không IK theo hình vật thể. Điểm chạm chỉ gần đúng, nhất là vật thấp hoặc ở xa.
- Model môi trường và quái được dựng bằng mã, chưa đạt độ chi tiết của asset do hoạ sĩ làm.
- Chưa có thang máy. Nhảy được nhưng không có đoạn nào bắt buộc nhảy.
- Cây, giường và đạo cụ nhỏ dùng khối va chạm hộp đơn giản.
- Một số đoạn cống khá tối khi tắt đèn; chỉnh bằng Brightness.
- Ambient Occlusion chỉ bật ở High.

## Giấy phép asset
- Mesh bàn tay: `@webxr-input-profiles/assets` (MIT) — xem `src/assets/HAND_MODEL_LICENSE.md`.
- Texture `src/assets/*.jpg`: tạo bằng AI cho dự án này.

## Gợi ý giải đố (spoiler)
Mã cửa nghiên cứu: **0723**. Mã lõi phản ứng: **1986**. Máy phát: FUEL → COOLANT → IGNITION. Cống: đi thẳng, rẽ trái, rồi phải, rồi phải.

## Mobile / Tablet Touch Controls (updated)

The game now includes optional touch controls for phones and tablets:

- Left virtual joystick: move in four directions.
- Swipe on the right side of the screen: look around.
- On-screen actions: Use/Interact, Flashlight, Crouch, Run, Jump, Inventory, Reload and Pause.
- Settings → **Enable mobile touch controls** toggles the overlay.
- Settings → **Customize mobile buttons** opens a drag-and-drop layout editor.
- The editor saves each button's position, plus global button size and opacity, in local storage.
- The default layout is enabled automatically on touch devices when no previous mobile-control preference exists.
- Mobile rendering follows the selected 720p/1080p/1440p/2160p render-height target and the GPU texture-size limit. Flashlight shadow resolution is capped by device class. Low-power touch devices use a lighter profile while retaining the game's tone mapping and core lighting; adaptive resolution scales render targets down under sustained frame pressure and recovers gradually when performance improves. Treat this as a device-dependent optimization, not an FPS guarantee.

To rebuild the Vite source after changing code:

```bash
npm install
npm run build
```

The generated `dist/index.html` is the single-file web build configured by this project. Upload the `dist` folder to a static host such as Netlify for browser play.

## Vietnamese language and timed quest guidance (updated)

- Open **Settings → Language** and choose **Tiếng Việt** or **English**. The selection is saved on this browser/device.
- Open **Settings → Quest target locator** to enable or disable objective guidance.
- If the current objective's required target has not been found after **2 minutes of active, visible gameplay**, an on-screen marker points toward the relevant item or interaction target and shows its name and distance.
- The delay uses wall-clock time rather than the frame-rate-clamped physics delta, so low FPS no longer stretches a two-minute wait into many minutes.
- Pause, menus, inventory, documents, puzzles, cutscenes and background browser tabs do not count toward the timer.
- The timer resets when the unresolved objective changes, not when a multi-stage objective changes its target. For the generator objective, the marker points to the drive belt until it is collected, then points to the generator for fitting and startup.
- If the current target is temporarily not available in the current zone, the timer is retained and the marker appears as soon as that target becomes accessible. It does not skip ahead to a later objective.


## Vietnamese notification hotfix (V7.1)

- Fixed the Room 101 inspection toast: “The pillow still holds the shape of a head. It is faintly warm.” now displays in Vietnamese as “Chiếc gối vẫn còn in hằn dáng đầu người. Nó vẫn âm ấm.” when Vietnamese is selected.
- Added Vietnamese translations for the other hard-coded environment inspection messages and gameplay toasts, including the phone, scratches, empty bed, bloodied window, power restoration, hidden shaft, research notes, generator, sewer valve, door blocking, alarm, code acceptance and shutter warning.
- Added the Room 101 object title translation.
- Updated both the TypeScript localization dictionary and the distribution runtime dictionary so source rebuilds and the existing single-file web build behave consistently.


## Vietnamese physical signage (V7.2)

- Physical 3D signs are translated when Vietnamese is selected, including the hospital facade, emergency entrance, reception, patient ward, room directory/west wing warnings, equipment room, basement room directory, restricted research signage, processor warnings and sewer outflow label.
- Changing Language in Settings repaints the existing sign textures immediately; no level reload is required.


## Quest locator hotfix (V7.3)

- Fixed the missing hint at the generator drive-belt step. Before the belt is collected, the marker targets the `drive_belt` pickup in Storage. After collection, it targets the `generator` interaction point where the belt is fitted and the generator is started.
- Reduced the delay to 2 minutes of actual visible play time. The timer uses `performance.now()` and is independent of the frame-rate-clamped physics delta.
- Time spent paused, in menus, inventory, documents, puzzles, cutscenes or in a background browser tab is excluded.
- The timer remains attached to the current unresolved objective, so collecting the drive belt does not reset the timer when the marker switches from Storage to the generator.

## Multiplayer (co-op, 2–4 players)
Needs Node 22.18 or newer.
```bash
npm install
npm run server   # local WebSocket server on port 2567
npm run dev      # open in two browsers, choose Multiplayer, enter the same room code
```
Over LAN: `npx vite --host`, then enter `ws://<server-ip>:2567`. For a public HTTPS website, put the Colyseus server behind a TLS reverse proxy and use `wss://<your-host>`; browsers block insecure WebSocket connections from secure pages.

Synced: player pose and appearance state, shared mission flags, collected item IDs, shared team inventory (including battery consumption), and door states. Room progression stays in server memory while the room exists and never overwrites the single-player save. Each player retains their own position and checkpoint location.
Late joiners and reconnecting clients receive the room's canonical progression snapshot. Shared updates refresh pickup visibility without resetting another player's local locker/hiding animation; door changes animate through the regular world update loop. Reconnection seats are held for up to 30 seconds.

Important current boundary: the hospital is still simulated on each client. The entity AI and its targeting/cinematic timing are not yet server-authoritative, and this is not cheat-resistant authoritative gameplay. Keep players in the same area during co-op tests until shared enemy simulation and server-side interaction validation are added.

Test: with server and dev running, `npm i --no-save playwright && node tests/multiplayer.cjs`.

Rebuild the character:
```bash
pip install numpy pillow
python3 tools/character/build_character.py --kit <Heaven3D>/packages/mh_characters --ual <ual1.glb> --out src/assets/explorer.glb
```

Known issues: jacket hem clips when running; no dedicated turn/start/stop clips; FPS not measured on a real GPU.
