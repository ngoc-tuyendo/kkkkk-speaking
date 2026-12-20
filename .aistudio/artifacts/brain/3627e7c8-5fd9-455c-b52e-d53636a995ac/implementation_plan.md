# Kế hoạch Nâng cấp Thương hiệu "kkkkk", App Icon & Splash Kit chuẩn iOS

Chuyển đổi toàn diện nhận diện ứng dụng sang thương hiệu **`kkkkk`** với biểu tượng chữ **`k`** hình học thanh mảnh kết hợp 3 nút Chunk phát sáng, màn hình Splash Screen mượt mà tự thích ứng Sáng/Tối và bộ công cụ xuất file PNG độ phân giải chuẩn Apple Xcode ngay trong tab **Data Manager**, đồng thời giữ nguyên 100% dữ liệu offline hiện có và tương thích hoàn toàn với bản Web Preview.

---

## Quyết định đã thống nhất & Lưu ý quan trọng

> [!IMPORTANT]
> Ba lựa chọn thiết kế dưới đây đã được xác nhận và sẽ được áp dụng xuyên suốt quá trình triển khai.

- **Phong cách App Icon `kkkkk`**: Biểu tượng chữ **`k`** hình học nét thanh mảnh kết nối 3 nút tròn phát sáng đại diện cho 3 lớp Chunk (Xanh dương `#38BDF8`, Cam `#FB923C`, Tím `#C084FC`) trên nền vuông đầy viền gradient `#0F172A` → `#312E81` (không bo góc sẵn để iOS tự cắt squircle chuẩn).
- **Cơ chế hiển thị Splash Screen**: Tự chạy 1 lần đầu mỗi phiên (khoảng `0.9s` rồi mờ dần mượt mà) và có thêm nút **Xem lại Splash Screen** ngay trong thẻ **iOS App Icon & Splash Kit** ở **Data Manager** để bạn kiểm tra nhanh cả giao diện Sáng và Tối bất kỳ lúc nào.
- **Bố cục xuất PNG chuẩn iOS**: Gồm 3 nút tải riêng lẻ (`icon-only.png`, `splash.png`, `splash-dark.png`) kèm 1 nút **Tải cả 3 file PNG** liên tiếp, tích hợp sẵn cơ chế chia sẻ/tải xuống thân thiện với cả trình duyệt máy tính lẫn iPhone.

> [!NOTE]
> **Bảo toàn dữ liệu tuyệt đối**: Tên cơ sở dữ liệu IndexedDB hiện tại và chuẩn đọc các tệp Backup cũ sẽ được giữ nguyên hoàn toàn ở tầng lưu trữ để không làm mất bất kỳ Mindmap, Track thuyết trình hay câu thực hành nào bạn đã tạo. Không import cứng các package native chưa cài (`@capacitor/*`) vào mã React.

---

## 1. Tổng quan & Giá trị cốt lõi

- **Mục tiêu**: Biến ứng dụng thành một sản phẩm hoàn thiện về nhận diện thương hiệu (`kkkkk`) sẵn sàng đóng gói thành app iOS độc lập bằng Capacitor + Xcode.
- **Đối tượng & Ngữ cảnh sử dụng**: Người học tiếng Anh sử dụng trực tiếp trên Web Preview để luyện tập và dùng bộ xuất PNG tích hợp sẵn để mang sang MacBook tạo toàn bộ bộ icon/LaunchScreen cho iPhone trong vài phút mà không cần công cụ đồ họa rời (Figma/Photoshop).
- **Giá trị mang lại**:
  - Nhận diện nhất quán từ tab trình duyệt, màn hình chính iPhone (Home Screen), màn hình khởi động (Launch Screen) đến thanh điều hướng ứng dụng.
  - Tự sinh chính xác các tệp ảnh raster PNG độ phân giải lớn (`1024×1024` và `2732×2732`) trực tiếp từ cùng một nguồn vector sắc nét bằng HTML5 Canvas.

---

## 2. Trải nghiệm người dùng & Thiết kế trực quan

### Luồng trải nghiệm chính
1. **Khởi động phiên (0.0s → 0.9s)**:
   - Ngay khi mở ứng dụng lần đầu trong phiên, màn hình Splash Screen toàn khung hình xuất hiện liền mạch theo chế độ Sáng (`#F8FAFC`) hoặc Tối (`#0F172A`) hiện hành.
   - Hiển thị biểu tượng vuông bo mềm `kkkkk`, tên thương hiệu **`kkkkk`** sắc nét bên dưới và dòng phụ nhỏ `Think in Chunks · Speak Naturally`, sau đó fade-out mượt mà (`300ms`) bằng hiệu ứng compositor-only (`opacity`, `transform`) vào không gian làm việc chính.
2. **Thanh điều hướng thống nhất**:
   - Giữ đúng cấu trúc 3 vùng gọn gàng trên Desktop và thanh Header an toàn tai thỏ trên iPhone; vùng thương hiệu hiển thị mini-logo `kkkkk` tinh gọn bên cạnh tên **`kkkkk`** (một dòng duy nhất, bấm vào để trở về Mindmap gốc).
3. **Thẻ "iOS App Icon & Splash Kit" trong Data Manager**:
   - Hiển thị **2 khung xem trước màn hình chính iPhone** đặt song song (Chế độ Sáng và Chế độ Tối) mô phỏng chuẩn khung squircle của iOS, thanh trạng thái nhỏ, lưới biểu tượng nền mờ và nhãn **`kkkkk`** dưới icon.
   - Bên cạnh là **bản xem trước thu gọn của Splash Screen** kèm nút **Xem lại Splash** (chạy lại animation 0.9s ngay trên màn hình hiện tại).
   - Hàng nút xuất ảnh rõ ràng: **Tải `icon-only.png` (1024px)**, **Tải `splash.png` (2732px)**, **Tải `splash-dark.png` (2732px)** và nút chính **Tải cả 3 file PNG**.
   - Khối hướng dẫn thao tác nhanh ngay bên dưới giải thích ngắn gọn 3 bước thả file vào thư mục `assets/` và chạy lệnh đồng bộ Capacitor trên MacBook.

### Ngôn ngữ hình ảnh & Bảng màu
- **Cấu trúc biểu tượng `k` hình học**:
  - *Nền*: Hình vuông đầy viền (`1024×1024`, không bo góc cho bản xuất iOS), chuyển sắc chéo sâu từ Slate `#0F172A` qua `#1E293B` tới Indigo `#312E81` kết hợp vầng sáng dịu phía sau tâm chữ.
  - *Hình khối trung tâm*: Trục đứng thanh mảnh của chữ **`k`** bằng màu trắng ngà sắc nét, tách ra 2 nhánh chéo hình học gọn gàng kết thúc và giao điểm tại **3 nút tròn phát sáng** đại diện cho 3 lớp Chunking:
    - Nút Opener (trên): Xanh dương `#38BDF8`
    - Nút Core (giữa): Cam `#FB923C`
    - Nút Closer (dưới): Tím `#C084FC`
- **Kiểu chữ & Phân cấp**:
  - Giữ cặp phông hiện hữu (`Plus Jakarta Sans` cho thương hiệu/giao diện và `IBM Plex Mono` cho thông số kích thước `1024×1024`, `2732×2732` với `tabular-nums`).
  - Không thêm pill/badge trang trí thừa; metadata kích thước và định dạng hiển thị dạng văn bản gọn có dấu ngăn `·`.
- **Chuyển động & Độ trễ**:
  - Splash Screen tôn trọng `prefers-reduced-motion` (rút ngắn hiệu ứng phóng/thu nếu người dùng bật giảm chuyển động).
  - Mọi nút xuất PNG có trạng thái đang render tức thì (`Đang tạo PNG...`) và thông báo xác nhận ngay sau khi xuất xong.

---

## 3. Quyết định sản phẩm & Đánh đổi

- **Nguồn vector thống nhất (Single Source of Truth cho SVG → Canvas PNG)**
  - *Giải pháp chọn*: Tạo một mô-đun sinh mã SVG chuẩn cho App Icon (đầy viền, nền đặc không trong suốt) và Splash Screen (Light `#F8FAFC` / Dark `#0F172A`), dùng chung cho cả preview trong React, render Canvas ra PNG, và đồng bộ với các tệp vector tĩnh phục vụ trình duyệt và `@capacitor/assets`.
  - *Lý do*: Đảm bảo bản xem trước trên Web, icon trên iPhone và file PNG xuất ra giống nhau tuyệt đối từng điểm ảnh và màu sắc.
  - *Phương án bỏ qua*: Vẽ lặp lại SVG ở 4–5 nơi khác nhau dễ gây lệch màu và sai tỷ lệ vùng an toàn khi iOS cắt hình.

- **Nền đặc không trong suốt cho `icon-only.png` (`1024×1024`)**
  - *Giải pháp chọn*: Trước khi vẽ SVG lên Canvas, tô nền đặc `#0F172A` toàn khung `1024×1024` và xuất PNG chuẩn `image/png` không có kênh trong suốt ở các góc.
  - *Lý do*: Apple App Store / Xcode từ chối App Icon có nền trong suốt (alpha channel) hoặc tự bo tròn gây viền đen trên iOS.

- **Quản lý Splash Screen theo phiên (`sessionStorage`) + Replay chủ động**
  - *Giải pháp chọn*: Ghi cờ phiên trong `sessionStorage` sau lần hiển thị đầu tiên để khi chuyển qua lại giữa các tab không làm gián đoạn trải nghiệm học, nhưng vẫn luôn có nút Xem lại trong Data Manager.
  - *Lý do*: Cân bằng giữa cảm giác khởi động app native mượt mà và sự tiện lợi khi tinh chỉnh giao diện Sáng/Tối.

---

## 4. Kiến trúc kỹ thuật & Luồng dữ liệu *(Tham khảo kỹ thuật)*

### Sơ đồ kiến trúc thành phần & tài nguyên

```
┌──────────────────────────────────────────────────────────────────────┐
│                   Nguồn Vector Thương hiệu "kkkkk"                   │
│  • Biểu tượng k thanh mảnh + 3 nút Chunk (#38BDF8/#FB923C/#C084FC)  │
│  • Sinh SVG chuẩn: App Icon (1024) | Splash Light/Dark (2732)       │
└───────────────┬───────────────────────────────┬──────────────────────┘
                │                               │
                ▼                               ▼
┌───────────────────────────────┐  ┌───────────────────────────────────┐
│  Tài nguyên Tĩnh & Cấu hình   │  │      Tầng Ứng dụng React SPA      │
│  • Favicon & Apple Touch Icon │  │  ┌─────────────────────────────┐  │
│  • Web App Manifest (kkkkk)   │  │  │ SplashScreen Overlay (0.9s) │  │
│  • Logo Light/Dark 1024 SVG   │  │  │ Light/Dark · Fade-out       │  │
│  • Capacitor Config           │  │  └──────────────┬──────────────┘  │
│    (com.kkkkk.studio +        │  │                 ▼                 │
│     plugins.SplashScreen)     │  │  ┌─────────────────────────────┐  │
│  • Cập nhật hướng dẫn iOS     │  │  │ Unified App Shell ("kkkkk") │  │
└───────────────────────────────┘  │  │ Header Brand + 5 Modules    │  │
                                   │  └──────────────┬──────────────┘  │
                                   │                 ▼                 │
                                   │  ┌─────────────────────────────┐  │
                                   │  │ Data Manager:               │  │
                                   │  │ iOS App Icon & Splash Kit   │  │
                                   │  │ • Preview iPhone Light/Dark │  │
                                   │  │ • Replay Splash Trigger     │  │
                                   │  │ • Canvas PNG Exporter       │  │
                                   │  │   (1024px & 2732px PNGs)    │  │
                                   │  └─────────────────────────────┘  │
                                   └───────────────────────────────────┘
```

### Luồng tương tác & xử lý trạng thái
- **Khởi động & Xem lại Splash Screen**:
  - Trạng thái hiển thị Splash được điều khiển ở tầng vỏ ứng dụng: tự bật 1 lần khi chưa có cờ phiên trong `sessionStorage`, chạy hẹn giờ `900ms` rồi chuyển sang pha `fading` (`300ms`) và gỡ khỏi DOM để không cản thao tác chạm.
  - Nút **Xem lại Splash** trong Data Manager kích hoạt hàm callback mở lại Splash Screen ngay lập tức với giao diện Sáng/Tối hiện tại.
- **Xuất bộ PNG độ phân giải chuẩn bằng HTML5 Canvas**:
  - Khi người dùng bấm tải `icon-only.png`, `splash.png` hoặc `splash-dark.png`: chuyển chuỗi SVG tương ứng thành Blob URL → nạp vào đối tượng `Image` → vẽ lên `<canvas>` đúng kích thước `1024×1024` (tô nền đặc trước) hoặc `2732×2732` → chuyển `canvas.toBlob('image/png')` → kích hoạt tải xuống / iOS Share Sheet và giải phóng URL bộ nhớ.
  - Khi bấm **Tải cả 3 file PNG**: chạy tuần tự 3 tác vụ render & tải xuống với khoảng nghỉ ngắn (~250ms giữa mỗi tệp) để trình duyệt không chặn tải nhiều tệp cùng lúc, cập nhật tiến trình trên nút và hiện thông báo hoàn tất.
- **Cấu hình đóng gói iOS không phụ thuộc cứng**:
  - Khai báo `appId: 'com.kkkkk.studio'`, `appName: 'kkkkk'` và khối `plugins.SplashScreen` dưới dạng object thuần trong tệp cấu hình Capacitor (không import `@capacitor/*`), đảm bảo bản Web Preview biên dịch và chạy hoàn hảo 100%.
