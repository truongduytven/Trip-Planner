import { z } from 'zod'
import { mutation, revision } from '@/lib/api'
import { Failure, readSection } from '@/lib/db'
import { activitySchema, tripSchema } from '@/lib/trip'
const schema = z.strictObject({
  revision,
  day: tripSchema.shape.start,
  changes: z
    .array(activitySchema.pick({ id: true, start: true }).strict())
    .min(1)
    .max(250),
})
export const PATCH = mutation(schema, async ({ c, id, data }) => {
  const result = await c.query(
    `UPDATE activities a SET details=a.details || jsonb_build_object('start',s.start)
   FROM jsonb_to_recordset($3) AS s(id uuid,start text)
   WHERE a.trip_id=$1 AND a.day=$2 AND a.id=s.id AND a.details->>'locked'='false'`,
    [id, data.day, JSON.stringify(data.changes)],
  )
  if (result.rowCount !== data.changes.length)
    throw new Failure('Không thể dời giờ đã khóa hoặc hoạt động ngoài ngày đã chọn.', 400)
  return readSection(c, id, 'days')
})
