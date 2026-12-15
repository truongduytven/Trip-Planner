import { z } from 'zod'
import { mutation, revision } from '@/lib/api'
import { tripSchema } from '@/lib/trip'
export const PATCH = mutation(
  z.strictObject({ revision, budget: tripSchema.shape.budget }),
  async ({ c, id, data }) => {
    await c.query('UPDATE trips SET budget=$2 WHERE id=$1', [id, data.budget])
    return { budget: data.budget }
  },
)
