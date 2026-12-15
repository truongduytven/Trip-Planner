import { Pool, type PoolClient } from 'pg'
import { randomBytes, createHash } from 'node:crypto'
import type { Plan, Trip } from './trip'
const shared = globalThis as typeof globalThis & { tripPool?: Pool }
export const pool = (shared.tripPool ??= new Pool({
  connectionString: process.env.DATABASE_URL,
  max: 5,
  connectionTimeoutMillis: 12000,
  enableChannelBinding: true,
}))
export const token = () => randomBytes(32).toString('hex')
export const hash = (v: string) => createHash('sha256').update(v).digest('hex')
export class Failure extends Error {
  constructor(
    message = 'Không tìm thấy chuyến đi.',
    public status = 404,
  ) {
    super(message)
  }
}
export async function transaction<T>(fn: (c: PoolClient) => Promise<T>) {
  if (!process.env.DATABASE_URL) throw new Error('Thiếu DATABASE_URL')
  const c = await pool.connect()
  try {
    await c.query('BEGIN')
    const data = await fn(c)
    await c.query('COMMIT')
    return data
  } catch (e) {
    await c.query('ROLLBACK')
    throw e
  } finally {
    c.release()
  }
}
export async function lockTrip(c: PoolClient, id: string, revision?: number) {
  const { rows } = await c.query('SELECT revision FROM trips WHERE id=$1 FOR UPDATE', [id])
  if (!rows.length) throw new Failure()
  if (revision !== undefined && revision !== rows[0].revision)
    throw new Failure('Dữ liệu đã thay đổi. Hãy tải lại trang trước khi sửa tiếp.', 409)
}
const daysSql = `(SELECT json_agg(json_build_object('date',d.day,'items',coalesce((
 SELECT json_agg(a.details||jsonb_build_object('id',a.id,'cost',a.cost) ORDER BY position)
 FROM activities a WHERE a.trip_id=t.id AND a.day=d.day),'[]')) ORDER BY d.day) FROM trip_days d WHERE d.trip_id=t.id) days`
const groupsSql = `coalesce((SELECT json_agg(json_build_object('id',g.id,'title',g.title,'items',coalesce((
 SELECT json_agg(json_build_object('id',i.id,'title',i.title,'done',i.done) ORDER BY i.position) FROM checklist_items i WHERE i.trip_id=t.id AND i.group_id=g.id),'[]')) ORDER BY g.position)
 FROM checklist_groups g WHERE g.trip_id=t.id),'[]') AS groups`
const expensesSql = `coalesce((SELECT json_agg(json_build_object('id',e.id,'title',e.title,'category',e.category,'activityId',e.activity_id,'planned',e.planned,'actual',e.actual) ORDER BY e.title,e.id) FROM expenses e WHERE e.trip_id=t.id),'[]') AS expenses`

// Read back only the resource affected by a mutation, inside its transaction holding the trip lock.
export async function readSection(c: PoolClient, id: string, section: 'days' | 'groups' | 'expenses') {
  const sql = { days: daysSql, groups: groupsSql, expenses: expensesSql }[section]
  return (await c.query(`SELECT ${sql} FROM trips t WHERE t.id=$1`, [id])).rows[0]
}

export async function loadTrips(
  c: PoolClient,
  id: string | null = null,
  share: string | null = null,
): Promise<Trip[]> {
  const r = await c.query(
    `SELECT t.id, t.title, t.destination,t.start_date::text AS start, t.end_date::text AS end,t.timezone,t.people,t.cover,t.budget::float8,t.archived,t.revision,s.token,
 ${daysSql}, ${groupsSql}, ${expensesSql}
 FROM trips t LEFT JOIN share_links s ON t.id=s.trip_id
 WHERE t.id=$1 OR ($1::uuid IS NULL AND s.token=$2)`,
    [id, share],
  )
  return r.rows
}
export async function createTrip(c: PoolClient, p: Plan) {
  const params = [
    p.title,
    p.destination,
    p.start,
    p.end,
    p.timezone,
    p.people,
    p.cover,
    p.budget,
    p.archived,
  ]
  const id = (
    await c.query(
      'INSERT INTO trips(title,destination,start_date,end_date,timezone,people,cover,budget,archived) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING id',
      params,
    )
  ).rows[0].id as string
  const days = JSON.stringify(p.days),
    groups = JSON.stringify(p.groups)
  await c.query("INSERT INTO trip_days SELECT $1,(d->>'date')::date FROM jsonb_array_elements($2) d", [
    id,
    days,
  ])
  await c.query(
    `INSERT INTO activities SELECT $1,(d->>'date')::date,(a->>'id')::uuid,n,a-'cost'-'id',(a->>'cost')::bigint
 FROM jsonb_array_elements($2) d, jsonb_array_elements(d->'items') WITH ORDINALITY x(a,n)`,
    [id, days],
  )
  await c.query(
    `INSERT INTO checklist_groups SELECT $1,(g->>'id')::uuid,g->>'title',n FROM jsonb_array_elements($2) WITH ORDINALITY x(g,n)`,
    [id, groups],
  )
  await c.query(
    `INSERT INTO checklist_items SELECT $1,(g->>'id')::uuid,(i->>'id')::uuid,i->>'title',(i->>'done')::boolean,n FROM jsonb_array_elements($2) g, jsonb_array_elements(g->'items') WITH ORDINALITY x(i,n)`,
    [id, groups],
  )
  await c.query(
    `INSERT INTO expenses SELECT $1,id,"activityId",category,title,planned,actual FROM jsonb_to_recordset($2) AS e(id uuid,"activityId" uuid,category text,title text,planned bigint,actual bigint)`,
    [id, JSON.stringify(p.expenses)],
  )
  return id
}
