'use client'
import { useActionState } from 'react'
import { useFormStatus } from 'react-dom'

export function Submit({ children, className = 'btn btn-primary', name, value }: { children: React.ReactNode; className?: string; name?: string; value?: string }) {
  const { pending } = useFormStatus()
  return <button type="submit" name={name} value={value} disabled={pending} className={className}>{pending ? 'Working…' : children}</button>
}

/** Generic form wired to a server action that may return {error}. */
export function ActionForm({ action, children, className, id }: { action: (s: any, f: FormData) => Promise<any>; children: React.ReactNode; className?: string; id?: string }) {
  const [state, run] = useActionState(action, null)
  return (
    <form action={run} className={className} id={id}>
      {state?.error && <p role="alert" className="mb-4 border border-danger bg-danger/5 p-3 text-sm text-danger">{state.error}{state.duplicateId && <> <a className="underline" href={`/admin/products/${state.duplicateId}`}>Open it</a></>}</p>}
      {state?.ok && <p role="status" className="mb-4 border border-ink bg-lime p-3 text-sm">Saved.</p>}
      {children}
    </form>
  )
}

export function Confirm({ message, children, className = 'btn btn-sm btn-danger' }: { message: string; children: React.ReactNode; className?: string }) {
  return <button type="submit" className={className} onClick={e => { if (!confirm(message)) e.preventDefault() }}>{children}</button>
}
