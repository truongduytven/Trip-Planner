import { z } from 'zod'
import { mutation, revision, checkNewId } from '@/lib/api'
import { readSection, Failure } from '@/lib/db'

export const POST = mutation(
  z.strictObject({ revision, groupId: z.uuid(), title: z.string().trim().min(1).max(200) }),
  async ({ c, id, data }) => {
    await checkNewId(c, id, data.groupId)
    const result = await c.query(
      `INSERT INTO checklist_groups(trip_id,id,title,position)
 SELECT $1,$2,$3,coalesce(max(position),0)+1 FROM checklist_groups WHERE trip_id=$1 HAVING count(*)<100`,
      [id, data.groupId, data.title],
    )
    if (!result.rowCount) throw new Failure('Đã đạt giới hạn 100 nhóm.', 400)
    return readSection(c, id, 'groups')
  },
)
