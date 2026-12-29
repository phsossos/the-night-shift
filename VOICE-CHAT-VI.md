# Chat và voice chat khi chơi nhiều người

## Cách dùng

| Việc | Máy tính | Điện thoại |
| --- | --- | --- |
| Mở/đóng chat | `Enter` (Esc hoặc Enter khi ô trống để đóng) | Nút `💬 CHAT`, chạm ô nhập để gõ |
| Vào voice | `M` hoặc nút `🎧 Voice` | Nút `🎧 Voice` |
| Bật/tắt mic | `M` | Nút `Mic bật / Mic tắt` |
| Tắt tiếng đồng đội | Nút `🔊` | Nút `🔊` |
| Rời voice | Nút `✕` | Nút `✕` |

Trên máy tính, khi chuột đang bị khóa vào game, nhấn `Esc` trước khi bấm các nút.

## Triển khai

- Micro chỉ hoạt động trên **HTTPS** (hoặc `localhost`).
- Nếu game được nhúng trong iframe, iframe cần `allow="microphone; autoplay"`. Nếu không, hãy mở game ở tab riêng.
- Âm thanh truyền trực tiếp giữa các người chơi (WebRTC), server chỉ chuyển tín hiệu kết nối.
- Mặc định dùng STUN công cộng. Một số mạng (nhất là 4G/5G) cần máy chủ TURN. Khi đó đặt biến môi trường:

```
TURN_URL=turn:ten-may-chu:3478,turns:ten-may-chu:5349
TURN_USERNAME=...
TURN_CREDENTIAL=...
```

  Thông tin TURN được gửi cho mọi người vào phòng, nên dùng tài khoản có giới hạn dung lượng.
- Phòng chơi được lưu trong bộ nhớ, nên server phải chạy một tiến trình duy nhất (`npm run build && npm start`), không chạy kiểu serverless.
