import { route, key } from '@/lib/api'
import { Failure, hash } from '@/lib/db'
export const POST = route(async ({ c, body }) => {
  const { rows } = await c.query('DELETE FROM seed_claims WHERE token_hash=$1 RETURNING trip_id', [
    hash(key.parse(body)),
  ])
  if (!rows.length) throw new Failure('Mã nhận chuyến đã dùng hoặc không hợp lệ.')
  return { id: rows[0].trip_id }
})
