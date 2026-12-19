# For Her Fashion

Monorepo của hệ thống For Her Fashion, gồm backend NestJS, khu vực frontend và tài liệu dùng chung.

## Cấu trúc

```text
.
├── .github/workflows/  GitHub Actions dùng chung
├── backend/            NestJS API, Prisma, test và script backend
├── frontend/           Khu vực dành cho mã frontend
├── docs/               Tài liệu và OpenAPI contract dùng chung
└── docker-compose.yml  Hạ tầng phát triển local
```

## Chạy backend local

**Prisma baseline 20261218000000.** Database trống dùng `prisma migrate deploy` như bên dưới.
Với database đã có dữ liệu từ lịch sử cũ, hãy sao lưu và kiểm tra đủ 25 migration
đến `20261218170000_tailoring_payments` trước khi khởi động backend mới.
Nếu còn thiếu, dùng bản code cũ để áp dụng các migration còn lại trước.
Sau khi xác minh schema trùng với baseline, chạy
`npx prisma migrate resolve --applied 20261218000000_baseline` trong `backend`
trên đúng database đó để tránh chạy lại SQL khởi tạo. Database local đã đồng bộ
với baseline thì bỏ qua bước này. Giữ nguyên file baseline và tạo migration mới cho các thay đổi tiếp theo.

Khởi động MySQL từ repository root:

```bash
docker compose up -d mysql
```

Sau đó chạy backend:

```bash
cd backend
npm ci
npm run prisma:generate
npm run prisma:migrate:deploy
npm run start:dev
```

Swagger UI: `http://localhost:3000/docs`.

Xem hướng dẫn chi tiết tại [backend/README.md](backend/README.md).

## Chạy toàn bộ bằng Docker Compose

Tạo `backend/.env` từ `backend/.env.example`, sau đó chạy tại repository root:

```bash
docker compose up --build
```

Backend chạy bằng tài khoản `node`. Nếu volume `backend_uploads` được tạo bởi phiên bản chạy bằng `root`, hãy chuyển quyền sở hữu thư mục một lần trước khi khởi động bản mới. Lệnh này giữ nguyên các tệp bên trong.

```bash
docker compose run --rm --no-deps --user root backend chown node:node /app/backend/uploads
```

Không commit `backend/.env` hoặc thông tin bí mật lên Git.
