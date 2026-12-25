# Hangtr-s-Assistant

Ứng dụng web quản lý nội dung & lịch đăng Fanpage chính thức của **Trường Đại học Bình Dương (BDU)**, xây dựng trên Next.js (App Router, TypeScript), Tailwind CSS, Neon PostgreSQL (`@neondatabase/serverless`) và Gemini API (`@google/genai`).

## Cài đặt & chạy local

```bash
npm install
cp .env.example .env.local
# Điền DATABASE_URL (Neon) và GEMINI_API_KEY vào .env.local
npm run dev
```

## Lộ trình triển khai

- **Mục 1:** Dashboard tổng quan, bộ đếm 3 Post/ngày, 4 khung giờ vàng (`10:00`, `14:00`, `16:00`, `19:00`) & thẻ nhắc Đợt 1/1.
- **Mục 2:** AI Studio biên tập (Phương thức 1 & 2).
- **Mục 3:** Takenote & Lịch nội dung (Kanban 5 cột + Calendar).
- **Mục 4:** Sổ tay Fanpage Khoa & Đầu mối.
- **Mục 5:** Kho văn phong & Hiệu quả (`style_samples` + `metrics`).
