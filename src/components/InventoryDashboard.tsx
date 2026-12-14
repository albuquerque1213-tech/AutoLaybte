import { useState } from 'react';
import { Database, LayoutGrid, List, Loader2, Plus, RotateCcw } from 'lucide-react';
import { VEHICLE_STATUS_LABELS, type Vehicle, type VehicleStatus } from '../types/vehicle';
import {
  calculateInventoryKPIs,
  calculateVehiclePricing,
  formatBRL,
  formatMileage,
  searchVehicles,
} from '../utils/pricing';
import { MercosulPlate } from './MercosulPlate';
import { SpotlightSearch } from './SpotlightSearch';
import { VehicleCard } from './VehicleCard';

interface InventoryDashboardProps {
  vehicles: Vehicle[];
  loading?: boolean;
  seeding?: boolean;
  localImportCount?: number;
  canCreate?: boolean;
  canEdit?: boolean;
  canSeed?: boolean;
  onInspectVehicle: (vehicle: Vehicle) => void;
  onEditVehicle: (vehicle: Vehicle) => void;
  onNewVehicle: () => void;
  onResetSeed: () => void;
  onImportLocal?: () => void;
}

type StatusFilterOption = VehicleStatus | 'todos';
type ViewMode = 'grade' | 'lista';

export function InventoryDashboard({
  vehicles,
  loading = false,
  seeding = false,
  localImportCount = 0,
  canCreate = true,
  canEdit = true,
  canSeed = true,
  onInspectVehicle,
  onEditVehicle,
  onNewVehicle,
  onResetSeed,
  onImportLocal,
}: InventoryDashboardProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilterOption>('todos');
  const [viewMode, setViewMode] = useState<ViewMode>('grade');
  const [confirmingReset, setConfirmingReset] = useState(false);

  const kpis = calculateInventoryKPIs(vehicles);
  const spotlightMatches = searchVehicles(vehicles, searchQuery, 'todos');
  const gridVehicles = searchVehicles(vehicles, searchQuery, statusFilter);

  const filterTabs: { id: StatusFilterOption; label: string; count: number }[] = [
    { id: 'todos', label: 'Todos', count: kpis.totalCount },
    { id: 'disponivel', label: 'Disponíveis', count: kpis.availableCount },
    { id: 'em_preparacao', label: 'Preparação', count: kpis.prepCount },
    { id: 'vendido', label: 'Vendidos', count: kpis.soldCount },
  ];

  return (
    <div className="space-y-6">
      {/* Minimalist Search Header */}
      <div className="space-y-4 pt-1 text-center">
        <h1 className="font-display text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
          Estoque e Consulta Rápida
        </h1>
        <SpotlightSearch
          query={searchQuery}
          onQueryChange={setSearchQuery}
          matches={spotlightMatches}
          onSelectVehicle={onInspectVehicle}
        />
      </div>

      {/* Unified Minimalist KPI Strip */}
      <section
        aria-label="Indicadores do estoque"
        className="grid grid-cols-1 divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white sm:grid-cols-3 sm:divide-x sm:divide-y-0"
      >
        <div className="px-5 py-4">
          <span className="block text-xs text-slate-500">Ativos no pátio</span>
          <div className="mt-1 flex items-baseline justify-between gap-2">
            <span
              data-testid="kpi-active-count"
              className="font-mono text-xl font-bold text-slate-900 tabular-nums"
            >
              {kpis.activeCount}
            </span>
            <span className="text-xs text-slate-400 tabular-nums">
              {kpis.availableCount} prontos · {kpis.prepCount} prep.
            </span>
          </div>
        </div>

        <div className="px-5 py-4">
          <span className="block text-xs text-slate-500">Capital investido</span>
          <span
            data-testid="kpi-total-capital"
            className="mt-1 block font-mono text-xl font-bold text-slate-900 tabular-nums"
          >
            {formatBRL(kpis.totalCapitalInvested)}
          </span>
        </div>

        <div className="px-5 py-4">
          <span className="block text-xs text-slate-500">Lucro estimado (meta)</span>
          <div className="mt-1 flex items-baseline justify-between gap-2">
            <span
              data-testid="kpi-ideal-profit"
              className="font-mono text-xl font-bold text-emerald-700 tabular-nums"
            >
              {formatBRL(kpis.estimatedIdealProfit)}
            </span>
            <span className="text-xs text-slate-400 tabular-nums">
              Piso {formatBRL(kpis.estimatedMinProfit)}
            </span>
          </div>
        </div>
      </section>

      {/* Filter Bar + View Toggle */}
      <section aria-label="Lista de veículos em estoque" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div
            role="tablist"
            aria-label="Filtrar veículos por status"
            className="flex flex-wrap items-center gap-1 rounded-lg border border-slate-200 bg-slate-100/70 p-1"
          >
            {filterTabs.map((tab) => {
              const isActive = statusFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setStatusFilter(tab.id)}
                  className={`cursor-pointer whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                    isActive
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab.label}{' '}
                  <span className="ml-0.5 font-mono text-[11px] text-slate-400 tabular-nums">
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-3">
            <span className="text-xs text-slate-400 tabular-nums">
              {gridVehicles.length}/{vehicles.length}
            </span>
            <div
              role="group"
              aria-label="Modo de visualização"
              className="flex items-center gap-0.5 rounded-lg border border-slate-200 bg-white p-0.5"
            >
              <button
                type="button"
                onClick={() => setViewMode('grade')}
                aria-label="Visualização em grade"
                aria-pressed={viewMode === 'grade'}
                className={`cursor-pointer rounded-md p-1.5 transition-colors ${
                  viewMode === 'grade'
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode('lista')}
                aria-label="Visualização em lista"
                aria-pressed={viewMode === 'lista'}
                className={`cursor-pointer rounded-md p-1.5 transition-colors ${
                  viewMode === 'lista'
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                <List className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>

        {/* Vehicle Grid, Compact List, Loading, or Empty State */}
        {loading && vehicles.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-xl border border-slate-200 bg-white px-6 py-12 text-center">
            <Loader2 className="h-5 w-5 animate-spin text-slate-400" aria-hidden="true" />
            <p className="mt-3 text-xs font-medium text-slate-500">
              Carregando veículos do estoque...
            </p>
          </div>
        ) : gridVehicles.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-white px-6 py-12 text-center">
            <p className="font-display text-sm font-semibold text-slate-900">
              {vehicles.length === 0
                ? 'Seu estoque no Firebase está vazio'
                : 'Nenhum veículo encontrado'}
            </p>
            {vehicles.length === 0 && (
              <p className="mx-auto mt-1.5 max-w-md text-xs text-slate-500">
                Cadastre o primeiro veículo ou carregue veículos de exemplo para explorar os painéis.
              </p>
            )}
            <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
              {(searchQuery || statusFilter !== 'todos') && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setStatusFilter('todos');
                  }}
                  className="cursor-pointer rounded-lg border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  Limpar filtros
                </button>
              )}
              {canCreate && (
                <button
                  type="button"
                  onClick={onNewVehicle}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-slate-800"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Novo Veículo</span>
                </button>
              )}
              {canSeed && vehicles.length === 0 && (
                <button
                  type="button"
                  disabled={seeding}
                  onClick={onResetSeed}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {seeding ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <Database className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
                  )}
                  <span>Carregar 6 veículos de exemplo</span>
                </button>
              )}
              {canSeed && vehicles.length === 0 && localImportCount > 0 && onImportLocal && (
                <button
                  type="button"
                  disabled={seeding}
                  onClick={onImportLocal}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <span>Importar {localImportCount} salvos localmente</span>
                </button>
              )}
            </div>
          </div>
        ) : viewMode === 'grade' ? (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
            {gridVehicles.map((vehicle) => (
              <VehicleCard
                key={vehicle.id}
                vehicle={vehicle}
                canEdit={canEdit}
                onInspect={onInspectVehicle}
                onEditCosts={onEditVehicle}
              />
            ))}
          </div>
        ) : (
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-100 text-xs font-medium text-slate-500">
                    <th scope="col" className="px-4 py-3">Placa</th>
                    <th scope="col" className="px-4 py-3">Veículo</th>
                    <th scope="col" className="px-4 py-3">Status</th>
                    <th scope="col" className="px-4 py-3 text-right">Sugerido</th>
                    <th scope="col" className="px-4 py-3 text-right">Mínimo</th>
                    <th scope="col" className="px-4 py-3 text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {gridVehicles.map((vehicle) => {
                    const pricing = calculateVehiclePricing(vehicle);
                    const statusTone =
                      vehicle.status === 'disponivel'
                        ? 'text-emerald-700'
                        : vehicle.status === 'em_preparacao'
                          ? 'text-amber-700'
                          : 'text-slate-500';
                    return (
                      <tr key={vehicle.id} className="hover:bg-slate-50/60">
                        <td className="px-4 py-3">
                          <MercosulPlate plate={vehicle.plate} size="sm" />
                        </td>
                        <td className="px-4 py-3">
                          <span className="block font-medium text-slate-900">
                            {vehicle.brand} {vehicle.model}
                          </span>
                          <span className="block text-xs text-slate-400 tabular-nums">
                            {vehicle.yearFab}/{vehicle.yearModel} · {formatMileage(vehicle.mileage)} · {vehicle.color}
                          </span>
                        </td>
                        <td className={`whitespace-nowrap px-4 py-3 text-xs font-medium ${statusTone}`}>
                          {VEHICLE_STATUS_LABELS[vehicle.status]}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-right font-mono text-sm font-bold text-emerald-700 tabular-nums">
                          {formatBRL(pricing.suggestedPrice)}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-right font-mono text-sm font-semibold text-amber-700 tabular-nums">
                          {formatBRL(pricing.minPrice)}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-3">
                            <button
                              type="button"
                              onClick={() => onInspectVehicle(vehicle)}
                              className="cursor-pointer text-xs font-semibold text-slate-900 hover:underline"
                            >
                              Consultar
                            </button>
                            {canEdit && (
                              <button
                                type="button"
                                onClick={() => onEditVehicle(vehicle)}
                                aria-label={`Editar custos de ${vehicle.brand} ${vehicle.model}`}
                                className="cursor-pointer text-xs font-medium text-slate-500 hover:text-slate-900"
                              >
                                Custos
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>

      {/* Quiet Footer */}
      <footer className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-200 pt-5 pb-4 text-xs text-slate-400">
        <span>Sincronizado na nuvem com Firebase Firestore</span>

        {canSeed &&
          (confirmingReset ? (
            <div className="flex items-center gap-2">
              <span className="font-medium text-slate-700">
                Adicionar veículos de exemplo?
              </span>
              <button
                type="button"
                disabled={seeding}
                onClick={() => {
                  onResetSeed();
                  setConfirmingReset(false);
                  setSearchQuery('');
                  setStatusFilter('todos');
                }}
                className="cursor-pointer rounded bg-slate-900 px-2.5 py-1 font-medium text-white hover:bg-slate-800 disabled:opacity-50"
              >
                Confirmar
              </button>
              <button
                type="button"
                onClick={() => setConfirmingReset(false)}
                className="cursor-pointer rounded border border-slate-200 bg-white px-2.5 py-1 font-medium text-slate-600 hover:bg-slate-50"
              >
                Cancelar
              </button>
            </div>
          ) : (
            <button
              type="button"
              disabled={seeding}
              onClick={() => setConfirmingReset(true)}
              className="inline-flex cursor-pointer items-center gap-1.5 text-slate-400 transition-colors hover:text-slate-700 disabled:opacity-50"
            >
              <RotateCcw className="h-3 w-3" aria-hidden="true" />
              <span>Carregar exemplos</span>
            </button>
          ))}
      </footer>
    </div>
  );
}
