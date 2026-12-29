# THE LAST SHIFT — Ca trực cuối cùng

Game kinh dị sinh tồn 3D (Three.js) chạy trên Next.js. Chơi đơn hoặc chơi chung tối đa 4 người.

## Chơi chung
- Menu chính → **Chơi nhiều người** → nhập tên và cùng một mã phòng.
- Một người đạt **kết thúc tốt** ở Chương 1 → cả phòng xem đoạn kết rồi cùng sang Chương 2.
- Vào phòng muộn khi phòng đã ở Chương 2 → vào thẳng Chương 2.
- Chương 2 đồng bộ: vị trí đồng đội, trò chuyện, tiến trình nhiệm vụ, vật phẩm, bằng chứng, manh mối, cửa.
  Riêng từng người: máu, vũ khí, quái vật truy đuổi, đoạn cắt cảnh và kết thúc.
- Trong đoạn cắt cảnh, đồng đội được ẩn đi.

## Chạy và triển khai
`npm run build && npm start`. Máy chủ phòng nằm ngay trong ứng dụng (`/api/mp`), không cần máy chủ WebSocket riêng.
Phòng được giữ trong bộ nhớ, nên hãy triển khai **một tiến trình chạy liên tục** (ví dụ Render Web Service),
không dùng nền tảng serverless/nhiều bản sao (Netlify, Vercel).

Ghi công tài nguyên: `ASSET_CREDITS.md`.
