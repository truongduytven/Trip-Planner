import { z } from 'zod'
import { mutation, revision, requireRow } from '@/lib/api'
import { readSection } from '@/lib/db'

export const PATCH = mutation(
  z.strictObject({ revision, done: z.boolean() }),
  async ({ c, id, params, data }) => {
    requireRow(
      await c.query('UPDATE checklist_items SET done=$3 WHERE trip_id=$1 AND id=$2', [
        id,
        z.uuid().parse(params.itemId),
        data.done,
      ]),
    )
    return readSection(c, id, 'groups')
  },
)
export const DELETE = mutation(z.strictObject({ revision }), async ({ c, id, params }) => {
  requireRow(
    await c.query('DELETE FROM checklist_items WHERE trip_id=$1 AND id=$2', [
      id,
      z.uuid().parse(params.itemId),
    ]),
  )
  return readSection(c, id, 'groups')
})
