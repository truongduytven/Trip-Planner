import { errorResponse, json, key } from '@/lib/api'
import { Failure, loadTrips, transaction } from '@/lib/db'

export async function GET(_req: Request, ctx: { params: Promise<{ token: string }> }) {
  try {
    const { token } = await ctx.params
    const [t] = await transaction((c) => loadTrips(c, null, key.parse(token)))
    if (!t) throw new Failure('Liên kết không tồn tại hoặc đã bị thu hồi.')
    const { title, destination, start, end, timezone, cover, days } = t
    return json({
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
    })
  } catch (e) {
    return errorResponse(e)
  }
}
