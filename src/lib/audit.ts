import { db } from './db'
export async function audit(userId: string | null, action: string, entity?: string, entityId?: string, meta: object = {}) {
  try { await db.auditLog.create({ data: { userId, action, entity, entityId, meta } }) } catch (e) { console.error('audit failed', e) }
}
