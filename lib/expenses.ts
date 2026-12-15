import type { PoolClient } from 'pg'
import { tripSchema, type Plan } from './trip'
import { Failure } from './db'

export const expenseSchema = tripSchema.shape.expenses.element.strict()
export async function checkExpense(
  c: PoolClient,
  id: string,
  expense: Omit<Plan['expenses'][number], 'id'>,
) {
  if (!expense.activityId) return
  if (
    expense.planned ||
    !(await c.query('SELECT 1 FROM activities WHERE trip_id=$1 AND id=$2', [id, expense.activityId]))
      .rowCount
  )
    throw new Failure('Hoạt động hoặc chi phí dự kiến không hợp lệ.', 400)
}
