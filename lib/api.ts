import { NextRequest, NextResponse } from 'next/server'
import type { PoolClient } from 'pg'
import { z } from 'zod'
import { Failure, lockTrip, transaction } from './db'

const headers = { 'Cache-Control': 'private, no-store' }
export const key = z.string().regex(/^[a-f0-9]{64}$/)
export const revision = z.int().positive()
type Params = Record<string, string>
type Context = { params: Promise<Params> }
type RequestData = { c: PoolClient; body: unknown; params: Params }
type TripRequest = RequestData & { id: string }

export function json(data: unknown) {
  return NextResponse.json(data, { headers })
}
export function errorResponse(e: unknown) {
  if (e instanceof Failure) return NextResponse.json({ error: e.message }, { status: e.status, headers })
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

async function requestBody(req: NextRequest) {
  if (req.method === 'GET') return {}
  if (
    !req.headers.get('content-type')?.startsWith('application/json') ||
    req.headers.get('x-trip-client') !== '1' ||
    req.headers.get('sec-fetch-site') === 'cross-site'
  )
    throw new Failure('Yêu cầu không hợp lệ.', 403)
  const raw = await req.text()
  if (Buffer.byteLength(raw) > 3500000) throw new Failure('Dữ liệu vượt quá 3,5 MB.', 413)
  return raw ? JSON.parse(raw) : {}
}

export function route(handler: (ctx: RequestData) => Promise<unknown>) {
  return async (req: NextRequest, context: Context) => {
    try {
      const params = await context.params
      const body = await requestBody(req)
      const result = await transaction((c) => handler({ c, params, body }))
      return result instanceof NextResponse ? result : json(result)
    } catch (e) {
      return errorResponse(e)
    }
  }
}

export function tripRoute(handler: (ctx: TripRequest) => Promise<unknown>) {
  return route(async (ctx) => {
    const id = z.uuid().parse(ctx.params.id)
    await lockTrip(ctx.c, id)
    return handler({ ...ctx, id })
  })
}

export function mutation<T extends { revision: number }>(
  schema: z.ZodType<T>,
  handler: (ctx: TripRequest & { data: T }) => Promise<object>,
) {
  return route(async (ctx) => {
    const { c, params, body } = ctx
    const id = z.uuid().parse(params.id)
    const data = schema.parse(body)
    await lockTrip(c, id, data.revision)
    const changes = await handler({ ...ctx, id, data })
    const { rows } = await c.query(
      'UPDATE trips SET revision=revision+1,updated_at=now() WHERE id=$1 RETURNING revision',
      [id],
    )
    return { ...changes, revision: rows[0].revision }
  })
}

export function requireRow(result: { rowCount: number | null }) {
  if (!result.rowCount) throw new Failure('Không tìm thấy mục trong chuyến đi.')
}

export async function checkNewId(c: PoolClient, id: string, itemId: string) {
  const { rowCount } = await c.query(
    `SELECT 1 FROM activities WHERE trip_id=$1 AND id=$2
    UNION ALL SELECT 1 FROM checklist_groups WHERE trip_id=$1 AND id=$2
    UNION ALL SELECT 1 FROM checklist_items WHERE trip_id=$1 AND id=$2
    UNION ALL SELECT 1 FROM expenses WHERE trip_id=$1 AND id=$2`,
    [id, itemId],
  )
  if (rowCount) throw new Failure('Mã mục đã tồn tại trong chuyến đi.', 409)
}
