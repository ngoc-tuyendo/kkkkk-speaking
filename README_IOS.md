# Hướng dẫn đóng gói Speaking lên iPhone (Capacitor + Xcode)

Ứng dụng **Speaking** (*Think in Chunks · Speak Naturally*) chạy **100% cục bộ và offline** bằng IndexedDB trên thiết bị (không cần máy chủ Node.js/Express khi cài lên iPhone).

## Yêu cầu trên MacBook
- **Node.js** `>= 18`
- **Xcode** `>= 15` (cài từ App Store)
- **CocoaPods**: kiểm tra bằng `pod --version` (nếu chưa có, chạy `sudo gem install cocoapods` hoặc `brew install cocoapods`)
- Tài khoản Apple ID cá nhân (miễn phí) để ký và cài app trực tiếp lên iPhone qua cáp USB.

## Bước 1: Cài thư viện dự án & Capacitor iOS

Mở Terminal tại thư mục gốc của project trên MacBook:

```bash
# 1. Cài các gói hiện có của ứng dụng
npm install

# 2. Cài Capacitor Core, CLI, Splash Screen plugin và nền tảng iOS
npm install @capacitor/core @capacitor/splash-screen
npm install -D @capacitor/cli @capacitor/assets
npm install @capacitor/ios

# 3. Build bản tĩnh (dist/) và tạo dự án Xcode iOS lần đầu
npm run build
npx cap add ios
```

## Bước 2: Tạo App Icon & LaunchScreen chuẩn iPhone

Project đã có sẵn `assets/logo.svg` và `assets/logo-dark.svg` (`1024×1024`). Ngoài ra, bạn có thể mở tab **Data** ngay trong ứng dụng **Speaking** → thẻ **iOS App Icon & Splash Kit** để tải 3 tệp PNG chuẩn Apple Xcode (`icon-only.png`, `splash.png`, `splash-dark.png`) và thả vào thư mục `assets/`:

```bash
# Tự động tạo toàn bộ AppIcon và LaunchScreen cho Xcode từ thư mục assets/
npx @capacitor/assets generate --ios

# Đồng bộ dist/ và capacitor.config.ts sang dự án iOS
npm run cap:sync

# Mở dự án trong Xcode
npm run cap:open
```

## Bước 3: Chạy lên iPhone thật từ Xcode
1. Cắm iPhone vào MacBook qua cáp USB và mở khóa màn hình iPhone.
2. Trong Xcode, chọn mục **App** ở cây thư mục bên trái → tab **Signing & Capabilities**.
3. Tích **Automatically manage signing**, chọn **Team** (Apple ID của bạn). Nếu cần, đổi `Bundle Identifier` duy nhất (mặc định: `com.kkkkk.studio`).
4. Chọn thiết bị iPhone của bạn ở thanh trên cùng và bấm **Run (▶)**.
5. Lần đầu cài trên iPhone, mở **Cài đặt → Cài đặt chung → Quản lý VPN & Thiết bị** để cấp quyền tin cậy cho ứng dụng **Speaking**.

## Cập nhật sau khi chỉnh sửa code
Mỗi khi chỉnh sửa giao diện hoặc dữ liệu trong project, chỉ cần chạy lại:

```bash
npm run cap:sync
npm run cap:open
```

## Chuyển dữ liệu giữa MacBook và iPhone
- Mở mục **Data** (Data Manager) → bấm **Xuất Full Backup (JSON)** để mở bảng chia sẻ **iOS Share Sheet** (lưu thẳng vào tệp **Files**, gửi **Apple Notes** hoặc **AirDrop** sang máy khác).
- Trên thiết bị kia, mở **Data** → chọn tệp `.json` từ **Files** hoặc bấm **Dán từ Clipboard** để khôi phục trọn bộ 100% Mindmap, Kho Khung, 4-Act Tracks, ảnh thẻ nén và lịch sử thực hành.
