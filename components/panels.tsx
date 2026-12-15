import { SelectField } from './fields'
import { useState } from 'react'
import { Plus, Trash2, Pencil, Check, Wallet, Users } from 'lucide-react'
import type { PanelProps } from './activity'
import { categories, money, totals, categoryOf, type Plan } from '@/lib/trip'
import { Actions, Modal } from './ui'
export function Progress({ t }: { t: Plan }) {
  const list = t.groups.flatMap((g) => g.items),
    n = list.filter((v) => v.done).length
  return (
    <div className="progress">
      <div className="between">
        <b>Checklist</b>
        <span>
          {n}/{list.length} hoàn thành
        </span>
      </div>
      <progress max={list.length || 1} value={n} />
    </div>
  )
}
export function Checklist({ t, p }: PanelProps) {
  const disabled = p.offline || p.busy
  const [group, setGroup] = useState<string>()
  const close = () => setGroup(undefined)
  return (
    <div className="stack lists">
      <div className="between">
        <h2>Chuẩn bị</h2>
        <button disabled={disabled} className="btn" onClick={() => setGroup('')}>
          <Plus />
          Thêm nhóm
        </button>
      </div>
      <Progress t={t} />
      {t.groups.map((g) => (
        <div key={g.id} className="panel">
          <div className="between">
            <h3>{g.title}</h3>
            <button
              aria-label="Xóa nhóm"
              disabled={disabled}
              className="icon"
              onClick={() => {
                if (confirm('Xóa nhóm và các mục bên trong?'))
                  void p.save({ ...t, groups: t.groups.filter((v) => v !== g) })
              }}
            >
              <Trash2 />
            </button>
          </div>
          {g.items.map((item) => (
            <div className="between checkline" key={item.id}>
              <label className="check">
                <input
                  type="checkbox"
                  disabled={p.busy || p.loading || (p.offline && !p.savedIds.includes(t.id))}
                  checked={item.done}
                  onChange={(e) => p.tick(t, item.id, e.target.checked)}
                />
                <span>{item.title}</span>
              </label>
              <button
                className="icon"
                aria-label="Xóa mục"
                disabled={disabled}
                onClick={() =>
                  p.save({
                    ...t,
                    groups: t.groups.map((v) =>
                      v === g ? { ...v, items: v.items.filter((it) => it !== item) } : v,
                    ),
                  })
                }
              >
                <Trash2 />
              </button>
            </div>
          ))}
          <button disabled={disabled} className="row link mt-3" onClick={() => setGroup(g.id)}>
            <Plus />
            Thêm mục
          </button>
        </div>
      ))}
      {group !== undefined && (
        <Modal title={group ? 'Thêm mục' : 'Thêm nhóm'} close={close}>
          <form
            className="stack"
            onSubmit={async (e) => {
              e.preventDefault()
              const title = String(new FormData(e.currentTarget).get('title')).trim()
              if (!title) return
              const item = { id: crypto.randomUUID(), title }
              const groups = group
                ? t.groups.map((g) =>
                    g.id === group ? { ...g, items: [...g.items, { ...item, done: false }] } : g,
                  )
                : [...t.groups, { ...item, items: [] }]
              if (await p.save({ ...t, groups })) close()
            }}
          >
            <label>
              {group ? 'Tên mục' : 'Tên nhóm'}
              <input name="title" maxLength={200} required />
            </label>
            <Actions label="Thêm" busy={disabled} />
          </form>
        </Modal>
      )}
    </div>
  )
}
export function Budget({ t }: { t: Plan }) {
  const { actual, planned } = totals(t)
  return (
    <div className="budget stack">
      <h3 className="row">
        <Wallet />
        Ngân sách
      </h3>
      <div className="between">
        <span>Tổng ngân sách</span>
        <b>{money(t.budget)}</b>
      </div>
      <div className="between">
        <span>Dự kiến</span>
        <b>{money(planned)}</b>
      </div>
      <div className="between">
        <span>Đã chi</span>
        <b>{money(actual)}</b>
      </div>
      <div className="between balance">
        <span>Còn lại</span>
        <b className={actual > t.budget ? 'red' : ''}>{money(t.budget - actual)}</b>
      </div>
      <span className="row muted">
        <Users />
        {money(actual / t.people)} / người
      </span>
    </div>
  )
}
type Expense = Plan['expenses'][number]
export function Costs({ t, p }: PanelProps) {
  const [line, set] = useState<Expense>()
  const disabled = p.offline || p.busy,
    close = () => set(undefined)
  const activities = t.days.flatMap((d) => d.items)
  return (
    <div className="stack">
      <div className="between">
        <h2>Chi phí</h2>
        <button
          className="btn"
          disabled={disabled}
          onClick={() =>
            set({
              id: crypto.randomUUID(),
              title: '',
              planned: 0,
              actual: 0,
              category: 'Khác',
              activityId: null,
            })
          }
        >
          <Plus />
          Thêm khoản
        </button>
      </div>
      <div className="panel">
        <Budget t={t} />
        <form
          className="row mt-4"
          onSubmit={(e) => {
            e.preventDefault()
            void p.save({ ...t, budget: Number(new FormData(e.currentTarget).get('amount')) })
          }}
        >
          <input
            key={t.budget}
            type="number"
            name="amount"
            min={0}
            max={99999999999}
            aria-label="Ngân sách mới"
            defaultValue={t.budget}
            required
          />
          <button className="btn" disabled={disabled}>
            <Check />
            Lưu ngân sách
          </button>
        </form>
      </div>
      <div className="panel">
        <table>
          <thead>
            <tr>
              <th>Danh mục</th>
              <th>Dự kiến</th>
              <th>Thực tế</th>
            </tr>
          </thead>
          <tbody>
            {totals(t).breakdown.map((r) => (
              <tr key={r.category}>
                <td>{r.category}</td>
                <td>{money(r.planned)}</td>
                <td>{money(r.actual)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <h3>Các khoản đã ghi</h3>
      <p className="muted">
        Dự kiến đã bao gồm chi phí của hoạt động. Liên kết khoản thực chi với hoạt động để tránh cộng hai
        lần.
      </p>
      {t.expenses.length === 0 && <div className="empty">Chưa có khoản chi riêng.</div>}
      {t.expenses.map((e) => (
        <div className="panel between" key={e.id}>
          <div className="min-w-0">
            <b>{e.title}</b>
            <p className="muted">
              {e.category} ·{' '}
              {e.activityId
                ? activities.find((a) => a.id === e.activityId)?.name
                : 'Dự kiến ' + money(e.planned)}
            </p>
            <p>Thực tế {money(e.actual)}</p>
          </div>
          <div className="row">
            <button
              className="icon"
              disabled={disabled}
              aria-label="Sửa khoản chi"
              onClick={() => set(e)}
            >
              <Pencil />
            </button>
            <button
              className="icon"
              disabled={disabled}
              aria-label="Xóa khoản chi"
              onClick={() => {
                if (confirm('Xóa khoản này?'))
                  void p.save({ ...t, expenses: t.expenses.filter((v) => v !== e) })
              }}
            >
              <Trash2 />
            </button>
          </div>
        </div>
      ))}
      {line && (
        <Modal title="Khoản chi" close={close}>
          <form
            className="stack"
            onSubmit={async (e) => {
              e.preventDefault()
              if (
                await p.save({ ...t, expenses: [...t.expenses.filter((v) => v.id !== line.id), line] })
              )
                close()
            }}
          >
            <SelectField
              label="Hoạt động liên kết"
              value={line.activityId ?? 'none'}
              options={[
                { value: 'none', label: 'Khoản riêng' },
                ...activities.map((a) => ({ value: a.id, label: a.name + ' · ' + a.start })),
              ]}
              onChange={(value) => {
                const a = activities.find((v) => v.id === value)
                set(
                  a
                    ? {
                        ...line,
                        title: a.name,
                        category: categoryOf(a.type),
                        planned: 0,
                        activityId: a.id,
                      }
                    : { ...line, activityId: null },
                )
              }}
            />
            <label>
              Tên khoản chi
              <input
                required
                maxLength={200}
                value={line.title}
                onChange={(e) => set({ ...line, title: e.target.value })}
              />
            </label>
            <SelectField
              label="Danh mục"
              value={line.category}
              options={categories}
              onChange={(value) => set({ ...line, category: value as Expense['category'] })}
            />
            {!line.activityId && (
              <label>
                Dự kiến (₫)
                <input
                  type="number"
                  min={0}
                  max={99999999999}
                  value={line.planned || ''}
                  placeholder="0"
                  onChange={(e) => set({ ...line, planned: +e.target.value })}
                />
              </label>
            )}
            <label>
              Thực tế (₫)
              <input
                type="number"
                min={0}
                max={99999999999}
                value={line.actual || ''}
                placeholder="0"
                onChange={(e) => set({ ...line, actual: +e.target.value })}
              />
            </label>
            <Actions busy={disabled} />
          </form>
        </Modal>
      )}
    </div>
  )
}
