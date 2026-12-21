# Speaking — English Speaking & 4-Act Presentation Studio

> **Think in Chunks · Speak Naturally**

Ứng dụng luyện phản xạ nói tiếng Anh theo hệ thống **Chunking 3 lớp (`Fixed – Semi-fixed – Core`)** kết hợp **4-Act Academic Presentation Studio** và **AI Voice Coach (Gemini)**. Thiết kế theo hướng **offline-first** (IndexedDB trên Web/PWA/iOS) đi kèm máy chủ cục bộ **Express + Vite + SQLite**.

---

## Tính năng chính

- **Mindmap (Verb Mindmap)**: Học cụm động từ đa nghĩa (`GET`, `TAKE`, `MAKE`, `GO`...) qua sơ đồ tư duy tương tác trên desktop và giao diện accordion tối ưu cho di động; hỗ trợ chế độ **Visual Recall**, **Kho Khung 3 lớp (Global Frames)**, luyện **Combo Mini-Story** và bài tập điền chỗ trống.
- **Track (4-Act Flow)**: Bộ khung thuyết trình học thuật 4 chặng (dựng sẵn Track A & Track B), hiển thị hình minh họa ghi nhớ, công thức `[X]/[Y]/[Z]`, thanh nhịp 3 phách, đối chiếu ví dụ Academic vs Everyday, đọc TTS, đánh giá mức độ thành thạo và lưu câu tự đặt.
- **Builder (Chunk Builder)**: Bộ ghép LEGO 3 cột (`Opener + Core + Closer`), chuyển đổi nhanh giữa Academic Chunk Bank và Everyday + cụm cốt lõi từ Mindmap, thay trực tiếp biến `[X]/[Y]/[Z]` và ghi nhận vào lịch sử thực hành.
- **Walk (Walking Mode)**: Chế độ Flashcard tối giản cho cả 4-Act Track và Verb Mindmap, hỗ trợ phím tắt (`Space`, `←`, `→`) và **Auto-Play Walkthrough** đọc tự động kèm khoảng nghỉ Shadowing (`2s / 2.5s / 3s`).
- **AI Voice Coach (Gemini)**: Ghi âm trực tiếp qua micro để chấm điểm nói theo 4 tiêu chí (**Pronunciation**, **Fluency**, **Intonation**, **Accuracy**), phân tích chi tiết từng từ và đề xuất cách nói tự nhiên hơn bằng tiếng Việt (sử dụng `gemini-3.8-flash` qua server `.env` hoặc Gemini API key lưu cục bộ trong **Settings**).
- **Data Manager & Settings**:
  - Import/Export toàn bộ dữ liệu (**Full Backup JSON**, CSV, Markdown cho Apple Notes, chia sẻ qua Clipboard / iOS Share Sheet).
  - CRUD đầy đủ cho Mindmap Deck, Branch, Leaf, Global Frame, Combo Story, Track, Formula Card, Chunk Bank và Practice Logs.
  - Hỗ trợ **Light / Dark mode**, tùy chỉnh giọng đọc & tốc độ TTS (`0.75x / 1.0x / 1.2x`), và bộ xuất **iOS App Icon & Splash Kit**.

---

## Công nghệ sử dụng

- **Frontend**: React 19, TypeScript, Vite 8, Tailwind CSS v4, Lucide Icons
- **Lưu trữ**: IndexedDB (`kkkkk_offline_studio_v1` — offline-first) & SQLite (`better-sqlite3`)
- **Backend cục bộ**: Express + Vite Middleware (`server.ts`)
- **AI & Audio**: Google GenAI SDK (`@google/genai`, `gemini-3.8-flash`), Web Speech API (TTS), MediaRecorder API
- **Mobile**: Capacitor (đóng gói ứng dụng iOS chạy offline trên iPhone)

---

## Cài đặt & Chạy cục bộ

### 1. Cài đặt dependencies

```bash
npm install
```

### 2. Cấu hình biến môi trường

Sao chép file mẫu `.env.example` thành `.env`:

```bash
cp .env.example .env
```

Các biến môi trường hỗ trợ:

| Biến | Mặc định | Mô tả |
|---|---|---|
| `PORT` | `3000` | Cổng chạy server cục bộ |
| `DB_FILENAME` | `kkkkk.db` | Tên file SQLite lưu trong thư mục `data/` |
| `APP_URL` | `http://localhost:3000` | URL chạy ứng dụng |
| `GEMINI_API_KEY` | *(tùy chọn)* | API key của Google Gemini để bật **AI Voice Coach** qua backend (`/api/speech/evaluate`). Cũng hỗ trợ `GOOGLE_API_KEY` hoặc nhập trực tiếp trong mục **Settings** của app |

### 3. Chạy ứng dụng

```bash
# Môi trường phát triển (Express + Vite + SQLite trên cổng 3000)
npm run dev

# Kiểm tra kiểu TypeScript
npm run lint

# Build production
npm run build

# Chạy production cục bộ
NODE_ENV=production npm start
```

Mở trình duyệt tại `http://localhost:3000`.

---

## Đóng gói lên iPhone (iOS / Capacitor)

Ứng dụng chạy hoàn toàn offline trên iPhone nhờ IndexedDB và có thể đồng bộ sang Xcode bằng Capacitor:

```bash
npm run cap:sync
npm run cap:open
```

Xem hướng dẫn chi tiết từng bước tại [README_IOS.md](./README_IOS.md).

---

## Lưu trữ dữ liệu & Sao lưu

- **Trình duyệt / iPhone (Offline-first)**: Dữ liệu được lưu cục bộ trong IndexedDB (`kkkkk_offline_studio_v1`). Dùng mục **Data → Xuất Full Backup (JSON)** để sao lưu hoặc chuyển dữ liệu giữa MacBook và iPhone.
- **Máy chủ cục bộ (SQLite)**: File cơ sở dữ liệu đặt tại `data/kkkkk.db` (tự động khởi tạo bằng `CREATE TABLE IF NOT EXISTS`, an toàn với dữ liệu cũ) và ảnh minh họa thẻ tải lên lưu tại `data/uploads/` (phục vụ qua `/uploads/:fileName`).

---

## Cấu trúc thư mục

```text
.
├── server.ts                 # Express + Vite server, REST API & Gemini Speech Eval endpoint
├── server/                   # Lớp truy xuất SQLite (db.ts, presentationDb.ts)
├── src/
│   ├── App.tsx               # Shell điều hướng 5 module (Mindmap, Track, Builder, Walk, Data)
│   ├── components/           # Các view, drawer, modal và VoiceCoachWidget
│   ├── data/                 # Dữ liệu seed (defaultFrames, makeDeck, presentationSeeds, verbs/)
│   ├── services/             # IndexedDB offline (localDb), TTS, Speech Evaluator, File Transfer
│   ├── types/                # Định nghĩa TypeScript (kkkkk, presentation, speechEval)
│   └── utils/                # API helpers, parser, validation, quiz, speech & brand assets
├── docs/
│   ├── WORD_GUIDE.md         # Chuẩn thiết kế nội dung 80/20 & Chunking 3 lớp
│   └── UI_UX_GUIDE.md        # Hệ thống token & quy chuẩn UI/UX (Light/Dark, Mobile-first)
├── assets/                   # Logo & icon gốc (SVG) cho PWA / Capacitor iOS
├── capacitor.config.ts       # Cấu hình đóng gói iOS
└── README_IOS.md             # Hướng dẫn build và cài đặt lên iPhone qua Xcode
```
