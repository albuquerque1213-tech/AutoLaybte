import { useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { AlertCircle, CheckCircle2, Loader2, X } from 'lucide-react';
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
  revertSaleToStockInFirestore,
  seedSampleVehiclesInFirestore,
  subscribeUserVehicles,
  updateVehicleInFirestore,
  updateVehicleStatusInFirestore,
} from './utils/firestoreVehicles';
import { exportBackupWorkbook } from './utils/exportBackup';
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
import { AccessRestrictedScreen, LoginScreen } from './components/LoginScreen';
import { BrandLogo } from './components/BrandLogo';
import { OfflineIndicator } from './components/OfflineIndicator';

function formatActionError(error: unknown, fallback: string): string {
  const raw = error instanceof Error ? error.message : String(error ?? '');
  let inner = raw;
  try {
    const parsed = JSON.parse(raw) as { error?: unknown };
    if (parsed && typeof parsed.error === 'string') {
      inner = parsed.error;
    }
  } catch {
    // plain message
  }

  const lower = inner.toLowerCase();
  if (lower.includes('permission') || lower.includes('insufficient')) {
    return 'Permissão insuficiente para concluir esta operação no banco de dados.';
  }
  if (lower.includes('offline') || lower.includes('network') || lower.includes('unavailable')) {
    return 'Sem conexão com o servidor. Verifique sua internet e tente novamente.';
  }
  return fallback;
}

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
  const [actionError, setActionError] = useState<string | null>(null);
  const [localVehiclesCount] = useState<number>(() => readExistingLocalVehicles().length);

  const [activeTab, setActiveTab] = useState<ActiveTab>('estoque');
  const [selectedModalVehicleId, setSelectedModalVehicleId] = useState<string | null>(null);
  const [editingVehicleId, setEditingVehicleId] = useState<string | null>(null);
  const [registerSaleOpen, setRegisterSaleOpen] = useState(false);
  const [saleVehicleId, setSaleVehicleId] = useState<string | null>(null);
  const [editingSaleVehicleId, setEditingSaleVehicleId] = useState<string | null>(null);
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
        setActionError(null);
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
        setActionError(
          formatActionError(error, 'Não foi possível sincronizar o perfil do Administrador Master.')
        );
      });
    }

    const unsubscribe = subscribeMyAllowedUser(
      normalizedUserEmail,
      (profile) => {
        setAllowedProfile(profile);
        setAccessChecked(true);
      },
      (error) => {
        setAccessChecked(true);
        setActionError(
          formatActionError(error, 'Falha ao verificar suas permissões de acesso.')
        );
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
        setVehiclesLoading(false);
        setActionError(
          formatActionError(error, 'Erro ao carregar os veículos do estoque.')
        );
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
        setAllowedUsersLoading(false);
        setActionError(
          formatActionError(error, 'Erro ao carregar a lista de usuários permitidos.')
        );
      }
    );
    return () => unsubscribe();
  }, [authReady, user, accessChecked, permissions.canManageUsers]);

  useEffect(() => {
    if (!feedbackMessage) return;
    const timer = window.setTimeout(() => setFeedbackMessage(null), 3500);
    return () => window.clearTimeout(timer);
  }, [feedbackMessage]);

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
    setEditingSaleVehicleId(null);
    setActionError(null);
    setActiveTab('estoque');
    await signOut(auth);
  };

  if (!authReady || (user && !accessChecked && !isMasterUser)) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F5F5F7] px-4 text-[#1D1D1F]">
        <div className="flex flex-col items-center gap-3 text-center">
          <BrandLogo size="lg" />
          <Loader2 className="h-5 w-5 animate-spin text-slate-400" aria-hidden="true" />
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <LoginScreen
        signingIn={signingIn}
        authError={authError}
        onGoogleSignIn={() => void handleGoogleSignIn()}
      />
    );
  }

  if (!accessGranted) {
    return (
      <AccessRestrictedScreen
        email={normalizedUserEmail}
        isInactive={Boolean(allowedProfile && !allowedProfile.active)}
        onSignOut={() => void handleSignOut()}
      />
    );
  }

  const modalVehicle = selectedModalVehicleId
    ? vehicles.find((v) => v.id === selectedModalVehicleId) ?? null
    : null;
  const editingSaleVehicle = editingSaleVehicleId
    ? vehicles.find((v) => v.id === editingSaleVehicleId) ?? null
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
    setEditingSaleVehicleId(null);
    setSaleVehicleId(vehicle?.id ?? null);
    setRegisterSaleOpen(true);
  };

  const handleOpenEditSale = (vehicle: Vehicle) => {
    if (effectiveRole !== 'ADMIN' || vehicle.status !== 'vendido') return;
    setSelectedModalVehicleId(null);
    setSaleVehicleId(null);
    setEditingSaleVehicleId(vehicle.id);
    setRegisterSaleOpen(true);
  };

  const handleConfirmSale = async (vehicleId: string, sale: SaleRecord): Promise<void> => {
    if (!permissions.canEdit) return;
    const isEditing = editingSaleVehicleId === vehicleId;
    if (isEditing && effectiveRole !== 'ADMIN') return;

    const target = vehicles.find((v) => v.id === vehicleId);
    const soldCarName = target ? `${target.brand} ${target.model}` : '';
    setActionError(null);
    try {
      await registerSaleInFirestore(vehicleId, sale);
      setRegisterSaleOpen(false);
      setSaleVehicleId(null);
      setEditingSaleVehicleId(null);
      setActiveTab('vendas');
      setFeedbackMessage(
        isEditing
          ? soldCarName
            ? `Dados da venda de ${soldCarName} atualizados.`
            : 'Dados da venda atualizados.'
          : soldCarName
            ? `Venda de ${soldCarName} registrada no Firebase.`
            : 'Venda registrada no Firebase.'
      );
    } catch (error) {
      const msg = formatActionError(
        error,
        'Não foi possível registrar a venda. Verifique os dados e tente novamente.'
      );
      setActionError(msg);
      throw new Error(msg);
    }
  };

  const handleRevertSale = async (vehicleId: string): Promise<void> => {
    if (effectiveRole !== 'ADMIN') return;
    const target = vehicles.find((v) => v.id === vehicleId);
    const carName = target ? `${target.brand} ${target.model}` : '';
    setActionError(null);
    try {
      await revertSaleToStockInFirestore(vehicleId, 'disponivel');
      setSelectedModalVehicleId(null);
      setFeedbackMessage(
        carName
          ? `Venda de ${carName} estornada e veículo devolvido ao estoque.`
          : 'Venda estornada e veículo devolvido ao estoque.'
      );
    } catch (error) {
      const msg = formatActionError(
        error,
        'Não foi possível estornar a venda para o estoque.'
      );
      setActionError(msg);
      throw new Error(msg);
    }
  };

  const handleSaveVehicle = async (saved: Vehicle): Promise<void> => {
    const exists = vehicles.some((v) => v.id === saved.id);
    if (exists && !permissions.canEdit) return;
    if (!exists && !permissions.canCreate) return;

    setActionError(null);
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
      const msg = formatActionError(
        error,
        'Não foi possível salvar o veículo. Seus dados continuam no formulário.'
      );
      setActionError(msg);
      throw new Error(msg);
    }
  };

  const handleDeleteVehicle = async (id: string): Promise<void> => {
    if (!permissions.canDelete) return;
    setActionError(null);
    try {
      await deleteVehicleFromFirestore(id);
      setActiveTab('estoque');
      setEditingVehicleId(null);
      setFeedbackMessage('Veículo removido do estoque.');
    } catch (error) {
      const msg = formatActionError(
        error,
        'Não foi possível excluir o veículo do estoque.'
      );
      setActionError(msg);
      throw new Error(msg);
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
    setActionError(null);
    try {
      await updateVehicleStatusInFirestore(vehicleId, status);
    } catch (error) {
      setActionError(
        formatActionError(error, 'Não foi possível atualizar o status do veículo.')
      );
    }
  };

  const handleResetSeed = async () => {
    if (!permissions.canSeedOrImport) return;
    setSeeding(true);
    setActionError(null);
    try {
      const added = await seedSampleVehiclesInFirestore(user.uid, vehicles);
      setSelectedModalVehicleId(null);
      setFeedbackMessage(
        added > 0
          ? `${added} veículos de exemplo adicionados ao Firebase.`
          : 'Todos os veículos de exemplo já estão no seu estoque.'
      );
    } catch (error) {
      setActionError(
        formatActionError(error, 'Não foi possível adicionar os veículos de exemplo.')
      );
    } finally {
      setSeeding(false);
    }
  };

  const handleImportLocal = async () => {
    if (!permissions.canSeedOrImport) return;
    const localVehicles = readExistingLocalVehicles();
    if (localVehicles.length === 0) return;
    setSeeding(true);
    setActionError(null);
    try {
      const imported = await importVehiclesToFirestore(user.uid, localVehicles, vehicles);
      setFeedbackMessage(
        imported > 0
          ? `${imported} veículos locais importados para o Firebase.`
          : 'Os veículos locais já estão sincronizados.'
      );
    } catch (error) {
      setActionError(
        formatActionError(error, 'Não foi possível importar os veículos locais.')
      );
    } finally {
      setSeeding(false);
    }
  };

  const handleExportBackup = () => {
    if (effectiveRole !== 'ADMIN') return;
    setActionError(null);
    try {
      const { summary } = exportBackupWorkbook({
        vehicles,
        allowedUsers,
        exportedBy: normalizedUserEmail || user?.email || 'Administrador',
      });
      setFeedbackMessage(
        `Backup exportado em planilha (${summary.vehiclesCount} veículos, ${summary.expensesCount} despesas, ${summary.salesCount} vendas e ${summary.usersCount} usuários).`
      );
    } catch (error) {
      setActionError(
        formatActionError(error, 'Não foi possível gerar a planilha completa de backup.')
      );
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

      <main className="mx-auto max-w-[1160px] px-4 pt-4 pb-24 sm:px-6 sm:py-6">
        {actionError && (
          <div
            role="alert"
            className="mb-6 flex items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-900"
          >
            <div className="flex items-center gap-2.5">
              <AlertCircle className="h-4 w-4 shrink-0 text-red-600" aria-hidden="true" />
              <span>{actionError}</span>
            </div>
            <button
              type="button"
              onClick={() => setActionError(null)}
              aria-label="Dispensar aviso de erro"
              className="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-lg text-red-700 transition-colors hover:bg-red-100"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        )}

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
            isAdmin={effectiveRole === 'ADMIN'}
            onInspectVehicle={(car) => setSelectedModalVehicleId(car.id)}
            onEditCosts={handleEditCosts}
            onNewVehicle={handleOpenNewVehicle}
            onOpenRegisterSale={() => handleOpenRegisterSale()}
            onNavigateTab={handleSelectTab}
            onExportBackup={effectiveRole === 'ADMIN' ? handleExportBackup : undefined}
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
            onSaveVehicle={handleSaveVehicle}
            onDeleteVehicle={handleDeleteVehicle}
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
            onExportBackup={effectiveRole === 'ADMIN' ? handleExportBackup : undefined}
          />
        )}
      </main>

      <SalesDetailModal
        vehicle={modalVehicle}
        canEdit={permissions.canEdit}
        isAdmin={effectiveRole === 'ADMIN'}
        onClose={() => setSelectedModalVehicleId(null)}
        onEditCosts={handleEditCosts}
        onChangeStatus={(id, status) => void handleChangeStatus(id, status)}
        onRegisterSale={handleOpenRegisterSale}
        onEditSale={handleOpenEditSale}
        onRevertSale={handleRevertSale}
      />

      {permissions.canEdit && (
        <RegisterSaleModal
          isOpen={registerSaleOpen}
          availableVehicles={availableToSell}
          initialVehicleId={saleVehicleId}
          editingVehicle={editingSaleVehicle}
          knownSalespeople={knownSalespeople}
          onClose={() => {
            setRegisterSaleOpen(false);
            setSaleVehicleId(null);
            setEditingSaleVehicleId(null);
          }}
          onConfirmSale={handleConfirmSale}
        />
      )}
      <OfflineIndicator />
    </div>
  );
}
