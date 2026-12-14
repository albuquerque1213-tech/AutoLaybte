import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  type DocumentData,
  type Unsubscribe,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  isMasterAdminEmail,
  MASTER_ADMIN_EMAIL,
  normalizeUserEmail,
  type AllowedUser,
  type UserRole,
} from '../types/auth';

const ALLOWED_USERS_COLLECTION = 'allowed_users';
const VALID_ROLES: UserRole[] = ['ADMIN', 'EDITOR', 'VIEWER'];

export function isValidEmailAddress(email: string): boolean {
  const clean = normalizeUserEmail(email);
  return (
    clean.length >= 5 &&
    clean.length <= 128 &&
    /^[^/\s@]+@[^/\s@]+\.[^/\s@]+$/.test(clean)
  );
}

function sanitizeUserName(name: string, email: string): string {
  const trimmed = String(name || '').trim().slice(0, 100);
  if (trimmed.length >= 1) return trimmed;
  const prefix = normalizeUserEmail(email).split('@')[0] || 'Usuário';
  return prefix.slice(0, 100);
}

export function buildAllowedUserCreatePayload(input: {
  email: string;
  name: string;
  role: UserRole;
  active?: boolean;
}): AllowedUser {
  const email = normalizeUserEmail(input.email);
  if (!isValidEmailAddress(email)) {
    throw new Error('E-mail Google inválido.');
  }

  const isMaster = isMasterAdminEmail(email);
  const role: UserRole = isMaster
    ? 'ADMIN'
    : VALID_ROLES.includes(input.role)
      ? input.role
      : 'VIEWER';

  return {
    email,
    name: sanitizeUserName(input.name, email),
    role,
    active: isMaster ? true : input.active ?? true,
    isMaster,
  };
}

export function buildAllowedUserUpdatePayload(
  email: string,
  updates: Partial<Pick<AllowedUser, 'name' | 'role' | 'active'>>
): Partial<Pick<AllowedUser, 'name' | 'role' | 'active'>> {
  const cleanEmail = normalizeUserEmail(email);
  const isMaster = isMasterAdminEmail(cleanEmail);
  const payload: Partial<Pick<AllowedUser, 'name' | 'role' | 'active'>> = {};

  if (updates.name !== undefined) {
    payload.name = sanitizeUserName(updates.name, cleanEmail);
  }

  if (updates.role !== undefined) {
    if (isMaster && updates.role !== 'ADMIN') {
      throw new Error('O Administrador Master não pode ter seu nível rebaixado.');
    }
    payload.role = isMaster
      ? 'ADMIN'
      : VALID_ROLES.includes(updates.role)
        ? updates.role
        : 'VIEWER';
  }

  if (updates.active !== undefined) {
    if (isMaster && !updates.active) {
      throw new Error('O Administrador Master não pode ser desativado.');
    }
    payload.active = isMaster ? true : Boolean(updates.active);
  }

  return payload;
}

export function docToAllowedUser(docId: string, data: DocumentData): AllowedUser {
  const email = normalizeUserEmail(typeof data.email === 'string' ? data.email : docId);
  const isMaster = isMasterAdminEmail(email) || data.isMaster === true;
  const role: UserRole = isMaster
    ? 'ADMIN'
    : VALID_ROLES.includes(data.role)
      ? data.role
      : 'VIEWER';

  return {
    email,
    name: sanitizeUserName(typeof data.name === 'string' ? data.name : '', email),
    role,
    active: isMaster ? true : Boolean(data.active),
    isMaster,
  };
}

export async function ensureMasterAdminDocument(
  email: string | null | undefined,
  displayName?: string | null
): Promise<void> {
  if (!isMasterAdminEmail(email)) return;
  const ref = doc(db, ALLOWED_USERS_COLLECTION, MASTER_ADMIN_EMAIL);
  const path = `${ALLOWED_USERS_COLLECTION}/${MASTER_ADMIN_EMAIL}`;
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) return;
    const payload = buildAllowedUserCreatePayload({
      email: MASTER_ADMIN_EMAIL,
      name: displayName?.trim() || 'Administrador Master',
      role: 'ADMIN',
      active: true,
    });
    await setDoc(ref, {
      ...payload,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export function subscribeMyAllowedUser(
  email: string,
  onData: (allowedUser: AllowedUser | null) => void,
  onError?: (error: Error) => void
): Unsubscribe {
  const cleanEmail = normalizeUserEmail(email);
  const path = `${ALLOWED_USERS_COLLECTION}/${cleanEmail}`;
  const ref = doc(db, ALLOWED_USERS_COLLECTION, cleanEmail);

  return onSnapshot(
    ref,
    (snap) => {
      if (!snap.exists()) {
        onData(null);
        return;
      }
      onData(docToAllowedUser(snap.id, snap.data()));
    },
    (error) => {
      if (onError) {
        try {
          handleFirestoreError(error, OperationType.GET, path);
        } catch (wrapped) {
          onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      } else {
        handleFirestoreError(error, OperationType.GET, path);
      }
    }
  );
}

export function subscribeAllAllowedUsers(
  onData: (users: AllowedUser[]) => void,
  onError?: (error: Error) => void
): Unsubscribe {
  const q = query(collection(db, ALLOWED_USERS_COLLECTION), limit(100));

  return onSnapshot(
    q,
    (snapshot) => {
      const list = snapshot.docs.map((docSnap) =>
        docToAllowedUser(docSnap.id, docSnap.data())
      );
      list.sort((a, b) => {
        if (a.isMaster !== b.isMaster) return a.isMaster ? -1 : 1;
        return a.name.localeCompare(b.name, 'pt-BR');
      });
      onData(list);
    },
    (error) => {
      if (onError) {
        try {
          handleFirestoreError(error, OperationType.LIST, ALLOWED_USERS_COLLECTION);
        } catch (wrapped) {
          onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      } else {
        handleFirestoreError(error, OperationType.LIST, ALLOWED_USERS_COLLECTION);
      }
    }
  );
}

export async function createAllowedUserInFirestore(input: {
  email: string;
  name: string;
  role: UserRole;
}): Promise<void> {
  const payload = buildAllowedUserCreatePayload({
    ...input,
    active: true,
  });
  const path = `${ALLOWED_USERS_COLLECTION}/${payload.email}`;
  try {
    const existingSnap = await getDoc(doc(db, ALLOWED_USERS_COLLECTION, payload.email));
    if (existingSnap.exists()) {
      throw new Error('Este e-mail Google já está cadastrado na lista de acesso.');
    }
    await setDoc(doc(db, ALLOWED_USERS_COLLECTION, payload.email), {
      ...payload,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    if (
      error instanceof Error &&
      (error.message.includes('já está cadastrado') || error.message.includes('inválido'))
    ) {
      throw error;
    }
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateAllowedUserInFirestore(
  email: string,
  updates: Partial<Pick<AllowedUser, 'name' | 'role' | 'active'>>
): Promise<void> {
  const cleanEmail = normalizeUserEmail(email);
  const payload = buildAllowedUserUpdatePayload(cleanEmail, updates);
  if (Object.keys(payload).length === 0) return;

  const path = `${ALLOWED_USERS_COLLECTION}/${cleanEmail}`;
  try {
    await updateDoc(doc(db, ALLOWED_USERS_COLLECTION, cleanEmail), {
      ...payload,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteAllowedUserFromFirestore(email: string): Promise<void> {
  const cleanEmail = normalizeUserEmail(email);
  if (isMasterAdminEmail(cleanEmail)) {
    throw new Error('O Administrador Master não pode ser removido.');
  }
  const path = `${ALLOWED_USERS_COLLECTION}/${cleanEmail}`;
  try {
    await deleteDoc(doc(db, ALLOWED_USERS_COLLECTION, cleanEmail));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
