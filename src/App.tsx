import { useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { CheckCircle2, Loader2, LogIn, LogOut, ShieldAlert } from 'lucide-react';
import { auth, googleProvider } from './firebase';
import {
  getPermissionsForRole,
  isMasterAdminEmail,
  normalizeUserEmail,
  type AllowedUser,
  type UserRole,
} from './types/auth';
import type { SaleRecord, Vehicle, VehicleStatus } from './types/vehicle';
import {
  createAllowedUserInFirestore,
  deleteAllowedUserFromFirestore,
  ensureMasterAdminDocument,
  subscribeAllAllowedUsers,
  subscribeMyAllowedUser,
  updateAllowedUserInFirestore,
} from './utils/firestoreUsers';
import {
  createVehicleInFirestore,
  deleteVehicleFromFirestore,
  importVehiclesToFirestore,
  registerSaleInFirestore,
  seedSampleVehiclesInFirestore,
  subscribeUserVehicles,
  updateVehicleInFirestore,
  updateVehicleStatusInFirestore,
} from './utils/firestoreVehicles';
import { pickDefaultCostVehicleId } from './utils/pricing';
import { getUniqueSalespeople } from './utils/sales';
import { readExistingLocalVehicles } from './utils/storage';
import { TopNav, type ActiveTab } from './components/TopNav';
import { InventoryDashboard } from './components/InventoryDashboard';
import { SalesDashboardView } from './components/SalesDashboardView';
import { CostManagementView } from './components/CostManagementView';
import { SalesDetailModal } from './components/SalesDetailModal';
import { RegisterSaleModal } from './components/RegisterSaleModal';
import { OwnerDashboardView } from './components/OwnerDashboardView';
import { UserManagementView } from './components/UserManagementView';

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [accessChecked, setAccessChecked] = useState(false);
  const [allowedProfile, setAllowedProfile] = useState<AllowedUser | null>(null);
  const [allowedUsers, setAllowedUsers] = useState<AllowedUser[]>([]);
  const [allowedUsersLoading, setAllowedUsersLoading] = useState(false);

  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [vehiclesLoading, setVehiclesLoading] = useState(true);
  const [seeding, setSeeding] = useState(false);
  const [asyncError, setAsyncError] = useState<Error | null>(null);
  const [localVehiclesCount] = useState<number>(() => readExistingLocalVehicles().length);

  const [activeTab, setActiveTab] = useState<ActiveTab>('estoque');
  const [selectedModalVehicleId, setSelectedModalVehicleId] = useState<string | null>(null);
  const [editingVehicleId, setEditingVehicleId] = useState<string | null>(null);
  const [registerSaleOpen, setRegisterSaleOpen] = useState(false);
  const [saleVehicleId, setSaleVehicleId] = useState<string | null>(null);
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (!nextUser) {
        setAllowedProfile(null);
        setAccessChecked(false);
        setAllowedUsers([]);
        setVehicles([]);
        setVehiclesLoading(false);
      }
    });
    return () => unsubscribe();
  }, []);

  const normalizedUserEmail = normalizeUserEmail(user?.email);
  const isMasterUser = Boolean(user?.emailVerified && isMasterAdminEmail(normalizedUserEmail));

  // Subscribe to caller's own allowlist document (and seed Master Admin doc if missing)
  useEffect(() => {
    if (!authReady || !user) return;
    if (!user.emailVerified || !normalizedUserEmail) {
      setAllowedProfile(null);
      setAccessChecked(true);
      return;
    }

    setAccessChecked(false);
    if (isMasterUser) {
      void ensureMasterAdminDocument(normalizedUserEmail, user.displayName).catch((error) => {
        setAsyncError(error instanceof Error ? error : new Error(String(error)));
      });
    }

    const unsubscribe = subscribeMyAllowedUser(
      normalizedUserEmail,
      (profile) => {
        setAllowedProfile(profile);
        setAccessChecked(true);
      },
      (error) => {
        setAsyncError(error);
      }
    );

    return () => unsubscribe();
  }, [authReady, user, normalizedUserEmail, isMasterUser]);

  const effectiveRole: UserRole | null = !user || !user.emailVerified
    ? null
    : isMasterUser
      ? 'ADMIN'
      : allowedProfile && allowedProfile.active
        ? allowedProfile.role
        : null;

  const accessGranted = Boolean(effectiveRole);
  const permissions = getPermissionsForRole(effectiveRole);

  // Redirect away from restricted tabs if role changes live
  useEffect(() => {
    if (!accessGranted) return;
    if (activeTab === 'custos' && !permissions.canEdit) {
      setActiveTab('estoque');
    } else if (activeTab === 'usuarios' && !permissions.canManageUsers) {
      setActiveTab('estoque');
    }
  }, [accessGranted, activeTab, permissions.canEdit, permissions.canManageUsers]);

  // Subscribe to vehicles ONLY when user is authorized and active
  useEffect(() => {
    if (!authReady || !user || !accessChecked || !accessGranted) {
      setVehicles([]);
      setVehiclesLoading(false);
      return;
    }

    setVehiclesLoading(true);
    const unsubscribe = subscribeUserVehicles(
      user.uid,
      (nextVehicles) => {
        setVehicles(nextVehicles);
        setVehiclesLoading(false);
      },
      (error) => {
        setAsyncError(error);
      }
    );
    return () => unsubscribe();
  }, [authReady, user, accessChecked, accessGranted]);

  // Subscribe to full allowed_users list ONLY for ADMIN users
  useEffect(() => {
    if (!authReady || !user || !accessChecked || !permissions.canManageUsers) {
      setAllowedUsers([]);
      setAllowedUsersLoading(false);
      return;
    }

    setAllowedUsersLoading(true);
    const unsubscribe = subscribeAllAllowedUsers(
      (list) => {
        setAllowedUsers(list);
        setAllowedUsersLoading(false);
      },
      (error) => {
        setAsyncError(error);
      }
    );
    return () => unsubscribe();
  }, [authReady, user, accessChecked, permissions.canManageUsers]);

  useEffect(() => {
    if (!feedbackMessage) return;
    const timer = window.setTimeout(() => setFeedbackMessage(null), 3500);
    return () => window.clearTimeout(timer);
  }, [feedbackMessage]);

  if (asyncError) {
    throw asyncError;
  }

  const handleGoogleSignIn = async () => {
    setSigningIn(true);
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (error) {
      const code =
        typeof error === 'object' && error !== null && 'code' in error
          ? String((error as { code?: unknown }).code)
          : '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        setAuthError('Login cancelado antes da conclusão.');
      } else if (code === 'auth/popup-blocked') {
        setAuthError('O navegador bloqueou a janela de login. Permita pop-ups para continuar.');
      } else {
        setAuthError('Não foi possível entrar com o Google. Tente novamente.');
      }
    } finally {
      setSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    setSelectedModalVehicleId(null);
    setEditingVehicleId(null);
    setRegisterSaleOpen(false);
    setActiveTab('estoque');
    await signOut(auth);
  };

  if (!authReady || (user && !accessChecked && !isMasterUser)) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F8FAFC] px-4 text-slate-900">
        <div className="flex flex-col items-center gap-3 text-center">
          <span className="font-display text-lg font-bold tracking-tight text-slate-900">
            AutoLaByte
          </span>
          <Loader2 className="h-5 w-5 animate-spin text-slate-400" aria-hidden="true" />
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F8FAFC] px-4 text-slate-900">
        <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-7 text-center shadow-xs">
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
            AutoLaByte
          </h1>
          <p className="mt-2 text-xs leading-relaxed text-slate-500">
            Entre com sua conta Google autorizada para acessar o sistema de estoque, custos e vendas.
          </p>

          {authError && (
            <p
              role="alert"
              className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700"
            >
              {authError}
            </p>
          )}

          <button
            type="button"
            disabled={signingIn}
            onClick={() => void handleGoogleSignIn()}
            className="mt-6 inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {signingIn ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <LogIn className="h-4 w-4" aria-hidden="true" />
            )}
            <span>{signingIn ? 'Conectando...' : 'Entrar com o Google'}</span>
          </button>
        </div>
      </div>
    );
  }

  if (!accessGranted) {
    const isInactive = Boolean(allowedProfile && !allowedProfile.active);
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F8FAFC] px-4 text-slate-900">
        <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-7 text-center shadow-xs">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-amber-50 text-amber-700">
            <ShieldAlert className="h-5 w-5" aria-hidden="true" />
          </div>
          <h1 className="mt-4 font-display text-lg font-bold tracking-tight text-slate-900">
            Acesso Restrito / Aguardando Liberação
          </h1>
          <p className="mt-2 text-xs leading-relaxed text-slate-500">
            {isInactive
              ? 'O acesso da sua conta Google está temporariamente inativo no sistema.'
              : 'Esta conta Google ainda não possui permissão cadastrada para acessar o AutoLaByte.'}
          </p>
          {normalizedUserEmail && (
            <p className="mt-3 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs text-slate-700">
              {normalizedUserEmail}
            </p>
          )}
          <p className="mt-3 text-[11px] text-slate-400">
            Solicite a liberação do seu e-mail ao Administrador Master.
          </p>

          <button
            type="button"
            onClick={() => void handleSignOut()}
            className="mt-6 inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 hover:text-slate-900"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            <span>Sair da conta</span>
          </button>
        </div>
      </div>
    );
  }

  const modalVehicle = selectedModalVehicleId
    ? vehicles.find((v) => v.id === selectedModalVehicleId) ?? null
    : null;

  const availableToSell = vehicles.filter((v) => v.status !== 'vendido');
  const knownSalespeople = getUniqueSalespeople(vehicles);

  const handleSelectTab = (tab: ActiveTab) => {
    if (tab === 'custos' && !permissions.canEdit) return;
    if (tab === 'usuarios' && !permissions.canManageUsers) return;
    if (tab === 'custos' && activeTab !== 'custos' && !editingVehicleId) {
      setEditingVehicleId(pickDefaultCostVehicleId(vehicles));
    }
    setActiveTab(tab);
  };

  const handleOpenNewVehicle = () => {
    if (!permissions.canCreate) return;
    setEditingVehicleId(null);
    setSelectedModalVehicleId(null);
    setActiveTab('custos');
  };

  const handleEditCosts = (vehicle: Vehicle) => {
    if (!permissions.canEdit) return;
    setEditingVehicleId(vehicle.id);
    setSelectedModalVehicleId(null);
    setActiveTab('custos');
  };

  const handleOpenRegisterSale = (vehicle?: Vehicle) => {
    if (!permissions.canEdit) return;
    setSaleVehicleId(vehicle?.id ?? null);
    setRegisterSaleOpen(true);
  };

  const handleConfirmSale = async (vehicleId: string, sale: SaleRecord) => {
    if (!permissions.canEdit) return;
    const target = vehicles.find((v) => v.id === vehicleId);
    const soldCarName = target ? `${target.brand} ${target.model}` : '';
    try {
      await registerSaleInFirestore(vehicleId, sale);
      setRegisterSaleOpen(false);
      setSaleVehicleId(null);
      setActiveTab('vendas');
      setFeedbackMessage(
        soldCarName
          ? `Venda de ${soldCarName} registrada no Firebase.`
          : 'Venda registrada no Firebase.'
      );
    } catch (error) {
      setAsyncError(error instanceof Error ? error : new Error(String(error)));
    }
  };

  const handleSaveVehicle = async (saved: Vehicle) => {
    const exists = vehicles.some((v) => v.id === saved.id);
    if (exists && !permissions.canEdit) return;
    if (!exists && !permissions.canCreate) return;

    try {
      if (exists) {
        await updateVehicleInFirestore(saved);
      } else {
        await createVehicleInFirestore(user.uid, saved);
      }
      setActiveTab('estoque');
      setEditingVehicleId(null);
      setFeedbackMessage(
        `${saved.brand} ${saved.model} salvo no Firebase com sucesso.`
      );
    } catch (error) {
      setAsyncError(error instanceof Error ? error : new Error(String(error)));
    }
  };

  const handleDeleteVehicle = async (id: string) => {
    if (!permissions.canDelete) return;
    try {
      await deleteVehicleFromFirestore(id);
      setActiveTab('estoque');
      setEditingVehicleId(null);
      setFeedbackMessage('Veículo removido do estoque.');
    } catch (error) {
      setAsyncError(error instanceof Error ? error : new Error(String(error)));
    }
  };

  const handleChangeStatus = async (vehicleId: string, status: VehicleStatus) => {
    if (!permissions.canEdit) return;
    if (status === 'vendido') {
      const target = vehicles.find((v) => v.id === vehicleId);
      setSelectedModalVehicleId(null);
      handleOpenRegisterSale(target);
      return;
    }
    try {
      await updateVehicleStatusInFirestore(vehicleId, status);
    } catch (error) {
      setAsyncError(error instanceof Error ? error : new Error(String(error)));
    }
  };

  const handleResetSeed = async () => {
    if (!permissions.canSeedOrImport) return;
    setSeeding(true);
    try {
      const added = await seedSampleVehiclesInFirestore(user.uid, vehicles);
      setSelectedModalVehicleId(null);
      setFeedbackMessage(
        added > 0
          ? `${added} veículos de exemplo adicionados ao Firebase.`
          : 'Todos os veículos de exemplo já estão no seu estoque.'
      );
    } catch (error) {
      setAsyncError(error instanceof Error ? error : new Error(String(error)));
    } finally {
      setSeeding(false);
    }
  };

  const handleImportLocal = async () => {
    if (!permissions.canSeedOrImport) return;
    const localVehicles = readExistingLocalVehicles();
    if (localVehicles.length === 0) return;
    setSeeding(true);
    try {
      const imported = await importVehiclesToFirestore(user.uid, localVehicles, vehicles);
      setFeedbackMessage(
        imported > 0
          ? `${imported} veículos locais importados para o Firebase.`
          : 'Os veículos locais já estão sincronizados.'
      );
    } catch (error) {
      setAsyncError(error instanceof Error ? error : new Error(String(error)));
    } finally {
      setSeeding(false);
    }
  };

  const handleAddAllowedUser = async (input: {
    email: string;
    name: string;
    role: UserRole;
  }) => {
    if (!permissions.canManageUsers) return;
    await createAllowedUserInFirestore(input);
    setFeedbackMessage(`Acesso liberado para ${input.name} (${input.role}).`);
  };

  const handleUpdateAllowedUser = async (
    email: string,
    updates: Partial<Pick<AllowedUser, 'name' | 'role' | 'active'>>
  ) => {
    if (!permissions.canManageUsers) return;
    await updateAllowedUserInFirestore(email, updates);
    setFeedbackMessage('Permissões de usuário atualizadas.');
  };

  const handleDeleteAllowedUser = async (email: string) => {
    if (!permissions.canManageUsers) return;
    await deleteAllowedUserFromFirestore(email);
    setFeedbackMessage('Usuário removido da lista de acesso.');
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900">
      <TopNav
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
        onNewVehicle={handleOpenNewVehicle}
        userEmail={user.email}
        userDisplayName={allowedProfile?.name || user.displayName}
        userRole={effectiveRole}
        onSignOut={() => void handleSignOut()}
      />

      <main className="mx-auto max-w-[1160px] px-4 py-6 sm:px-6">
        {feedbackMessage && (
          <div
            role="status"
            aria-live="polite"
            className="mb-6 flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-900"
          >
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
            <span>{feedbackMessage}</span>
          </div>
        )}

        {activeTab === 'controle' && (
          <OwnerDashboardView
            vehicles={vehicles}
            canCreate={permissions.canCreate}
            canEdit={permissions.canEdit}
            onInspectVehicle={(car) => setSelectedModalVehicleId(car.id)}
            onEditCosts={handleEditCosts}
            onNewVehicle={handleOpenNewVehicle}
            onOpenRegisterSale={() => handleOpenRegisterSale()}
            onNavigateTab={handleSelectTab}
          />
        )}

        {activeTab === 'estoque' && (
          <InventoryDashboard
            vehicles={vehicles}
            loading={vehiclesLoading}
            seeding={seeding}
            localImportCount={localVehiclesCount}
            canCreate={permissions.canCreate}
            canEdit={permissions.canEdit}
            canSeed={permissions.canSeedOrImport}
            onInspectVehicle={(car) => setSelectedModalVehicleId(car.id)}
            onEditVehicle={handleEditCosts}
            onNewVehicle={handleOpenNewVehicle}
            onResetSeed={() => void handleResetSeed()}
            onImportLocal={() => void handleImportLocal()}
          />
        )}

        {activeTab === 'vendas' && (
          <SalesDashboardView
            vehicles={vehicles}
            canEdit={permissions.canEdit}
            onInspectVehicle={(car) => setSelectedModalVehicleId(car.id)}
            onOpenRegisterSale={() => handleOpenRegisterSale()}
          />
        )}

        {activeTab === 'custos' && permissions.canEdit && (
          <CostManagementView
            vehicles={vehicles}
            editingVehicleId={editingVehicleId}
            canDelete={permissions.canDelete}
            onSelectEditingVehicle={setEditingVehicleId}
            onSaveVehicle={(v) => void handleSaveVehicle(v)}
            onDeleteVehicle={(id) => void handleDeleteVehicle(id)}
            onCancel={() => {
              setActiveTab('estoque');
              setEditingVehicleId(null);
            }}
          />
        )}

        {activeTab === 'usuarios' && permissions.canManageUsers && (
          <UserManagementView
            users={allowedUsers}
            loading={allowedUsersLoading}
            currentUserEmail={normalizedUserEmail}
            onAddUser={handleAddAllowedUser}
            onUpdateUser={handleUpdateAllowedUser}
            onDeleteUser={handleDeleteAllowedUser}
          />
        )}
      </main>

      <SalesDetailModal
        vehicle={modalVehicle}
        canEdit={permissions.canEdit}
        onClose={() => setSelectedModalVehicleId(null)}
        onEditCosts={handleEditCosts}
        onChangeStatus={(id, status) => void handleChangeStatus(id, status)}
        onRegisterSale={handleOpenRegisterSale}
      />

      {permissions.canEdit && (
        <RegisterSaleModal
          isOpen={registerSaleOpen}
          availableVehicles={availableToSell}
          initialVehicleId={saleVehicleId}
          knownSalespeople={knownSalespeople}
          onClose={() => {
            setRegisterSaleOpen(false);
            setSaleVehicleId(null);
          }}
          onConfirmSale={(id, sale) => void handleConfirmSale(id, sale)}
        />
      )}
    </div>
  );
}
