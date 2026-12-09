# Classora - Teacher & Student Portal

Classora là ứng dụng web quản lý lớp học dành cho giáo viên và học sinh. Giáo viên quản lý lớp, học sinh, lịch học, bài tập và chấm điểm. Học sinh tham gia lớp bằng mã lớp, xem lịch học, làm bài, nộp bài và xem điểm/feedback.

> **Đã chuyển khỏi Supabase.** Dự án giờ có backend riêng (Hono + PostgreSQL + Better Auth). Xem [Kiến trúc](#kien-truc).

## Mục lục

- [Chạy dự án trên máy (local)](#chay-du-an-tren-may-local)
- [Tài khoản demo](#tai-khoan-demo)
- [Kiến trúc](#kien-truc)
- [Cấu trúc thư mục](#cau-truc-thu-muc)
- [Scripts](#scripts)
- [Biến môi trường](#bien-moi-truong)
- [API](#api)
- [Bảo mật và phân quyền](#bao-mat-va-phan-quyen)
- [Test](#test)
- [Đăng nhập Google (tuỳ chọn)](#dang-nhap-google-tuy-chon)
- [Deploy lên Vercel](#deploy-len-vercel)
- [Troubleshooting](#troubleshooting)
- [Tính năng chính](#tinh-nang-chinh)
- [Routes (frontend)](#routes-frontend)

## Chạy dự án trên máy (local)

### Yêu cầu

- Node.js 22 trở lên (đã dùng Node 24).
- Docker Desktop (để chạy PostgreSQL).

### Các bước

```bash
# 1. Cài dependencies cho cả monorepo
npm install

# 2. Tạo file môi trường cho API
cp apps/api/.env.example apps/api/.env
#    rồi đặt BETTER_AUTH_SECRET:  openssl rand -base64 32

# 3. Bật Postgres, tạo bảng và dữ liệu mẫu
npm run setup        # = db:up + db:migrate + db:seed

# 4. Chạy web + API cùng lúc
npm run dev
```

Mở http://localhost:5173

- Web (Vite) chạy cổng **5173**, API (Hono) chạy cổng **8787**.
- Vite proxy mọi request `/api/*` sang API, nên trình duyệt chỉ thấy một domain. Cookie đăng nhập vì vậy hoạt động giống hệt khi lên Vercel.

## Tài khoản demo

Tất cả dùng mật khẩu **`Password123!`** (tạo bởi `npm run db:seed`).

| Vai trò | Email | Ghi chú |
| --- | --- | --- |
| Giáo viên | `teacher@classora.dev` | 3 lớp, 4 bài tập, lịch tuần này |
| Giáo viên 2 | `teacher2@classora.dev` | Lớp riêng, dùng để kiểm tra không thấy dữ liệu của nhau |
| Học sinh | `student1@classora.dev` … `student6@classora.dev` | Đã có bài nộp, điểm, lịch |

Mã lớp được in ra cuối lệnh seed. Muốn làm lại từ đầu: `npm run db:reset`.

## Kiến trúc

```
Trình duyệt ──► /            React SPA (apps/web, Vite)
           └──► /api/*       Hono API (apps/api)
                  ├─ /api/auth/*     Better Auth: email/mật khẩu, Google, session cookie
                  ├─ /api/account/*  Chọn vai trò (teacher/student) sau khi đăng ký
                  ├─ /api/teacher/*  Chỉ giáo viên, mọi truy vấn lọc theo teacher_id
                  └─ /api/student/*  Chỉ học sinh, chỉ lớp mình đang học
                          │
                          ▼
                    PostgreSQL (Docker khi dev, Neon khi production) qua Drizzle ORM
                    Ảnh: Cloudinary (hoặc thư mục local khi dev)
```

| Phần | Công nghệ |
| --- | --- |
| Frontend | React 19, TypeScript, Vite, Tailwind CSS 4, React Query, React Router 7, React Hook Form |
| API | Hono 4 chạy trên Node |
| Database | PostgreSQL 17 + Drizzle ORM + drizzle-kit migrations |
| Auth | Better Auth (session lưu cookie httpOnly) |
| Validation | Zod, dùng chung cho web và API (`packages/shared`) |
| Upload ảnh | Cloudinary, hoặc thư mục `apps/api/uploads` khi chạy local |
| Test | Vitest, chạy với một database test riêng |

### Vai trò tài khoản

Mỗi tài khoản chỉ có **một** vai trò: `teacher` hoặc `student` (cột `auth_users.role`). Vai trò được gán bởi `POST /api/account/claim-role` ngay sau khi đăng ký, đăng nhập Google, hoặc lần đầu đăng nhập vào một portal. Sau đó không đổi được. Tài khoản giáo viên vì vậy không vào được cổng học sinh và ngược lại.

## Cấu trúc thư mục

```
apps/
  web/                 React SPA (code frontend cũ, giữ nguyên cấu trúc)
    src/services/      Gọi API; tên hàm giống thời Supabase nên hooks/components không đổi
    src/services/apiClient.ts   fetch wrapper + Better Auth client
  api/
    src/app.ts         Ghép route, middleware, xử lý lỗi
    src/server.ts      Chạy API trên Node (dev)
    src/auth.ts        Cấu hình Better Auth
    src/db/schema.ts   Toàn bộ bảng (Drizzle)
    src/db/seed.ts     Dữ liệu demo
    src/routes/        account, teacher/*, student
    src/middleware/    requireTeacher / requireStudent (thay cho RLS)
    drizzle/           File migration SQL (commit vào git)
    test/              Test phân quyền
packages/
  shared/              Type, hằng số, schema Zod dùng chung
api/index.ts           Entry cho Vercel Function
docker-compose.yml     Postgres local (+ database classora_test cho test)
```

## Scripts

Chạy ở thư mục gốc:

| Lệnh | Việc làm |
| --- | --- |
| `npm run dev` | Chạy API (8787) và web (5173) cùng lúc |
| `npm run setup` | Bật Postgres, migrate, seed |
| `npm run db:up` / `db:down` | Bật / tắt container Postgres |
| `npm run db:generate` | Tạo migration mới sau khi sửa `apps/api/src/db/schema.ts` |
| `npm run db:migrate` | Áp migration |
| `npm run db:seed` | Xoá dữ liệu và tạo lại dữ liệu demo (chỉ chạy với DB local) |
| `npm run db:reset` | Xoá sạch schema, migrate, seed |
| `npm test` | Chạy test API |
| `npm run typecheck` | Kiểm tra type cho cả 3 package |
| `npm run lint` | ESLint cho web |
| `npm run build` | Build web ra `apps/web/dist` |

## Biến môi trường

File `apps/api/.env` (xem `apps/api/.env.example`). Frontend **không cần** biến môi trường nào.

| Biến | Bắt buộc | Mô tả |
| --- | --- | --- |
| `DATABASE_URL` | Có | Postgres. Local: `postgres://classora:classora@localhost:5432/classora` |
| `BETTER_AUTH_SECRET` | Có | Chuỗi ngẫu nhiên tối thiểu 32 ký tự (`openssl rand -base64 32`) |
| `BETTER_AUTH_URL` | Có | URL trình duyệt dùng. Local: `http://localhost:5173` |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Không | Bật đăng nhập Google |
| `CLOUDINARY_URL` | Local: không. Vercel: **có** | `cloudinary://<key>:<secret>@<cloud_name>` |
| `PORT` | Không | Cổng API khi dev, mặc định 8787 |

## API

Mọi endpoint trả JSON; lỗi có dạng `{ "error": "thông báo" }`.

| Nhóm | Endpoint |
| --- | --- |
| Auth | `/api/auth/*` (Better Auth: `sign-up/email`, `sign-in/email`, `sign-in/social`, `sign-out`, `get-session`…) |
| Tài khoản | `POST /api/account/claim-role`, `GET /api/account/config` |
| Giáo viên | `GET /api/teacher/me`, `PATCH /profile`, `GET/POST /classes`, `GET/PATCH /classes/:id`, `PATCH /classes/:id/status`, `GET/POST /classes/:id/students`, `GET /classes/:id/student-search?email=`, `DELETE /class-students/:id`, `GET /students`, `GET/POST /assignments` (`?classId=`), `GET/PUT/DELETE /assignments/:id`, `PATCH /assignments/:id/status`, `GET /assignments/:id/results`, `PATCH /results/:id/grade`, `GET /results`, `GET/POST /schedules` (`?date=`, `?from=&to=`), `DELETE /schedules/:id`, `PATCH /schedules/:id/status`, `POST /schedules/:id/reschedule`, `GET /activity` |
| Lịch cố định | `GET /api/teacher/classes/:id/schedule-rules`, `POST /schedule-rules`, `PATCH/DELETE /schedule-rules/:id` |
| Điểm danh | `GET/PUT /api/teacher/schedules/:id/attendance`, `GET /classes/:id/attendance?month=YYYY-MM` |
| Học phí | `PATCH /api/teacher/classes/:id/billing`, `PATCH /classes/:classId/students/:studentId/fee`, `GET /invoices/preview?class_id=&period=`, `POST /invoices/generate`, `GET /invoices` (`?period=&status=&class_id=`), `GET/PATCH /invoices/:id`, `POST /invoices/:id/void`, `POST /invoices/:id/payments`, `DELETE /payments/:id`, `GET /revenue?year=` |
| Học sinh | `GET /api/student/me`, `PATCH /profile`, `GET /classes`, `POST /classes/join`, `GET /assignments`, `GET /assignments/:id`, `POST /assignments/:id/submit`, `GET /results`, `GET /schedules` (kèm điểm danh của chính mình), `GET /invoices` |

## Bảo mật và phân quyền

Thời Supabase, frontend truy vấn thẳng database và mọi quyền dựa vào RLS. Giờ mọi quyền được kiểm tra trên server:

- Mọi route giáo viên lọc theo `teacher_id` của người đang đăng nhập. Truy cập lớp, bài tập hay lịch của giáo viên khác trả về **404**, để không lộ là bản ghi đó có tồn tại.
- Học sinh chỉ thấy bài tập **đã publish**, **đã tới giờ publish** và thuộc lớp mình đang học.
- **Đáp án trắc nghiệm (`correctAnswer`) không bao giờ được gửi xuống học sinh.** Trước đây nó nằm trong network response.
- Hạn nộp, trạng thái `late`, chặn nộp lại bài đã chấm: đều kiểm tra trên server.
- Câu trắc nghiệm được **chấm tự động trên server** (`answers[].score`); điểm client gửi lên bị bỏ qua.
- Giới hạn `max_students` được kiểm tra trong transaction có khoá dòng, áp dụng cả khi giáo viên thêm và khi học sinh tự vào lớp bằng mã.
- Ảnh upload được kiểm tra bằng magic bytes (PNG/JPG/GIF/WebP), tối đa 4 MB.
- Điểm chấm không được vượt `total_score`.

## Test

```bash
npm run db:up   # nếu Postgres chưa chạy
npm test
```

Test chạy trên database `classora_test` (tạo tự động bởi `docker/init-test-db.sql`), không đụng tới dữ liệu dev. Có 19 test, bao gồm:

- Giáo viên A không đọc, sửa, xoá hay chấm điểm được dữ liệu của giáo viên B.
- Học sinh không nhận được đáp án, không thấy bài nháp hoặc bài chưa tới giờ publish, không nộp được bài của lớp khác.
- Chặn nộp bài sau hạn, đánh dấu `late`, không cho nộp lại bài đã chấm, chấm trắc nghiệm trên server.
- Vào lớp bằng mã: không vào trùng, không vào lớp đã đầy hoặc đã lưu trữ.
- Một tài khoản chỉ có một vai trò. Upload chặn file giả ảnh và path traversal.

> **Lưu ý khi đã có volume Postgres từ trước:** script tạo `classora_test` chỉ chạy lần đầu volume được tạo. Nếu thiếu, tạo bằng tay:
> `docker exec classora-postgres psql -U classora -c "CREATE DATABASE classora_test"`

## Đăng nhập Google (tuỳ chọn)

1. Vào Google Cloud Console → APIs & Services → Credentials → tạo **OAuth client ID** (loại Web application).
2. **Authorized redirect URI**: `http://localhost:5173/api/auth/callback/google` (khi deploy, thêm `https://<domain>/api/auth/callback/google`).
3. Điền `GOOGLE_CLIENT_ID` và `GOOGLE_CLIENT_SECRET` vào `apps/api/.env`, rồi khởi động lại `npm run dev`.

Khi chưa cấu hình, bấm nút Google sẽ hiện thông báo hướng dẫn thay vì lỗi. Người dùng đăng nhập Google **không phải đặt thêm mật khẩu**. Nếu email trùng tài khoản email/mật khẩu sẵn có, hai cách đăng nhập được gộp vào một tài khoản.

## Deploy lên Vercel

> Phần này đã có cấu hình nhưng **chưa được deploy thử**. Hãy kiểm tra kỹ ở lần deploy đầu tiên.

1. Tạo database trên [Neon](https://neon.tech), lấy **pooled connection string**.
2. Tạo tài khoản [Cloudinary](https://cloudinary.com), lấy `CLOUDINARY_URL`.
3. Import repo vào Vercel, **Root Directory để trống** (thư mục gốc repo). `vercel.json` đã khai báo build command và output.
4. Thêm Environment Variables: `DATABASE_URL`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL=https://<domain>`, `CLOUDINARY_URL`, và Google nếu dùng.
5. Chạy migration vào Neon từ máy bạn (một lần, và sau mỗi lần thêm migration):
   ```bash
   DATABASE_URL="<neon-url>" npm run db:migrate -w @classora/api
   ```
6. Deploy. Web được serve tĩnh, còn `/api/*` chạy trong Vercel Function `api/index.ts`, cùng domain nên cookie không bị chặn.

## Troubleshooting

| Lỗi | Cách xử lý |
| --- | --- |
| `Invalid environment variables` khi chạy API | Thiếu `apps/api/.env`, hoặc `BETTER_AUTH_SECRET` ngắn hơn 32 ký tự |
| `ECONNREFUSED 5432` | Postgres chưa chạy: mở Docker Desktop rồi `npm run db:up` |
| `Port 5173 is in use` | Tắt tiến trình đang chiếm cổng (Vite đặt `strictPort` để proxy luôn đúng) |
| Cổng 8787 bị chiếm | Đổi `PORT` trong `apps/api/.env` **và** target proxy trong `apps/web/vite.config.ts` |
| Đăng nhập xong vẫn bị đá về trang login | Kiểm tra `BETTER_AUTH_URL` khớp đúng URL bạn mở trên trình duyệt |
| Google báo `redirect_uri_mismatch` | Redirect URI trong Google Console phải là `<BETTER_AUTH_URL>/api/auth/callback/google` |
| Thumbnail không hiện sau khi chuyển máy | Ảnh local nằm trong `apps/api/uploads` (không commit). Dùng Cloudinary để ảnh không phụ thuộc máy |
| Build báo chunk > 500 kB | Chỉ là cảnh báo. Có thể tách code theo route bằng `React.lazy` |

## Tính năng chính

### Authentication

- Đăng ký/đăng nhập giáo viên bằng email/password.
- Đăng ký/đăng nhập giáo viên bằng Google OAuth.
- Đăng ký/đăng nhập học sinh bằng email/password.
- Đăng ký/đăng nhập học sinh bằng Google OAuth.
- Tách tài khoản teacher và student. Tài khoản teacher không được đăng nhập vào student portal.
- Protected routes riêng cho teacher và student.
- Legacy redirects từ route cũ về route mới, ví dụ `/login` về `/teacher/login`.

### Teacher Portal

- Dashboard tổng quan.
- Analytics page.
- Quản lý classes:
  - Tạo lớp mới.
  - Upload thumbnail (Cloudinary, hoặc thư mục local khi dev).
  - Sinh `class_code` tự động.
  - Xem danh sách lớp.
  - Xem chi tiết lớp.
  - Cập nhật thông tin lớp.
  - Cập nhật trạng thái lớp.
  - Tự tính trạng thái lớp theo ngày bắt đầu/kết thúc.
- Quản lý students:
  - Tìm học sinh theo email.
  - Thêm học sinh vào lớp.
  - Xóa học sinh khỏi lớp.
  - Xem danh sách học sinh theo giáo viên.
  - Xem học sinh đang thuộc những lớp nào.
- Quản lý assignments:
  - Tạo assignment dạng `mcq`, `essay`, hoặc `mixed`.
  - Lưu questions dạng JSON.
  - Draft, publish, archive.
  - Không publish assignment đã archive.
  - Không publish assignment đã quá hạn.
  - Xem assignment theo lớp.
  - Xem chi tiết assignment.
  - Cập nhật assignment.
  - Xóa assignment.
- Results và grading:
  - Xem toàn bộ học sinh của lớp trong màn assignment results.
  - Hiển thị cả học sinh chưa nộp bằng virtual rows.
  - Tính trạng thái `pending`, `late`, `missing`, `graded`.
  - Chấm điểm, lưu score và feedback.
  - Xem answers của học sinh.
- Lịch học:
  - Tạo schedule theo lớp.
  - Xem schedule theo ngày.
  - Xóa schedule.
  - Cập nhật trạng thái `scheduled`, `completed`, `cancelled`.
- Profile:
  - Xem/cập nhật thông tin giáo viên.

### Dạy thêm: lịch cố định, điểm danh, học phí

- Lịch cố định hằng tuần theo lớp (ví dụ Thứ 2, 4, 6 lúc 18:00). Các buổi học được sinh tự động đến ngày kết thúc lớp.
- Sửa hoặc xoá lịch cố định chỉ ảnh hưởng các buổi trong tương lai chưa điểm danh. Buổi đã qua được giữ nguyên.
- Dời buổi (học bù): buổi gốc chuyển thành `cancelled`, buổi mới trỏ về buổi gốc.
- Điểm danh từng buổi: `present`, `late`, `excused`, `absent`, kèm nhận xét cho từng học sinh và nội dung buổi học. Có bảng điểm danh theo tháng cho từng lớp.
- Học phí theo buổi (số buổi có mặt hoặc đi trễ × đơn giá, có thể tính cả buổi vắng không phép) hoặc theo tháng. Có thể đặt học phí riêng cho từng học sinh.
- Tạo hoá đơn theo tháng (xem trước trước khi lưu). Hoá đơn đã đóng một phần hoặc đã đóng đủ không bao giờ bị ghi đè.
- Ghi nhận thanh toán từng phần, giảm giá, huỷ hoá đơn, xem tổng phải thu và đã thu theo tháng.
- Mã VietQR (img.vietqr.io) từ tài khoản ngân hàng khai báo trong Profile. Có nút sao chép tin nhắn nhắc học phí để gửi phụ huynh.
- Học sinh xem điểm danh, nhận xét và hoá đơn của mình, quét QR để chuyển khoản.

### Student Portal

- Dashboard học sinh.
- Tham gia lớp bằng `class_code`.
- Xem danh sách lớp đã tham gia.
- Xem chi tiết lớp.
- Xem lịch học từ các lớp đang active.
- Xem assignment đã publish từ các lớp đã tham gia.
- Xem chi tiết assignment.
- Nộp bài:
  - MCQ answers.
  - Essay answers.
  - Mixed answers.
  - Không nộp nếu bài quá hạn và `allow_late_submit` là `false`.
  - Nộp trễ sẽ có status `late`.
  - Không cho nộp lại assignment đã được chấm `graded`.
- Xem results, score và feedback.
- Cập nhật profile học sinh.


## Routes (frontend)

### Public Routes

| Route | Mô tả |
| --- | --- |
| `/` | Chọn vai trò teacher/student |
| `/teacher/login` | Teacher login |
| `/teacher/signup` | Teacher signup |
| `/teacher/complete-signup` | Link cũ, tự chuyển về `/teacher/auth/callback` |
| `/teacher/auth/callback` | Google OAuth callback cho teacher |
| `/student/login` | Student login |
| `/student/signup` | Student signup |
| `/student/complete-signup` | Link cũ, tự chuyển về `/student/auth/callback` |
| `/student/auth/callback` | Google OAuth callback cho student |
| `*` | Page not found |

### Teacher Protected Routes

Các route này được bọc bởi `ProtectRoute` và `AppLayout`.

| Route | Mô tả |
| --- | --- |
| `/teacher/dashboard` | Dashboard giáo viên |
| `/teacher/analytics` | Analytics |
| `/teacher/account` | Account |
| `/teacher/classes` | Danh sách lớp |
| `/teacher/classes/:classId` | Chi tiết lớp: tab Overview, Schedule (lịch cố định), Attendance, Tuition |
| `/teacher/students` | Danh sách học sinh của giáo viên |
| `/teacher/assignments` | Danh sách assignments |
| `/teacher/assignments/:assignmentId` | Chi tiết assignment và results |
| `/teacher/tuition` | Hoá đơn học phí, thanh toán, doanh thu |
| `/teacher/profile` | Profile giáo viên (kèm tài khoản ngân hàng cho VietQR) |

### Student Protected Routes

Các route này được bọc bởi `ProtectStudentRoute` và `StudentLayout`.

| Route | Mô tả |
| --- | --- |
| `/student` | Redirect về `/student/dashboard` |
| `/student/dashboard` | Dashboard học sinh |
| `/student/classes` | Lớp đã tham gia và form join class |
| `/student/classes/:classId` | Chi tiết lớp |
| `/student/schedules` | Lịch học |
| `/student/assignments` | Danh sách assignment đã publish |
| `/student/assignments/:assignmentId` | Làm bài/xem bài |
| `/student/results` | Kết quả và feedback |
| `/student/tuition` | Hoá đơn học phí và mã VietQR |
| `/student/profile` | Profile học sinh |

### Legacy Redirects

Các route cũ như `/login`, `/signup`, `/dashboard`, `/classes`, `/assignments` được redirect về route teacher tương ứng để giữ tương thích sau khi tách teacher/student portal.

