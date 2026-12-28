# Đưa server multiplayer THE LAST SHIFT lên Render

Repo này đã có `render.yaml` ở thư mục gốc. Render sẽ tự đọc cấu hình để tạo một Node.js Web Service ở Singapore.

## Đưa source lên GitHub

1. Giải nén ZIP này.
2. Tạo repository mới trên GitHub.
3. Đưa TOÀN BỘ nội dung bên trong thư mục `the-last-shift-v7.6-source` lên repo (không chỉ tải file ZIP lên). `package.json`, `.nvmrc`, `render.yaml`, `server/` và `src/` phải nằm ở thư mục gốc repo.
4. Commit và push lên nhánh `main`.

## Tạo service trên Render

1. Đăng nhập Render.
2. Chọn **New → Blueprint**.
3. Kết nối GitHub nếu Render hỏi, rồi nhấn **Connect** cạnh repository vừa tạo.
4. Chọn nhánh `main`; để Blueprint Path là `render.yaml`.
5. Kiểm tra service `the-last-shift-multiplayer`, region `Singapore`, plan `Free`.
6. Nhấn **Deploy Blueprint**.
7. Mở service vừa tạo, chờ trạng thái **Live**. Mở **Logs** để xem log server.

Cấu hình được lấy trực tiếp từ repo:
- Node.js: `.nvmrc` = `22.18.0`
- Build command: `npm ci`
- Start command: `npm run server`
- Port: server đọc `process.env.PORT` do Render cấp.

## Đưa địa chỉ vào game

1. Trong Render, mở service và sao chép URL công khai có dạng `https://TEN-SERVICE.onrender.com`.
2. Trong game, mở **Multiplayer**.
3. Dán địa chỉ WebSocket tương ứng: đổi phần đầu `https://` thành `wss://`, ví dụ `wss://TEN-SERVICE.onrender.com`.
4. Mọi người nhập cùng địa chỉ server và cùng room code; mỗi người dùng tên riêng. Tối đa 4 người mỗi phòng.

Không dùng `ws://` khi game được mở từ website HTTPS. Không cần tự nhập port `2567` vào địa chỉ Render: Render cấp `PORT` riêng và server đọc biến đó.

## Lưu ý gói Free

Service miễn phí sẽ sleep sau khoảng 15 phút không có traffic và cần khoảng một phút để thức dậy khi có kết nối mới. Dữ liệu phòng co-op của project hiện lưu trong RAM; khi service khởi động lại hoặc phòng bị đóng, tiến trình phòng có thể mất. Free phù hợp để thử nghiệm, không phải cam kết uptime production.
