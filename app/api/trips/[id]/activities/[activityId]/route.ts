import { z } from 'zod'
import { mutation, revision, requireRow } from '@/lib/api'
import { readSection } from '@/lib/db'
import { activitySchema } from '@/lib/trip'
import { unlink } from '@/lib/schedule'

const changes = activitySchema
  .omit({ id: true })
  .partial()
  .strict()
  .refine((v) => Object.keys(v).length > 0)
export const PATCH = mutation(z.strictObject({ revision, changes }), async ({ c, id, params, data }) => {
  const { cost, ...details } = data.changes
  requireRow(
    await c.query(
      'UPDATE activities SET details=details || $3::jsonb,cost=coalesce($4,cost) WHERE trip_id=$1 AND id=$2',
      [id, z.uuid().parse(params.activityId), details, cost],
    ),
  )
  return readSection(c, id, 'days')
})
export const DELETE = mutation(z.strictObject({ revision }), async ({ c, id, params }) => {
  const activityId = z.uuid().parse(params.activityId)
  const expenses = await unlink(c, id, [activityId])
  requireRow(await c.query('DELETE FROM activities WHERE trip_id=$1 AND id=$2', [id, activityId]))
  return { ...expenses, ...(await readSection(c, id, 'days')) }
})
