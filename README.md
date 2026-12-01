# LADONIS — Kitob Do'koni / Книжный Маркетплейс

Zamonaviy, tezkor va xavfsiz ikki tilli (**O'zbekcha / Русский**) kitob marketpleysi.

## Texnologiyalar
- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS v4, TanStack Query v5, React Router v7, Lucide Icons
- **Backend:** Node.js 24 (`node:sqlite`), Fastify 5, Zod, Jose (JWT `HttpOnly` cookie), Helmet, Rate Limit, Compress, Telegram Bot API (`@ladonis_bot`)

## Ishga tushirish
```bash
cd ladonis-bookstore
npm run dev
```
- **Frontend:** http://localhost:5173
- **Backend API:** http://localhost:4000

## Telegram Bot Auth (@ladonis_bot)
1. Saytda **Kirish** tugmasini bosing va telefon raqamingizni kiriting.
2. Agar birinchi marta kirayotgan bo'lsangiz, **Telegram Botni ochish (@ladonis_bot)** tugmasini bosing, botga `Start` bering va telefon raqamingizni ulashing.
3. 6 xonali tasdiqlash kodi darhol Telegramingizga keladi!

## Admin huquqini berish
O'zingizning telefon raqamingizga Admin huquqini berish uchun:
```bash
cd ladonis-bookstore/backend
npx tsx src/scripts/make-admin.ts +998901234567
```
yoki `backend/.env` faylidagi `ADMIN_PHONES` ga raqamingizni kiriting.
