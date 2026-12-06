import { db } from '@/lib/db'
import { requireUser, permissionsFor } from '@/lib/auth'
import { saveUser, userAction, savePermissions } from '../../actions'
import { ActionForm, Submit } from '@/components/AdminUI'
import { PERMISSIONS } from '@/lib/permissions'

export const metadata = { title: 'Team' }
export default async function Team() {
  const me = await requireUser('team.manage')
  const users = await db.user.findMany({ where: { deletedAt: null }, orderBy: { createdAt: 'asc' } })
  const [admin, staff] = await Promise.all([permissionsFor('ADMIN'), permissionsFor('STAFF')])
  const has = { ADMIN: admin, STAFF: staff }
  return (
    <div className="max-w-4xl space-y-10">
      <h1 className="font-display text-3xl">Team</h1>
      <section><ul className="space-y-2">{users.map(u => (<li key={u.id} className="card flex items-center justify-between gap-3 p-3 text-sm">
        <div><p className="font-semibold">{u.name} <span className="badge">{u.role}</span> {!u.active && <span className="badge">disabled</span>}</p><p className="text-mute">{u.email}</p></div>
        {u.role !== 'OWNER' && u.id !== me.id && <form action={userAction}><input type="hidden" name="id" value={u.id} /><input type="hidden" name="op" value="toggle" /><button className="btn btn-sm">{u.active ? 'Disable' : 'Enable'}</button></form>}</li>))}</ul></section>
      <section><h2 className="font-display text-xl">Add a team member</h2>
        <ActionForm action={saveUser} className="card mt-3 grid gap-3 p-4 sm:grid-cols-2">
          <div><label className="label">Name</label><input name="name" required className="input" /></div><div><label className="label">Email</label><input name="email" type="email" required className="input" /></div>
          <div><label className="label">Role</label><select name="role" className="input"><option value="STAFF">Staff</option><option value="ADMIN">Admin</option></select></div>
          <div><label className="label">Temporary password (10+ chars)</label><input name="password" type="password" minLength={10} required autoComplete="new-password" className="input" /></div>
          <div className="sm:col-span-2"><Submit>Create account</Submit></div></ActionForm></section>
      <section><h2 className="font-display text-xl">Role permissions</h2><p className="mt-1 text-sm text-mute">The owner always has full access.</p>
        <form action={savePermissions} className="card mt-3 overflow-x-auto p-4"><table className="w-full text-left text-sm"><thead><tr><th className="py-1">Permission</th><th>Admin</th><th>Staff</th></tr></thead>
          <tbody>{PERMISSIONS.map(p => <tr key={p} className="border-t border-line"><td className="py-2">{p}</td>{(['ADMIN', 'STAFF'] as const).map(r => <td key={r}><input type="checkbox" name={`${r}:${p}`} defaultChecked={has[r].has(p)} aria-label={`${r} ${p}`} /></td>)}</tr>)}</tbody></table>
          <button className="btn btn-primary mt-4">Save permissions</button></form></section>
    </div>
  )
}
