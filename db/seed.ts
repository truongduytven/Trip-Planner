import { transaction, pool, newGuest, save, hash, token } from '../lib/db'
import { demo, tripSchema } from '../lib/trip'
const secret = token()
transaction(async (c) => {
  const owner = await newGuest(c, token())
  const id = await save(c, owner, tripSchema.parse(demo()))
  await c.query('INSERT INTO seed_claims VALUES ($1,$2)', [hash(secret), id])
})
  .then(() =>
    console.log(
      'Mở một lần để nhận chuyến mẫu: ' +
        (process.env.APP_URL || 'http://localhost:3000') +
        '/#claim/' +
        secret,
    ),
  )
  .catch(() => {
    console.error('Không tạo được dữ liệu mẫu. Kiểm tra kết nối và migration.')
    process.exitCode = 1
  })
  .finally(() => pool.end())
