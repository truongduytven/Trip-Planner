import { z } from 'zod'
import { tripRoute } from '@/lib/api'
import { loadTrips, Failure } from '@/lib/db'
const op = z.object({ operationId: z.uuid(), itemId: z.uuid(), done: z.boolean() })
export const POST = tripRoute(async ({ c, id, body }) => {
  let changed = false
  for (const x of z.array(op).min(1).max(100).parse(body)) {
    const r = await c.query(
      'INSERT INTO sync_operations(trip_id,operation_id) VALUES ($1,$2) ON CONFLICT DO NOTHING',
      [id, x.operationId],
    )
    if (!r.rowCount) continue
    const updated = await c.query('UPDATE checklist_items SET done=$1 WHERE trip_id=$2 AND id=$3', [
      x.done,
      id,
      x.itemId,
    ])
    if (!updated.rowCount) throw new Failure('Không tìm thấy mục cần đồng bộ.', 409)
    changed = true
  }
  if (changed) await c.query('UPDATE trips SET revision=revision+1,updated_at=now() WHERE id=$1', [id])

  // An offline client may have missed edits in other sections.
  return (await loadTrips(c, id))[0]
})
