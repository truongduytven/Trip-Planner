import { NextResponse } from 'next/server'
import { z } from 'zod'
import { route } from '@/lib/api'
import { Failure } from '@/lib/db'
export const GET = route(async ({ c, params }) => {
  const id = z.uuid().parse(params.id)
  const { rows } = await c.query('SELECT cover FROM trips WHERE id=$1', [id])
  const cover: string | undefined = rows[0]?.cover
  const prefix = cover?.match(/^data:(image\/(?:png|jpeg|webp));base64,/)
  if (!cover || !prefix) throw new Failure()
  return new NextResponse(Buffer.from(cover.slice(prefix[0].length), 'base64'), {
    headers: {
      'Cache-Control': 'private, no-store',
      'Content-Type': prefix[1],
      'X-Content-Type-Options': 'nosniff',
    },
  })
})
