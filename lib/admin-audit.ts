import { adminDb } from './firebase-admin';

export async function writeAuditLog(params: {
  actorId: string;
  actorEmail: string;
  action: string;
  targetType: string;
  targetId: string;
  before?: unknown;
  after?: unknown;
}) {
  try {
    await adminDb().collection('auditLogs').add({
      actorId: params.actorId,
      actorEmail: params.actorEmail,
      action: params.action,
      targetType: params.targetType,
      targetId: params.targetId,
      before: params.before ?? null,
      after: params.after ?? null,
      createdAt: new Date().toISOString(),
    });
  } catch (err) {
    console.error('Audit log error:', err);
  }
}
