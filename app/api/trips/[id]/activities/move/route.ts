import { z } from 'zod'
import { mutation, revision, requireRow } from '@/lib/api'
import { readSection } from '@/lib/db'
import { tripSchema } from '@/lib/trip'
import { place } from '@/lib/schedule'
const schema = z.strictObject({
  revision,
  activityId: z.uuid(),
  day: tripSchema.shape.start,
  index: z.int().min(0).max(249),
})
export const PATCH = mutation(schema, async ({ c, id, data }) => {
  requireRow(await c.query('SELECT 1 FROM activities WHERE trip_id=$1 AND id=$2', [id, data.activityId]))
  await place(c, id, data.activityId, data.day, data.index)
  return readSection(c, id, 'days')
})
