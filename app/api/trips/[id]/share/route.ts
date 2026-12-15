import { tripRoute } from '@/lib/api'
import { token } from '@/lib/db'
export const POST = tripRoute(async ({ c, id }) => {
  await c.query('INSERT INTO share_links VALUES($1,$2) ON CONFLICT DO NOTHING', [id, token()])
  return (await c.query('SELECT token FROM share_links WHERE trip_id=$1', [id])).rows[0]
})
export const DELETE = tripRoute(async ({ c, id }) => {
  await c.query('DELETE FROM share_links WHERE trip_id=$1', [id])
  return { token: null }
})
