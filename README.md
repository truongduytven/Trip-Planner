# Trip Planner

Ứng dụng lập lịch du lịch bằng tiếng Việt, ưu tiên điện thoại. Dự án dùng Next.js App Router, TypeScript, Tailwind CSS, shadcn/ui, Radix Dialog, Lucide, dnd-kit, Dexie, Zod, date-fns và PostgreSQL qua `pg`. Font và ảnh mặc định được phục vụ từ cùng máy chủ với ứng dụng.

**Danh sách dùng chung, mở hoàn toàn.** Ai truy cập ứng dụng hoặc API đều có thể đọc, tạo, chỉnh sửa và xóa mọi chuyến, bao gồm chuyến cũ, ảnh, ghi chú, checklist và chi phí. Chỉ triển khai theo cách này khi bạn chấp nhận mọi người có toàn quyền với dữ liệu.

## Chạy trên máy

Dùng Node.js 22.23 hoặc bản 22 LTS tương thích, npm và PostgreSQL 17. Cơ sở dữ liệu cần tồn tại trước khi chạy migration. Với Neon, dùng một branch riêng cho từng môi trường.

```sh
npm ci
test -f .env.local || cp .env.example .env.local
```

Điền `DATABASE_URL` trong `.env.local` bằng chuỗi kết nối PostgreSQL. Giữ các tùy chọn TLS của nhà cung cấp. Cấu hình Neon đã thử dùng `sslmode=verify-full` và `channel_binding=require`. Dùng biến môi trường phía server, giữ bí mật chuỗi kết nối. Các lệnh database ưu tiên biến môi trường đã export, sau đó đọc `.env.local`.

```sh
npm run db:migrate
npm run dev
```

Mở [localhost:3000](http://localhost:3000). Để chạy bản tối ưu có service worker, dừng server dev và chạy hai lệnh sau.

```sh
npm run build
npm start
```

Build và migration chạy độc lập. Build không kết nối database, không tự migrate và không thêm dữ liệu mẫu. Nên dùng hai cổng riêng cho dev và production để service worker cũ không ảnh hưởng chế độ dev.

## Bắt đầu sử dụng

- Chọn **Tạo chuyến đi**, hoặc bấm ảnh một điểm đến để điền sẵn tên và bìa. Chọn thời lượng hoặc ngày kết thúc tùy chỉnh. Ngày bắt đầu được tính là ngày thứ nhất. Mặc định dùng múi giờ Asia/Ho_Chi_Minh. Các giờ là giờ địa phương của chuyến.
- **Dùng bản mẫu Đà Lạt** tạo một chuyến trong danh sách chung. Bữa sáng lúc 08:00 kéo dài 45 phút. Sau 25 phút di chuyển, bạn đến Túi Mơ To lúc 09:10, trễ 10 phút so với hẹn 09:00. Mốc này đang khóa. Bấm khóa để mở rồi xem trước **Dời các mục sau**.
- Có thể kéo tay nắm để đổi thứ tự hoặc thả vào tab ngày khác. Trình đơn ba chấm có nút chuyển lên, xuống và chuyển ngày. Chạm tiêu đề để xem đầy đủ. Khi rút ngắn lịch, chọn chuyển hoặc xóa cho từng hoạt động ngoài khoảng mới. Chi thực tế của hoạt động bị xóa được giữ dưới dạng khoản riêng.
- Để chèn hoạt động giữa hai mục, rê chuột lên đường nối rồi bấm **+**. Trên màn hình cảm ứng, nút **+** hiện sẵn. Bạn có thể sửa giờ gợi ý trước khi lưu. Các hoạt động khác giữ nguyên giờ.
- Đổi vị trí hoặc chuyển ngày giữ nguyên giờ bắt đầu và thời lượng của mọi hoạt động, kể cả khi chưa khóa giờ. Thứ tự mới hiện ngay trong lúc lưu. Nếu lưu lỗi, giao diện trở về thứ tự trước đó. Khi có cảnh báo trễ, bạn có thể tự sửa giờ, chọn **Dùng giờ đến** cho một mục chưa khóa hoặc xem trước **Dời các mục sau** rồi áp dụng.
- Giờ đến dựa trên giờ kết thúc khả thi của điểm trước và số phút di chuyển đã nhập. Thứ tự trên màn hình là thứ tự thực hiện. Thời gian di chuyển tới mục đầu ngày được tính nếu hôm trước kéo dài qua nửa đêm. Dời lịch chỉ tác động trong ngày đang xem. Giờ đã khóa vẫn có thể phát sinh cảnh báo. Hãy chuyển ngày nếu giờ bắt đầu mới vượt nửa đêm.
- **Chi phí** cộng tiền hoạt động với khoản dự kiến độc lập. Liên kết khoản thực chi với hoạt động để tránh cộng trùng dự kiến. Tiền VND được lưu bằng số nguyên. Số còn lại và bình quân dựa trên thực chi.
- **Google Maps** giữ link HTTPS gốc. Chỉ đường dùng tọa độ hoặc tên và địa chỉ, kể cả khi link gốc là link rút gọn. Có thể xuất phát từ vị trí hiện tại hoặc từ hoạt động trước. Ứng dụng không gọi API tính đường và không cần khóa Google Maps.
- Bấm biểu tượng máy in để in toàn bộ ngày hoặc lưu PDF. Ghi chú, checklist và chi phí được loại khỏi bản in.

### Tạo mẫu từ dòng lệnh

```sh
npm run db:seed
```

Mỗi lần chạy tạo một chuyến mới trong danh sách chung và in ra đường dẫn mở chuyến. Có thể đặt `APP_URL` theo địa chỉ ứng dụng đang dùng, mặc định là `http://localhost:3000`. Không chạy seed trong quy trình deploy tự động.

## API

Trang chủ gọi `GET /api/trips` để tải thông tin thẻ. Mỗi lần mở chuyến khi có mạng, ứng dụng gọi `GET /api/trips/:id` để tải chi tiết, kể cả với chuyến đã lưu ngoại tuyến. `POST /api/trips` tạo chuyến mới, bao gồm nhân bản và nhập JSON. Bảng dưới đây dùng đường dẫn tương đối với `/api/trips/:id`.

| Phương thức | Đường dẫn | Chức năng |
| --- | --- | --- |
| PATCH, DELETE | `/` | Sửa thông tin chung, xử lý hoạt động ngoài ngày mới hoặc xóa chuyến |
| PATCH | `/archive`, `/budget` | Đổi trạng thái lưu trữ hoặc ngân sách |
| GET | `/cover` | Đọc ảnh tải lên |
| POST | `/activities` | Thêm, chèn hoặc nhân bản hoạt động |
| PATCH, DELETE | `/activities/:activityId` | Sửa giờ, khóa giờ, chỉnh sửa hoặc xóa một hoạt động |
| PATCH | `/activities/move` | Đổi vị trí trong ngày hoặc sang ngày khác, giữ giờ |
| PATCH | `/activities/shift` | Áp dụng các giờ mới đã xem trước |
| POST, DELETE | `/checklist/groups`, `/checklist/groups/:groupId` | Tạo hoặc xóa nhóm |
| POST | `/checklist/items` | Thêm mục checklist |
| PATCH, DELETE | `/checklist/items/:itemId` | Tick hoặc xóa mục |
| POST | `/sync` | Đồng bộ hàng đợi tick với mã thao tác chống trùng |
| POST | `/expenses` | Thêm một khoản chi |
| PATCH, DELETE | `/expenses/:expenseId` | Sửa hoặc xóa khoản chi |
| POST, DELETE | `/share` | Tạo hoặc thu hồi liên kết chỉ xem |

Các yêu cầu ghi dùng `Content-Type: application/json` và `X-Trip-Client: 1`. Khi cập nhật từng phần, gửi `revision` hiện hành của chuyến kèm dữ liệu thuộc thao tác đó. Máy chủ khóa dòng chuyến trong transaction, kiểm tra phiên bản và trả về phần đã thay đổi cùng phiên bản mới. Nếu máy khác vừa sửa, HTTP 409 yêu cầu tải lại dữ liệu. Đồng bộ ngoại tuyến dùng `operationId` thay cho phiên bản và trả về chi tiết mới nhất. API cũ `PUT /api/trips/:id` đã được gỡ.

## Dữ liệu, chia sẻ và ngoại tuyến

- Các thiết bị cùng kết nối một cơ sở dữ liệu dùng chung danh sách. Không cần tài khoản, mã truy cập hay cookie. Mở lại chuyến hoặc tải lại trang để xem thay đổi từ máy khác.
- Migration `002_shared_trips.sql` giữ mọi chuyến cũ. Cột `owner_id` và bảng `guest_sessions` được giữ cho dữ liệu lịch sử. Ứng dụng không dùng chúng để kiểm tra quyền. Chuyến mới có `owner_id` trống.
- **Xuất JSON** để sao lưu lịch trình, ảnh, ghi chú, trạng thái lưu trữ, checklist và chi phí. **Nhập JSON** kiểm tra schema bằng Zod và tạo một chuyến mới có ID riêng trong danh sách chung. Không cần nhập lại khi chuyển thiết bị.
- `GET /api/view/:token` chỉ hiển thị lịch trình, địa điểm và Maps. Thu hồi liên kết sẽ chặn việc mở liên kết đó. Người có địa chỉ trang chính vẫn có thể xem và sửa toàn bộ dữ liệu.
- Trên HTTPS hoặc localhost, mở bản production khi có mạng, chờ tải xong rồi chọn cài ứng dụng hoặc thêm vào màn hình chính từ menu trình duyệt. Service worker lưu giao diện và tài nguyên tĩnh. API cá nhân không đi vào Cache Storage. Link chỉ xem yêu cầu mạng để kiểm tra thu hồi.
- Muốn dùng một chuyến khi mất mạng, chọn **Lưu ngoại tuyến** trên thanh công cụ của chuyến đó. Dexie lưu một bản sao cùng ID trong IndexedDB của thiết bị, bỏ mã chia sẻ. Bản sao được cập nhật khi mở hoặc sửa chuyến lúc có mạng. Bấm **Đã lưu ngoại tuyến** và xác nhận để gỡ bản trên máy sau khi đồng bộ xong. Bản trên PostgreSQL vẫn được giữ. Khi nâng cấp từ phiên bản tự lưu tất cả chuyến, ứng dụng dọn bộ nhớ đệm cũ, giữ hàng đợi checklist. Hãy chọn lại những chuyến cần dùng ngoại tuyến.
- Khi mất mạng, chỉ các chuyến đã chọn mới hiện trên trang chủ. Có thể đọc lịch và tick checklist. Mỗi thao tác có UUID ổn định. Bản ghi thay đổi và hàng đợi được ghi cùng transaction IndexedDB. Mở ứng dụng khi có mạng để gửi lại. Nếu lỗi, thao tác vẫn chờ và ứng dụng thử lại mỗi 20 giây khi đang mở. Cặp khóa `(trip_id, operation_id)` đảm bảo không áp dụng trùng. Khi lỗi kéo dài, kiểm tra mạng và sự tồn tại của mục trước khi thử lại.
- Tạo và sửa lịch, quản lý nhóm, chi phí và chia sẻ cần mạng. Khả năng chỉ đường ngoại tuyến tùy Google Maps. Bìa tải lên được thu nhỏ tối đa 1440 px và lưu dạng dữ liệu ảnh trong PostgreSQL. Ảnh qua URL HTTPS có thể không tải khi ngoại tuyến. Giới hạn mỗi chuyến là 366 ngày, 250 hoạt động/ngày, 3,5 MB cho một yêu cầu ghi và 1,5 triệu ký tự cho bìa.

## Kiểm tra

```sh
npm run lint
npm run typecheck
npm test
npm run build
npx playwright install chromium
```

Kiểm thử trình duyệt tạo dữ liệu. Dùng database test riêng, không chứa chuyến nào. Bộ kiểm thử chỉ dọn các chuyến nó đã tạo. Trong terminal thứ nhất, sau khi build, đặt biến `TEST_DATABASE_URL` trỏ tới PostgreSQL test và chạy các lệnh dưới đây. Bỏ biến migration riêng nếu đã cấu hình trong môi trường khác.

```sh
export DATABASE_URL="${TEST_DATABASE_URL:?Cần đặt TEST_DATABASE_URL}"
export MIGRATION_DATABASE_URL="$DATABASE_URL"
npm run db:migrate
npm run db:migrate
npm start -- -p 3147
```

Trong terminal thứ hai, chạy `npm run test:e2e`. Có thể đặt `TEST_URL` để đổi địa chỉ, mặc định là `http://localhost:3147`. Các kiểm thử gồm viewport 360 px và desktop, tên tiếng Việt dài, nhiều ngày, khóa giờ, kéo qua ngày, lọc chuyến, chi phí, JSON, hai trình duyệt độc lập, link công khai, PDF, ảnh, offline và mất phản hồi sau khi máy chủ đã ghi.

## Migration và deploy Vercel + Neon

1. Tạo database hoặc branch staging và production riêng. Đặt `DATABASE_URL` cho từng môi trường Vercel. Có thể dùng URL có pooler cho app. Runner ưu tiên `MIGRATION_DATABASE_URL` nếu có, phù hợp khi dùng kết nối trực tiếp hoặc tài khoản DDL riêng. Tránh để biến này trỏ nhầm môi trường.
2. Trên CI hoặc máy quản trị, chạy `npm ci`, lint, typecheck, test và `npm run build`. Giữ lệnh build của Vercel là `npm run build`. Chọn runtime Node.js, không xuất site tĩnh.
3. Chạy migration staging riêng với bí mật lấy từ kho biến môi trường.

   ```sh
   DATABASE_URL="${STAGING_DATABASE_URL:?}" MIGRATION_DATABASE_URL="" npm run db:migrate
   DATABASE_URL="${STAGING_DATABASE_URL:?}" MIGRATION_DATABASE_URL="" npm run db:migrate
   ```

   Kiểm tra lần sau in `Skip`. Có thể xem lịch sử trong SQL Editor với câu lệnh bên dưới.

   ```sql
   SELECT name, checksum, applied_at FROM schema_migrations ORDER BY name;
   ```

4. Deploy preview trỏ tới staging. Kiểm tra quyền riêng tư, sao lưu và luồng offline trên HTTPS. Tạo snapshot hoặc điểm khôi phục production trước khi thay đổi schema.
5. Dùng đúng mã nguồn đã kiểm tra. Chạy cùng lệnh với URL production, kiểm tra lịch sử thành công rồi mới phát hành bản production.

   ```sh
   DATABASE_URL="${PRODUCTION_DATABASE_URL:?}" MIGRATION_DATABASE_URL="" npm run db:migrate
   ```

6. Kiểm tra tên miền, HTTPS, dữ liệu dùng chung và service worker trên điện thoại thật. Khi cần quay lại, dùng bản ứng dụng tương thích schema hoặc một migration sửa tiếp. Đánh giá tác động trước khi khôi phục snapshot.

Các file nằm ở `db/migrations/NNN_ten.sql`. Mỗi file được chạy trong một transaction cùng bản ghi lịch sử và khóa `pg_advisory_xact_lock`. Khóa được giữ đến khi commit hoặc rollback. Runner kiểm tra SHA-256 và từ chối file đã áp dụng bị chỉnh sửa. Thêm file mới theo thứ tự tăng dần, không thay đổi file cũ. Với thay đổi lớn, thêm cột hoặc bảng trước, chuyển dữ liệu, triển khai mã tương thích rồi loại bỏ cấu trúc cũ ở phiên bản sau. Không đặt lệnh yêu cầu chạy ngoài transaction trong các file này.

## Vị trí mã nguồn

| Đường dẫn | Vai trò |
| --- | --- |
| `components/ui/`, `components/fields.tsx` | Select của shadcn/ui và bộ chọn múi giờ dùng Popover với Command |
| `app/page.tsx`, `components/` | Trang chủ, biểu mẫu và màn hình chuyến đi |
| `app/api/trips/`, `app/api/view/`, `lib/api.ts` | Các API theo nghiệp vụ, kiểm tra yêu cầu và phiên bản |
| `lib/trip.ts` | Schema, lịch, cảnh báo, Maps, chi phí và mẫu |
| `lib/db.ts`, `lib/schedule.ts`, `lib/expenses.ts`, `db/` | PostgreSQL, migration và seed |
| `lib/client.ts`, `lib/offline.ts`, `public/sw.js` | Trạng thái, IndexedDB, hàng đợi và bộ nhớ đệm |
| `tests/` | Vitest và Playwright |

## Hình ảnh

Ảnh đã được chuyển sang WebP và lưu trong `public/images/`. Nguồn [Unsplash](https://unsplash.com/license) gồm [Tam Cốc](https://unsplash.com/photos/wl_3yExsNsg), [Đà Lạt](https://images.unsplash.com/photo-1626924835964-3025ddc62bd1), [Hội An](https://unsplash.com/photos/BQePUQ526mw), [Ninh Bình](https://unsplash.com/photos/PgSxHidgJHQ) và [Phú Quốc](https://unsplash.com/photos/r6CIzamxaek). Logo và hình minh họa trạng thái rỗng là SVG của dự án. Be Vietnam Pro và Lora được đóng gói cục bộ qua Fontsource.
