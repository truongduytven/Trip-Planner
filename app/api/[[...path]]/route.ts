import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { tripSchema } from '@/lib/trip'
import { Failure, loadTrips, transaction, save, guest, newGuest, owned, token, hash } from '@/lib/db'
const op = z.object({ operationId: z.uuid(), itemId: z.uuid(), done: z.boolean() })
const headers = { 'Cache-Control': 'private, no-store' }
const key = z.string().regex(/^[a-f0-9]{64}$/)
async function handle(req: NextRequest) {
  try {
    const [resource, param, action, extra] = req.nextUrl.pathname.split('/').slice(2)
    const method = req.method
    const cookie = 'tp_guest'
    let secret = req.cookies.get(cookie)?.value
    if (
      method !== 'GET' &&
      (!req.headers.get('content-type')?.startsWith('application/json') ||
        req.headers.get('x-trip-client') !== '1' ||
        req.headers.get('sec-fetch-site') === 'cross-site')
    )
      throw new Failure('Yêu cầu không hợp lệ.', 403)
    if (resource === 'view' && method === 'GET' && !action) {
      const [t] = await transaction((c) => loadTrips(c, null, null, key.parse(param)))
      if (!t) throw new Failure('Liên kết không tồn tại hoặc đã bị thu hồi.')
      const { title, destination, start, end, timezone, cover, days } = t
      return NextResponse.json(
        {
          title,
          destination,
          start,
          end,
          timezone,
          cover,
          days: days.map((d) => ({
            ...d,
            items: d.items.map(
              ({ id, name, type, address, start, duration, travel, maps, coords, locked }) => ({
                id,
                name,
                type,
                address,
                start,
                duration,
                travel,
                maps,
                coords,
                locked,
              }),
            ),
          })),
        },
        { headers },
      )
    }
    if (resource !== 'trips' || extra) throw new Failure()
    let body: unknown = {}
    if (method !== 'GET') {
      const raw = await req.text()
      if (Buffer.byteLength(raw) > 3500000) throw new Failure('Dữ liệu vượt quá 3,5 MB.', 413)
      body = raw ? JSON.parse(raw) : {}
    }
    const result = await transaction(async (c) => {
      let owner: string
      try {
        owner = await guest(c, secret || '')
      } catch (e) {
        const startSession = (!param && method === 'GET') || (param === 'claim' && method === 'POST')
        if (!(e instanceof Failure) || !startSession) throw e
        secret = token()
        owner = await newGuest(c, secret)
      }
      if (!param && method === 'GET') {
        // Keep uploaded photos out of the list payload. Each photo has its own owner check.
        return (
          await c.query(
            `SELECT id, title, destination, start_date::text AS start, end_date::text AS end,
                    timezone, people, archived,
                    CASE WHEN cover LIKE 'data:%' THEN '/api/trips/' || id || '/cover?v=' || revision
                         ELSE cover END AS cover
               FROM trips WHERE owner_id=$1 ORDER BY start_date, updated_at DESC`,
            [owner],
          )
        ).rows
      }
      if (!param && method === 'POST') {
        const id = await save(c, owner, tripSchema.parse(body))
        return (await loadTrips(c, owner, id))[0]
      }
      if (param === 'claim' && method === 'POST') {
        const { rows } = await c.query('DELETE FROM seed_claims WHERE token_hash=$1 RETURNING trip_id', [
          hash(key.parse(body)),
        ])
        if (!rows.length) throw new Failure('Mã nhận chuyến đã dùng hoặc không hợp lệ.')
        await c.query('UPDATE trips SET owner_id=$1 WHERE id=$2', [owner, rows[0].trip_id])
        return (await loadTrips(c, owner, rows[0].trip_id))[0]
      }
      const id = z.uuid().parse(param)
      if (action === 'cover' && method === 'GET') {
        const { rows } = await c.query('SELECT cover FROM trips WHERE owner_id=$1 AND id=$2', [
          owner,
          id,
        ])
        const cover: string | undefined = rows[0]?.cover
        const prefix = cover?.match(/^data:(image\/(?:png|jpeg|webp));base64,/)
        if (!cover || !prefix) throw new Failure()
        return new NextResponse(Buffer.from(cover.slice(prefix[0].length), 'base64'), {
          headers: { ...headers, 'Content-Type': prefix[1], 'X-Content-Type-Options': 'nosniff' },
        })
      }
      if (!action && method === 'PUT') {
        const p = tripSchema.safeParse(body)
        if (!p.success) throw p.error
        await save(c, owner, p.data, id, z.object({ revision: z.int() }).parse(body).revision)
      } else {
        await owned(c, owner, id)
        if (!action && method === 'DELETE') {
          await c.query('DELETE FROM trips WHERE owner_id=$1 AND id=$2', [owner, id])
          return { ok: true }
        } else if (action === 'share' && method === 'POST') {
          await c.query('INSERT INTO share_links VALUES($1,$2) ON CONFLICT DO NOTHING', [id, token()])
        } else if (action === 'share' && method === 'DELETE') {
          await c.query('DELETE FROM share_links WHERE trip_id=$1', [id])
        } else if (action === 'sync' && method === 'POST') {
          let changed = false
          for (const x of z.array(op).min(1).max(100).parse(body)) {
            const r = await c.query(
              'INSERT INTO sync_operations(trip_id,operation_id) VALUES ($1,$2) ON CONFLICT DO NOTHING',
              [id, x.operationId],
            )
            if (!r.rowCount) continue
            const updated = await c.query(
              'UPDATE checklist_items SET done=$1 WHERE trip_id=$2 AND id=$3',
              [x.done, id, x.itemId],
            )
            if (!updated.rowCount) throw new Failure('Không tìm thấy mục cần đồng bộ.', 409)
            changed = true
          }
          if (changed)
            await c.query('UPDATE trips SET revision=revision+1,updated_at=now() WHERE id=$1', [id])
        } else if (action || method !== 'GET') throw new Failure()
      }
      return (await loadTrips(c, owner, id))[0]
    })
    const res = result instanceof NextResponse ? result : NextResponse.json(result, { headers })
    res.cookies.set(cookie, secret!, {
      httpOnly: true,
      secure: req.nextUrl.protocol === 'https:' || req.headers.get('x-forwarded-proto') === 'https',
      sameSite: 'lax',
      maxAge: 31536000,
      path: '/',
    })
    return res
  } catch (e) {
    if (e instanceof Failure)
      return NextResponse.json({ error: e.message }, { status: e.status, headers })
    const invalid = e instanceof z.ZodError || e instanceof SyntaxError
    if (!invalid) console.error('Trip API error', (e as { code?: string }).code)
    return NextResponse.json(
      {
        error: invalid
          ? 'Dữ liệu không đúng định dạng. Kiểm tra lại các trường đã nhập.'
          : 'Chưa kết nối được cơ sở dữ liệu. Hãy thử lại.',
      },
      { status: invalid ? 400 : 503, headers },
    )
  }
}
export { handle as GET, handle as POST, handle as PUT, handle as DELETE }
