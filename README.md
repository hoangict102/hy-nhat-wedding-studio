# HỶ NHẬT — Xưởng Tạo Thiệp Cưới Online & Phòng Cắt Nhạc

Ứng dụng web tạo thiệp cưới điện tử mang phong cách **Editorial Fine-Art** Việt Nam, tích hợp **Phòng Cắt & Xử Lý Nhạc Cưới** trực tiếp trên trình duyệt (tải nhạc lên, cắt đoạn sóng âm, fade-in/fade-out, chuẩn hóa âm lượng, EQ và tải xuống tệp đã cắt).

## Tính năng nổi bật

- **8 Bộ sưu tập mẫu thiệp thiết kế riêng (bố cục bìa khác nhau)**: *Lụa Son* (Vòm Đông Dương), *Đông Dương* (Khung viền vàng ngọc bích), *Vườn Mơ* (Bìa tạp chí tràn viền), *Trăng Bạc* (Dạ tiệc nhung & ánh kim), *Anh Đào* (Huy chương Oval & hoa anh đào), *Tạp Chí Vogue* (Bìa thời trang đen trắng hiện màu khi chạm), *Phố Cổ Film* (Polaroid & cuộn phim 35mm), *Biển Xanh* (Xanh sứ & cát nắng).
- **Xưởng Hiệu Ứng Ảnh & Album Tương Tác**:
  - **5 khung ảnh bìa**: Vòm Đông Dương, Huy chương Oval, Khung Tạp Chí, Ảnh Film Polaroid, Tràn viền Điện Ảnh.
  - **6 hiệu ứng chuyển động ảnh**: Điện ảnh Ken Burns, Ánh kim lướt qua, Nổi 3D lơ lửng (nghiêng theo con trỏ), Vén màn nghệ thuật, Đung đưa & vân phim 35mm, Sương mờ nở rộ.
  - **6 bộ lọc màu nghệ thuật**: Tự nhiên, Phim Kodak ấm, Mơ màng Pastel, Đen trắng Tạp chí (hiện màu khi chạm), Hoài niệm Xưa, Ánh nến Dạ tiệc.
  - **4 kiểu Album ảnh cưới**: Lưới Tạp Chí, Sổ dán Polaroid, Cuộn phim 35mm trượt ngang và Xếp lớp lật ảnh tương tác.
- **Trải nghiệm mở thiệp tinh tế**: Hiệu ứng phong bì & dấu sáp tự động mở khóa phát nhạc nền, 4 hiệu ứng không gian nền (cánh hoa vàng, hoa anh đào, bụi ánh kim, tĩnh lặng), đếm ngược ngày cưới, Lightbox, Hộp Mừng Cưới tạo mã QR, Xác nhận tham dự (RSVP) và Sổ Lưu Bút.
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
