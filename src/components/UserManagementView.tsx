import { useState } from 'react';
import { Download, Loader2, Lock, Plus, ShieldCheck, Trash2, UserCheck, UserX } from 'lucide-react';
import { ROLE_LABELS, type AllowedUser, type UserRole } from '../types/auth';
import { isValidEmailAddress } from '../utils/firestoreUsers';

interface UserManagementViewProps {
  users: AllowedUser[];
  loading?: boolean;
  currentUserEmail: string;
  onAddUser: (input: { email: string; name: string; role: UserRole }) => Promise<void>;
  onUpdateUser: (
    email: string,
    updates: Partial<Pick<AllowedUser, 'name' | 'role' | 'active'>>
  ) => Promise<void>;
  onDeleteUser: (email: string) => Promise<void>;
  onExportBackup?: () => void;
}

const ROLE_BADGE_STYLES: Record<UserRole, string> = {
  ADMIN: 'border-slate-900 bg-slate-900 text-white',
  EDITOR: 'border-blue-200 bg-blue-50 text-blue-800',
  VIEWER: 'border-slate-200 bg-slate-100 text-slate-700',
};

export function UserManagementView({
  users,
  loading = false,
  currentUserEmail,
  onAddUser,
  onUpdateUser,
  onDeleteUser,
  onExportBackup,
}: UserManagementViewProps) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<UserRole>('EDITOR');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [busyEmail, setBusyEmail] = useState<string | null>(null);
  const [confirmDeleteEmail, setConfirmDeleteEmail] = useState<string | null>(null);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setFormError(null);

    const cleanName = name.trim();
    const cleanEmail = email.trim().toLowerCase();

    if (!cleanName) {
      setFormError('Informe o nome de identificação do usuário.');
      return;
    }

    if (!isValidEmailAddress(cleanEmail)) {
      setFormError('Informe um e-mail Google válido (ex: usuario@gmail.com).');
      return;
    }

    if (users.some((u) => u.email.toLowerCase() === cleanEmail)) {
      setFormError('Este e-mail já está cadastrado na lista de acesso.');
      return;
    }

    setSubmitting(true);
    try {
      await onAddUser({ name: cleanName, email: cleanEmail, role });
      setName('');
      setEmail('');
      setRole('EDITOR');
    } catch (error) {
      setFormError(
        error instanceof Error ? error.message : 'Não foi possível cadastrar o usuário.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleRoleChange = async (user: AllowedUser, nextRole: UserRole) => {
    if (user.isMaster || user.role === nextRole) return;
    setBusyEmail(user.email);
    try {
      await onUpdateUser(user.email, { role: nextRole });
    } finally {
      setBusyEmail(null);
    }
  };

  const handleToggleActive = async (user: AllowedUser) => {
    if (user.isMaster) return;
    setBusyEmail(user.email);
    try {
      await onUpdateUser(user.email, { active: !user.active });
    } finally {
      setBusyEmail(null);
    }
  };

  const handleConfirmDelete = async (userEmail: string) => {
    setBusyEmail(userEmail);
    try {
      await onDeleteUser(userEmail);
      setConfirmDeleteEmail(null);
    } finally {
      setBusyEmail(null);
    }
  };

  const activeCount = users.filter((u) => u.active).length;

  return (
    <div className="space-y-6 pb-10">
      {/* Minimal Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
        <div>
          <h1 className="font-display text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            Gerenciamento de Usuários
          </h1>
          <p className="mt-0.5 text-xs text-slate-500">
            Lista de contas Google autorizadas e controle de permissões por nível
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <span className="font-mono text-xs font-medium text-slate-500 tabular-nums">
            {activeCount} {activeCount === 1 ? 'ativo' : 'ativos'} · {users.length} total
          </span>
          {onExportBackup && (
            <button
              type="button"
              onClick={onExportBackup}
              title="Baixar planilha completa (.xlsx) de backup"
              className="inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 hover:text-slate-900"
            >
              <Download className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
              <span>Exportar Dados</span>
            </button>
          )}
        </div>
      </div>

      {/* Role Summary Strip */}
      <section
        aria-label="Níveis de acesso disponíveis"
        className="grid grid-cols-1 divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white md:grid-cols-3 md:divide-x md:divide-y-0"
      >
        <div className="px-5 py-4">
          <span className="inline-flex items-center rounded border border-slate-900 bg-slate-900 px-2 py-0.5 text-[11px] font-semibold text-white">
            ADMIN · {ROLE_LABELS.ADMIN}
          </span>
          <p className="mt-2 text-xs text-slate-500">
            Acesso total ao sistema, exclusão de veículos e gerenciamento de usuários.
          </p>
        </div>
        <div className="px-5 py-4">
          <span className="inline-flex items-center rounded border border-blue-200 bg-blue-50 px-2 py-0.5 text-[11px] font-semibold text-blue-800">
            EDITOR · {ROLE_LABELS.EDITOR}
          </span>
          <p className="mt-2 text-xs text-slate-500">
            Cria, visualiza e edita estoque, custos e vendas. Sem exclusão ou gestão de usuários.
          </p>
        </div>
        <div className="px-5 py-4">
          <span className="inline-flex items-center rounded border border-slate-200 bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
            VIEWER · {ROLE_LABELS.VIEWER}
          </span>
          <p className="mt-2 text-xs text-slate-500">
            Acesso somente leitura aos painéis, estoque e vendas. Sem criação ou edição.
          </p>
        </div>
      </section>

      {/* Add User Form */}
      <section
        aria-label="Cadastrar usuário autorizado"
        className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6"
      >
        <h2 className="text-xs font-semibold text-slate-500">
          Autorizar Novo Usuário Google
        </h2>

        <form
          onSubmit={(e) => void handleSubmit(e)}
          noValidate
          className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-12 sm:items-end"
        >
          <div className="sm:col-span-4">
            <label htmlFor="rbac-user-name" className="block text-xs font-medium text-slate-600">
              Nome de identificação *
            </label>
            <input
              id="rbac-user-name"
              type="text"
              maxLength={100}
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (formError) setFormError(null);
              }}
              placeholder="Ex: Maria Silva"
              className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-300 focus:border-slate-900 focus:outline-none"
            />
          </div>

          <div className="sm:col-span-4">
            <label htmlFor="rbac-user-email" className="block text-xs font-medium text-slate-600">
              E-mail Google *
            </label>
            <input
              id="rbac-user-email"
              type="email"
              maxLength={128}
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (formError) setFormError(null);
              }}
              placeholder="nome@gmail.com"
              className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-sm text-slate-900 placeholder:font-sans placeholder:text-slate-300 focus:border-slate-900 focus:outline-none"
            />
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="rbac-user-role" className="block text-xs font-medium text-slate-600">
              Nível de acesso
            </label>
            <select
              id="rbac-user-role"
              value={role}
              onChange={(e) => setRole(e.target.value as UserRole)}
              className="mt-1 w-full cursor-pointer rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-sm font-medium text-slate-900 focus:border-slate-900 focus:outline-none"
            >
              <option value="ADMIN">ADMIN</option>
              <option value="EDITOR">EDITOR</option>
              <option value="VIEWER">VIEWER</option>
            </select>
          </div>

          <div className="sm:col-span-2">
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-sm font-medium text-white transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60 sm:min-h-0"
            >
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Plus className="h-4 w-4" aria-hidden="true" />
              )}
              <span>Autorizar</span>
            </button>
          </div>
        </form>

        {formError && (
          <p role="alert" className="mt-3 text-xs font-medium text-red-600">
            {formError}
          </p>
        )}
      </section>

      {/* Users Table */}
      <section
        aria-label="Lista de usuários cadastrados"
        className="overflow-hidden rounded-xl border border-slate-200 bg-white"
      >
        <div className="border-b border-slate-100 px-5 py-3.5">
          <h2 className="text-xs font-semibold text-slate-500">
            Usuários Cadastrados ({users.length})
          </h2>
        </div>

        {loading && users.length === 0 ? (
          <div className="flex items-center justify-center gap-2 px-6 py-10 text-xs text-slate-500">
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            <span>Carregando usuários autorizados...</span>
          </div>
        ) : users.length === 0 ? (
          <p className="px-6 py-10 text-center text-xs text-slate-500">
            Nenhum usuário cadastrado além do Administrador Master.
          </p>
        ) : (
          <>
            {/* Mobile Compact User Cards */}
            <ul className="divide-y divide-slate-100 sm:hidden">
              {users.map((item) => {
                const isBusy = busyEmail === item.email;
                const isSelf = item.email === currentUserEmail.toLowerCase();
                const confirmingDelete = confirmDeleteEmail === item.email;
                return (
                  <li key={item.email} className="space-y-3 p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-sm font-semibold text-slate-900">
                            {item.name}
                          </span>
                          {item.isMaster && (
                            <span className="inline-flex items-center gap-1 rounded border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">
                              <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                              Master
                            </span>
                          )}
                          {isSelf && !item.isMaster && (
                            <span className="text-[11px] text-slate-400">(você)</span>
                          )}
                        </div>
                        <p className="mt-0.5 truncate font-mono text-xs text-slate-500">
                          {item.email}
                        </p>
                      </div>
                      <span
                        className={`shrink-0 rounded px-2 py-0.5 text-[11px] font-medium ${
                          item.active
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-slate-100 text-slate-500'
                        }`}
                      >
                        {item.active ? 'Ativo' : 'Inativo'}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5">
                      {item.isMaster ? (
                        <span
                          className={`inline-flex items-center rounded border px-2 py-0.5 text-[11px] font-semibold ${ROLE_BADGE_STYLES[item.role]}`}
                        >
                          {item.role}
                        </span>
                      ) : (
                        <select
                          aria-label={`Alterar nível de acesso de ${item.name}`}
                          value={item.role}
                          disabled={isBusy}
                          onChange={(e) =>
                            void handleRoleChange(item, e.target.value as UserRole)
                          }
                          className="min-h-[38px] cursor-pointer rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-800 focus:border-slate-900 focus:outline-none disabled:opacity-50"
                        >
                          <option value="ADMIN">Administrador</option>
                          <option value="EDITOR">Editor / Gestor</option>
                          <option value="VIEWER">Visualizador</option>
                        </select>
                      )}

                      {item.isMaster ? (
                        <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
                          <Lock className="h-3 w-3" aria-hidden="true" />
                          <span>Protegido</span>
                        </span>
                      ) : confirmingDelete ? (
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleConfirmDelete(item.email)}
                            className="min-h-[36px] cursor-pointer rounded bg-red-600 px-3 py-1 text-xs font-medium text-white hover:bg-red-700 disabled:opacity-50"
                          >
                            Confirmar
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteEmail(null)}
                            className="min-h-[36px] cursor-pointer px-2 text-xs text-slate-500 hover:text-slate-900"
                          >
                            Voltar
                          </button>
                        </div>
                      ) : (
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleToggleActive(item)}
                            className="inline-flex min-h-[38px] cursor-pointer items-center gap-1 rounded-md border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                          >
                            {item.active ? (
                              <>
                                <UserX className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                                <span>Desativar</span>
                              </>
                            ) : (
                              <>
                                <UserCheck className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                                <span>Ativar</span>
                              </>
                            )}
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => setConfirmDeleteEmail(item.email)}
                            aria-label={`Remover ${item.name}`}
                            className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-md border border-slate-200 text-slate-400 hover:bg-red-50 hover:text-red-600 disabled:opacity-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>

            <div className="hidden overflow-x-auto sm:block">
              <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/60 font-semibold text-slate-500">
                  <th scope="col" className="px-4 py-2.5">
                    Nome
                  </th>
                  <th scope="col" className="px-4 py-2.5">
                    E-mail Google
                  </th>
                  <th scope="col" className="px-4 py-2.5">
                    Nível de Acesso
                  </th>
                  <th scope="col" className="px-4 py-2.5">
                    Status
                  </th>
                  <th scope="col" className="px-4 py-2.5 text-right">
                    Ações
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {users.map((item) => {
                  const isBusy = busyEmail === item.email;
                  const isSelf = item.email === currentUserEmail.toLowerCase();
                  const confirmingDelete = confirmDeleteEmail === item.email;

                  return (
                    <tr key={item.email} className="hover:bg-slate-50/60">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <span className="text-[13px] font-semibold text-slate-900">
                            {item.name}
                          </span>
                          {item.isMaster && (
                            <span className="inline-flex items-center gap-1 rounded border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">
                              <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                              Master
                            </span>
                          )}
                          {isSelf && !item.isMaster && (
                            <span className="text-[11px] text-slate-400">(você)</span>
                          )}
                        </div>
                      </td>

                      <td className="px-4 py-3 font-mono text-slate-700">{item.email}</td>

                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <span
                            className={`inline-flex items-center rounded border px-2 py-0.5 text-[11px] font-semibold ${ROLE_BADGE_STYLES[item.role]}`}
                          >
                            {item.role}
                          </span>

                          {!item.isMaster && (
                            <select
                              aria-label={`Alterar nível de acesso de ${item.name}`}
                              value={item.role}
                              disabled={isBusy}
                              onChange={(e) =>
                                void handleRoleChange(item, e.target.value as UserRole)
                              }
                              className="cursor-pointer rounded-md border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-800 focus:border-slate-900 focus:outline-none disabled:opacity-50"
                            >
                              <option value="ADMIN">Administrador</option>
                              <option value="EDITOR">Editor / Gestor</option>
                              <option value="VIEWER">Visualizador</option>
                            </select>
                          )}
                        </div>
                      </td>

                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex items-center rounded px-2 py-0.5 text-[11px] font-medium ${
                            item.active
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-slate-100 text-slate-500'
                          }`}
                        >
                          {item.active ? 'Ativo' : 'Inativo'}
                        </span>
                      </td>

                      <td className="whitespace-nowrap px-4 py-3 text-right">
                        {item.isMaster ? (
                          <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
                            <Lock className="h-3 w-3" aria-hidden="true" />
                            <span>Protegido</span>
                          </span>
                        ) : confirmingDelete ? (
                          <div className="inline-flex items-center gap-2">
                            <span className="font-medium text-red-700">Remover?</span>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleConfirmDelete(item.email)}
                              className="cursor-pointer rounded bg-red-600 px-2 py-1 text-[11px] font-medium text-white hover:bg-red-700 disabled:opacity-50"
                            >
                              Confirmar
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteEmail(null)}
                              className="cursor-pointer text-[11px] text-slate-500 hover:text-slate-900"
                            >
                              Voltar
                            </button>
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleToggleActive(item)}
                              aria-label={
                                item.active
                                  ? `Desativar acesso de ${item.name}`
                                  : `Ativar acesso de ${item.name}`
                              }
                              className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 transition-colors hover:bg-slate-50 hover:text-slate-900 disabled:opacity-50"
                            >
                              {item.active ? (
                                <>
                                  <UserX className="h-3 w-3 text-slate-400" aria-hidden="true" />
                                  <span>Desativar</span>
                                </>
                              ) : (
                                <>
                                  <UserCheck
                                    className="h-3 w-3 text-emerald-600"
                                    aria-hidden="true"
                                  />
                                  <span>Ativar</span>
                                </>
                              )}
                            </button>

                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => setConfirmDeleteEmail(item.email)}
                              aria-label={`Remover ${item.name}`}
                              className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-md text-slate-400 transition-colors hover:bg-red-50 hover:text-red-600 disabled:opacity-50"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          </>
        )}
      </section>
    </div>
  );
}
