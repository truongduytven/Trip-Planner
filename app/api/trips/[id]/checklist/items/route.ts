import { z } from 'zod'
import { mutation, revision, checkNewId, requireRow } from '@/lib/api'
import { readSection, Failure } from '@/lib/db'

export const POST = mutation(
  z.strictObject({
    revision,
    groupId: z.uuid(),
    itemId: z.uuid(),
    title: z.string().trim().min(1).max(200),
  }),
  async ({ c, id, data }) => {
    await checkNewId(c, id, data.itemId)
    requireRow(
      await c.query('SELECT 1 FROM checklist_groups WHERE trip_id=$1 AND id=$2', [id, data.groupId]),
    )
    const result = await c.query(
      `INSERT INTO checklist_items(trip_id,group_id,id,title,done,position)
 SELECT $1,$2,$3,$4,false,coalesce(max(position),0)+1 FROM checklist_items WHERE trip_id=$1 AND group_id=$2 HAVING count(*)<500`,
      [id, data.groupId, data.itemId, data.title],
    )
    if (!result.rowCount) throw new Failure('Đã đạt giới hạn 500 mục trong một nhóm.', 400)
    return readSection(c, id, 'groups')
  },
)
