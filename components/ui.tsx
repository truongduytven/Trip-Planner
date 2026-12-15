import * as Dialog from '@radix-ui/react-dialog'
import { X, Check, LoaderCircle } from 'lucide-react'
import type { ReactNode } from 'react'
export type Close = () => void
export function Modal({
  title,
  children,
  close,
  wide = false,
}: {
  title: string
  children: ReactNode
  close: Close
  wide?: boolean
}) {
  return (
    <Dialog.Root open onOpenChange={(open) => !open && close()}>
      <Dialog.Portal>
        <Dialog.Overlay className="overlay" />
        <Dialog.Content aria-describedby={undefined} className={'modal ' + (wide ? 'wide' : '')}>
          <div className="between modalhead">
            <Dialog.Title>{title}</Dialog.Title>
            <Dialog.Close className="icon" aria-label="Đóng">
              <X />
            </Dialog.Close>
          </div>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
export function Actions({
  busy,
  close,
  label = 'Lưu thay đổi',
}: {
  busy: boolean
  close: Close
  label?: string
}) {
  return (
    <div className="actions">
      <button type="button" onClick={close} className="btn ghost">
        Hủy
      </button>
      <button disabled={busy} className="btn">
        {busy ? <LoaderCircle className="animate-spin" /> : <Check />}
        {label}
      </button>
    </div>
  )
}
export function Cover({ src, alt }: { src: string; alt: string }) {
  return (
    <img
      src={src}
      referrerPolicy="no-referrer"
      alt={alt}
      onError={(e) => {
        if (!e.currentTarget.src.endsWith('/images/hero.webp')) e.currentTarget.src = '/images/hero.webp'
      }}
    />
  )
}
