import { redirect } from 'next/navigation'
import { getUser } from '@/lib/auth'
import { login } from '../actions'
import { ActionForm, Submit } from '@/components/AdminUI'
import { Logo } from '@/components/icons'

export const metadata = { title: 'Admin sign in', robots: { index: false } }
export default async function LoginPage() {
  if (await getUser()) redirect('/admin')
  return (
    <main className="grid min-h-screen place-items-center bg-sand px-4">
      <div className="card w-full max-w-sm p-8">
        <Logo />
        <h1 className="mt-6 font-display text-2xl">Sign in to admin</h1>
        <ActionForm action={login} className="mt-6 space-y-4">
          <div><label className="label" htmlFor="email">Email</label><input id="email" name="email" type="email" required autoComplete="username" className="input" /></div>
          <div><label className="label" htmlFor="password">Password</label><input id="password" name="password" type="password" required autoComplete="current-password" className="input" /></div>
          <Submit className="btn btn-primary w-full">Sign in</Submit>
        </ActionForm>
      </div>
    </main>
  )
}
