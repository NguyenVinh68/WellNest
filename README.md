<div align="center">

# 📓 WellNest

**Sổ tay chăm sóc bản thân: nhật ký cảm xúc, giấc ngủ và thói quen hằng ngày**

[**▶ Dùng thử ngay**](https://wellnest-gamma-roan.vercel.app) · [Chức năng](#2-chức-năng) · [Chạy trên máy](#1-chạy-thử-trong-5-phút) · [Triển khai](#triển-khai-lên-vercel--tidb-cloud)

![React 19](https://img.shields.io/badge/React-19-61dafb?logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178c6?logo=typescript&logoColor=white)
![tRPC 11](https://img.shields.io/badge/tRPC-11-2596be?logo=trpc&logoColor=white)
![MySQL](https://img.shields.io/badge/MySQL%20%2F%20TiDB-4479a1?logo=mysql&logoColor=white)
![Vercel](https://img.shields.io/badge/Vercel-deployed-000?logo=vercel)
![Tests](https://img.shields.io/badge/tests-53%20passing-2ea44f)
![License](https://img.shields.io/badge/license-MIT-blue)

</div>

<p align="center">
  <img src="docs/today.jpg" width="49%" alt="Trang Hôm nay: check-in cảm xúc, thói quen và giấc ngủ trên nền giấy kẻ ô">
  <img src="docs/insights.jpg" width="49%" alt="Trang Nhìn lại: các nhận xét rút ra từ 30 ngày dữ liệu">
</p>

Ứng dụng web ghi **nhật ký cảm xúc, giấc ngủ và thói quen hằng ngày**. Phần "Nhìn lại" biến dữ liệu thành các nhận xét thận trọng: không chẩn đoán, không khẳng định nhân quả.

- **Không cần tài khoản:** mở ra là dùng, dữ liệu nằm trên thiết bị.
- **Có tài khoản:** đồng bộ giữa các thiết bị và tạo liên kết chia sẻ chỉ-đọc cho bác sĩ hay người thân.
- **Bản demo** chạy chế độ khách: vào **Cài đặt → Thêm dữ liệu mẫu** để có 75 ngày dữ liệu xem thử.

Đây là bản viết lại hoàn toàn từ ý tưởng của **WellNote** (bản zip gốc): giữ ý tưởng, thay toàn bộ phần lõi, sửa các lỗi tìm thấy khi chạy bản gốc, và bổ sung nhiều chức năng.

| | |
|---|---|
| **Giao diện** | React 19 · Vite 7 · Tailwind v4 · wouter. Phong cách "trang vở": nền giấy trắng kẻ ô, lề đỏ, lỗ gáy sổ, chữ viết tay. Có chế độ tối |
| **Chuyển động** | Trang trượt vào, tiêu đề hiện từng chữ, gạch chân vẽ tay, thẻ hiện dần khi cuộn, nút "hút" theo chuột. Tắt hết khi hệ điều hành bật *giảm chuyển động* |
| **Máy chủ** | Express 4 · tRPC 11 · Drizzle ORM · MySQL / MariaDB / TiDB |
| **Dùng chung** | TypeScript + Zod: một nguồn sự thật cho kiểu dữ liệu và luật kiểm tra ở cả client lẫn server |
| **Kiểm thử** | 53 test Vitest (chạy trên MySQL thật) + 87 kiểm tra Playwright/axe trên bản build production |
| **Triển khai** | Vercel (Build Output API, một hàm Node 22) + TiDB Cloud Starter |

---

## 1. Chạy thử trong 5 phút

Cần: Node ≥ 20, pnpm 10, một CSDL MySQL 8 hoặc MariaDB 10.6+.

```bash
pnpm install
cp .env.example .env            # sửa DATABASE_URL và SESSION_SECRET
# tạo CSDL (một lần):
#   CREATE DATABASE wellnest CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
pnpm dev                        # http://localhost:3000 – tự chạy migration khi khởi động
pnpm seed:demo                  # (tùy chọn) tài khoản demo với 75 ngày dữ liệu mẫu
```

Bản production:

```bash
pnpm build && pnpm start
```

Docker (ứng dụng + MariaDB): `cp .env.docker.example .env`, sửa hai giá trị bắt buộc, rồi `docker compose up -d --build`.
> ⚠️ `Dockerfile` và `docker-compose.yml` được viết cẩn thận nhưng **chưa chạy thử** trong môi trường phát triển này (không có Docker daemon). Hãy build thử một lần trước khi tin cậy.

Chỉ có phpMyAdmin (hosting chia sẻ)? Nhập `database/schema.sql` vào CSDL trống. Tệp đã ghi sẵn bảng `__drizzle_migrations` nên bật `AUTO_MIGRATE=true` hay `false` đều an toàn (đã kiểm tra: chạy migrate sau khi nhập tệp này là no-op). Tạo lại tệp sau khi đổi schema: `pnpm db:generate && pnpm db:sql`.

> 💡 MySQL 8.4 dùng xác thực `caching_sha2_password`. Nếu gặp lỗi *"needs RSA public key"*, thêm `?ssl={"rejectUnauthorized":false}` (mã hoá URL: `?ssl=%7B%22rejectUnauthorized%22%3Afalse%7D`) vào cuối `DATABASE_URL` khi chạy trên máy.

### Triển khai lên Vercel + TiDB Cloud

Bản demo chạy theo cách này. Tầng miễn phí của cả hai là đủ dùng.

1. **TiDB Cloud:** tạo cụm *Starter*, rồi chạy `CREATE DATABASE wellnest;` trong SQL Editor. Ở hộp **Connect**, chọn database `wellnest` (đừng để `sys`, vì `sys` chỉ đọc) và chép chuỗi kết nối.
2. **Vercel:** *Add New → Project*, chọn repo này. `vercel.json` đã đặt sẵn lệnh cài và lệnh build, không cần chọn framework.
3. **Environment Variables** (Production + Preview):

   | Biến | Giá trị |
   |---|---|
   | `DATABASE_URL` | `mysql://USER:PASS@gateway01.<vùng>.prod.aws.tidbcloud.com:4000/wellnest?ssl={"rejectUnauthorized":true}` |
   | `SESSION_SECRET` | chuỗi ngẫu nhiên ≥ 32 ký tự: `node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"` |

4. **Deploy.** Lần gọi API đầu tiên sẽ tự chạy migration và tạo bảng. Kiểm tra bằng `https://<tên-miền>/api/health`, kết quả phải là `{"ok":true}`.

Cách hoạt động: `pnpm build:vercel` gọi [`scripts/build-vercel.mjs`](scripts/build-vercel.mjs). Script này đóng gói [`server/vercel.ts`](server/vercel.ts) bằng esbuild thành một hàm Node 22 phục vụ `/api/*`, chép giao diện đã build vào phần tĩnh, và ghi `config.json` chứa các header bảo mật (CSP, HSTS…), cache cho `/assets` và luật chuyển mọi đường dẫn khác về `index.html`. `TRUST_PROXY` mặc định là `true` trên Vercel. Nếu hàm khởi tạo lỗi, nó trả về 503 và ghi nguyên nhân gốc (mã lỗi MySQL) vào *Runtime Logs*.

> Mật khẩu TiDB có ký tự đặc biệt (`@ # / ?`) phải được mã hoá URL, hoặc tạo lại mật khẩu chỉ gồm chữ và số.

### Biến môi trường (`.env.example`)

| Biến | Bắt buộc | Ý nghĩa |
|---|---|---|
| `DATABASE_URL` | ✅ | `mysql://user:pass@host:3306/wellnest` |
| `SESSION_SECRET` | ✅ | Khóa ký phiên, ≥ 32 ký tự: `openssl rand -base64 48` |
| `PORT` | | Mặc định 3000 |
| `ANTHROPIC_API_URL` | | Địa chỉ API thay thế (proxy/giả lập khi kiểm thử); mặc định `https://api.anthropic.com` |
| `AUTO_MIGRATE` | | `true` (mặc định) chạy migration lúc khởi động; có khóa `GET_LOCK` nên nhiều instance khởi động cùng lúc vẫn an toàn |
| `ALLOW_REGISTRATION` | | `false` để chỉ cho người đã có tài khoản (nên dùng khi tự host cá nhân) |
| `TRUST_PROXY` | | `true` khi chạy sau Nginx/Cloudflare/Render… để lấy đúng IP và cookie `Secure` |
| `ANTHROPIC_API_KEY`, `ANTHROPIC_MODEL`, `AI_DAILY_LIMIT` | | Bật nút "Nhờ AI viết lại". Để trống = chỉ dùng bản tóm tắt cục bộ, không gọi dịch vụ ngoài |

---

## 2. Chức năng

**Hôm nay** – check-in cảm xúc một chạm (kèm năng lượng/căng thẳng), bộ đếm thói quen (+/−, có chuỗi ngày), giấc ngủ đêm qua, biểu đồ 7 ngày, bản nhìn lại tuần.

**Nhật ký** – viết/sửa/xóa, **ghi bù cho ngày cũ**, nhãn `#tag`, tìm kiếm không dấu ("yen tinh" ra "yên tĩnh"), lọc theo cảm xúc và nhãn, nhóm theo tháng, phân trang.

**Giấc ngủ** – nhập giờ đi ngủ/thức dậy, tự tính thời lượng (qua nửa đêm đúng; từ chối giờ trùng nhau hoặc > 16 giờ), mục tiêu giờ ngủ, độ đều của giờ đi ngủ, nợ ngủ, biểu đồ 7/30/90 ngày.

**Thói quen** – mục tiêu số lượng (8 cốc, 30 phút…) hoặc tick một lần; **lịch lặp theo thứ** (ví dụ "Thiền" chỉ ngày làm việc – ngày ngoài lịch không phá chuỗi); chuỗi hiện tại/dài nhất; lịch ô 12 tuần; xu hướng theo tuần/tháng; lưu trữ thay vì xóa.

**Nhìn lại** – nhận xét từ dữ liệu (luôn kèm lưu ý "chưa chứng minh nguyên nhân"), phân bố cảm xúc, tâm trạng theo thứ, lịch tâm trạng theo tháng, in/lưu PDF, và (tùy chọn) bản AI viết lại có hạn mức theo ngày.

**Chia sẻ** – tạo liên kết chỉ-đọc cho bác sĩ/người thân: chọn khoảng ngày, chọn loại dữ liệu (nội dung nhật ký **tắt mặc định**), hết hạn 1/7/30 ngày, thu hồi bất cứ lúc nào, xem số lượt mở.

**Cài đặt & dữ liệu** – mục tiêu ngủ, đầu tuần, giao diện, nhắc nhở (uống nước, thói quen còn dở, đi ngủ) + giờ yên tĩnh, **xuất Excel (4 trang tính) và JSON**, nhập JSON (gộp hoặc thay thế), nhập dữ liệu WellNote cũ, dữ liệu mẫu, xóa dữ liệu, đổi mật khẩu, xóa tài khoản.

**Chế độ khách → tài khoản** – khi đăng ký/đăng nhập, WellNest hỏi có chuyển dữ liệu đang có trên thiết bị vào tài khoản không (gộp, bỏ qua mục trùng).

---

## 3. Cấu trúc thư mục và luồng hoạt động

```
shared/     Chạy được ở cả client lẫn server – KHÔNG phụ thuộc React/Express
  dates.ts      toán ngày trên chuỗi YYYY-MM-DD (không dùng Date cục bộ → không lệch múi giờ)
  domain.ts     kiểu dữ liệu + schema Zod (journalInput, sleepInput, habitInput, bundleSchema…)
  insights.ts   chuỗi ngày, thống kê, nhận xét, bản tóm tắt cục bộ  ← toàn bộ "logic nghiệp vụ"
  demo.ts       sinh dữ liệu mẫu xác định (cùng seed → cùng dữ liệu)
server/
  app.ts            tạo Express app (header bảo mật, /api/trpc, phục vụ file tĩnh, Vite khi dev)
  trpc.ts           context (đọc cookie JWT, kiểm tra tokenVersion), errorFormatter
  routers/          auth · records (journal/sleep/habits/settings) · data (import/xuất) · share · ai
  security.ts       scrypt, rate limit, CSP, kiểm tra Origin
  db.ts · migrate.ts · mapping.ts · ai.ts
drizzle/        schema.ts + migrations/ (SQL sinh tự động)
client/src/
  data/         DataProvider (một giao diện, hai nguồn: localStorage cho khách / tRPC cho tài khoản)
  pages/        Today, Journal, Sleep, Habits, Insights, Share, SharedView, Settings, Auth
  components/   ui, editors, charts (SVG tự vẽ, không thư viện biểu đồ)
tests/ · e2e/ · scripts/ · database/schema.sql
```

**Luồng một thao tác** (bấm "+" ở thói quen): `HabitRow` → `useData().setHabitCount` → (khách) ghi `localStorage` / (tài khoản) cập nhật lạc quan trong cache react-query rồi gửi `habits.setCount` qua tRPC → router kiểm tra Zod + quyền sở hữu → Drizzle `INSERT … ON DUPLICATE KEY UPDATE`. Các lần bấm liên tiếp được xếp hàng tuần tự để mạng chậm không làm đảo thứ tự.

### Vì sao chọn như vậy (và đánh đổi)

| Quyết định | Lý do | Đánh đổi |
|---|---|---|
| Ngày là chuỗi `YYYY-MM-DD` (cột `CHAR(10)`), toán ngày bằng UTC trên chuỗi | Hết lỗi "nhật ký nhảy sang ngày khác" do múi giờ. Server **không tự suy ra "hôm nay"**; client gửi lên và server chỉ kiểm tra lệch ≤ 1 ngày | Không dùng được hàm ngày của SQL cho nhóm theo ngày; phải tự viết |
| tRPC + Zod dùng chung | Đổi một schema, cả form lẫn API cùng đổi; sai kiểu bị `tsc` bắt | Gắn chặt TypeScript; muốn mở API công khai cho bên thứ ba thì cần thêm lớp REST/OpenAPI |
| Drizzle + migration SQL | Schema là code, có lịch sử, sinh được `schema.sql` | Migration chỉ tiến, không có "down" tự động |
| scrypt (có sẵn trong Node) | Không thêm phụ thuộc native; chống GPU tốt | Argon2id vẫn là lựa chọn hiện đại hơn nếu chấp nhận phụ thuộc |
| JWT trong cookie httpOnly + `tokenVersion` | Không lộ token cho JS; đổi mật khẩu vô hiệu hoá mọi phiên cũ | Mỗi request tốn một truy vấn kiểm tra user |
| Liên kết chia sẻ: token 32 byte, chỉ lưu SHA-256; xem bằng **POST** | Rò CSDL không lộ liên kết; token không nằm trong URL của request API / log | Không hiển thị lại liên kết đã tạo (mất thì thu hồi và tạo mới) |
| Biểu đồ SVG tự vẽ | Nhẹ, kiểm soát hoàn toàn màu/độ tương phản/bảng thay thế cho trình đọc màn hình | Phải tự lo tooltip, co giãn; không có sẵn tính năng zoom |
| AI là tùy chọn, chạy khi bấm | Mặc định riêng tư; dùng được khi không có khoá API | AI chỉ là "văn phong lại" – nhận xét thật vẫn do `insights.ts` tính |

---

## 4. Bảo mật

- Mật khẩu: scrypt (N=16384), so sánh hằng thời gian; đăng nhập sai và email không tồn tại tốn thời gian như nhau.
- Chống dò mật khẩu: tối đa 8 lần/15 phút theo (IP + email); giới hạn riêng cho đăng ký, tạo liên kết, xem liên kết, AI.
- Phiên: cookie `httpOnly`, `SameSite=Lax`, `Secure` khi chạy production qua HTTPS; hết hạn 30 ngày; đổi mật khẩu đăng xuất mọi thiết bị khác (đã kiểm tra bằng 2 trình duyệt).
- CSRF: `SameSite` + kiểm tra header `Origin` với mọi request ghi.
- Header: CSP `script-src 'self'` (không script inline), `nosniff`, chặn nhúng khung, HSTS khi HTTPS, `no-store` + `noindex` + `no-referrer` cho đường dẫn `/share/<token>`.
- Dữ liệu: mọi truy vấn lọc theo `userId`; xóa tài khoản xóa cascade (kể cả liên kết chia sẻ); lỗi nội bộ không lọt ra client ở production.
- AI: văn bản người dùng bị loại thẻ `<du_lieu>` và prompt hệ thống dặn không làm theo chỉ dẫn nằm trong dữ liệu (giảm – không loại bỏ – nguy cơ prompt injection); prompt **không** chứa email/tên tài khoản.
- Phụ thuộc: `pnpm audit --prod` → **không có lỗ hổng đã biết** (đã nâng Zod lên 4.x vì bản 3.x dính lỗi "high" về cạn bộ nhớ khi kiểm tra dữ liệu quá lớn, và ghim `minimatch ≥ 11.0.8`).

---

## 5. Kiểm thử

```bash
pnpm check        # tsc --noEmit
pnpm test         # 53 test: 20 logic dùng chung + 32 API trên CSDL thật + 1 migration song song
```

Cần một CSDL `wellnest_test` (xem `tests/setup.ts`; đặt `TEST_DATABASE_URL` nếu khác). Các test API đi qua `createContext` thật với một "trình duyệt giả" giữ cookie, nên phủ cả đăng nhập, phân quyền giữa hai người dùng, hết hạn liên kết, hạn mức AI…

**Kiểm thử trình duyệt thật** (`e2e/`, 87 kiểm tra): chạy trên bản **build production** với MariaDB thật và một máy chủ Anthropic giả.

```bash
pnpm build && NODE_ENV=production PORT=3100 DATABASE_URL=… SESSION_SECRET=… \
  ANTHROPIC_API_KEY=fake ANTHROPIC_API_URL=http://127.0.0.1:4010 AI_DAILY_LIMIT=3 node dist/server/index.js &
cd e2e && npm i && npx playwright install chromium
node fake-anthropic.mjs &          # máy chủ AI giả
node part1-guest.mjs               # chế độ khách (18 kiểm tra)
node part2-account.mjs             # tài khoản, chia sẻ, AI, bảo mật, di động, giao diện tối, axe (69 kiểm tra)
```
Hai bộ này **tạo tài khoản thật trong CSDL** (bộ thứ hai xóa tài khoản chính khi xong nhưng để lại một tài khoản phụ) nên hãy dùng một CSDL riêng, đừng trỏ vào dữ liệu thật. axe-core chạy trên cả 7 trang ở giao diện sáng, tối và di động 390px: không còn lỗi mức nghiêm trọng.

### Những lỗi mà `tsc` và unit test KHÔNG bắt được (chỉ lộ khi chạy bản build thật)

Đây là phần đáng đọc nhất nếu bạn muốn hiểu khoảng cách giữa "code chạy được" và "code đạt chuẩn sản xuất":

1. **Migration chạy hai lần song song khi khởi động bản build.** Khối "chạy trực tiếp" (`if (import.meta.url === …)`) trong `migrate.ts` bị esbuild gộp vào `dist/server/index.js`, nên cả khối đó lẫn `main()` cùng chạy → "table already exists" và schema dở dang (DDL của MySQL không rollback được). Vitest chạy từ mã nguồn nên không thấy. Sửa: tách CLI sang `migrate-cli.ts` + thêm `GET_LOCK` + test hồi quy.
2. **CSP production chặn script inline** trong `index.html` (đoạn đặt giao diện sáng/tối) – CSP chỉ bật ở production nên dev không thấy. Sửa: chuyển ra `theme-init.js`.
3. **Mọi hộp thoại nằm lệch góc trên-trái.** Tailwind v4 xóa `margin: auto` mặc định của `<dialog>`.
4. **`button { font: inherit }` (ngoài `@layer`) đè cỡ chữ/độ đậm của mọi class tiện ích trên nút** – ví dụ nhãn "Thêm" ở thanh dưới điện thoại to gấp đôi các nhãn còn lại.
5. **Hộp thoại "chuyển dữ liệu khách vào tài khoản" không bao giờ hiện:** sau khi đăng ký, `ready` tạm về `false` trong lúc tải dữ liệu nên cả trang đăng ký bị gỡ và mất trạng thái.
6. **Liên kết chia sẻ bị trả `Cache-Control: no-cache`** thay vì `no-store` vì bộ phục vụ SPA ghi đè header đã đặt.
7. ARIA sai ở lịch tâm trạng (`role="grid"` không có `row`; nhãn không chứa chữ hiển thị).

---

## 6. So với WellNote gốc

Khi chạy thật bản gốc (Playwright, 16 kiểm tra) có **7 kiểm tra rớt**:

| Lỗi ở bản gốc | Ở WellNest |
|---|---|
| Sửa nhật ký cũ làm **đổi ngày sang hôm nay** (2026-12-03 → 2026-12-07) | Giữ nguyên ngày; có test ở cả khách lẫn tài khoản |
| "Chuỗi duy trì" hiển thị "3 / 3" – là số thói quen hôm nay, không phải chuỗi ngày | Chuỗi thật, tính theo lịch lặp; có test đơn vị |
| Nút **Cài đặt** và nút chuông **Thông báo** bấm không phản hồi | Trang Cài đặt đầy đủ + nhắc nhở thật |
| AI tóm tắt luôn báo "Chưa thể tạo…" ngoài môi trường gốc | Bản tóm tắt cục bộ luôn chạy; AI tùy chọn, có hạn mức và kiểm thử với máy chủ giả |
| Đăng nhập ném lỗi nếu thiếu biến `MANUS_*` (phụ thuộc một nền tảng) | Tự quản lý tài khoản (email + mật khẩu), không phụ thuộc nền tảng nào |
| Lỗi console (500, lỗi tunnel) | Không có lỗi console/CSP/HTTP bất ngờ trong 87 kiểm tra |

Chức năng mới: lịch lặp theo thứ, bộ đếm có chuỗi/xu hướng, tìm kiếm không dấu, ghi bù ngày cũ, giấc ngủ có độ đều + nợ ngủ, lịch tâm trạng, nhận xét kèm lưu ý nhân quả, chia sẻ có hạn/thu hồi, xuất Excel 4 trang, nhập/xuất JSON, nhập dữ liệu WellNote cũ, nhắc nhở, in PDF, chế độ tối, trợ năng (axe sạch).

---

## 7. Giới hạn đã biết – cần đọc trước khi đưa lên mạng công khai

Đây là phân biệt giữa **"chạy được"** và **"đạt chuẩn sản xuất"**:

- **Chưa có quên mật khẩu / xác minh email / 2FA** (cần dịch vụ gửi email). Nếu tự host cá nhân: đặt `ALLOW_REGISTRATION=false` sau khi tạo tài khoản. Nếu mở công khai: thêm luồng email trước.
- **Rate limiter nằm trong bộ nhớ một tiến trình.** Chạy nhiều instance thì hạn mức nhân lên; cần Redis (hoặc giới hạn ở reverse proxy).
- **Nhắc nhở chỉ chạy khi tab đang mở** (trình duyệt không cho trang web tự đánh thức). Muốn nhắc khi đóng tab cần Web Push + service worker + khóa VAPID.
- **Dữ liệu sức khỏe lưu dạng văn bản thường** trong CSDL (bản chụp chia sẻ cũng vậy). Nếu xử lý dữ liệu người dùng thật: mã hóa ở mức đĩa/cột, chính sách lưu trữ, sao lưu có mã hóa, và xem xét luật bảo vệ dữ liệu cá nhân (NĐ 13/2023 ở Việt Nam, GDPR nếu có người dùng EU).
- **AI gửi dữ liệu tổng hợp và vài mục nhật ký gần đây tới nhà cung cấp AI** khi người dùng bấm nút (giao diện có nói rõ). Đừng bật nếu chưa có chính sách quyền riêng tư tương ứng.
- **Chỉ có log ra console**, chưa có log có cấu trúc, theo dõi lỗi (Sentry…), số liệu, cảnh báo.
- **Chưa có CI.** Gợi ý: GitHub Actions chạy `pnpm check && pnpm test` với dịch vụ MariaDB.
- **Docker chưa chạy thử** ở đây. Nhập dữ liệu cũ chỉ hỗ trợ mảng JSON `wellnote-entries-v1` lấy từ localStorage của WellNote.
- **Bảng màu thói quen:** chạy bộ kiểm tra dataviz → nền sáng báo PASS (độ tách màu thường ≥ 20,5; khi giả lập mù màu đỏ-lục ≥ 11,8, nhưng mù xanh-vàng chỉ 5,6 giữa vàng và lục) và 4/8 màu có độ tương phản < 3:1 với nền, nên **không bao giờ dùng màu làm kênh duy nhất** (luôn kèm tên, biểu tượng, tooltip, bảng thay thế). Nền tối: 2 màu (vàng, hồng) hơi sáng hơn dải khuyến nghị; vẫn đạt tương phản ≥ 3:1.
- Gói JS chính ~484 KB (148 KB gzip); các trang nặng đã tách chunk, còn có thể tách thêm tRPC/react-query.

---

## 8. Tự học từ dự án này

**Bài tập (tăng dần độ khó)**
1. *(Dễ)* Thêm tâm trạng "Biết ơn" (cần sửa `MOODS`, màu, test). Tiêu chí: `pnpm check` và `pnpm test` xanh, biểu đồ hiển thị đúng.
2. *(Vừa)* Thêm mục tiêu "tối thiểu N lần/tuần" cho thói quen (thay vì theo thứ). Phải đổi schema → migration → `scheduledOn`/`habitStreaks` → UI → test. Câu hỏi thiết kế: chuỗi tính theo tuần hay theo ngày?
3. *(Vừa)* Viết test E2E cho luồng đổi giờ yên tĩnh qua nửa đêm (22:30 → 07:00).
4. *(Khó)* Thay rate limiter trong bộ nhớ bằng Redis (giữ nguyên giao diện `rateLimit(key, max, windowMs)`).
5. *(Khó)* Thêm quên mật khẩu qua email: token dùng một lần lưu băm, hết hạn 30 phút, vô hiệu hoá bằng `tokenVersion`. Liệt kê ít nhất 3 cách bị lạm dụng và cách chặn.

**Câu hỏi tự kiểm tra**
- Vì sao `index.ts` phải gọi `runMigrations()` trong `GET_LOCK`, và vì sao lỗi migration trùng lặp không "rollback" được?
- Vì sao server không tự tính "hôm nay"? Chuyện gì xảy ra với người dùng ở UTC−8 nếu tính bằng UTC?
- Vì sao `share.view` là mutation (POST) chứ không phải query (GET)?
- Vì sao ghi `button { font: inherit }` ngoài `@layer` lại phá class `text-[11px]`? (gợi ý: thứ tự ưu tiên của cascade layers)
- Test Vitest xanh nhưng bản build lỗi – hai môi trường khác nhau ở điểm nào?

## 9. Gợi ý hướng đi sản phẩm

WellNest là một công cụ cá nhân tốt để đưa vào portfolio: có cả frontend, backend, CSDL, bảo mật, kiểm thử, triển khai. Nếu muốn đi xa hơn thành sản phẩm: (1) xác định một nhóm người dùng hẹp (ví dụ sinh viên ôn thi, người làm ca đêm) thay vì "mọi người"; (2) đo xem người dùng có quay lại sau 7 ngày không trước khi thêm tính năng; (3) tính năng chia sẻ cho chuyên gia (huấn luyện viên, chuyên viên tâm lý) là hướng có thể thu phí, nhưng đòi hỏi pháp lý/quyền riêng tư nghiêm túc hơn nhiều so với một ứng dụng cá nhân.

Giấy phép: MIT.
