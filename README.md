# kkkkk & 4-Act Academic Presentation Studio

Ứng dụng học tiếng Anh phản xạ theo hệ thống **Chunking 3 lớp (Fixed – Semi-fixed – Core)** kết hợp **4-Act Academic Presentation Studio**, chạy hoàn toàn cục bộ trên máy với cơ sở dữ liệu **SQLite (`data/kkkkk.db`)**.

## Tính năng chính
- **Verb Mindmap**: Học cụm động từ đa nghĩa (`GET`, `TAKE`, `MAKE`, `GO`...) bằng sơ đồ tư duy tương tác, chế độ Nhớ hình ảnh, Kho Khung 3 lớp, Luyện Combo Mini-Story và bài tập điền chỗ trống.
- **4-Act Flow**: Bộ khung thuyết trình học thuật 4 chặng (Track A & Track B dựng sẵn), hiển thị hình minh họa ghi nhớ, công thức `[X]/[Y]/[Z]`, thanh nhịp 3 phách, ví dụ Academic vs Everyday kèm đọc TTS, đánh giá thành thạo và lưu câu tự đặt.
- **Chunk Builder**: Bộ ghép LEGO 3 cột (`Opener + Core + Closer`) chuyển đổi mượt mà giữa Academic Chunk Bank và Everyday + lõi cụm từ từ Mindmap, thay trực tiếp biến `[X]/[Y]/[Z]` và lưu lịch sử thực hành.
- **Walking Mode**: Chế độ Flashcard tối giản cho cả 4-Act Track và Verb Mindmap, hỗ trợ phím tắt (`Space`, `←`, `→`) và **Auto-Play Walkthrough** đọc tự động kèm khoảng nghỉ Shadowing (`2s / 2.5s / 3s`).
- **Data Manager**: Quản lý tập trung Import/Export (JSON, CSV, Markdown cho Apple Notes), CRUD đầy đủ Track / Formula Card / Chunk Bank, tải ảnh minh họa cục bộ vào `data/uploads/`, tra cứu Practice Logs và tải trực tiếp file `kkkkk.db`.

## Chạy cục bộ (Local)

```bash
# 1. Cài đặt thư viện
npm install

# 2. Chạy môi trường phát triển (Express + Vite + SQLite trên cổng 3000)
npm run dev

# 3. Build & chạy production cục bộ
npm run build
npm start
```

Mở trình duyệt tại `http://localhost:3000`.

## Lưu trữ dữ liệu cục bộ
- **Cơ sở dữ liệu SQLite**: `data/kkkkk.db` (tự động khởi tạo an toàn bằng `CREATE TABLE IF NOT EXISTS`, không xóa dữ liệu cũ khi cập nhật).
- **Ảnh minh họa thẻ tải lên**: `data/uploads/` (phục vụ qua `/uploads/:fileName`).
