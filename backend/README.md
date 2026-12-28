# For Her Fashion Backend

Backend dùng NestJS và TypeScript, tổ chức theo hướng Modular Monolith. Prisma quản lý schema và migration MySQL. Đây là package `backend/` trong monorepo For Her Fashion.

Các lệnh `npm` trong tài liệu này được chạy từ thư mục `backend/`. Các lệnh `docker compose` được chạy từ repository root.

## Yêu cầu

- Node.js 24.x và npm 11.x.
- Docker Desktop hoặc Docker Engine với Docker Compose.

## Cấu hình và chạy local

### 1. Tạo file môi trường

Chỉ sao chép mẫu khi chưa có `.env`:

```powershell
if (!(Test-Path .env)) { Copy-Item .env.example .env }
```

Trên macOS/Linux:

```bash
test -f .env || cp .env.example .env
```

Mở `.env` và đặt `MYSQL_PASSWORD`. Dùng cùng giá trị đó trong `DATABASE_URL`. Mẫu mặc định kết nối database local qua `localhost:3307`; `.env` không được commit lên Git.

### 2. Khởi động MySQL và tạo các bảng

```bash
docker compose -f ../docker-compose.yml up -d mysql
npm ci
npm run prisma:validate
npm run prisma:generate
npm run prisma:migrate:deploy
```

Docker Compose tự tạo database `for_her_fashion_dev` trên MySQL 8. Cổng host là `3307`, cổng trong container là `3306`. Migration đã commit tạo các bảng theo schema thống nhất tại `prisma/schema.prisma`; không cần tạo database hoặc bảng thủ công trong MySQL Workbench.

Sau đó chạy API:

```bash
npm run start:dev
```

### 3. Kết nối bằng MySQL Workbench (tùy chọn)

Tạo connection với host `127.0.0.1`, port `3307`, user `app_user`, password lấy từ `MYSQL_PASSWORD` trong `.env`, và schema mặc định `for_her_fashion_dev`. Workbench chỉ dùng để xem hoặc thao tác database local.

## API và tài liệu

- Swagger UI: `http://localhost:3000/docs`
- OpenAPI contract: [`../docs/for-her-fashion-openapi.yaml`](../docs/for-her-fashion-openapi.yaml)

Swagger UI phục vụ contract API dùng chung tại `../docs/for-her-fashion-openapi.yaml`.

## Gửi email xác thực qua SMTP

Hosting cung cấp `smtp.example.com:587` với STARTTLS. `.env.example` có các biến SMTP minh họa; điền mật khẩu hộp thư vào `SMTP_PASSWORD` trong `.env`. Cấu hình từ chối chứng chỉ TLS không hợp lệ và không có tùy chọn tắt kiểm tra chứng chỉ.

Email đăng ký có nút **Xác thực tài khoản** dẫn đến `${FRONTEND_URL}/verify-email#token=...`. Web gửi token qua `POST /api/v1/auth/email-verifications/confirm` rồi chuyển đến `/account` khi thành công. Đặt `FRONTEND_URL` thành địa chỉ HTTPS công khai của web khi triển khai.

Luồng tạo tài khoản nội bộ gửi liên kết tới `${FRONTEND_URL}/set-password#token=...` (mặc định `http://localhost:5173`). Frontend đọc token từ URL fragment rồi gửi `POST /api/v1/auth/internal-accounts/accept-invitation` với token, mật khẩu và xác nhận mật khẩu. Liên kết có hạn 24 giờ; quản trị viên có thể gửi lại qua API resend trong Swagger.

Kiểm tra DNS, kết nối, STARTTLS, chứng chỉ và xác thực trước khi thử đăng ký:

```bash
npm run smtp:verify
```

## Prisma schema và migration

`prisma/schema.prisma` là schema thống nhất của nhóm. Khi schema thay đổi, tạo migration mới trên database phát triển:

```bash
npm run prisma:migrate:dev -- --name <ten-migration>
npm run prisma:generate
```

```bash
npx prisma migrate reset
```

## Kiểm tra

```bash
npm run prisma:validate
npm run prisma:generate
npm run lint -- --no-fix
npm run build
npm test -- --runInBand
npm run test:e2e
```

### Tổ chức kiểm thử

Đặt các bài kiểm thử trong `tests/`. Giữ đường dẫn theo module và chức năng để dễ tìm, ví dụ `src/modules/shopping/cart/cart.service.ts` có bài kiểm thử tại `tests/unit/shopping/cart/cart.service.spec.ts`.

| Thư mục | Nội dung |
| --- | --- |
| `unit/` | Kiểm tra riêng từng service, hàm, DTO hoặc helper |
| `integration/` | Kiểm tra cách NestJS ghép các provider, module và controller |
| `boundary/` | Kiểm tra giá trị biên dùng chung giữa các module |
| `contracts/` | Kiểm tra cấu trúc dữ liệu và đặc tả OpenAPI |
| `e2e/` | Kiểm tra luồng HTTP theo nhóm chức năng |
| `helpers/` | Dữ liệu mẫu và hàm hỗ trợ dùng chung |

`npm test` chạy các tệp `*.spec.ts`. Dùng đuôi `*.e2e-spec.ts` trong `tests/e2e/` để chạy riêng bằng `npm run test:e2e`.

## Kiến trúc M01 & hạ tầng dùng chung

```
src/
├─ common/
│  ├─ config/        Joi schema fail-fast cho biến môi trường
│  ├─ decorators/    @Public(), @Roles(), @CurrentUser(), @IdempotencyKey()
│  ├─ errors/        ErrorCode/ErrorMessage + validationExceptionFactory
│  ├─ filters/       AllExceptionsFilter → { error, traceId }
│  ├─ guards/        JwtAuthGuard (global), RolesGuard (global)
│  ├─ interceptors/  TransformResponseInterceptor → { data, traceId }
│  ├─ services/      FileUploadService (magic byte), IdempotencyService
│  └─ swagger/       Tag M01..M14 + Shared, scheme BearerAuth
├─ modules/auth/     AuthController, MeController, AdminAuthController, AdminAccountsController
└─ modules/uploads/  UploadsController (tag Shared)
```

Quy ước bắt buộc khi thêm module mới:

- Controller trả dữ liệu thô; envelope `{ data, traceId }` do interceptor lo.
- Ném lỗi qua `apiErrorPayload(code, message, details)` để client nhận đúng `error.code`.
- Route mặc định cần JWT; chỉ thêm `@Public()` cho endpoint thật sự công khai.
- API tài nguyên thuộc người dùng phải lấy owner ID từ `@CurrentUser()` và đưa điều kiện owner vào truy vấn đọc/cập nhật/xóa; không tin `userId`/`ownerId` do request gửi. Truy cập chéo tài khoản chỉ được mở qua endpoint có role policy rõ ràng.
- Thao tác ghi của module khác dùng `IdempotencyService.execute(...)` với header `Idempotency-Key`.

Test kiểm tra contract OpenAPI được parse và có version/path hợp lệ. Test MoMo và KiotViet dùng mock, không dùng thông tin đăng nhập thật.

## Đồng bộ khách hàng với KiotViet

Sau khi xác thực email, hệ thống đưa hồ sơ khách vào hàng đợi trong cùng giao dịch MySQL. Khi `KIOT_ENABLED=true`, tác vụ nền dùng quyền đọc và tạo khách hàng của KiotViet. **Cấu hình `KIOT_TEST_MODE` chỉ áp dụng cho đơn hàng. Việc tạo khách hàng vẫn ghi vào gian hàng đã cấu hình.** Dùng gian hàng thử nghiệm khi kiểm thử tích hợp.

- Với tài khoản cũ, vào **Quản trị → Khách hàng → Chi tiết → Thông tin khách hàng → Đồng bộ KiotViet**. Hồ sơ cần có email đã xác thực và tài khoản đang hoạt động.
- Hệ thống tìm theo số di động Việt Nam và so sánh email. Khi có nhiều kết quả hoặc thông tin xung đột, kiểm tra hồ sơ tại KiotViet rồi yêu cầu đồng bộ lại. Trường hợp chỉ trùng email nhưng khác số điện thoại có thể tạo hồ sơ riêng.
- Khi liên kết lần đầu, hệ thống lấy doanh thu từ `totalRevenue` và tính hạng theo chính sách website. Các hóa đơn phát sinh sau mốc nhập số dư tiếp tục đi qua luồng ghi nhận doanh thu. Khi thay đổi chính sách hoặc đối soát trả hàng trước mốc này, cần kiểm tra số dư ban đầu riêng.
- Nếu chưa có khách hàng, hệ thống gửi họ tên, điện thoại, email và ngày sinh. Mã khách bắt đầu bằng `KHWEB`. Hệ thống kiểm tra lại trước mỗi lần thử lại để tránh tạo trùng.
- Ưu đãi sinh nhật dùng ngày sinh đã đăng ký, không yêu cầu xác minh ngày sinh. Hệ thống vẫn kiểm tra liên kết KiotViet, chính sách thành viên, thời hạn và lịch sử sử dụng. Admin có thể sửa ngày sinh trên website qua API `PATCH /admin/accounts/{accountId}/birth-date`.
- Sau mỗi chu kỳ `KIOT_SYNC_INTERVAL_MS`, hệ thống kiểm tra ID đã xóa do KiotViet trả về. Khi khách đã bị xóa, liên kết chuyển về **Chưa đồng bộ**. Admin bấm **Đồng bộ KiotViet** ở trang chi tiết để liên kết hoặc tạo lại. Tài khoản, tổng chi tiêu, hạng thành viên, lượt ưu đãi và lịch sử trên web được giữ nguyên. Hệ thống không khôi phục hóa đơn cũ trên KiotViet.
- Lỗi kết nối tạm thời được thử lại tối đa 5 lần tính cả lần đầu. Khi cần đối soát, kiểm tra trạng thái trong trang chi tiết. Nếu đơn hàng bị dừng gửi do liên kết khách hàng, xử lý liên kết trước rồi thử lại tác vụ đơn hàng.

## Đồng bộ tồn kho từ KiotViet

Khi `KIOT_ENABLED=true`, backend đọc tồn của `KIOT_BRANCH_ID` lúc khởi động và sau mỗi `KIOT_INVENTORY_INTERVAL_MS` (mặc định 60 giây). Mỗi lượt xử lý tối đa `KIOT_SYNC_BATCH_SIZE` biến thể trên web (mặc định 20), sau đó tiếp tục lô kế tiếp. Tác vụ này chỉ đọc KiotViet, không tạo sản phẩm trên hai hệ thống.

- Lần đầu, backend tìm theo SKU. Nếu mã nội bộ khác mã nguồn, backend đối chiếu tên sản phẩm, nhóm mã gốc, màu và size. Chỉ một kết quả khớp duy nhất mới được liên kết. Web lưu ID và mã SKU của KiotViet để dùng cho các lần sau.
- `sourceQuantity` là tồn tại chi nhánh. Tồn bán `quantity` bằng tồn chi nhánh trừ số đã đặt, tối thiểu bằng 0. Mã chưa xác định được nguồn hiện “Chờ đồng bộ”.
- Khi có đơn hàng, trả hàng hoặc điều chỉnh chưa đối chiếu, tác vụ không ghi đè tồn. Khi số tồn không đổi, tác vụ cập nhật thời điểm xác nhận mà không tạo thêm biến động.

## GitHub Actions CI

CI chạy khi tạo/cập nhật Pull Request vào `main` và khi push lên `main`. Workflow dùng Node.js 24, `npm ci`, MySQL 8 tạm, validate/generate Prisma, áp dụng migration trên database CI sạch, lint chỉ kiểm tra (`--no-fix`), build, unit test và HTTP E2E. E2E stub Prisma nên không gọi database; bước migration riêng xác minh schema/migration trên MySQL CI. CI dùng `DATABASE_URL` riêng, không đọc `.env` local.

Trong GitHub, mở **Checks** ở PR hoặc commit rồi chọn **Details** để xem log. Khi `Application checks` thành công, các bước kiểm tra ứng dụng trong workflow đã chạy qua.
