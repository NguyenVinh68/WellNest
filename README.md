# 📓 WellNest – Nhật ký cảm xúc, giấc ngủ và thói quen

<p align="center">
  <strong>Ghi lại một ngày · Nhìn lại một tuần · Chọn điều muốn chia sẻ</strong><br>
  Sổ tay cá nhân bằng React và TypeScript, hỗ trợ lưu tại thiết bị hoặc đồng bộ qua tài khoản.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/React-19-149ECA?logo=react&logoColor=white" alt="React 19">
  <img src="https://img.shields.io/badge/TypeScript-5.9-3178C6?logo=typescript&logoColor=white" alt="TypeScript 5.9">
  <img src="https://img.shields.io/badge/tRPC-11-2596BE?logo=trpc&logoColor=white" alt="tRPC 11">
  <img src="https://img.shields.io/badge/Database-MySQL%20%2F%20TiDB-4479A1?logo=mysql&logoColor=white" alt="Database MySQL / TiDB">
  <img src="https://img.shields.io/badge/License-MIT-16866D" alt="License MIT">
</p>

<p align="center"><a href="https://wellnest-gamma-roan.vercel.app"><strong>Xem bản demo ↗</strong></a></p>

## 📖 Giới thiệu

WellNest giúp bạn ghi lại tâm trạng, thời gian ngủ và những thói quen đang duy trì. Trang **Hôm nay** tập trung vào những việc có thể cập nhật nhanh. Trang **Nhìn lại** tổng hợp các ghi chép thành biểu đồ và nhận xét theo tuần hoặc tháng.

Bạn có thể bắt đầu ở chế độ khách. Nếu muốn xem cùng nhật ký trên nhiều thiết bị, hãy tạo tài khoản và chọn có chuyển dữ liệu từ trình duyệt lên máy chủ hay không.

<p align="center">
  <img src="docs/today.jpg" width="49%" alt="Trang Hôm nay với phần ghi nhận cảm xúc, thói quen và giấc ngủ trên nền giấy kẻ ô">
  <img src="docs/insights.jpg" width="49%" alt="Trang Nhìn lại với các nhận xét rút ra từ 30 ngày dữ liệu">
</p>

> **Thử với dữ liệu mẫu** · Mở **Cài đặt → Thêm dữ liệu mẫu** để xem 75 ngày ghi chép. Các nhận xét mô tả xu hướng trong dữ liệu, không xác định nguyên nhân hay đưa ra chẩn đoán.

## 🧭 Mục lục

- [Tính năng](#-tính-năng)
- [Luồng ghi chép và nhìn lại](#-luồng-ghi-chép-và-nhìn-lại)
- [Công nghệ](#-công-nghệ)
- [Cấu trúc thư mục](#-cấu-trúc-thư-mục)
- [Cài đặt và chạy](#-cài-đặt-và-chạy)
- [Tài khoản và chia sẻ](#-tài-khoản-và-chia-sẻ)
- [Cấu hình và an toàn](#-cấu-hình-và-an-toàn)
- [Kiểm thử](#-kiểm-thử)
- [Triển khai](#-triển-khai)
- [Giới hạn hiện tại](#-giới-hạn-hiện-tại)
- [Tự học từ dự án](#-tự-học-từ-dự-án)
- [Tác giả](#-tác-giả)

## ✨ Tính năng

| Khu vực | Chức năng |
| --- | --- |
| Hôm nay | Ghi nhanh cảm xúc, năng lượng, mức căng thẳng, giấc ngủ đêm qua và tiến độ thói quen |
| Nhật ký | Viết, sửa, xóa, ghi bù ngày cũ, gắn nhãn, tìm không dấu và lọc theo tâm trạng |
| Giấc ngủ | Tính thời lượng qua nửa đêm, theo dõi mục tiêu, độ đều của giờ ngủ và biểu đồ 7, 30 hoặc 90 ngày |
| Thói quen | Đặt mục tiêu theo số lượng hoặc đánh dấu hoàn thành, chọn ngày lặp và xem lịch 12 tuần |
| Nhìn lại | Xem phân bố cảm xúc, xu hướng, lịch theo tháng và in hoặc lưu báo cáo PDF |
| Chia sẻ | Chọn loại dữ liệu, khoảng ngày và hạn sử dụng cho liên kết chỉ đọc. Xem số lượt mở và thu hồi liên kết |
| Dữ liệu | Xuất JSON hoặc Excel gồm 4 trang tính. Nhập JSON theo chế độ gộp hoặc thay thế, hỗ trợ dữ liệu WellNote cũ |
| Nhắc nhở | Đặt giờ uống nước, hoàn thành thói quen, đi ngủ và khoảng giờ yên tĩnh |

### 🔄 Luồng ghi chép và nhìn lại

1. Vào **Hôm nay** để chọn tâm trạng và ghi lại vài dòng nếu muốn.
2. Nhập giờ ngủ tối qua và giờ thức dậy. Ví dụ, từ 23:30 đến 06:30 hôm sau được tính là 7 giờ.
3. Tạo thói quen cho các ngày trong tuần và tăng bộ đếm khi thực hiện. Ngày ngoài lịch không làm đứt chuỗi.
4. Mở **Nhìn lại** để xem xu hướng trong 7 hoặc 30 ngày. Bản tóm tắt mặc định được tính từ dữ liệu đã ghi.
5. Xuất bản sao JSON trong **Cài đặt** hoặc chọn một phần dữ liệu để chia sẻ nếu đã đăng nhập.

Khi bạn tăng bộ đếm, [DataProvider](client/src/data/DataProvider.tsx) ghi vào trình duyệt ở chế độ khách. Với tài khoản, giao diện cập nhật ngay và xếp hàng các yêu cầu gửi lên máy chủ để giữ đúng thứ tự khi bấm liên tiếp.

## 🧰 Công nghệ

- **React 19, Vite 7, Tailwind CSS 4 và Wouter** tạo giao diện sổ tay, hỗ trợ chế độ tối và giảm chuyển động.
- **TypeScript, Zod và tRPC 11** dùng chung kiểu dữ liệu giữa biểu mẫu và API.
- **Express 4, Drizzle ORM và mysql2** xử lý tài khoản, bản ghi, chia sẻ và lưu trữ.
- **SVG và write-excel-file** tạo biểu đồ và báo cáo Excel ngay trong trình duyệt.
- **Vitest, Playwright và axe-core** kiểm tra nghiệp vụ, các luồng trên trình duyệt và khả năng tiếp cận.

## 🗂 Cấu trúc thư mục

~~~text
WellNest/
├── client/src/
│   ├── pages/                 # Hôm nay, Nhật ký, Giấc ngủ, Thói quen và Nhìn lại
│   ├── data/                  # Chọn nguồn dữ liệu khách hoặc tài khoản
│   ├── components/charts/     # Biểu đồ, lịch tâm trạng và lịch thói quen
│   └── lib/                   # Nhắc nhở, xuất tệp và nhập dữ liệu cũ
├── shared/
│   ├── dates.ts               # Tính ngày và thời lượng ngủ
│   ├── domain.ts              # Kiểu dữ liệu và kiểm tra bằng Zod
│   ├── insights.ts            # Thống kê, chuỗi ngày và nhận xét
│   └── demo.ts                # Sinh dữ liệu mẫu
├── server/
│   ├── app.ts                 # Express và API tRPC
│   ├── routers/               # Tài khoản, bản ghi, dữ liệu, chia sẻ và AI
│   ├── security.ts            # Mật khẩu, kiểm tra nguồn gửi và giới hạn tần suất
│   ├── ai.ts                  # Chuẩn bị nội dung gửi tới dịch vụ AI
│   └── vercel.ts              # Điểm vào trên Vercel
├── drizzle/                   # Lược đồ và lịch sử migration
├── database/schema.sql        # Tệp SQL để khởi tạo thủ công
├── scripts/                   # Dữ liệu demo và đóng gói
├── tests/                     # Vitest
└── e2e/                       # Kịch bản kiểm thử trên trình duyệt
~~~

## 🚀 Cài đặt và chạy

### Yêu cầu

Khuyến nghị Node.js 22.12 trở lên và pnpm 10.28.0 theo [package.json](package.json). Chuẩn bị MySQL 8, MariaDB 10.6 trở lên hoặc TiDB. Máy chủ kiểm tra kết nối và khóa phiên khi khởi động, kể cả khi bạn chỉ muốn thử giao diện khách trên máy.

### 1. Tải mã nguồn và cài thư viện

~~~bash
git clone https://github.com/NguyenVinh68/WellNest.git
cd WellNest
pnpm install --frozen-lockfile
~~~

### 2. Tạo cơ sở dữ liệu

~~~sql
CREATE DATABASE wellnest CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
~~~

Sao chép [.env.example](.env.example) thành `.env`. Điền `DATABASE_URL` theo dạng `mysql://USER:PASSWORD@localhost:3306/wellnest`. Mã hóa ký tự đặc biệt trong mật khẩu theo định dạng URL.

Tạo khóa ngẫu nhiên bằng lệnh sau và lưu kết quả vào `SESSION_SECRET` trong `.env`.

~~~bash
node -e "console.log(require('node:crypto').randomBytes(48).toString('base64url'))"
~~~

### 3. Khởi động

~~~bash
pnpm dev
~~~

Mở [WellNest](http://localhost:3000) và [kiểm tra API](http://localhost:3000/api/health). Mặc định, ứng dụng tự áp dụng migration. Nếu dùng phpMyAdmin để tạo bảng thủ công, nhập [database/schema.sql](database/schema.sql) vào cơ sở dữ liệu trống.

### 4. Thử dữ liệu mẫu

- **Trong giao diện** · Nút **Thêm dữ liệu mẫu** gộp các bản ghi mẫu vào dữ liệu hiện tại. Nên dùng hồ sơ thử nghiệm riêng để dễ xem biểu đồ.
- **Từ dòng lệnh** · `pnpm seed:demo` tạo hoặc làm mới tài khoản demo. [Tập lệnh này](scripts/seed-demo.ts) dùng chế độ **thay thế dữ liệu** của tài khoản đích. Không đặt `SEED_EMAIL` trùng với email đang dùng cho nhật ký thật.

## 🔐 Tài khoản và chia sẻ

| Chế độ | Nơi lưu và phạm vi truy cập |
| --- | --- |
| Khách | Dữ liệu nằm trong `localStorage` với khóa `wellnest-guest-v2` của trình duyệt hiện tại |
| Tài khoản | Dữ liệu gắn với người dùng trên máy chủ. Khi đăng nhập, bạn có thể gộp ghi chép cục bộ vào tài khoản |
| Liên kết chỉ đọc | Người có liên kết xem được bản chụp dữ liệu tại thời điểm tạo cho đến khi liên kết hết hạn hoặc bị thu hồi |

### Tạo liên kết có thời hạn

1. Mở **Chia sẻ** và chọn khoảng dữ liệu 7, 14, 30 hoặc 90 ngày.
2. Chọn giấc ngủ, cảm xúc hoặc thói quen. **Nội dung nhật ký tắt mặc định**. Bật tùy chọn này sẽ đưa cả tiêu đề, nội dung và nhãn vào bản chia sẻ.
3. Đặt thời hạn 1, 7 hoặc 30 ngày. Sao chép liên kết ngay khi tạo vì máy chủ chỉ lưu mã băm của mã truy cập.
4. Xem số lượt mở và thu hồi liên kết khi không còn cần thiết. Chỉnh sửa nhật ký sau đó không cập nhật bản chụp đã chia sẻ.

Xem [cách tạo và thu hồi bản chia sẻ](server/routers/share.ts).

## ⚙ Cấu hình và an toàn

| Biến | Cách dùng |
| --- | --- |
| `DATABASE_URL` | Chuỗi kết nối bắt buộc. Dùng TLS với xác minh chứng chỉ khi kết nối cơ sở dữ liệu từ xa |
| `SESSION_SECRET` | Khóa ký phiên bắt buộc, tối thiểu 32 ký tự |
| `PORT` | Cổng máy chủ, mặc định `3000` |
| `AUTO_MIGRATE` | Mặc định `true`. Nếu tắt, chạy `pnpm db:migrate` trước khi mở ứng dụng |
| `ALLOW_REGISTRATION` | Đặt `false` sau khi tạo tài khoản nếu muốn đóng đăng ký trên máy chủ cá nhân |
| `TRUST_PROXY` | Bật khi ứng dụng chạy sau proxy đáng tin cậy. Bản Vercel mặc định bật |
| `ANTHROPIC_API_KEY`, `ANTHROPIC_MODEL` | Bật và chọn mô hình cho chức năng viết lại bản tóm tắt |
| `ANTHROPIC_API_URL`, `AI_DAILY_LIMIT` | Địa chỉ dịch vụ AI và giới hạn sử dụng, mặc định 5 lượt trong 24 giờ |

Ứng dụng băm mật khẩu bằng scrypt, dùng cookie `HttpOnly` và kiểm tra `Origin` cho yêu cầu ghi. Khi đổi mật khẩu, các phiên cũ bị vô hiệu hóa. Giữ tệp `.env`, các bản sao JSON và báo cáo cá nhân ngoài Git.

### Dữ liệu gửi tới AI

Chức năng **Nhờ AI viết lại** cần tài khoản và khóa API trên máy chủ. Khi bạn chủ động yêu cầu, [mã chuẩn bị dữ liệu](server/ai.ts) gửi thống kê tổng hợp cùng tối đa 14 mục nhật ký trong kỳ đã chọn. Mỗi mục có thể chứa ngày, cảm xúc, nhãn, tối đa 100 ký tự tiêu đề và 400 ký tự nội dung. Kết quả được lưu vào tài khoản.

Tùy chọn đưa nhật ký vào liên kết chia sẻ chỉ áp dụng cho liên kết đó. Nếu muốn giữ nội dung tách khỏi dịch vụ AI, hãy dùng bản tóm tắt mặc định.

## 🧪 Kiểm thử

Dùng cơ sở dữ liệu riêng, chẳng hạn `wellnest_test`, và đặt `TEST_DATABASE_URL` trong môi trường chạy kiểm thử. Xem [cấu hình Vitest](tests/setup.ts). Các kịch bản trình duyệt tạo tài khoản và bản ghi thật trong cơ sở dữ liệu được cấu hình cho máy chủ thử nghiệm.

~~~bash
pnpm check
pnpm test
pnpm build
~~~

<details>
<summary>Kiểm thử trình duyệt với dịch vụ AI giả lập</summary>

Sau khi build, cấu hình riêng máy chủ thử nghiệm với `NODE_ENV=production`, `PORT=3100`, `DATABASE_URL` trỏ tới cơ sở dữ liệu thử, `SESSION_SECRET` riêng, `ANTHROPIC_API_KEY=fake`, `ANTHROPIC_API_URL=http://127.0.0.1:4010` và `AI_DAILY_LIMIT=3`.

1. Tại thư mục gốc, chạy `pnpm start`.
2. Trong cửa sổ thứ hai, chạy các lệnh dưới đây.

~~~bash
cd e2e
npm install
npx playwright install chromium
node fake-anthropic.mjs
~~~

3. Mở cửa sổ thứ ba tại thư mục gốc để thử chế độ khách và tài khoản.

~~~bash
cd e2e
node part1-guest.mjs
node part2-account.mjs
~~~

Kiểm tra thêm việc gộp nhật ký khách, giao diện di động, chế độ tối và thu hồi liên kết trong cửa sổ riêng tư.

</details>

## ☁ Triển khai

- **Node.js** · Chạy `pnpm build` rồi `pnpm start`. Cấu hình cơ sở dữ liệu và khóa phiên riêng cho từng môi trường.
- **Vercel và TiDB** · Chọn thư mục gốc. [vercel.json](vercel.json) gọi `pnpm run build:vercel`. [Tập lệnh đóng gói](scripts/build-vercel.mjs) tạo hàm Node.js 22 cho `/api/*` và phục vụ phần giao diện tĩnh. Đặt `DATABASE_URL` trỏ tới cơ sở dữ liệu `wellnest` và thêm `SESSION_SECRET`. Kiểm tra `/api/health` sau khi triển khai.
- **Docker Compose** · Dùng [.env.docker.example](.env.docker.example) để cấu hình `DB_PASSWORD` và `SESSION_SECRET` trong một thư mục triển khai riêng, sau đó chạy `docker compose up -d --build`. Cấu hình Docker chưa được xác nhận bằng một lần chạy thực tế.
- **Thay đổi lược đồ** · Sau khi sửa [drizzle/schema.ts](drizzle/schema.ts), dùng `pnpm db:generate` và `pnpm db:sql` để cập nhật migration và bản SQL nhập thủ công.

## 🧩 Giới hạn hiện tại

- Nội dung nhật ký và bản chụp chia sẻ được lưu dưới dạng văn bản trong cơ sở dữ liệu. Hãy cân nhắc mã hóa dữ liệu lưu trữ và bản sao lưu trước khi dùng với thông tin cá nhân.
- Xóa dữ liệu trình duyệt có thể làm mất ghi chép của khách. Nên xuất JSON trước khi chuyển máy hoặc chọn **Thay thế tất cả**.
- Nhắc nhở cần tab đang mở. Chưa có thông báo đẩy khi đã đóng trang.
- Chưa có khôi phục mật khẩu qua email, xác minh email hoặc xác thực hai lớp. Bộ đếm giới hạn tần suất hoạt động riêng trên từng tiến trình.
- Một số màu biểu đồ khó phân biệt trên nền sáng. Nên đọc kèm tên, biểu tượng và bảng số liệu.

## 📚 Tự học từ dự án

1. Đọc [dates.ts](shared/dates.ts) và thử tính thời lượng ngủ khi giờ thức dậy thuộc ngày hôm sau.
2. Xem [insights.ts](shared/insights.ts) để tìm hiểu cách đếm chuỗi khi thói quen chỉ lặp vào ngày làm việc.
3. Theo dõi cách [guestStore.ts](client/src/data/guestStore.ts) và [API bản ghi](server/routers/records.ts) xử lý cùng một thao tác.
4. Thử viết kiểm thử cho giờ yên tĩnh qua nửa đêm, chẳng hạn từ 22:30 đến 07:00.

## 👤 Tác giả

**Nguyễn Quang Vinh** · [GitHub](https://github.com/NguyenVinh68)

WellNest lấy cảm hứng từ **WellNote**. Dự án khai báo giấy phép MIT trong [package.json](package.json).

---

<p align="center"><sub>WellNest · Sổ tay theo dõi nhịp sống hằng ngày</sub></p>
