# UI/UX Design Guide (Agent Reference)

> Tài liệu chuẩn hóa ngôn ngữ thiết kế UI/UX rút ra từ 2 màn hình chuẩn của app: **Mindmap** (`App.tsx`, `MindmapCanvas.tsx`, `MobileMindmapView.tsx`, `PracticeDrawer.tsx`, `FrameQuickPicker.tsx`, `ChunkSegmentView.tsx`) và **Database** (`DataManagerView.tsx`).
>
> **Cách dùng cho Agent:** Khi xây dựng hoặc refactor bất kỳ màn hình mới nào, tuân thủ chính xác các token, layout, component pattern và checklist trong tài liệu này để toàn bộ app đồng nhất như cùng một hệ thống.

---

## 1. Triết lý thiết kế (Design Philosophy)

1. **Gọn, phẳng, mật độ thông tin cao (Calm & High-Density):** Nền xám rất nhạt (`slate-50` / `slate-950`), khối nội dung nền trắng (`white` / `slate-900`) viền mảnh `1px` (`slate-200` / `slate-800`), hạn chế đổ bóng nặng (chỉ dùng `shadow-xs`/`shadow-sm` cho tab active, thẻ đang mở hoặc thanh nổi; `shadow-2xl` cho modal/drawer).
2. **Tối giản chữ (Ultra-Short Microcopy):**
   - Nhãn nút/tab ưu tiên **1–2 từ tiếng Anh ngắn gọn**: `Save`, `Cancel`, `Add`, `Edit`, `Delete`, `Import`, `Export`, `Copy`, `Recall`, `Combo`, `Stories`, `Tracks`, `Mindmaps`, `Fixed`, `Semi-fixed`, `Closer`.
   - **Không** viết câu hướng dẫn dài dòng, không hiện gợi ý phím tắt thừa (như `Ctrl+Enter`), không lặp chữ bên cạnh icon đã tự giải nghĩa (ví dụ nút xúc xắc chỉ dùng icon `<Dices />` + `title`/`aria-label`).
   - Nội dung học (nghĩa, ví dụ, tag ngữ cảnh) giữ song ngữ tự nhiên (Anh + Việt).
3. **Dual-Theme First (Light + Dark đồng bộ):** Mọi bề mặt, chữ, viền, hover, badge đều **bắt buộc** khai báo cặp class `... dark:...` (Tailwind v4 `@custom-variant dark (&:where(.dark, .dark *));`).
4. **Mobile-First & iOS Native Feel:** Tương thích tốt iPhone/iPad (Capacitor / PWA) với safe area (`pt-safe`, `pb-safe`, `pb-safe-nav`), bottom sheet có drag handle trên mobile và chuyển mượt sang dialog/side-drawer trên desktop (`md:` / `lg:`).
5. **Single-Focus Progressive Disclosure:** Với dữ liệu nhiều tầng (như Database hoặc Mobile Mindmap), dùng **Accordion mở từng mục một** (mở mục mới tự đóng mục cũ) để màn hình luôn sạch và tập trung.

---

## 2. Hệ thống Màu sắc (Color Tokens)

### 2.1. Bề mặt & Chữ trung tính (Neutrals)

| Vai trò | Light Mode | Dark Mode |
|---|---|---|
| Nền trang / vùng cuộn | `bg-slate-50` | `dark:bg-slate-950` |
| Nền card / modal / drawer | `bg-white` | `dark:bg-slate-900` |
| Nền phụ / nhóm tab / ô note | `bg-slate-100` hoặc `bg-slate-50/80` | `dark:bg-slate-800` hoặc `dark:bg-slate-800/60` |
| Nền input | `bg-white` | `dark:bg-slate-950` (hoặc `dark:bg-slate-900` trong card phụ) |
| Viền mặc định | `border-slate-200` | `dark:border-slate-800` (hoặc `dark:border-slate-700` cho input/nút) |
| Viền phân tách nội bộ | `border-slate-100` | `dark:border-slate-800` |
| Viền card đang mở / focus | `border-slate-300 shadow-sm` | `dark:border-slate-700` |
| Chữ tiêu đề chính | `text-slate-900` | `dark:text-white` hoặc `dark:text-slate-100` |
| Chữ nội dung | `text-slate-700` / `text-slate-800` | `dark:text-slate-200` / `dark:text-slate-300` |
| Chữ phụ / metadata | `text-slate-500` | `dark:text-slate-400` |
| Chữ rất nhạt / placeholder | `text-slate-400` | `dark:text-slate-500` |

### 2.2. Màu hành động (Action Colors)

| Loại hành động | Class chuẩn |
|---|---|
| **Primary CTA** (`Save`, `+ Phrase`, `+ Deck`, `+ Track`) | `bg-slate-900 dark:bg-blue-600 hover:bg-slate-800 dark:hover:bg-blue-500 text-white` |
| **Secondary / Outline button** (`Import`, `Export`, `Recall` off) | `bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800` |
| **Ghost / Cancel button** | `text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800` |
| **Active Toggle (Neutral)** | `bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900` |
| **Danger / Delete Confirm** | `bg-rose-600 hover:bg-rose-700 text-white` |
| **Danger Icon Hover** | `text-slate-400 hover:bg-rose-50 dark:hover:bg-rose-950/60 hover:text-rose-600 dark:hover:text-rose-400` |
| **Success / Practiced / Progress** | `bg-emerald-600 dark:bg-emerald-500` / `text-emerald-700 dark:text-emerald-400` |
| **Highlight / Recall / Warning** | `bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-200` |

### 2.3. Màu ngữ nghĩa theo Domain (Semantic Domain Colors)

Giữ **nhất quán tuyệt đối** ở mọi màn có liên quan đến Chunking / Frame / Mindmap:

- **3 tầng Chunk / Frame** (từ `ChunkSegmentView.tsx` & `FrameQuickPicker.tsx`):
  - **Fixed Opener:** `violet` (`bg-violet-50 dark:bg-violet-950/60 text-violet-800 dark:text-violet-200 border-violet-200/80 dark:border-violet-800`)
  - **Semi-fixed Opener:** `blue` (`bg-blue-50 dark:bg-blue-950/60 text-blue-800 dark:text-blue-200 border-blue-200/80 dark:border-blue-800`)
  - **Core Phrase:** `orange` (`bg-orange-100 dark:bg-orange-950/70 text-orange-900 dark:text-orange-200 border-orange-300/80 dark:border-orange-800`)
  - **Closer:** `teal` (`bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-200 border-teal-200/80 dark:border-teal-800`)
- **4 màu nhánh Mindmap (`BRANCH_PALETTES` trong `src/types/kkkkk.ts`):** `blue`, `orange`, `green` (`emerald`), `purple` (`violet`). Luôn import `BRANCH_PALETTES[branch.color]` thay vì hardcode lại.

---

## 3. Typography & Spacing

- **Font duy nhất toàn app:** `"Plus Jakarta Sans"` (đã cấu hình trong `src/index.css` cho mọi thẻ kể cả `input`, `select`, `button`, `code`).
- **Thang kích thước chữ chuẩn:**
  - Tiêu đề cụm từ / Hero trong drawer: `text-xl font-extrabold tracking-tight leading-tight`
  - Tiêu đề Modal / Card chính: `text-base font-extrabold tracking-tight` hoặc `text-lg font-extrabold tracking-tight`
  - Tiêu đề Accordion / Nhánh / Nav desktop: `text-sm font-bold` (hoặc `font-semibold`)
  - Nội dung câu mẫu / đoạn văn học: `text-[13.5px] leading-relaxed` (hoặc `text-sm leading-relaxed` trong `textarea`)
  - Nhãn UI chuẩn (nút, tab, input, metadata): `text-xs font-semibold` (body phụ: `text-xs text-slate-500 dark:text-slate-400`)
  - Label nhỏ / chip / sub-metadata: `text-[11px]` hoặc `text-[11.5px] font-medium`
  - Section uppercase micro-header: `text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400`
- **Số liệu luôn dùng `tabular-nums`:** Mọi bộ đếm (`3/12`, `23 items`, `4 actions · 16 cards`) gắn class `tabular-nums` để không giật layout khi thay đổi số.
- **Chống vỡ layout chữ dài (Bắt buộc):** Mọi flex/grid child chứa text phải có `min-w-0` kết hợp `truncate` (1 dòng) hoặc `break-words` / `line-clamp-2` (nhiều dòng).

---

## 4. Hai khung bố cục trang chuẩn (Screen Blueprints)

App luôn nằm trong shell `h-[100dvh]` có thanh điều hướng cố định phía dưới (`<nav>` ở `App.tsx`: mobile 6 icon `h-12 pb-safe`, desktop dock `h-14`). Mọi màn hình mới sẽ rơi vào **1 trong 2 mẫu bố cục** sau:

### Mẫu A: Trang quản lý / danh sách cuộn dọc (theo Database `DataManagerView.tsx`)
Phù hợp cho: Quản lý dữ liệu, danh sách thẻ, cài đặt nâng cao, thống kê, thư viện.

```tsx
<div className="flex-1 overflow-y-auto chunk-scroll bg-slate-50 dark:bg-slate-950">
  <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-4 sm:py-6 pb-safe-nav md:pb-8 space-y-4 sm:space-y-5">
    {/* 1. Top Control Card: Segmented Tabs (trái) + Primary & Secondary Actions (phải) */}
    <section className="p-3 sm:p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2.5">
      ...
    </section>

    {/* 2. Main Content: AccordionCards / Grid Cards (animate khi chuyển tab bằng key + app-view-enter) */}
    <div key={activeTab} className="space-y-3.5 app-view-enter">
      ...
    </div>
  </div>
</div>
```

### Mẫu B: Workspace tương tác + Side Drawer / Bottom Sheet (theo Mindmap `App.tsx`)
Phù hợp cho: Canvas 2D, màn luyện tập có panel chi tiết bên phải, editor tương tác.

```tsx
<>
  {/* Header 1-2 tầng dính trên cùng, kính mờ nhẹ */}
  <header className="bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800 shrink-0 z-10">
    {/* Row 1: Selector chính (trái) + Progress / View Switcher (phải) */}
    <div className="max-w-7xl w-full mx-auto px-4 sm:px-6 py-2 flex items-center justify-between gap-2.5">
      ...
    </div>
    {/* Row 2 (tùy chọn): Công cụ phụ (trái) + Primary CTA (phải), cuộn ngang được trên mobile */}
    <div className="border-t border-slate-100 dark:border-slate-800/80">
      <div className="max-w-7xl w-full mx-auto px-4 sm:px-6 py-2 flex items-center justify-between gap-2 overflow-x-auto chunk-scroll">
        ...
      </div>
    </div>
  </header>

  {/* Split Workspace */}
  <main className="flex-1 flex min-h-0 overflow-hidden relative">
    <div className="flex-1 min-h-0 min-w-0 w-full overflow-hidden relative">
      {/* Nội dung chính (Canvas hoặc Mobile Card View) */}
    </div>
    {/* Optional Detail Drawer (bên phải trên desktop, bottom sheet trên mobile) */}
  </main>
</>
```

---

## 5. Các Component Pattern chuẩn (Copy-Ready Recipes)

### 5.1. Segmented Control / Tab Switcher
Dùng nhất quán ở cả Mindmap (chọn Deck, chọn `Cards/2D`, chọn `Opener/Sandwich/Free`, chọn `Practice/Quiz`) lẫn Database (`Tracks/Mindmaps`, `Fixed/Semi-fixed/Closer`):

```tsx
<div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
  <button
    type="button"
    className={`h-8 px-3 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
      isActive
        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
    }`}
  >
    Label
  </button>
</div>
```
- Khi có 2–3 tab cố định trong drawer hẹp: dùng `grid grid-cols-2` hoặc `grid grid-cols-3` thay vì `inline-flex` để chia đều chiều rộng.

### 5.2. Kích thước nút chuẩn (Responsive Button Sizing Scale — Chuẩn iPhone + Desktop)
Áp dụng nguyên tắc **mobile (`< md`) phóng to 1 bậc để bấm thoải mái bằng ngón cái (36–40px), desktop (`md:`) giữ gọn sắc**:
- **Modal footer CTA & Nút hành động chính (`Save`, `Import`, `Cancel`, `Delete`):** `h-10 md:h-9 px-4` (Primary/Danger) / `px-3.5` (Cancel), `rounded-lg text-xs font-semibold`.
- **Toolbar / Header CTA & Segmented Tabs (`Recall`, `Combo`, `Stories`, `Speak`, `Practice/Speak/Quiz`, tab Deck/Track):** `h-9 md:h-8 px-3` (hoặc `px-2.5`), `rounded-lg text-xs font-semibold`, icon `w-3.5 h-3.5` hoặc `w-4 h-4`.
- **Sub-section CTA & Tag Filter Pill (`+ Action`, `Cards | 2D`, tag lọc Builder/Speak):** `h-8 md:h-7 px-2.5 rounded-lg text-xs font-semibold`.
- **Icon-only Action Button** (sửa, xóa, nghe TTS, mic, random, tìm kiếm, đóng, prev/next):
  - Header / Card / Drawer action: `w-9 h-9 md:w-8 md:h-8 rounded-lg inline-flex items-center justify-center` (icon `w-4 h-4 md:w-3.5 md:h-3.5`).
  - Dense row / inline action (list item, nút loa trong câu, clear search): `w-9 h-9 md:w-7 md:h-7` (hoặc `w-8 h-8 md:w-7 md:h-7` cho nút cực sát nội dung), `rounded-lg` hoặc `rounded-md`.
  - **Luôn có** `title="..."`, `aria-label="..."`, và `cursor-pointer`.
- **Touch target trên Bottom Nav mobile:** `h-12` (`48px`), `min-h-[44px]`.

### 5.3. AccordionCard (Single-Focus Expandable Section)
Pattern đồng bộ giữa `DataManagerView.tsx` và `MobileMindmapView.tsx`:
- Khung ngoài: `rounded-2xl bg-white dark:bg-slate-900 border transition-[border-color,box-shadow] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]`
  - Mở: `border-slate-300 dark:border-slate-700 shadow-sm`
  - Đóng: `border-slate-200 dark:border-slate-800 shadow-none`
- Hiệu ứng đóng/mở mượt bằng CSS Grid (không giật height):
  ```tsx
  <div
    aria-hidden={!isOpen}
    className={`grid transition-[grid-template-rows,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
      isOpen ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0 pointer-events-none'
    }`}
  >
    <div className="overflow-hidden">
      <div className={`px-4 sm:px-5 pb-4 pt-3.5 border-t border-slate-100 dark:border-slate-800 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${isOpen ? 'translate-y-0' : '-translate-y-1.5'}`}>
        {children}
      </div>
    </div>
  </div>
  ```
- Icon `ChevronDown` xoay `-rotate-90` khi đóng, `rotate-0` khi mở (`duration-300`).
- Các nút action nằm trên header accordion (`Edit`, `Delete`, `+`) **phải gọi `e.stopPropagation()`** để không vô tình đóng/mở accordion.

### 5.4. SheetModal (Form & Confirm Dialog)
Pattern chuẩn từ `SheetModal` trong `DataManagerView.tsx`:
- **Mobile:** Neo đáy (`items-end`), bo góc trên `rounded-t-3xl`, có thanh kéo giả (`w-10 h-1.5 rounded-full bg-slate-300 dark:bg-slate-700`), thêm `pb-safe`.
- **Desktop (`md:`):** Căn giữa (`md:items-center md:p-4`), bo 4 góc `md:rounded-2xl`, rộng `md:max-w-md` (hoặc `md:max-w-lg` cho form lớn).
- **Backdrop:** `fixed inset-0 z-40 bg-slate-950/50 backdrop-blur-xs app-backdrop-enter` — bấm ra ngoài hoặc nhấn `Escape` để đóng.
- **Cấu trúc 3 phần rõ ràng:**
  1. Header: `px-5 py-4 border-b border-slate-100 dark:border-slate-800` (Title + optional Subtitle + nút `X` `w-9 h-9`).
  2. Body: `p-5 space-y-4` (nếu dài thì thêm `max-h-[72dvh] overflow-y-auto chunk-scroll`).
  3. Footer: `px-5 py-3.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-2` (`Cancel` bên trái, `Save`/`Add`/`Delete` bên phải).

### 5.5. Responsive Side Drawer (Chi tiết / Luyện tập)
Pattern chuẩn từ `PracticeDrawer.tsx`:
- **Mobile (`< md`):** Bottom sheet `fixed inset-x-0 bottom-0 max-h-[88dvh] rounded-t-3xl pb-safe z-50` + drag handle phía trên + backdrop mờ (`lg:hidden`).
- **Tablet (`md` -> `lg`):** Overlay trượt từ phải `md:inset-y-0 md:left-auto md:right-0 md:max-h-none md:rounded-none md:max-w-[480px]`.
- **Desktop (`lg:`):** Đứng song song bên phải trong split workspace `lg:static lg:w-[456px] xl:w-[480px] lg:shadow-none border-l`.
- **Animation:** Gắn `app-drawer-enter` (tự trượt từ dưới trên mobile, trượt từ phải trên `md:` trở lên).
- **Cuộn nội dung:** Header cố định (`shrink-0`), thân cuộn độc lập (`flex-1 min-w-0 overflow-y-auto overflow-x-hidden chunk-scroll px-5 py-5 space-y-5`).

### 5.6. High-Density Picker (Khi có nhiều lựa chọn trong khung hẹp)
Pattern chuẩn từ `FrameQuickPicker.tsx` (dùng khi danh sách có 15–100+ mục nằm trong drawer hoặc form):
- **Không** đổ toàn bộ chip ra một khối dài vô tận.
- Nhóm trong khung gọn: `rounded-xl border border-slate-200/90 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 p-2 space-y-2`.
- Thanh công cụ 1 dòng: Tab phân loại kèm số lượng (màu đồng bộ domain) bên trái + 2 nút icon nhỏ (`w-7 h-7`) bên phải: **Chuyển chế độ Chip / List (hiện nghĩa)** + **Bật ô tìm kiếm nhanh** (tìm xuyên nhóm, hỗ trợ tiếng Việt không dấu).
- Vùng danh sách giới hạn chiều cao cố định: `max-h-[144px] overflow-y-auto chunk-scroll`.

### 5.7. Form Controls, Empty State & Progress Bar
- **Input / Select / Textarea:**
  - `w-full h-10 px-3 rounded-xl` (input chính) hoặc `h-9 px-3 rounded-lg` (input phụ)
  - `border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/30`
- **Empty State:**
  - Khung viền đứt gọn nhẹ: `py-5 px-4 rounded-xl border border-dashed border-slate-200 dark:border-slate-800 text-center` — đặt thẳng nút hành động (`+ Add ...`) hoặc 1 dòng text ngắn `text-xs text-slate-500`.
- **Progress Bar:**
  - Mảnh và tinh tế: `h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden`, thanh tiến độ `bg-emerald-600 dark:bg-emerald-500 transition-all duration-300`, đi kèm số `practiced/total` có `tabular-nums`.
- **Toast thông báo:** Cố định giữa đáy `fixed bottom-20 left-1/2 -translate-x-1/2 z-50` (né Bottom Nav mobile), dùng `app-toast-enter`, nền `bg-slate-900 dark:bg-slate-800` (hoặc `bg-rose-700` khi lỗi).

---

## 6. Motion & Scrollbar System (`src/index.css`)

**Luôn tái sử dụng** các class có sẵn thay vì tự định nghĩa animation trùng lặp (tất cả đều GPU-composited chỉ dùng `transform` + `opacity` và tự tắt khi `prefers-reduced-motion: reduce`):

| Class | Mục đích sử dụng |
|---|---|
| `app-view-enter` | Chuyển màn hình hoặc chuyển tab chính (fade + trượt lên 8px, 240ms) |
| `app-backdrop-enter` | Lớp phủ nền modal/drawer (fade 200ms) |
| `ios-sheet-enter` | Modal (mobile trượt từ đáy 280ms; desktop pop-in 240ms) |
| `app-drawer-enter` | Side Drawer (mobile trượt từ đáy; desktop trượt từ phải) |
| `app-flip-reveal` | Lật thẻ / đổi câu hỏi / đổi nội dung nhỏ |
| `app-toast-enter` | Toast notification pop-in |
| `chunk-scroll` | Thanh cuộn mảnh `6px` bo tròn, hỗ trợ dark mode & `-webkit-overflow-scrolling: touch` |
| `mindmap-dot-grid` | Nền chấm bi `24px` cho canvas không gian 2D (tự đổi màu ở dark mode) |

---

## 7. Quy tắc Mobile, Responsive & Canvas

1. **Dùng `100dvh`** cho khung chiều cao toàn màn hình (không dùng `100vh` dễ lỗi thanh địa chỉ iOS Safari).
2. **Safe Area:** Màn hình full-bleed dùng `pt-safe` / `pb-safe`; vùng cuộn chính dùng `pb-safe-nav md:pb-8` để không bị cấn thanh tab dưới.
3. **Mobile vs Desktop Dual View khi gặp UI phức tạp:** Như Mindmap cung cấp `Cards` (mặc định trên mobile, dạng accordion từng nhánh) và `2D` (canvas pan/zoom trên desktop & tùy chọn trên mobile).
4. **Không dựa hoàn toàn vào `hover:`:** Tooltip `title` chỉ là bổ sung cho desktop; nếu thông tin quan trọng (như nghĩa tiếng Việt của frame), phải có cách xem trực tiếp trên mobile (như nút toggle chế độ List).
5. **Canvas 2D trên iOS WebKit:** Dùng `transform: translate(x, y) scale(s)` (2D) thay vì `translate3d` trên container lớn để tránh lỗi GPU tile eviction.

---

## 8. Checklist cho Agent trước khi hoàn thành một màn hình mới

- [ ] **Layout:** Dùng đúng Mẫu A (Management/Scroll) hoặc Mẫu B (Workspace + Drawer), không tạo thanh nav riêng trùng với Bottom Nav của `App.tsx`.
- [ ] **Dark mode:** Kiểm tra mọi `bg-*`, `text-*`, `border-*`, `hover:*` đều có biến thể `dark:*`.
- [ ] **Chống tràn ngang:** Mọi container flex/grid có text dài đều có `min-w-0` + `truncate`/`break-words`; mọi vùng cuộn gắn `chunk-scroll`.
- [ ] **Microcopy tối giản:** Nút/tab ngắn 1–2 từ, không câu giải thích rườm rà, không chữ thừa cạnh icon đã rõ nghĩa.
- [ ] **Button & Accessibility:** Tất cả `<button>` có `type="button"` (trừ nút submit form), `cursor-pointer`; nút chỉ có icon phải có `title` và `aria-label`; modal/drawer đóng được bằng phím `Escape` và click backdrop.
- [ ] **Đồng bộ màu & motion:** Dùng đúng bảng màu domain (`violet`/`blue`/`orange`/`teal` cho Chunk/Frame; `BRANCH_PALETTES` cho nhánh), số liệu dùng `tabular-nums`, animation dùng class từ `src/index.css`.
- [ ] **Mobile test mental check:** Hoạt động tốt ở chiều rộng `375px` (không vỡ hàng, modal thành bottom sheet, không bị che bởi Bottom Nav).
