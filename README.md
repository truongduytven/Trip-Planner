# Trip Planner

Ứng dụng lập lịch du lịch bằng tiếng Việt, ưu tiên điện thoại. Dự án dùng Next.js App Router, TypeScript, Tailwind CSS, shadcn/ui, Radix Dialog, Lucide, dnd-kit, Dexie, Zod, date-fns và PostgreSQL qua `pg`. Font và ảnh mặc định được phục vụ từ cùng máy chủ với ứng dụng.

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
- **Dùng bản mẫu Đà Lạt** tạo chuyến riêng cho phiên hiện tại. Bữa sáng lúc 08:00 kéo dài 45 phút. Sau 25 phút di chuyển, bạn đến Túi Mơ To lúc 09:10, trễ 10 phút so với hẹn 09:00. Mốc này đang khóa. Bấm khóa để mở rồi xem trước **Dời các mục sau**.
- Có thể kéo tay nắm để đổi thứ tự hoặc thả vào tab ngày khác. Trình đơn ba chấm có nút chuyển lên, xuống và chuyển ngày. Chạm tiêu đề để xem đầy đủ. Khi rút ngắn lịch, chọn chuyển hoặc xóa cho từng hoạt động ngoài khoảng mới. Chi thực tế của hoạt động bị xóa được giữ dưới dạng khoản riêng.
- Để chèn hoạt động giữa hai mục, rê chuột lên đường nối rồi bấm **+**. Trên màn hình cảm ứng, nút **+** hiện sẵn. Bạn có thể sửa giờ gợi ý trước khi lưu. Các hoạt động khác giữ nguyên giờ.
- Đổi vị trí hoặc chuyển ngày giữ nguyên giờ bắt đầu và thời lượng của mọi hoạt động, kể cả khi chưa khóa giờ. Thứ tự mới hiện ngay trong lúc lưu. Nếu lưu lỗi, giao diện trở về thứ tự trước đó. Khi có cảnh báo trễ, bạn có thể tự sửa giờ, chọn **Dùng giờ đến** cho một mục chưa khóa hoặc xem trước **Dời các mục sau** rồi áp dụng.
- Giờ đến dựa trên giờ kết thúc khả thi của điểm trước và số phút di chuyển đã nhập. Thứ tự trên màn hình là thứ tự thực hiện. Thời gian di chuyển tới mục đầu ngày được tính nếu hôm trước kéo dài qua nửa đêm. Dời lịch chỉ tác động trong ngày đang xem. Giờ đã khóa vẫn có thể phát sinh cảnh báo. Hãy chuyển ngày nếu giờ bắt đầu mới vượt nửa đêm.
- **Chi phí** cộng tiền hoạt động với khoản dự kiến độc lập. Liên kết khoản thực chi với hoạt động để tránh cộng trùng dự kiến. Tiền VND được lưu bằng số nguyên. Số còn lại và bình quân dựa trên thực chi.
- **Google Maps** giữ link HTTPS gốc. Chỉ đường dùng tọa độ hoặc tên và địa chỉ, kể cả khi link gốc là link rút gọn. Có thể xuất phát từ vị trí hiện tại hoặc từ hoạt động trước. Ứng dụng không gọi API tính đường và không cần khóa Google Maps.
- Bấm biểu tượng máy in để in toàn bộ ngày hoặc lưu PDF. Ghi chú riêng, checklist và chi phí được loại khỏi bản in.

### Tạo mẫu từ dòng lệnh

```sh
npm run db:seed
```

Mỗi lần chạy tạo một chuyến mẫu mới. Mở URL dùng một lần mà lệnh in ra để chuyển quyền cho phiên khách của trình duyệt. Giữ riêng URL nhận chuyến. Có thể đặt `APP_URL` theo địa chỉ ứng dụng đang dùng, mặc định là `http://localhost:3000`. Không chạy seed trong quy trình deploy tự động.

## Dữ liệu, chia sẻ và ngoại tuyến

- Trình duyệt giữ cookie HttpOnly `tp_guest`, SameSite=Lax, có Secure trên HTTPS. Thời hạn được gia hạn 365 ngày khi sử dụng API riêng. PostgreSQL chỉ lưu hash của mã phiên. Kiểm tra chủ sở hữu ở máy chủ cho cả đọc, ghi, chia sẻ và đồng bộ. Sửa từ bản cũ trả HTTP 409 để tránh ghi đè.
- Khi đổi thiết bị hoặc chuyển từ localhost sang tên miền thật, **Xuất JSON** từng chuyến rồi **Nhập JSON** ở nơi mới. Bản sao gồm lịch, ghi chú, bìa, trạng thái lưu trữ, checklist và chi phí. Schema phiên bản 1 được kiểm tra bằng Zod. Bản nhập có ID chuyến mới và không mang theo cookie hay link chia sẻ. Bảo quản file như dữ liệu cá nhân.
- Xóa cookie có thể làm mất quyền chỉnh sửa. Không có đăng nhập Google hay chức năng khôi phục phiên. Dữ liệu trong IndexedDB vẫn có thể được đọc từ cùng hồ sơ trình duyệt. Tránh dùng chung hồ sơ trên máy công cộng.
- Liên kết chỉ xem dùng mã ngẫu nhiên riêng. API công khai chỉ trả về thông tin chuyến, bìa và lịch trình, gồm địa chỉ, tọa độ và Maps. Thu hồi chặn lần truy cập tiếp theo, không thể xóa thông tin người khác đã xem hoặc lưu.
- Có mạng, trang chủ lấy thông tin thẻ từ PostgreSQL qua `GET /api/trips`. Mỗi lần mở chuyến, kể cả chuyến đã lưu ngoại tuyến, ứng dụng gọi `GET /api/trips/:id`. Ảnh bìa tải lên dùng `GET /api/trips/:id/cover` có kiểm tra chủ sở hữu. Các chuyến thông thường chỉ tồn tại trong bộ nhớ trang khi sử dụng. Tick checklist gửi thẳng lên máy chủ.
- Trên HTTPS hoặc localhost, mở bản production khi có mạng, chờ tải xong rồi chọn cài ứng dụng hoặc thêm vào màn hình chính từ menu trình duyệt. Service worker lưu giao diện và tài nguyên tĩnh. API cá nhân không đi vào Cache Storage. Link chỉ xem yêu cầu mạng để kiểm tra thu hồi.
- Muốn dùng một chuyến khi mất mạng, chọn **Lưu ngoại tuyến** trên thanh công cụ của chuyến đó. Dexie lưu một bản sao cùng ID trong IndexedDB của thiết bị, bỏ mã chia sẻ. Bản sao được cập nhật khi mở hoặc sửa chuyến lúc có mạng. Bấm **Đã lưu ngoại tuyến** và xác nhận để gỡ bản trên máy sau khi đồng bộ xong. Bản trên PostgreSQL vẫn được giữ. Khi nâng cấp từ phiên bản tự lưu tất cả chuyến, ứng dụng dọn bộ nhớ đệm cũ, giữ hàng đợi checklist. Hãy chọn lại những chuyến cần dùng ngoại tuyến.
- Khi mất mạng, chỉ các chuyến đã chọn mới hiện trên trang chủ. Có thể đọc lịch và tick checklist. Mỗi thao tác có UUID ổn định. Bản ghi thay đổi và hàng đợi được ghi cùng transaction IndexedDB. Mở ứng dụng khi có mạng để gửi lại. Nếu lỗi, thao tác vẫn chờ và ứng dụng thử lại mỗi 20 giây khi đang mở. Cặp khóa `(trip_id, operation_id)` đảm bảo không áp dụng trùng. Khi lỗi kéo dài, kiểm tra mạng, phiên và sự tồn tại của mục trước khi thử lại.
- Tạo và sửa lịch, quản lý nhóm, chi phí và chia sẻ cần mạng. Khả năng chỉ đường ngoại tuyến tùy Google Maps. Bìa tải lên được thu nhỏ tối đa 1440 px và lưu dạng dữ liệu ảnh trong PostgreSQL. Ảnh qua URL HTTPS có thể không tải khi ngoại tuyến. Giới hạn mỗi chuyến là 366 ngày, 250 hoạt động/ngày, 3,5 MB cho một yêu cầu ghi và 1,5 triệu ký tự cho bìa.

## Kiểm tra

```sh
npm run lint
npm run typecheck
npm test
npm run build
npx playwright install chromium
```

Kiểm thử trình duyệt tạo dữ liệu. Hãy dùng database test riêng. Trong terminal thứ nhất, sau khi build, đặt biến `TEST_DATABASE_URL` trỏ tới PostgreSQL test và chạy các lệnh dưới đây. Bỏ biến migration riêng nếu đã cấu hình trong môi trường khác.

```sh
export DATABASE_URL="${TEST_DATABASE_URL:?Cần đặt TEST_DATABASE_URL}"
export MIGRATION_DATABASE_URL="$DATABASE_URL"
npm run db:migrate
npm run db:migrate
npm start -- -p 3147
```

Trong terminal thứ hai, chạy `npm run test:e2e`. Có thể đặt `TEST_URL` để đổi địa chỉ, mặc định là `http://localhost:3147`. Các kiểm thử gồm viewport 360 px và desktop, tên tiếng Việt dài, nhiều ngày, khóa giờ, kéo qua ngày, lọc chuyến, chi phí, JSON, cookie khác phiên, link công khai, PDF, ảnh, offline và mất phản hồi sau khi máy chủ đã ghi.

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

6. Kiểm tra tên miền, HTTPS, cookie và service worker trên điện thoại thật. Khi cần quay lại, dùng bản ứng dụng tương thích schema hoặc một migration sửa tiếp. Đánh giá tác động trước khi khôi phục snapshot.

Các file nằm ở `db/migrations/NNN_ten.sql`. Mỗi file được chạy trong một transaction cùng bản ghi lịch sử và khóa `pg_advisory_xact_lock`. Khóa được giữ đến khi commit hoặc rollback. Runner kiểm tra SHA-256 và từ chối file đã áp dụng bị chỉnh sửa. Thêm file mới theo thứ tự tăng dần, không thay đổi file cũ. Với thay đổi lớn, thêm cột hoặc bảng trước, chuyển dữ liệu, triển khai mã tương thích rồi loại bỏ cấu trúc cũ ở phiên bản sau. Không đặt lệnh yêu cầu chạy ngoài transaction trong các file này.

## Vị trí mã nguồn

| Đường dẫn | Vai trò |
| --- | --- |
| `components/ui/`, `components/fields.tsx` | Select của shadcn/ui và bộ chọn múi giờ dùng Popover với Command |
| `app/page.tsx`, `components/` | Trang chủ, biểu mẫu và màn hình chuyến đi |
| `app/api/[[...path]]/route.ts` | Phiên khách, quyền, lưu, chia sẻ và đồng bộ |
| `lib/trip.ts` | Schema, lịch, cảnh báo, Maps, chi phí và mẫu |
| `lib/db.ts`, `db/` | PostgreSQL, migration và seed |
| `lib/client.ts`, `lib/offline.ts`, `public/sw.js` | Trạng thái, IndexedDB, hàng đợi và bộ nhớ đệm |
| `tests/` | Vitest và Playwright |

## Hình ảnh

Ảnh đã được chuyển sang WebP và lưu trong `public/images/`. Nguồn [Unsplash](https://unsplash.com/license) gồm [Tam Cốc](https://unsplash.com/photos/wl_3yExsNsg), [Đà Lạt](https://images.unsplash.com/photo-1626924835964-3025ddc62bd1), [Hội An](https://unsplash.com/photos/BQePUQ526mw), [Ninh Bình](https://unsplash.com/photos/PgSxHidgJHQ) và [Phú Quốc](https://unsplash.com/photos/r6CIzamxaek). Logo và hình minh họa trạng thái rỗng là SVG của dự án. Be Vietnam Pro và Lora được đóng gói cục bộ qua Fontsource.
