import { useState } from 'react';
import { ArrowUpRight, Download, Eye, Plus, SlidersHorizontal } from 'lucide-react';
import { VEHICLE_STATUS_LABELS, type Vehicle } from '../types/vehicle';
import {
  calculateOwnerDashboardMetrics,
  sortSellerRanking,
  type SellerSortKey,
} from '../utils/ownerDashboard';
import { formatBRL, formatPlateDisplay } from '../utils/pricing';
import {
  SALE_PERIOD_LABELS,
  filterVehiclesBySalePeriod,
  type SalePeriodFilter,
} from '../utils/sales';

interface OwnerDashboardViewProps {
  vehicles: Vehicle[];
  canCreate?: boolean;
  canEdit?: boolean;
  isAdmin?: boolean;
  onInspectVehicle: (vehicle: Vehicle) => void;
  onEditCosts: (vehicle: Vehicle) => void;
  onNewVehicle: () => void;
  onOpenRegisterSale: () => void;
  onNavigateTab: (tab: 'estoque' | 'vendas' | 'custos') => void;
  onExportBackup?: () => void;
}

type StockSortKey = 'dias' | 'capital' | 'margem';

export function OwnerDashboardView({
  vehicles,
  canCreate = true,
  canEdit = true,
  isAdmin = false,
  onInspectVehicle,
  onEditCosts,
  onNewVehicle,
  onOpenRegisterSale,
  onNavigateTab,
  onExportBackup,
}: OwnerDashboardViewProps) {
  const [stockSort, setStockSort] = useState<StockSortKey>('dias');
  const [sellerSort, setSellerSort] = useState<SellerSortKey>('lucro');
  const [periodFilter, setPeriodFilter] = useState<SalePeriodFilter>('todos');
  const filteredVehicles = filterVehiclesBySalePeriod(vehicles, periodFilter);
  const metrics = calculateOwnerDashboardMetrics(filteredVehicles);
  const sortedSellers = sortSellerRanking(metrics.sellerRanking, sellerSort);

  const sortedStock = [...metrics.stockItems].sort((a, b) => {
    if (stockSort === 'capital') {
      return b.pricing.totalInvested - a.pricing.totalInvested;
    }
    if (stockSort === 'margem') {
      return b.projectedMarginPercent - a.projectedMarginPercent;
    }
    return b.daysInStock - a.daysInStock;
  });

  const prepInvested = metrics.stockItems
    .filter((item) => item.vehicle.status === 'em_preparacao')
    .reduce((sum, item) => sum + item.pricing.totalInvested, 0);

  return (
    <div className="space-y-6 pb-8">
      {/* Minimal Executive Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
        <div>
          <h1 className="font-display text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            Painel de Controle
          </h1>
          <p className="mt-0.5 text-xs text-slate-500">
            Visão executiva de capital, giro do pátio, despesas e retorno da loja
          </p>
        </div>

        <div className="flex w-full flex-wrap items-center gap-2.5 sm:w-auto">
          <select
            id="owner-period-filter"
            aria-label="Filtrar período de vendas"
            value={periodFilter}
            onChange={(e) => setPeriodFilter(e.target.value as SalePeriodFilter)}
            className="min-h-[40px] flex-1 cursor-pointer rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 focus:border-slate-900 focus:outline-none sm:min-h-0 sm:flex-initial"
          >
            {Object.entries(SALE_PERIOD_LABELS).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>

          {isAdmin && onExportBackup && (
            <button
              type="button"
              onClick={onExportBackup}
              title="Baixar planilha completa (.xlsx) de backup"
              className="inline-flex min-h-[40px] cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 hover:text-slate-900 sm:min-h-0"
            >
              <Download className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
              <span>Exportar Dados</span>
            </button>
          )}

          {canEdit && (
            <button
              type="button"
              onClick={onOpenRegisterSale}
              disabled={metrics.activeCount === 0}
              className="inline-flex min-h-[40px] w-full cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-medium text-white transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50 sm:min-h-0 sm:w-auto"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Registrar Venda</span>
            </button>
          )}
        </div>
      </div>

      {/* Unified 4-Column Executive KPI Bar */}
      <section
        aria-label="Indicadores executivos da loja"
        className="grid grid-cols-1 divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white sm:grid-cols-2 sm:divide-x lg:grid-cols-4 lg:divide-y-0"
      >
        <div className="px-5 py-4">
          <span className="block text-xs text-slate-500">Capital imobilizado</span>
          <p
            data-testid="owner-kpi-capital"
            className="mt-1 font-mono text-xl font-bold text-slate-900 tabular-nums"
          >
            {formatBRL(metrics.activeInvested)}
          </p>
          <span className="mt-0.5 block text-xs text-slate-400 tabular-nums">
            {metrics.activeCount} {metrics.activeCount === 1 ? 'ativo' : 'ativos'} · VGV{' '}
            {formatBRL(metrics.potentialRevenueSuggested)}
          </span>
        </div>

        <div className="px-5 py-4">
          <span className="block text-xs text-slate-500">Lucro realizado</span>
          <p
            data-testid="owner-kpi-realized-profit"
            className={`mt-1 font-mono text-xl font-bold tabular-nums ${
              metrics.realizedProfit >= 0 ? 'text-emerald-700' : 'text-red-600'
            }`}
          >
            {formatBRL(metrics.realizedProfit)}
          </p>
          <span className="mt-0.5 block text-xs text-slate-400 tabular-nums">
            {metrics.soldCount} {metrics.soldCount === 1 ? 'venda' : 'vendas'} · Margem{' '}
            {metrics.realizedMarginPercent.toFixed(1).replace('.', ',')}%
          </span>
        </div>

        <div className="px-5 py-4">
          <span className="block text-xs text-slate-500">Lucro projetado (pátio)</span>
          <p
            data-testid="owner-kpi-projected-profit"
            className="mt-1 font-mono text-xl font-bold text-slate-900 tabular-nums"
          >
            {formatBRL(metrics.potentialIdealProfit)}
          </p>
          <span className="mt-0.5 block text-xs text-slate-400 tabular-nums">
            Piso {formatBRL(metrics.potentialMinProfit)} · Markup{' '}
            {metrics.projectedMarkupPercent.toFixed(1).replace('.', ',')}%
          </span>
        </div>

        <div className="px-5 py-4">
          <span className="block text-xs text-slate-500">Despesas de preparação</span>
          <p
            data-testid="owner-kpi-expenses"
            className="mt-1 font-mono text-xl font-bold text-slate-900 tabular-nums"
          >
            {formatBRL(metrics.totalExpensesAll)}
          </p>
          <span className="mt-0.5 block text-xs text-slate-400 tabular-nums">
            Média {formatBRL(metrics.avgExpensePerVehicle)} ·{' '}
            {metrics.expenseRatioOverPurchasePercent.toFixed(1).replace('.', ',')}% da compra
          </span>
        </div>
      </section>

      {/* Primary Row: Active Stock Health (7 cols) + Expense Breakdown & Financial Efficiency (5 cols) */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-start">
        <section
          aria-label="Saúde e giro do estoque ativo"
          className="relative min-w-0 overflow-hidden rounded-xl border border-slate-200 bg-white lg:col-span-7"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-3.5">
            <div>
              <h2 className="text-xs font-semibold text-slate-500">
                Giro e Capital no Pátio ({metrics.activeCount})
              </h2>
              <p className="mt-0.5 text-[11px] text-slate-400 tabular-nums">
                Média de pátio: {metrics.avgDaysInStock}d · Tempo médio de venda:{' '}
                {metrics.avgDaysToSell}d
              </p>
            </div>

            <div
              role="group"
              aria-label="Ordenar veículos do pátio"
              className="flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-100/70 p-0.5"
            >
              {(
                [
                  { id: 'dias', label: 'Mais dias' },
                  { id: 'capital', label: 'Maior capital' },
                  { id: 'margem', label: 'Maior margem' },
                ] as const
              ).map((option) => {
                const active = stockSort === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    onClick={() => setStockSort(option.id)}
                    aria-pressed={active}
                    className={`cursor-pointer whitespace-nowrap rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors ${
                      active
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>
          </div>

          {sortedStock.length === 0 ? (
            <div className="px-6 py-12 text-center">
              <p className="font-display text-sm font-semibold text-slate-900">
                Nenhum veículo ativo no pátio
              </p>
              {canCreate && (
                <button
                  type="button"
                  onClick={onNewVehicle}
                  className="mt-4 inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-slate-800"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Cadastrar Veículo</span>
                </button>
              )}
            </div>
          ) : (
            <>
              {/* Mobile Active Stock Health Rows */}
              <ul className="divide-y divide-slate-100 sm:hidden">
                {sortedStock.map((item) => {
                  const statusColor =
                    item.vehicle.status === 'disponivel'
                      ? 'text-emerald-700'
                      : 'text-amber-700';
                  const statusShort =
                    item.vehicle.status === 'disponivel'
                      ? 'Disponível'
                      : VEHICLE_STATUS_LABELS[item.vehicle.status];
                  const agingColor =
                    item.agingLevel === 'critico'
                      ? 'text-red-600 font-semibold'
                      : item.agingLevel === 'atencao'
                        ? 'text-amber-700 font-semibold'
                        : 'text-slate-600';
                  const agingText =
                    item.agingLevel === 'critico'
                      ? `${item.daysInStock}d · Crítico`
                      : item.agingLevel === 'atencao'
                        ? `${item.daysInStock}d · Atenção`
                        : `${item.daysInStock}d`;
                  return (
                    <li key={item.vehicle.id} className="p-4">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-slate-900">
                            {item.vehicle.brand} {item.vehicle.model}
                          </p>
                          <p className="mt-0.5 text-xs text-slate-400">
                            <span className="font-mono">{formatPlateDisplay(item.vehicle.plate)}</span>{' '}
                            · <span className={`font-medium ${statusColor}`}>{statusShort}</span>
                          </p>
                        </div>
                        <span className={`shrink-0 font-mono text-xs tabular-nums ${agingColor}`}>
                          {agingText}
                        </span>
                      </div>

                      <div className="mt-2.5 flex items-center justify-between gap-3 border-t border-slate-100 pt-2.5 text-xs tabular-nums">
                        <div className="flex items-center gap-4">
                          <div>
                            <span className="block text-[10px] text-slate-400">Investido</span>
                            <span className="font-mono text-slate-700">
                              {formatBRL(item.pricing.totalInvested)}
                            </span>
                          </div>
                          <div>
                            <span className="block text-[10px] text-slate-400">Sugerido</span>
                            <span className="font-mono font-semibold text-slate-900">
                              {formatBRL(item.pricing.suggestedPrice)}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-1">
                          {canEdit && (
                            <button
                              type="button"
                              onClick={() => onEditCosts(item.vehicle)}
                              aria-label={`Editar custos de ${item.vehicle.brand} ${item.vehicle.model}`}
                              className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
                            >
                              <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onInspectVehicle(item.vehicle)}
                            aria-label={`Consultar ${item.vehicle.brand} ${item.vehicle.model}`}
                            className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
                          >
                            <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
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
                      Veículo
                    </th>
                    <th scope="col" className="px-2.5 py-2.5 text-right">
                      Pátio
                    </th>
                    <th scope="col" className="px-2.5 py-2.5 text-right">
                      Investido
                    </th>
                    <th scope="col" className="px-2.5 py-2.5 text-right">
                      Sugerido
                    </th>
                    <th scope="col" className="relative px-3 py-2.5 text-right">
                      <span className="sr-only">Ações</span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {sortedStock.map((item) => {
                    const statusColor =
                      item.vehicle.status === 'disponivel'
                        ? 'text-emerald-700'
                        : 'text-amber-700';
                    const statusShort =
                      item.vehicle.status === 'disponivel'
                        ? 'Disponível'
                        : VEHICLE_STATUS_LABELS[item.vehicle.status];
                    const agingColor =
                      item.agingLevel === 'critico'
                        ? 'text-red-600 font-semibold'
                        : item.agingLevel === 'atencao'
                          ? 'text-amber-700 font-semibold'
                          : 'text-slate-600';
                    const agingText =
                      item.agingLevel === 'critico'
                        ? `${item.daysInStock}d · Crítico`
                        : item.agingLevel === 'atencao'
                          ? `${item.daysInStock}d · Atenção`
                          : `${item.daysInStock}d`;

                    return (
                      <tr key={item.vehicle.id} className="hover:bg-slate-50/60">
                        <td className="px-4 py-3">
                          <span className="block text-[13px] font-semibold text-slate-900">
                            {item.vehicle.brand} {item.vehicle.model}
                          </span>
                          <span className="block text-[11px] text-slate-400">
                            <span className="font-mono">{formatPlateDisplay(item.vehicle.plate)}</span>{' '}
                            ·{' '}
                            <span className={`font-medium ${statusColor}`}>{statusShort}</span>
                          </span>
                        </td>
                        <td
                          className={`whitespace-nowrap px-2.5 py-3 text-right font-mono tabular-nums ${agingColor}`}
                        >
                          {agingText}
                        </td>
                        <td className="whitespace-nowrap px-2.5 py-3 text-right font-mono text-slate-700 tabular-nums">
                          {formatBRL(item.pricing.totalInvested)}
                        </td>
                        <td className="whitespace-nowrap px-2.5 py-3 text-right">
                          <span className="block font-mono font-semibold text-slate-900 tabular-nums">
                            {formatBRL(item.pricing.suggestedPrice)}
                          </span>
                          <span className="block font-mono text-[11px] text-emerald-700 tabular-nums">
                            {item.projectedMarginPercent.toFixed(1).replace('.', ',')}% margem
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-3 py-3 text-right">
                          <div className="inline-flex items-center gap-0.5">
                            {canEdit && (
                              <button
                                type="button"
                                onClick={() => onEditCosts(item.vehicle)}
                                aria-label={`Editar custos de ${item.vehicle.brand} ${item.vehicle.model}`}
                                title="Gerenciar custos"
                                className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-md text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
                              >
                                <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => onInspectVehicle(item.vehicle)}
                              aria-label={`Consultar ${item.vehicle.brand} ${item.vehicle.model}`}
                              title="Consultar ficha"
                              className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-md text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
                            >
                              <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          </div>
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

        {/* Right 5 cols: Expense Categories + Financial Efficiency */}
        <div className="min-w-0 divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white lg:col-span-5">
          <section aria-label="Distribuição de despesas por categoria" className="p-5">
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="text-xs font-semibold text-slate-500">
                Despesas por Categoria
              </h2>
              <span className="font-mono text-xs font-semibold text-slate-900 tabular-nums">
                {formatBRL(metrics.totalExpensesAll)}
              </span>
            </div>

            {metrics.expensesByCategory.length === 0 ? (
              <p className="mt-4 text-xs text-slate-400">
                Nenhuma despesa lançada nos veículos até o momento.
              </p>
            ) : (
              <div className="mt-4 space-y-3">
                {metrics.expensesByCategory.map((cat) => (
                  <div key={cat.category} className="space-y-1">
                    <div className="flex items-baseline justify-between gap-2 text-xs">
                      <span className="font-medium text-slate-700">
                        {cat.label}{' '}
                        <span className="font-mono text-[11px] text-slate-400">
                          ({cat.count})
                        </span>
                      </span>
                      <span className="font-mono text-slate-900 tabular-nums">
                        {formatBRL(cat.totalAmount)}{' '}
                        <span className="text-[11px] text-slate-400">
                          · {cat.sharePercent.toFixed(0)}%
                        </span>
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-xs bg-slate-100">
                      <div
                        className="h-full bg-slate-800"
                        style={{ width: `${Math.min(100, Math.max(2, cat.sharePercent))}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section aria-label="Eficiência financeira e metas" className="p-5">
            <h2 className="text-xs font-semibold text-slate-500">
              Eficiência e Retorno
            </h2>

            <dl className="mt-3 divide-y divide-slate-100 text-xs">
              <div className="flex items-center justify-between gap-2 py-2.5 first:pt-0">
                <dt className="text-slate-500">ROI nas vendas concluídas</dt>
                <dd className="font-mono font-semibold text-emerald-700 tabular-nums">
                  {metrics.soldCount > 0
                    ? `+${metrics.realizedRoiPercent.toFixed(1).replace('.', ',')}%`
                    : '—'}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2 py-2.5">
                <dt className="text-slate-500">Faturamento realizado</dt>
                <dd className="font-mono font-semibold text-slate-900 tabular-nums">
                  {formatBRL(metrics.realizedRevenue)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2 py-2.5">
                <dt className="text-slate-500">Vendas dentro do piso mínimo</dt>
                <dd className="font-mono font-semibold text-slate-900 tabular-nums">
                  {metrics.soldCount > 0
                    ? `${metrics.minFloorMetCount} de ${metrics.soldCount}`
                    : '—'}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2 py-2.5">
                <dt className="text-slate-500">Vendas na meta ideal</dt>
                <dd className="font-mono font-semibold text-slate-900 tabular-nums">
                  {metrics.soldCount > 0
                    ? `${metrics.idealTargetMetCount} de ${metrics.soldCount}`
                    : '—'}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2 py-2.5 last:pb-0">
                <dt className="text-slate-500">Capital em preparação</dt>
                <dd className="font-mono font-semibold text-slate-900 tabular-nums">
                  {formatBRL(prepInvested)} · {metrics.prepCount}{' '}
                  {metrics.prepCount === 1 ? 'carro' : 'carros'}
                </dd>
              </div>
            </dl>
          </section>
        </div>
      </div>

      {/* Secondary Row: Seller Ranking (6 cols) + Brand Portfolio (6 cols) */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-start">
        <section
          aria-label="Ranking por vendedor"
          className="relative min-w-0 overflow-hidden rounded-xl border border-slate-200 bg-white lg:col-span-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-3.5">
            <div>
              <h2 className="text-xs font-semibold text-slate-500">
                Ranking por Vendedor ({sortedSellers.length})
              </h2>
              <p className="mt-0.5 text-[11px] text-slate-400 tabular-nums">
                {metrics.soldCount > 0
                  ? `${metrics.soldCount} ${metrics.soldCount === 1 ? 'venda concluída' : 'vendas concluídas'} · ${metrics.idealTargetMetCount} na meta ideal`
                  : 'Nenhuma venda registrada ainda'}
              </p>
            </div>

            <div
              role="group"
              aria-label="Ordenar ranking de vendedores"
              className="flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-100/70 p-0.5"
            >
              {(
                [
                  { id: 'lucro', label: 'Lucro' },
                  { id: 'faturamento', label: 'Faturamento' },
                  { id: 'vendas', label: 'Vendas' },
                ] as const
              ).map((option) => {
                const active = sellerSort === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    onClick={() => setSellerSort(option.id)}
                    aria-pressed={active}
                    className={`cursor-pointer whitespace-nowrap rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors ${
                      active
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>
          </div>

          {sortedSellers.length === 0 ? (
            <div className="px-6 py-10 text-center">
              <p className="text-xs text-slate-500">
                Registre a primeira venda para acompanhar o ranking da equipe.
              </p>
              {canEdit && metrics.activeCount > 0 && (
                <button
                  type="button"
                  onClick={onOpenRegisterSale}
                  className="mt-3 inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Registrar Venda</span>
                </button>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/60 font-semibold text-slate-500">
                    <th scope="col" className="w-10 px-3 py-2.5 text-center">
                      #
                    </th>
                    <th scope="col" className="px-3 py-2.5">
                      Vendedor
                    </th>
                    <th scope="col" className="px-3 py-2.5 text-right">
                      Faturamento
                    </th>
                    <th scope="col" className="px-4 py-2.5 text-right">
                      Lucro Líquido
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {sortedSellers.map((seller, index) => (
                    <tr key={seller.salesperson} className="hover:bg-slate-50/60">
                      <td className="px-3 py-3 text-center font-mono font-semibold text-slate-400 tabular-nums">
                        {index + 1}º
                      </td>
                      <td className="px-3 py-3">
                        <span className="block text-[13px] font-semibold text-slate-900">
                          {seller.salesperson}
                        </span>
                        <span className="block text-[11px] text-slate-400 tabular-nums">
                          {seller.unitsSold} {seller.unitsSold === 1 ? 'venda' : 'vendas'} · Ticket{' '}
                          {formatBRL(seller.averageTicket)}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-3 py-3 text-right">
                        <span className="block font-mono font-medium text-slate-800 tabular-nums">
                          {formatBRL(seller.totalRevenue)}
                        </span>
                        <span className="block font-mono text-[11px] text-slate-400 tabular-nums">
                          {seller.profitSharePercent.toFixed(0)}% do lucro
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right">
                        <span
                          className={`block font-mono font-semibold tabular-nums ${
                            seller.totalProfit >= 0 ? 'text-emerald-700' : 'text-red-600'
                          }`}
                        >
                          {seller.totalProfit >= 0 ? '+' : ''}
                          {formatBRL(seller.totalProfit)}
                        </span>
                        <span className="block font-mono text-[11px] text-slate-400 tabular-nums">
                          {seller.averageMarginPercent.toFixed(1).replace('.', ',')}% margem
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section
          aria-label="Desempenho por marca"
          className="relative min-w-0 overflow-hidden rounded-xl border border-slate-200 bg-white lg:col-span-6"
        >
          <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-5 py-3.5">
            <h2 className="text-xs font-semibold text-slate-500">
              Portfólio por Marca ({metrics.byBrand.length})
            </h2>
            <button
              type="button"
              onClick={() => onNavigateTab('vendas')}
              className="inline-flex cursor-pointer items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900"
            >
              <span>Ver vendas</span>
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>

          {metrics.byBrand.length === 0 ? (
            <p className="px-5 py-6 text-xs text-slate-400">
              Nenhum veículo cadastrado para agrupar por marca.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/60 font-semibold text-slate-500">
                    <th scope="col" className="px-4 py-2.5">
                      Marca
                    </th>
                    <th scope="col" className="px-3 py-2.5 text-right">
                      Ativos / Vend.
                    </th>
                    <th scope="col" className="px-3 py-2.5 text-right">
                      Capital Ativo
                    </th>
                    <th scope="col" className="px-4 py-2.5 text-right">
                      Lucro Realizado
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {metrics.byBrand.map((row) => (
                    <tr key={row.brand} className="hover:bg-slate-50/60">
                      <td className="px-4 py-2.5 font-semibold text-slate-900">{row.brand}</td>
                      <td className="px-3 py-2.5 text-right font-mono text-slate-500 tabular-nums">
                        {row.activeCount} / {row.soldCount}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono text-slate-700 tabular-nums">
                        {row.activeInvested > 0 ? formatBRL(row.activeInvested) : '—'}
                      </td>
                      <td
                        className={`px-4 py-2.5 text-right font-mono font-semibold tabular-nums ${
                          row.realizedProfit > 0
                            ? 'text-emerald-700'
                            : row.realizedProfit < 0
                              ? 'text-red-600'
                              : 'text-slate-400'
                        }`}
                      >
                        {row.soldCount > 0
                          ? `${row.realizedProfit >= 0 ? '+' : ''}${formatBRL(row.realizedProfit)}`
                          : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      {/* Tertiary Row: Operational Alerts */}
      <section
        aria-label="Pontos de atenção no pátio"
        className="rounded-xl border border-slate-200 bg-white p-5"
      >
        <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <h2 className="text-xs font-semibold text-slate-500">
            Atenção e Pendências ({metrics.alerts.length})
          </h2>
          <button
            type="button"
            onClick={() => onNavigateTab('estoque')}
            className="inline-flex cursor-pointer items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900"
          >
            <span>Ver estoque</span>
            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>

        {metrics.alerts.length === 0 ? (
          <p className="mt-4 text-xs text-slate-500">
            Nenhuma pendência crítica. O pátio está operando dentro dos prazos e margens.
          </p>
        ) : (
          <ul className="mt-2 divide-y divide-slate-100">
            {metrics.alerts.map((alert) => (
              <li
                key={alert.id}
                className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-2 last:pb-0"
              >
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold text-slate-900">
                    <span
                      className={
                        alert.severity === 'warning' ? 'text-amber-700' : 'text-slate-500'
                      }
                    >
                      {alert.severity === 'warning' ? 'Atenção · ' : 'Pendente · '}
                    </span>
                    {alert.title}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500">{alert.detail}</p>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    canEdit && alert.actionTab === 'custos'
                      ? onEditCosts(alert.vehicle)
                      : onInspectVehicle(alert.vehicle)
                  }
                  className="shrink-0 cursor-pointer rounded-md border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 transition-colors hover:bg-slate-50 hover:text-slate-900"
                >
                  {canEdit && alert.actionTab === 'custos' ? 'Abrir custos' : 'Consultar'}
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
