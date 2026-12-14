import { LogOut, Plus, Shield } from 'lucide-react';
import { getPermissionsForRole, ROLE_LABELS, type UserRole } from '../types/auth';
import { BrandLogo } from './BrandLogo';

export type ActiveTab = 'controle' | 'estoque' | 'vendas' | 'custos' | 'usuarios';

interface TopNavProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  onNewVehicle: () => void;
  userEmail?: string | null;
  userDisplayName?: string | null;
  userRole?: UserRole | null;
  onSignOut?: () => void;
}

const SHORT_ROLE_LABELS: Record<UserRole, string> = {
  ADMIN: 'Admin',
  EDITOR: 'Editor',
  VIEWER: 'Leitura',
};

export function TopNav({
  activeTab,
  onSelectTab,
  onNewVehicle,
  userEmail,
  userDisplayName,
  userRole = null,
  onSignOut,
}: TopNavProps) {
  const accountLabel = userDisplayName?.trim() || userEmail?.trim() || '';
  const permissions = getPermissionsForRole(userRole);

  const navItems: { id: ActiveTab; label: string; ariaLabel?: string }[] = [
    { id: 'controle', label: 'Controle' },
    { id: 'estoque', label: 'Estoque' },
    { id: 'vendas', label: 'Vendas' },
    ...(permissions.canEdit ? [{ id: 'custos' as const, label: 'Custos' }] : []),
    ...(permissions.canManageUsers
      ? [{ id: 'usuarios' as const, label: 'Usuários', ariaLabel: 'Gerenciamento de Usuários' }]
      : []),
  ];

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-[1160px] flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-2.5 sm:flex-nowrap sm:gap-6 sm:px-6 sm:py-3">
        <button
          type="button"
          onClick={() => onSelectTab('estoque')}
          className="order-1 inline-flex cursor-pointer items-center whitespace-nowrap shrink-0 text-left sm:order-none focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-600"
        >
          <BrandLogo size="sm" />
        </button>

        <nav
          aria-label="Navegação principal"
          className="order-3 flex w-full items-center justify-between gap-2 border-t border-slate-100 pt-2 sm:order-none sm:w-auto sm:justify-center sm:gap-7 sm:border-t-0 sm:pt-0"
        >
          {navItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                aria-label={item.ariaLabel}
                aria-current={active ? 'page' : undefined}
                className={`cursor-pointer whitespace-nowrap shrink-0 border-b-2 py-1 text-xs font-medium transition-colors sm:text-sm focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-600 ${
                  active
                    ? 'border-slate-900 text-slate-900'
                    : 'border-transparent text-slate-500 hover:text-slate-900'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="order-2 flex shrink-0 items-center gap-2 sm:order-none">
          {permissions.canCreate && (
            <button
              type="button"
              onClick={onNewVehicle}
              aria-label="Novo Veículo"
              className="inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-slate-800 sm:px-3.5 sm:py-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="sm:hidden">Novo</span>
              <span className="hidden sm:inline">Novo Veículo</span>
            </button>
          )}

          {userRole && (
            <span
              title={`${accountLabel ? `${accountLabel} · ` : ''}${ROLE_LABELS[userRole]}`}
              className="hidden items-center gap-1 whitespace-nowrap rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-medium text-slate-600 md:inline-flex"
            >
              <Shield className="h-3 w-3 text-slate-400" aria-hidden="true" />
              <span>{SHORT_ROLE_LABELS[userRole]}</span>
            </span>
          )}

          {onSignOut && (
            <button
              type="button"
              onClick={onSignOut}
              title={accountLabel ? `Sair (${accountLabel})` : 'Sair da conta'}
              aria-label={accountLabel ? `Sair da conta ${accountLabel}` : 'Sair da conta'}
              className="inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900 sm:py-2"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Sair</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
