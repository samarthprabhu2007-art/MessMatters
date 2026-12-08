import * as Dialog from '@radix-ui/react-dialog'
import { AlertCircle, ArrowRight, Inbox, X } from 'lucide-react'
import { useRef, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
export function Brand() {
  return (
    <span className="brand">
      <img src="/icons/mess.svg" width="40" height="40" alt="" />
      <span>
        Mess Matters<small>RVCE HOSTEL DINING</small>
      </span>
    </span>
  )
}
export function Heading({
  title,
  sub,
  action,
}: {
  title: string
  sub?: string
  action?: ReactNode
}) {
  return (
    <div className="page-heading">
      <div>
        <h1>{title}</h1>
        {sub && <p>{sub}</p>}
      </div>
      {action}
    </div>
  )
}
export function Empty({
  title = 'Nothing to show yet',
  detail,
}: {
  title?: string
  detail?: string
}) {
  return (
    <div className="card state">
      <Inbox size={27} aria-hidden="true" />
      <h3>{title}</h3>
      {detail && <p>{detail}</p>}
    </div>
  )
}
export function Skeleton() {
  return (
    <div className="card state skeleton" role="status" aria-label="Loading">
      <i />
      <i />
      <i />
    </div>
  )
}
export function QueryState({
  loading,
  error,
  retry,
}: {
  loading?: boolean
  error?: Error | null
  retry: () => unknown
}) {
  if (loading) return <Skeleton />
  if (!error) return null
  return (
    <div className="card state" role="alert">
      <AlertCircle size={26} />
      <h3>Couldn’t load this page</h3>
      <p>{navigator.onLine ? error.message : 'Reconnect to load this content.'}</p>
      <button className="button secondary" onClick={() => void retry()}>
        Try again
      </button>
    </div>
  )
}
export function Badge({ children, tone = 'neutral' }: { children: ReactNode; tone?: string }) {
  return <span className={'badge ' + tone}>{children}</span>
}
export function Modal({
  title,
  description,
  open,
  onChange,
  children,
}: {
  title: string
  description: string
  open: boolean
  onChange: (v: boolean) => void
  children: ReactNode
}) {
  const opener = useRef<HTMLElement | null>(null)
  return (
    <Dialog.Root open={open} onOpenChange={onChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="modal-overlay" />
        <Dialog.Content
          className="modal"
          onOpenAutoFocus={() => {
            opener.current =
              document.activeElement instanceof HTMLElement ? document.activeElement : null
          }}
          onCloseAutoFocus={(event) => {
            if (opener.current?.isConnected) {
              event.preventDefault()
              opener.current.focus()
            }
          }}
        >
          <div className="between">
            <Dialog.Title>{title}</Dialog.Title>
            <Dialog.Close className="icon-button" aria-label="Close dialog">
              <X size={19} />
            </Dialog.Close>
          </div>
          <Dialog.Description>{description}</Dialog.Description>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
export function Field({
  label,
  children,
  error,
}: {
  label: string
  children: ReactNode
  error?: string
}) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
      {error && (
        <span className="field-error" role="alert">
          {error}
        </span>
      )}
    </label>
  )
}
export function Submit({
  busy,
  error,
  children,
}: {
  busy: boolean
  error?: Error | null
  children: ReactNode
}) {
  return (
    <>
      {error && (
        <p className="form-error" role="alert">
          {error.message}
        </p>
      )}
      <button type="submit" className="button primary" disabled={busy}>
        {busy ? 'Saving…' : children}
      </button>
    </>
  )
}
export function TextLink({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link className="text-link" to={to}>
      {children}
      <ArrowRight size={15} />
    </Link>
  )
}
export function Diet({ veg }: { veg: boolean }) {
  return (
    <span
      className={'diet ' + (veg ? 'veg' : 'nonveg')}
      title={veg ? 'Vegetarian' : 'Non-vegetarian'}
    >
      <span className="sr-only">{veg ? 'Vegetarian' : 'Non-vegetarian'}</span>
    </span>
  )
}
export const initials = (name: string) =>
  name
    .split(' ')
    .slice(0, 2)
    .map((word) => word[0])
    .join('')
