import * as Dialog from '@radix-ui/react-dialog'
import { X, Check, LoaderCircle } from 'lucide-react'
import { useRef, type ReactNode } from 'react'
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
  // Let Radix finish the exit animation before removing the parent form.
  const dismissing = useRef(false)
  return (
    <Dialog.Root
      defaultOpen
      onOpenChange={(open) => {
        dismissing.current = !open
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="overlay" />
        <Dialog.Content
          onCloseAutoFocus={() => {
            if (dismissing.current) close()
          }}
          aria-describedby={undefined}
          className={'modal ' + (wide ? 'wide' : '')}
        >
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
export function Actions({ busy, label = 'Lưu thay đổi' }: { busy: boolean; label?: string }) {
  return (
    <div className="actions">
      <Dialog.Close type="button" className="btn ghost">
        Hủy
      </Dialog.Close>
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
