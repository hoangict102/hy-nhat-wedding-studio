# HỶ NHẬT — Xưởng Tạo Thiệp Cưới Online & Phòng Cắt Nhạc

Ứng dụng web tạo thiệp cưới điện tử mang phong cách **Editorial Fine-Art** Việt Nam, tích hợp **Phòng Cắt & Xử Lý Nhạc Cưới** trực tiếp trên trình duyệt (tải nhạc lên, cắt đoạn sóng âm, fade-in/fade-out, chuẩn hóa âm lượng, EQ và tải xuống tệp đã cắt).

## Tính năng nổi bật

- **4 Chủ đề nghệ thuật**: *Lụa Son* (Giấy Dó & Son Đỏ), *Đông Dương* (Ngọc Bích & Vàng Đồng), *Vườn Mơ* (Lá Ô-liu & Kem Sữa), *Trăng Bạc* (Nhung Đêm & Sâm-panh).
- **Trải nghiệm mở thiệp tinh tế**: Hiệu ứng phong bì & dấu sáp tự động mở khóa phát nhạc nền, cánh hoa rơi nhẹ nhàng, đếm ngược ngày cưới, Lightbox album ảnh cưới, Hộp Mừng Cưới tạo mã QR, Xác nhận tham dự (RSVP) và Sổ Lưu Bút.
- **Phòng Cắt & Chỉnh Nhạc (Web Audio Studio)**:
  - Hỗ trợ tải tệp âm thanh từ máy (`MP3`, `WAV`, `M4A`, `OGG`, `AAC`, `FLAC`) kèm 3 giai điệu mẫu tích hợp sẵn.
  - Sóng âm Canvas độ phân giải cao hỗ trợ kéo thả cắt điểm đầu/cuối, trượt vùng chọn, phóng to lên tới `12x` và tua nghe thử tức thì.
  - Hiệu ứng **Vào êm (Fade-In)** & **Kết mượt (Fade-Out)** vẽ trực tiếp lên sóng âm, **Auto-Normalize**, 4 sắc thái EQ và xuất tệp `.wav` bằng `OfflineAudioContext`.
- **Lưu trữ & Xuất bản Link Thiệp**:
  - Tạo đường dẫn `/invite/<slug>` cùng mã QR chia sẻ cho khách mời.
  - Hỗ trợ stream đoạn nhạc đã cắt (`Accept-Ranges: bytes`), lưu RSVP và lời chúc khách mời.

## Cài đặt & Chạy cục bộ

```bash
# Cài đặt thư viện
npm install
# hoặc: bun install

# Biên dịch giao diện sản xuất
npm run build

# Khởi chạy máy chủ (mặc định http://localhost:8080)
npm start
```

Chế độ phát triển (Hot Reload):

```bash
# Terminal 1: Khởi chạy API server
npm start

# Terminal 2: Khởi chạy Vite dev server
npm run dev
```

## Cấu trúc thư mục

- `server.js` — Máy chủ Express phục vụ giao diện, lưu trữ thiệp cưới, RSVP, lời chúc và stream tệp nhạc đã cắt.
- `src/audio/` — Bộ giải mã âm thanh, trích xuất sóng âm, trình phát thử thời gian thực, xuất WAV (`OfflineAudioContext`) và giai điệu mẫu.
- `src/components/` — `AudioStudio`, `WaveformCanvas`, `EditorPanel`, `InvitationPreview`, `ShareModal`.
- `src/data/themes.ts` — 4 bộ bảng màu chủ đề và dữ liệu mẫu.
- `src/styles/index.css` — Hệ thống thiết kế CSS thuần tối ưu cho cả máy tính và điện thoại.
