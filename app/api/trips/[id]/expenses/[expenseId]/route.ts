import { z } from 'zod'
import { mutation, revision, requireRow } from '@/lib/api'
import { readSection } from '@/lib/db'
import { expenseSchema, checkExpense } from '@/lib/expenses'
export const PATCH = mutation(
  z.strictObject({ revision, expense: expenseSchema.omit({ id: true }) }),
  async ({ c, id, data, params }) => {
    const e = data.expense
    await checkExpense(c, id, e)
    requireRow(
      await c.query(
        'UPDATE expenses SET activity_id=$3,category=$4,title=$5,planned=$6,actual=$7 WHERE trip_id=$1 AND id=$2',
        [id, z.uuid().parse(params.expenseId), e.activityId, e.category, e.title, e.planned, e.actual],
      ),
    )
    return readSection(c, id, 'expenses')
  },
)
export const DELETE = mutation(z.strictObject({ revision }), async ({ c, id, params }) => {
  requireRow(
    await c.query('DELETE FROM expenses WHERE trip_id=$1 AND id=$2', [
      id,
      z.uuid().parse(params.expenseId),
    ]),
  )
  return readSection(c, id, 'expenses')
})
