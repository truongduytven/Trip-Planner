import { z } from 'zod'
import { mutation, revision, checkNewId } from '@/lib/api'
import { Failure, readSection } from '@/lib/db'
import { expenseSchema, checkExpense } from '@/lib/expenses'

export const POST = mutation(
  z.strictObject({ revision, expense: expenseSchema }),
  async ({ c, id, data }) => {
    const e = data.expense
    await checkNewId(c, id, e.id)
    await checkExpense(c, id, e)
    const { rows } = await c.query('SELECT count(*)::int AS n FROM expenses WHERE trip_id=$1', [id])
    if (rows[0].n >= 2000) throw new Failure('Đã đạt giới hạn 2.000 khoản chi.', 400)
    await c.query(
      'INSERT INTO expenses(trip_id,id,activity_id,category,title,planned,actual) VALUES($1,$2,$3,$4,$5,$6,$7)',
      [id, e.id, e.activityId, e.category, e.title, e.planned, e.actual],
    )
    return readSection(c, id, 'expenses')
  },
)
