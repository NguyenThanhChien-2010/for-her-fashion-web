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

**Prisma baseline 20261221020000.** Database trống dùng `prisma migrate deploy` như bên dưới.
Baseline này gộp `20261218000000_baseline`, `20261221000000_customer_sync` và
`20261221010000_product_image_code`, `20261222010000_home_blog` và
`20261222020000_remove_blog_banner_links`.

Với database cũ, trước khi khởi động backend mới, hãy sao lưu và đối chiếu cấu trúc bảng
với `backend/prisma/migrations/20261221020000_baseline/migration.sql`.
Nếu đã có baseline 20261218000000 hoặc 20261221020000 nhưng thiếu các thay đổi tiếp theo, chỉ chạy
các đoạn SQL còn thiếu có tên tương ứng ở cuối file, theo thứ tự trong file.
Khi cấu trúc đã khớp và Prisma chưa ghi nhận baseline 20261221020000, chạy một lần `npx prisma migrate resolve --applied 20261221020000_baseline`
trong `backend` trên đúng database để Prisma ghi nhận baseline mà không tạo lại bảng.
Nếu đã ghi nhận baseline cùng tên, hãy sao lưu lịch sử Prisma, đối chiếu các thay đổi đã áp dụng
và đồng bộ checksum của baseline trước khi chạy `migrate dev`. Không chạy lại toàn bộ SQL trên
database có dữ liệu. Tạo migration mới cho các thay đổi tiếp theo.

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
