import { z } from 'zod'
import { mutation, revision, requireRow } from '@/lib/api'
import { readSection } from '@/lib/db'

export const DELETE = mutation(z.strictObject({ revision }), async ({ c, id, params }) => {
  requireRow(
    await c.query('DELETE FROM checklist_groups WHERE trip_id=$1 AND id=$2', [
      id,
      z.uuid().parse(params.groupId),
    ]),
  )
  return readSection(c, id, 'groups')
})
