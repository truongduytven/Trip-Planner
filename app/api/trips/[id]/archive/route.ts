import { z } from 'zod'
import { mutation, revision } from '@/lib/api'
import { tripSchema } from '@/lib/trip'
export const PATCH = mutation(
  z.strictObject({ revision, archived: tripSchema.shape.archived }),
  async ({ c, id, data }) => {
    await c.query('UPDATE trips SET archived=$2 WHERE id=$1', [id, data.archived])
    return { archived: data.archived }
  },
)
