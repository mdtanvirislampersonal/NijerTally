import * as admin from 'firebase-admin';
import { CallableRequest, HttpsError } from 'firebase-functions/v2/https';

export type MemberRole = 'owner' | 'admin' | 'manager' | 'accountant' | 'staff' | 'viewer';

export interface AuthContext {
  uid: string;
  email: string;
  role: MemberRole;
  fullName: string;
}

export async function requireAuthenticatedUser(request: CallableRequest<any>): Promise<{ uid: string; email: string }> {
  if (!request.auth || !request.auth.uid) {
    throw new HttpsError('unauthenticated', 'Authentication required.');
  }
  return {
    uid: request.auth.uid,
    email: String(request.auth.token.email || ''),
  };
}

export async function requireBusinessRole(
  db: admin.firestore.Firestore,
  request: CallableRequest<any>,
  businessId: string,
  allowedRoles: MemberRole[]
): Promise<AuthContext> {
  const { uid, email } = await requireAuthenticatedUser(request);
  if (!businessId || typeof businessId !== 'string') {
    throw new HttpsError('invalid-argument', 'businessId is required.');
  }

  const memberSnap = await db.doc(`businesses/${businessId}/members/${uid}`).get();
  if (!memberSnap.exists) {
    throw new HttpsError('permission-denied', 'Not a member of this business.');
  }

  const memberData = memberSnap.data()!;
  if (memberData.memberStatus !== 'active') {
    throw new HttpsError('permission-denied', 'Membership is not active.');
  }

  const role = memberData.role as MemberRole;
  if (!allowedRoles.includes(role)) {
    throw new HttpsError('permission-denied', `Role '${role}' is not permitted for this operation.`);
  }

  return {
    uid,
    email,
    role,
    fullName: String(memberData.fullName || email || uid),
  };
}

export async function writeAuditLogTx(
  tx: admin.firestore.Transaction,
  db: admin.firestore.Firestore,
  businessId: string,
  actor: { uid: string; fullName: string },
  action: string,
  entityType: string,
  entityId: string,
  oldValues?: Record<string, unknown>,
  newValues?: Record<string, unknown>
): Promise<void> {
  const logRef = db.collection(`businesses/${businessId}/auditLogs`).doc();
  tx.set(logRef, {
    logId: logRef.id,
    actorUid: actor.uid,
    actorName: actor.fullName,
    action,
    entityType,
    entityId,
    ...(oldValues ? { oldValues } : {}),
    ...(newValues ? { newValues } : {}),
    timestamp: admin.firestore.FieldValue.serverTimestamp(),
  });
}
