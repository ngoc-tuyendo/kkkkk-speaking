# Hướng dẫn đóng gói Speaking lên iPhone (Capacitor + iOS Native SQLite)

Ứng dụng **Speaking** (*Think in Chunks · Speak Naturally*) chạy **100% cục bộ và offline** trên iPhone bằng **iOS Native SQLite** (`@capacitor-community/sqlite`), lưu trực tiếp trong sandbox bảo vệ bởi Apple (`Library/CapacitorDatabase/kkkkk_speaking_studioSQLite.db`) và **bật sẵn iCloud Device Backup** (`iosExcludeFromBackup: false`).

- **Trên iPhone (Capacitor iOS):** Tự động dùng **iOS Native SQLite** (không bị WebKit/Safari dọn cache như IndexedDB, hỗ trợ transaction WAL an toàn khi crash, hỗ trợ migrate schema tự động theo version).
- **Tự động cứu dữ liệu cũ:** Nếu iPhone từng cài bản cũ dùng IndexedDB, lần mở đầu tiên của bản mới sẽ tự động di chuyển toàn bộ dữ liệu sang Native SQLite.
- **Trên MacBook (Chrome/Safari để test):** Tự động fallback sang **IndexedDB** để preview nhanh trên trình duyệt.

## Yêu cầu trên MacBook
- **Node.js** `>= 18`
- **Xcode** `>= 15` (cài từ App Store)
- **CocoaPods**: kiểm tra bằng `pod --version` (nếu chưa có, chạy `sudo gem install cocoapods` hoặc `brew install cocoapods`)
- Tài khoản Apple ID cá nhân (miễn phí) để ký và cài app trực tiếp lên iPhone qua cáp USB.

## Bước 1: Tạo dự án Xcode iOS lần đầu

Các gói `@capacitor/core`, `@capacitor/cli`, `@capacitor/ios`, `@capacitor/splash-screen` và `@capacitor-community/sqlite` đã được khai báo sẵn trong `package.json`. Mở Terminal tại thư mục gốc của project trên MacBook:

```bash
# 1. Cài dependencies
npm install

# 2. Build bản tĩnh (dist/) và khởi tạo thư mục ios/ lần đầu
npm run build
npx cap add ios
npx cap sync ios
```

## Bước 2: Tạo App Icon & LaunchScreen chuẩn iPhone (tùy chọn)

Project đã có sẵn `assets/logo.svg` và `assets/logo-dark.svg` (`1024×1024`):

```bash
# Tự động tạo AppIcon & LaunchScreen cho Xcode (chạy lần đầu hoặc khi đổi logo)
npx @capacitor/assets generate --ios

# Đồng bộ dist/ và cấu hình CapacitorSQLite sang dự án iOS
npm run cap:sync

# Mở dự án trong Xcode
npm run cap:open
```

## Bước 3: Chạy lên iPhone thật từ Xcode
1. Cắm iPhone vào MacBook qua cáp USB và mở khóa màn hình iPhone.
2. Trong Xcode, chọn mục **App** ở cây thư mục bên trái → tab **Signing & Capabilities**.
3. Tích **Automatically manage signing**, chọn **Team** (Apple ID của bạn) và **giữ cố định `Bundle Identifier`** (mặc định: `com.kkkkk.studio`).
4. Chọn thiết bị iPhone của bạn ở thanh trên cùng và bấm **Run (▶)**.
5. Lần đầu cài trên iPhone, mở **Cài đặt → Cài đặt chung → Quản lý VPN & Thiết bị** để cấp quyền tin cậy cho ứng dụng **Speaking**.
6. Mở **Settings** trong app → mục **Backup & Restore** sẽ hiển thị nhãn xanh **`iOS SQLite · v1`** xác nhận app đang lưu bằng SQLite native.

## Cập nhật tính năng & gia hạn chứng chỉ 7 ngày mà KHÔNG mất dữ liệu
- Mỗi khi cập nhật code hoặc khi chứng chỉ Apple miễn phí hết hạn sau 7 ngày:
  - **Tuyệt đối không xóa app trên iPhone.**
  - Giữ nguyên `Bundle Identifier` (`com.kkkkk.studio`), chạy:
    ```bash
    npm run cap:sync
    npm run cap:open
    ```
    rồi bấm **Run (▶)** trong Xcode để cài đè. iOS chỉ thay gói code và **giữ nguyên 100% file SQLite trên iPhone**.

## Nâng cấp DB schema cho tính năng mới (Migration)
Schema và lịch sử nâng cấp nằm trong `src/services/storageEngine.ts`:
1. Tăng `SQLITE_SCHEMA_VERSION` (ví dụ `1 → 2`).
2. Thêm mục `{ toVersion: 2, statements: ['ALTER TABLE ...'] }` vào `SQLITE_UPGRADE_STATEMENTS`.
3. Khi mở bản app mới trên iPhone, `@capacitor-community/sqlite` tự kiểm tra `PRAGMA user_version` và chạy đúng các lệnh nâng cấp còn thiếu bên trong transaction mà không mất dữ liệu cũ.

## Chuyển dữ liệu giữa MacBook và iPhone
- Mở **Settings → Backup & Restore** → bấm nút **Backup** để xuất file `.json` qua **iOS Share Sheet** (lưu vào **Files**, gửi **AirDrop** hoặc **Apple Notes**).
- Trên thiết bị kia, mở **Settings → Backup & Restore** → bấm **Restore** và chọn tệp `.json` để khôi phục trọn bộ Mindmap, Frames, Tracks, Chunk Bank, ảnh nén và lịch sử luyện tập.
