# Đưa THE LAST SHIFT lên Render (bản chính thức)

Một Web Service duy nhất chạy cả game, tài nguyên và máy chủ phòng `/api/mp` (HTTP, không dùng WebSocket).

1. Đăng nhập Render → **New → Blueprint** → chọn repository này → **Deploy** (dùng `render.yaml`).
2. Nếu đã có service: Build `npm ci --include=dev && npm run build`, Start `npm start`, Health check `/api/health`, 1 instance.
3. Gửi cho bạn bè đúng địa chỉ Render (ví dụ https://the-night-shift-q1xg.onrender.com). Trong game chọn **Chơi nhiều người**, nhập tên và cùng mã phòng. Không cần nhập địa chỉ máy chủ.

Cập nhật game bằng `git push`, **không** dùng "Add files via upload" trên GitHub (cách đó không xoá file cũ và có thể bỏ sót model/ảnh).

Gói Free sẽ ngủ khi không có người chơi (lần mở đầu có thể mất khoảng một phút). Phòng lưu trong RAM nên khởi động lại là mất phòng.
