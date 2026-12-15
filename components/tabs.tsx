import { useLayoutEffect, useRef } from 'react'
import type { LucideIcon } from 'lucide-react'

type Tab = { name: string; icon: LucideIcon; count?: number }

export function Tabs({
  items,
  active,
  choose,
  className = '',
}: {
  items: Tab[]
  active: number
  choose: (index: number) => void
  className?: string
}) {
  const line = useRef<HTMLElement>(null)
  const previous = useRef<HTMLButtonElement | null>(null)
  useLayoutEffect(() => {
    const indicator = line.current
    const button = indicator?.closest('button')
    if (!button || !indicator) return
    const last = previous.current
    previous.current = button
    if (!last || last === button || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const from = last.getBoundingClientRect()
    const to = button.getBoundingClientRect()
    if (!to.width) return
    indicator.animate(
      [
        { transform: `translateX(${from.left - to.left}px) scaleX(${from.width / to.width})` },
        { transform: 'none' },
      ],
      { duration: 245, easing: 'cubic-bezier(.2,.8,.2,1)' },
    )
  }, [active])

  return (
    <div className={'tabs ' + className}>
      {items.map(({ name, icon: Icon, count }, i) => (
        <button
          key={name}
          className={active === i ? 'active' : ''}
          aria-pressed={active === i}
          onClick={() => choose(i)}
        >
          <Icon />
          {name}
          {count !== undefined && <span>{count}</span>}
          {active === i && <i ref={line} className="tab-line" aria-hidden="true" />}
        </button>
      ))}
    </div>
  )
}
