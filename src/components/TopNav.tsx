import {
  CarFront,
  LayoutDashboard,
  LogOut,
  Plus,
  Shield,
  TrendingUp,
  Users,
  Wrench,
} from 'lucide-react';
import { getPermissionsForRole, ROLE_LABELS, type UserRole } from '../types/auth';
import { BrandLogo } from './BrandLogo';
import { PWAInstallButton } from './PWAInstallButton';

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

const TAB_ICONS: Record<ActiveTab, typeof LayoutDashboard> = {
  controle: LayoutDashboard,
  estoque: CarFront,
  vendas: TrendingUp,
  custos: Wrench,
  usuarios: Users,
};

const MOBILE_GRID_COLS: Record<number, string> = {
  1: 'grid-cols-1',
  2: 'grid-cols-2',
  3: 'grid-cols-3',
  4: 'grid-cols-4',
  5: 'grid-cols-5',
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

  const mobileGridClass = MOBILE_GRID_COLS[navItems.length] || 'grid-cols-3';

  return (
    <>
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-[1160px] items-center justify-between gap-3 px-4 py-2.5 sm:gap-6 sm:px-6 sm:py-3">
          <button
            type="button"
            onClick={() => onSelectTab('estoque')}
            className="inline-flex cursor-pointer items-center whitespace-nowrap shrink-0 text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-600"
          >
            <BrandLogo size="sm" />
          </button>

          <nav
            aria-label="Navegação principal"
            className="hidden sm:flex sm:items-center sm:justify-center sm:gap-7"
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
                  className={`cursor-pointer whitespace-nowrap shrink-0 border-b-2 py-1 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-600 ${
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

          <div className="flex shrink-0 items-center gap-2">
            <PWAInstallButton variant="header" />

            {permissions.canCreate && (
              <button
                type="button"
                onClick={onNewVehicle}
                aria-label="Novo Veículo"
                className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-slate-800 sm:min-h-0 sm:px-3.5 sm:py-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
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
                className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900 sm:min-h-0 sm:py-2"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Sair</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Mobile Bottom Tab Bar (Thumb Zone) */}
      <nav
        aria-label="Navegação móvel"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md sm:hidden"
      >
        <div className={`grid ${mobileGridClass} items-stretch`}>
          {navItems.map((item) => {
            const active = activeTab === item.id;
            const Icon = TAB_ICONS[item.id];
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                aria-label={item.ariaLabel}
                aria-current={active ? 'page' : undefined}
                className={`relative flex min-h-[54px] cursor-pointer flex-col items-center justify-center gap-0.5 px-1 text-[10px] font-medium tracking-tight transition-colors ${
                  active ? 'text-slate-900' : 'text-slate-500 active:text-slate-900'
                }`}
              >
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute top-0 h-0.5 w-7 rounded-b-full bg-slate-900"
                  />
                )}
                <Icon
                  className={`h-[19px] w-[19px] ${active ? 'stroke-[2.2]' : 'stroke-[1.75]'}`}
                  aria-hidden="true"
                />
                <span className="whitespace-nowrap">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
}
