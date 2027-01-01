# Thiệp Cưới Dophin — Tạo Thiệp Cưới Online & Phòng Cắt Nhạc

Ứng dụng web tạo thiệp cưới điện tử **Thiệp Cưới Dophin** mang phong cách **Editorial Fine-Art** Việt Nam, tích hợp **28 mẫu thiệp cưới**, **14 khung ảnh sang trọng**, **cắt & căn chỉnh ảnh khớp khung**, **Phòng Cắt & Xử Lý Nhạc Cưới**, và **Sổ Khách Mời + Lưu Google Sheet tự động**.

## Tính năng nổi bật

- **22 Bộ sưu tập mẫu thiệp cưới chuyên biệt (không trùng lặp bố cục, phông chữ & chuyển động)**:
  - *Truyền thống & Di sản*: Nhật Bình Đỏ, Song Hỷ Đỏ, Song Phụng Cố Đô, Hoa Sen Bạch Ngọc, Vu Quy Áo Dài, Lụa Son, Đông Dương.
  - *Hiện đại & Tạp chí*: Tạp Chí Vogue, Ngọc Trai Cô Dâu, Voan Cưới Minimal, Lụa Nắng Tem Thư, Phố Cổ Film, Biển Xanh.
  - *Thiên nhiên & Sân vườn*: Vườn Kính Xanh, Vườn Mơ, Hoa Baby Trắng, Nắng Chiều Đà Lạt, Cẩm Tú Cầu Xanh, Anh Đào.
  - *Dạ tiệc & Hoàng hôn*: Trăng Bạc, Tiệc Rượu Bordeaux, Hoàng Hôn Phú Quốc.
- **8 Khung ảnh cưới Editorial cao cấp & Hiệu ứng chuyển động tinh tế**:
  - **8 khung ảnh sang trọng**: Tràn Viền Tạp Chí, Vòm Tơ Mảnh, Không Khung Sang Trọng, Chỉ Kép Haute Couture, Mờ Viền Hoà Nền, Ảnh In Mỹ Thuật, Khung Oval Mảnh, Bố Cục Dải Dọc Diptych.
  - **6 hiệu ứng mở thiệp chậm rãi (~2 giây)** & **4 hiệu ứng kết thúc thiệp** (Pháo hoa ánh kim, Tim hồng bay lên, Mưa hoa đào, Ánh sao đêm tiệc).
  - **Tự động cuộn mượt sau khi mở thiệp** — khách vừa chạm mở thiệp là trang tự lướt êm ái, đồng thời tự dừng ngay khi khách vuốt tay thủ công.
  - **5 kiểu Album ảnh cưới tương tác** hỗ trợ chọn hiệu ứng riêng cho từng ảnh.
- **Giao diện chỉnh sửa gọn gàng trên điện thoại & máy tính**:
  - Trên điện thoại/máy tính bảng, **Bản xem thử thiệp luôn ghim ở phía trên** (có nút Mở rộng/Thu gọn), bảng tùy chỉnh rút gọn khoa học ở phía dưới giúp vừa sửa vừa thấy kết quả ngay mà không phải cuộn dài.
- **Phòng Cắt & Chỉnh Nhạc (Web Audio Studio)**:
  - Hỗ trợ tải tệp âm thanh từ máy (`MP3`, `WAV`, `M4A`, `OGG`, `AAC`, `FLAC`) kèm 3 giai điệu mẫu tích hợp sẵn.
  - Sóng âm Canvas độ phân giải cao hỗ trợ kéo thả cắt điểm đầu/cuối, trượt vùng chọn, phóng to lên tới `12x` và tua nghe thử tức thì.
  - Hiệu ứng **Vào êm (Fade-In)** & **Kết mượt (Fade-Out)** vẽ trực tiếp lên sóng âm, **Auto-Normalize**, 4 sắc thái EQ và xuất tệp `.wav` bằng `OfflineAudioContext`.
- **Chia sẻ Link Thiệp & Mã QR cho mọi thiết bị**:
  - Hỗ trợ link nén tự chứa (`#/s/<token>` với `deflate-raw` + base64url) chạy trực tiếp trên GitHub Pages để gửi Zalo/Messenger cho bất kỳ ai mở xem ngay mà không cần máy chủ, và lưu toàn phần `/invite/<slug>` khi chạy kèm Express server.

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
- `src/components/` — `AudioStudio`, `WaveformCanvas`, `EditorPanel`, `InvitationPreview`, `OpeningCeremony`, `ClosingFinale`, `PhotoGallerySection`, `HeritageOrnaments`, `ShareModal`.
- `src/data/themes.ts` — 22 mẫu thiệp cưới chuyên biệt, 8 khung ảnh Editorial và dữ liệu mẫu.
- `src/utils/shareCodec.ts` — Bộ mã hóa/giải mã link chia sẻ thiệp cưới xuyên thiết bị (`deflate-raw`).
- `src/styles/index.css` — Hệ thống thiết kế CSS thuần tối ưu cho cả máy tính và điện thoại.
