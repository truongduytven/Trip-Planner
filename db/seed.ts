import { transaction, pool, createTrip } from '../lib/db'
import { demo, tripSchema } from '../lib/trip'

transaction((c) => createTrip(c, tripSchema.parse(demo())))
  .then((id) =>
    console.log(
      'Chuyến mẫu đã có trong danh sách chung tại ' +
        (process.env.APP_URL || 'http://localhost:3000') +
        '/#trip/' +
        id,
    ),
  )
  .catch(() => {
    console.error('Không tạo được dữ liệu mẫu. Kiểm tra kết nối và migration.')
    process.exitCode = 1
  })
  .finally(() => pool.end())
