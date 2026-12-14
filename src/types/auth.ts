export type UserRole = 'ADMIN' | 'EDITOR' | 'VIEWER';

export interface AllowedUser {
  email: string;
  name: string;
  role: UserRole;
  active: boolean;
  isMaster: boolean;
}

export const MASTER_ADMIN_EMAIL = 'albuquerque1213@gmail.com';

export const ROLE_LABELS: Record<UserRole, string> = {
  ADMIN: 'Administrador',
  EDITOR: 'Editor / Gestor',
  VIEWER: 'Visualizador',
};

export interface RolePermissions {
  canView: boolean;
  canCreate: boolean;
  canEdit: boolean;
  canDelete: boolean;
  canManageUsers: boolean;
  canSeedOrImport: boolean;
}

export function normalizeUserEmail(email: string | null | undefined): string {
  return String(email || '').trim().toLowerCase();
}

export function isMasterAdminEmail(email: string | null | undefined): boolean {
  return normalizeUserEmail(email) === MASTER_ADMIN_EMAIL;
}

export function getPermissionsForRole(role: UserRole | null): RolePermissions {
  if (role === 'ADMIN') {
    return {
      canView: true,
      canCreate: true,
      canEdit: true,
      canDelete: true,
      canManageUsers: true,
      canSeedOrImport: true,
    };
  }
  if (role === 'EDITOR') {
    return {
      canView: true,
      canCreate: true,
      canEdit: true,
      canDelete: false,
      canManageUsers: false,
      canSeedOrImport: false,
    };
  }
  if (role === 'VIEWER') {
    return {
      canView: true,
      canCreate: false,
      canEdit: false,
      canDelete: false,
      canManageUsers: false,
      canSeedOrImport: false,
    };
  }
  return {
    canView: false,
    canCreate: false,
    canEdit: false,
    canDelete: false,
    canManageUsers: false,
    canSeedOrImport: false,
  };
}
