# For Her Fashion Frontend

Frontend React + TypeScript được khởi tạo bằng Vite và tổ chức theo kiến trúc feature-based.

## Chạy local

```bash
npm install
npm run dev
```

Ứng dụng chạy tại `http://localhost:5173`. Request `/api` được proxy sang backend tại `http://localhost:3000`.

## Kiểm tra

```bash
npm run typecheck
npm run lint
npm run build
```

## Kiểm tra CI trước khi push

```bash
npm ci
npm run lint
npm run typecheck
npm run build
```

## Docker

Từ thư mục gốc repository:

```bash
docker compose up --build frontend
```

Frontend chạy tại `http://localhost:8080`.

## Cấu trúc

```text
src/
├── app/       Router và providers cấp ứng dụng
├── features/  Mã nguồn theo từng nghiệp vụ
├── layouts/   Bố cục dùng chung
├── pages/     Trang được router sử dụng
├── shared/    API client, UI và tiện ích dùng chung
├── stores/    Zustand stores dùng toàn ứng dụng
└── widgets/   Khối giao diện kết hợp nhiều feature
```
