import type { PoolClient } from 'pg'
import { Failure, readSection } from './db'
import { requireRow } from './api'
import { dates } from './trip'

// Positions are unique per day. Stage only changed rows above the 1..250 range
// before assigning their final positions so swaps cannot collide.
async function order(c: PoolClient, id: string, day: string, ids: string[]) {
  if (ids.length > 250) throw new Failure('Mỗi ngày tối đa 250 hoạt động.', 400)
  await c.query(
    `UPDATE activities a SET day=$2,position=250+idx
    FROM unnest($3::uuid[]) WITH ORDINALITY AS target(item,idx)
    WHERE a.trip_id=$1 AND a.id=item AND (a.day<>$2 OR a.position<>idx)`,
    [id, day, ids],
  )
  await c.query(
    'UPDATE activities SET position=position-250 WHERE trip_id=$1 AND day=$2 AND position>250',
    [id, day],
  )
}

export async function place(c: PoolClient, id: string, activityId: string, day: string, index: number) {
  requireRow(await c.query('SELECT 1 FROM trip_days WHERE trip_id=$1 AND day=$2', [id, day]))
  const { rows } = await c.query(
    'SELECT id FROM activities WHERE trip_id=$1 AND day=$2 AND id<>$3 ORDER BY position',
    [id, day, activityId],
  )
  if (index > rows.length) throw new Failure('Vị trí hoạt động không hợp lệ.', 400)
  const ids = rows.map((r) => r.id)
  ids.splice(index, 0, activityId)
  await order(c, id, day, ids)
}

// A deleted activity must never cascade into deletion of recorded expenses.
export async function unlink(c: PoolClient, id: string, ids: string[]) {
  if (!ids.length) return {}
  const result = await c.query(
    'UPDATE expenses SET activity_id=NULL WHERE trip_id=$1 AND activity_id=ANY($2::uuid[])',
    [id, ids],
  )
  return result.rowCount ? readSection(c, id, 'expenses') : {}
}

export async function resize(
  c: PoolClient,
  id: string,
  start: string,
  end: string,
  resolve: Record<string, string>,
) {
  const days = dates(start, end)
  if (!days.length || days.at(-1) !== end) throw new Failure('Chọn từ 1 đến 366 ngày liên tiếp.', 400)
  const { rows } = await c.query(
    'SELECT day::text AS day,id FROM activities WHERE trip_id=$1 ORDER BY day,position',
    [id],
  )
  const targets = new Map(days.map((d) => [d, [] as string[]]))
  for (const row of rows) targets.get(row.day)?.push(row.id)
  const deleted: string[] = []
  const changed = new Set<string>()
  for (const row of rows) {
    if (targets.has(row.day)) continue
    const target = resolve[row.id]
    if (target === 'delete') deleted.push(row.id)
    else {
      const ids = targets.get(target)
      if (!ids) throw new Failure('Chọn chuyển hoặc xóa từng hoạt động ngoài khoảng ngày mới.', 400)
      ids.push(row.id)
      changed.add(target)
    }
  }
  await c.query(
    'INSERT INTO trip_days(trip_id,day) SELECT $1,unnest($2::date[]) ON CONFLICT DO NOTHING',
    [id, days],
  )
  for (const day of changed) await order(c, id, day, targets.get(day)!)
  const expenses = await unlink(c, id, deleted)
  await c.query('DELETE FROM trip_days WHERE trip_id=$1 AND day NOT BETWEEN $2 AND $3', [id, start, end])
  return { ...expenses, ...(await readSection(c, id, 'days')) }
}
