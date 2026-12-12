# For Her Fashion Frontend

Frontend được khởi tạo bằng React, TypeScript và Vite. Repository hiện chỉ có bộ khung kỹ thuật, chưa có trang hoặc feature nghiệp vụ.

## Stack

- React + TypeScript + Vite
- Tailwind CSS v4 qua Vite plugin
- React Router
- Axios
- TanStack Query
- Zustand
- React Hook Form + Zod
- Docker + Nginx

## Chạy local

```powershell
npm ci
npm run dev
```

Ứng dụng chạy tại `http://localhost:5173`. Vite proxy các request `/api/*` sang backend tại `http://localhost:3000`.

## Kiểm tra

```powershell
npm run lint
npm run build
```

## Cấu trúc feature-based

```text
src/
├─ app/                 Bootstrap, providers và router cấp ứng dụng
├─ features/            Mỗi feature tự quản lý API, component, hook, schema và store
├─ shared/
│  ├─ api/              Axios client, TanStack Query client và API dùng chung
│  ├─ config/           Biến môi trường đã chuẩn hóa
│  ├─ lib/              Hàm tiện ích không phụ thuộc nghiệp vụ
│  └─ ui/               UI primitive dùng lại giữa nhiều feature
└─ styles/              CSS toàn cục và Tailwind entrypoint
```

Một feature mới nên đặt tại `src/features/<feature-name>/` và chỉ export public API cần thiết qua `index.ts` của feature đó.

## Docker

Từ repository root:

```powershell
docker compose up --build frontend
```

Frontend được build thành static assets và phục vụ qua Nginx tại `http://localhost:5173`. Nginx proxy `/api/*` tới service backend.
