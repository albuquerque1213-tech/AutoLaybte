import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Loader2,
  Lock,
  LockOpen,
  Pencil,
  ReceiptText,
  RotateCcw,
  SlidersHorizontal,
  Wrench,
  X,
} from 'lucide-react';
import {
  EXPENSE_CATEGORY_LABELS,
  PAYMENT_METHOD_LABELS,
  VEHICLE_STATUS_LABELS,
  type Vehicle,
  type VehicleStatus,
} from '../types/vehicle';
import {
  calculateVehiclePricing,
  formatBRL,
  formatDateBR,
  formatMileage,
  roundBrl,
} from '../utils/pricing';
import { MercosulPlate } from './MercosulPlate';
import { VehiclePhoto } from './VehiclePhoto';

interface SalesDetailModalProps {
  vehicle: Vehicle | null;
  canEdit?: boolean;
  isAdmin?: boolean;
  onClose: () => void;
  onEditCosts: (vehicle: Vehicle) => void;
  onChangeStatus: (vehicleId: string, status: VehicleStatus) => void;
  onRegisterSale?: (vehicle: Vehicle) => void;
  onEditSale?: (vehicle: Vehicle) => void;
  onRevertSale?: (vehicleId: string) => Promise<void>;
}

export function SalesDetailModal({
  vehicle,
  canEdit = true,
  isAdmin = false,
  onClose,
  onEditCosts,
  onChangeStatus,
  onRegisterSale,
  onEditSale,
  onRevertSale,
}: SalesDetailModalProps) {
  const [managerMode, setManagerMode] = useState(false);
  const [confirmingRevert, setConfirmingRevert] = useState(false);
  const [reverting, setReverting] = useState(false);
  const [revertError, setRevertError] = useState<string | null>(null);

  useEffect(() => {
    if (!vehicle) return;
    setManagerMode(false);
    setConfirmingRevert(false);
    setReverting(false);
    setRevertError(null);
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !reverting) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [vehicle, onClose, reverting]);

  if (!vehicle) return null;

  const pricing = calculateVehiclePricing(vehicle);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/50 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      onClick={() => {
        if (!reverting) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="sales-modal-title"
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[92dvh] w-full max-w-3xl flex-col overflow-hidden rounded-t-3xl border border-slate-200 bg-white shadow-xl sm:max-h-[90vh] sm:rounded-2xl"
      >
        <div className="mx-auto mt-2.5 h-1 w-10 shrink-0 rounded-full bg-slate-200 sm:hidden" aria-hidden="true" />

        {/* Top Modal Header */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-5 py-4 sm:px-6 sm:py-5">
          <div className="flex flex-wrap items-center gap-3 sm:gap-4">
            <MercosulPlate plate={vehicle.plate} size="lg" />
            <div>
              <h2
                id="sales-modal-title"
                className="font-display text-lg font-bold text-slate-900 sm:text-2xl"
              >
                {vehicle.brand} {vehicle.model}
              </h2>
              <p className="mt-1 text-sm text-slate-500 tabular-nums">
                Ano {vehicle.yearFab}/{vehicle.yearModel} · {vehicle.color} ·{' '}
                {formatMileage(vehicle.mileage)} · Entrada {formatDateBR(vehicle.entryDate)}
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={reverting}
            onClick={onClose}
            aria-label="Fechar detalhes de venda"
            className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-slate-200 text-slate-500 transition-colors hover:bg-slate-50 hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 space-y-6 overflow-y-auto px-5 py-5 sm:px-6 sm:py-6">
          {/* Quick Visual + Status */}
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-12 sm:items-center">
            <div className="aspect-[4/3] overflow-hidden rounded-xl border border-slate-200 bg-slate-100 sm:col-span-5">
              <VehiclePhoto
                imageUrl={vehicle.imageUrl}
                brand={vehicle.brand}
                model={vehicle.model}
                color={vehicle.color}
              />
            </div>

            <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white sm:col-span-7">
              <div className="p-4">
                <span className="block text-xs text-slate-500">
                  Preço Sugerido (Meta)
                </span>
                <p className="mt-0.5 font-mono text-2xl font-bold text-emerald-700 tabular-nums">
                  {formatBRL(pricing.suggestedPrice)}
                </p>
              </div>

              <div className="p-4">
                <span className="block text-xs text-slate-500">
                  Preço Mínimo (Piso)
                </span>
                <p className="mt-0.5 font-mono text-xl font-bold text-amber-700 tabular-nums">
                  {formatBRL(pricing.minPrice)}
                </p>
              </div>

              {vehicle.fipePrice && vehicle.fipePrice > 0 && (
                <div className="flex items-center justify-between gap-2 bg-slate-50/50 px-4 py-3">
                  <span className="text-xs text-slate-500">Tabela FIPE (ref.)</span>
                  <span className="font-mono text-sm font-semibold text-slate-800 tabular-nums">
                    {formatBRL(vehicle.fipePrice)}
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Sold Record Summary */}
          {vehicle.status === 'vendido' && vehicle.sale && (
            <section
              aria-label="Resumo da venda realizada"
              className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-4"
            >
              <div className="flex items-center gap-2 text-emerald-900">
                <ReceiptText className="h-4 w-4" aria-hidden="true" />
                <h3 className="font-display text-sm font-bold">
                  Venda Realizada
                </h3>
              </div>
              <dl className="mt-3 grid grid-cols-2 gap-3 text-xs sm:grid-cols-3">
                <div>
                  <dt className="text-emerald-800/70">Valor</dt>
                  <dd className="mt-0.5 font-mono text-sm font-bold text-emerald-950 tabular-nums">
                    {formatBRL(vehicle.sale.salePrice)}
                  </dd>
                </div>
                <div>
                  <dt className="text-emerald-800/70">Data</dt>
                  <dd className="mt-0.5 font-mono font-semibold text-emerald-950 tabular-nums">
                    {formatDateBR(vehicle.sale.saleDate)}
                  </dd>
                </div>
                <div>
                  <dt className="text-emerald-800/70">Pagamento</dt>
                  <dd className="mt-0.5 font-semibold text-emerald-950">
                    {PAYMENT_METHOD_LABELS[vehicle.sale.paymentMethod]}
                  </dd>
                </div>
                <div>
                  <dt className="text-emerald-800/70">Comprador</dt>
                  <dd className="mt-0.5 font-semibold text-emerald-950">
                    {vehicle.sale.buyerName}
                  </dd>
                </div>
                <div>
                  <dt className="text-emerald-800/70">Vendedor</dt>
                  <dd className="mt-0.5 font-semibold text-emerald-950">
                    {vehicle.sale.salesperson}
                  </dd>
                </div>
                {managerMode && (
                  <div>
                    <dt className="text-emerald-800/70">Lucro</dt>
                    <dd className="mt-0.5 font-mono text-sm font-bold text-emerald-950 tabular-nums">
                      {formatBRL(
                        roundBrl(vehicle.sale.salePrice - pricing.totalInvested)
                      )}
                    </dd>
                  </div>
                )}
              </dl>
            </section>
          )}

          {/* Status Quick Control */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-y border-slate-100 py-3">
            <div className="flex items-center gap-2.5">
              <span className="text-xs font-medium text-slate-500">Status:</span>
              {vehicle.status === 'vendido' || !canEdit ? (
                <span className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-800">
                  {VEHICLE_STATUS_LABELS[vehicle.status]}
                </span>
              ) : (
                <select
                  id="modal-status-select"
                  aria-label="Status do veículo"
                  value={vehicle.status}
                  onChange={(e) =>
                    onChangeStatus(vehicle.id, e.target.value as VehicleStatus)
                  }
                  className="cursor-pointer rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-900 focus:border-slate-900 focus:outline-none"
                >
                  <option value="em_preparacao">
                    {VEHICLE_STATUS_LABELS.em_preparacao}
                  </option>
                  <option value="disponivel">
                    {VEHICLE_STATUS_LABELS.disponivel}
                  </option>
                </select>
              )}
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={managerMode}
              onClick={() => setManagerMode((prev) => !prev)}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-1 text-xs font-medium transition-colors ${
                managerMode
                  ? 'border-slate-900 bg-slate-900 text-white'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              {managerMode ? (
                <LockOpen className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <Lock className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>Modo Gerente</span>
            </button>
          </div>

          {/* Improvements */}
          <div>
            <div className="flex items-center gap-2">
              <Wrench className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
              <h3 className="text-xs font-semibold text-slate-500">
                Preparação ({vehicle.expenses.length})
              </h3>
            </div>

            {vehicle.expenses.length === 0 ? (
              <p className="mt-2 text-xs text-slate-400">
                Nenhum serviço cadastrado.
              </p>
            ) : (
              <ul className="mt-2 divide-y divide-slate-100">
                {vehicle.expenses.map((expense) => (
                  <li
                    key={expense.id}
                    className="flex items-center justify-between gap-4 py-2 text-sm"
                  >
                    <div className="flex items-center gap-2">
                      <CheckCircle2
                        className="h-3.5 w-3.5 shrink-0 text-emerald-600"
                        aria-hidden="true"
                      />
                      <span className="text-slate-800">
                        {expense.description || 'Serviço de preparação'}
                      </span>
                      <span className="text-xs text-slate-400">
                        · {EXPENSE_CATEGORY_LABELS[expense.category]}
                      </span>
                    </div>

                    {managerMode && (
                      <span className="shrink-0 font-mono text-xs font-semibold text-slate-700 tabular-nums">
                        {formatBRL(expense.amount)}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Manager Mode Breakdown */}
          {managerMode && (
            <section
              aria-label="Detalhamento financeiro do gerente"
              className="border-t border-slate-100 pt-4"
            >
              <h3 className="text-xs font-semibold text-slate-500">
                Custos Internos
              </h3>
              <dl className="mt-3 grid grid-cols-2 gap-4 sm:grid-cols-3">
                <div>
                  <dt className="text-xs text-slate-400">Aquisição</dt>
                  <dd className="mt-0.5 font-mono text-sm font-semibold text-slate-900 tabular-nums">
                    {formatBRL(vehicle.purchaseCost)}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-400">Despesas</dt>
                  <dd className="mt-0.5 font-mono text-sm font-semibold text-slate-900 tabular-nums">
                    {formatBRL(pricing.expensesTotal)}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-400">Total Investido</dt>
                  <dd className="mt-0.5 font-mono text-sm font-bold text-slate-900 tabular-nums">
                    {formatBRL(pricing.totalInvested)}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-400">Lucro Mínimo</dt>
                  <dd className="mt-0.5 font-mono text-sm font-semibold text-amber-700 tabular-nums">
                    +{formatBRL(vehicle.minProfit)}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-400">Lucro Ideal</dt>
                  <dd className="mt-0.5 font-mono text-sm font-semibold text-emerald-700 tabular-nums">
                    +{formatBRL(vehicle.idealProfit)}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-400">Folga Negociação</dt>
                  <dd className="mt-0.5 font-mono text-sm font-semibold text-slate-700 tabular-nums">
                    {formatBRL(pricing.negotiationMargin)}
                  </dd>
                </div>
              </dl>
            </section>
          )}
        </div>

        {/* Footer */}
        <div className="border-t border-slate-200 bg-slate-50 px-5 pt-3.5 pb-[calc(0.875rem+env(safe-area-inset-bottom))] sm:px-6 sm:py-4">
          {revertError && (
            <p role="alert" className="mb-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-800">
              {revertError}
            </p>
          )}
          <div className="flex flex-wrap items-center justify-between gap-3">
            {canEdit ? (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={reverting}
                  onClick={() => {
                    onClose();
                    onEditCosts(vehicle);
                  }}
                  className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-100 hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
                  <span>
                    {vehicle.status === 'vendido' ? 'Ver Ficha / Custos' : 'Editar Custos e Margens'}
                  </span>
                </button>

                {isAdmin && vehicle.status === 'vendido' && onEditSale && (
                  <button
                    type="button"
                    disabled={reverting}
                    onClick={() => onEditSale(vehicle)}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-100 hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Editar Venda</span>
                  </button>
                )}

                {isAdmin && vehicle.status === 'vendido' && onRevertSale && (
                  confirmingRevert ? (
                    <div className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5">
                      <button
                        type="button"
                        disabled={reverting}
                        onClick={() => {
                          setReverting(true);
                          setRevertError(null);
                          void onRevertSale(vehicle.id)
                            .then(() => {
                              onClose();
                            })
                            .catch((err) => {
                              setRevertError(
                                err instanceof Error && err.message
                                  ? err.message
                                  : 'Não foi possível estornar a venda.'
                              );
                              setConfirmingRevert(false);
                            })
                            .finally(() => {
                              setReverting(false);
                            });
                        }}
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-md bg-red-600 px-2.5 py-1 text-xs font-semibold text-white transition-colors hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        {reverting ? (
                          <>
                            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                            <span>Estornando...</span>
                          </>
                        ) : (
                          <span>Confirmar estorno</span>
                        )}
                      </button>
                      <button
                        type="button"
                        disabled={reverting}
                        onClick={() => setConfirmingRevert(false)}
                        className="cursor-pointer px-2 py-1 text-xs font-medium text-slate-600 hover:text-slate-900 disabled:opacity-50"
                      >
                        Cancelar
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setRevertError(null);
                        setConfirmingRevert(true);
                      }}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3.5 py-2 text-sm font-semibold text-red-700 transition-colors hover:bg-red-50"
                    >
                      <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Estornar Venda</span>
                    </button>
                  )
                )}
              </div>
            ) : (
              <span className="text-xs text-slate-400">Modo somente leitura</span>
            )}

            <div className="flex flex-wrap items-center gap-2.5">
              {canEdit && vehicle.status !== 'vendido' && onRegisterSale && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onRegisterSale(vehicle);
                  }}
                  className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-emerald-800"
                >
                  <ReceiptText className="h-4 w-4" aria-hidden="true" />
                  <span>Registrar Venda</span>
                </button>
              )}

              <button
                type="button"
                disabled={reverting}
                onClick={onClose}
                className="cursor-pointer rounded-lg bg-slate-900 px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Fechar
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
