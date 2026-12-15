import { z } from 'zod'
import { mutation, revision, checkNewId, requireRow } from '@/lib/api'
import { readSection } from '@/lib/db'
import { activitySchema, tripSchema } from '@/lib/trip'
import { place } from '@/lib/schedule'
const schema = z.strictObject({
  revision,
  day: tripSchema.shape.start,
  index: z.int().min(0).max(249),
  activity: activitySchema.strict(),
})
export const POST = mutation(schema, async ({ c, id, data }) => {
  const { day, index, activity } = data
  const { id: activityId, cost, ...details } = activity
  await checkNewId(c, id, activityId)
  requireRow(
    await c.query(
      `INSERT INTO activities(trip_id,day,id,position,details,cost)
   SELECT trip_id,day,$3,0,$4,$5 FROM trip_days WHERE trip_id=$1 AND day=$2`,
      [id, day, activityId, details, cost],
    ),
  )
  await place(c, id, activityId, day, index)
  return readSection(c, id, 'days')
})
