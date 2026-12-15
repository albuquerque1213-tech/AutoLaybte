import { useState } from 'react';
import { Eye, Plus } from 'lucide-react';
import { PAYMENT_METHOD_LABELS, type Vehicle } from '../types/vehicle';
import { formatBRL, formatDateBR } from '../utils/pricing';
import {
  SALE_PERIOD_LABELS,
  calculateSalesDashboardMetrics,
  filterVehiclesBySalePeriod,
  getUniqueSalespeople,
  type SalePeriodFilter,
} from '../utils/sales';
import { MercosulPlate } from './MercosulPlate';

interface SalesDashboardViewProps {
  vehicles: Vehicle[];
  canEdit?: boolean;
  onInspectVehicle: (vehicle: Vehicle) => void;
  onOpenRegisterSale: () => void;
}

export function SalesDashboardView({
  vehicles,
  canEdit = true,
  onInspectVehicle,
  onOpenRegisterSale,
}: SalesDashboardViewProps) {
  const [salespersonFilter, setSalespersonFilter] = useState<string>('todos');
  const [periodFilter, setPeriodFilter] = useState<SalePeriodFilter>('todos');
  const salespeople = getUniqueSalespeople(vehicles);
  const periodVehicles = filterVehiclesBySalePeriod(vehicles, periodFilter);
  const metrics = calculateSalesDashboardMetrics(periodVehicles, salespersonFilter);

  const hasAvailableToSell = vehicles.some((v) => v.status !== 'vendido');
  const maxSaleScale = Math.max(
    ...metrics.soldItems.map((item) => Math.max(item.salePrice, item.totalInvested)),
    1
  );

  return (
    <div className="space-y-6 pb-8">
      {/* Minimal Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
        <h1 className="font-display text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
          Vendas
        </h1>

        <div className="flex w-full flex-wrap items-center gap-2.5 sm:w-auto">
          <select
            id="sales-period-filter"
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

          {salespeople.length > 0 && (
            <select
              id="salesperson-filter"
              aria-label="Filtrar por vendedor"
              value={salespersonFilter}
              onChange={(e) => setSalespersonFilter(e.target.value)}
              className="min-h-[40px] flex-1 cursor-pointer rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 focus:border-slate-900 focus:outline-none sm:min-h-0 sm:flex-initial"
            >
              <option value="todos">Todos os vendedores</option>
              {salespeople.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
          )}

          {canEdit && (
            <button
              type="button"
              onClick={onOpenRegisterSale}
              disabled={!hasAvailableToSell}
              className="inline-flex min-h-[40px] w-full cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-medium text-white transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50 sm:min-h-0 sm:w-auto"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Registrar Venda</span>
            </button>
          )}
        </div>
      </div>

      {/* Unified 4-Column Hairline KPI Bar */}
      <section
        aria-label="Indicadores de vendas"
        className="grid grid-cols-1 divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white sm:grid-cols-2 sm:divide-x lg:grid-cols-4 lg:divide-y-0"
      >
        <div className="px-5 py-4">
          <span className="block text-xs text-slate-500">Faturamento</span>
          <p
            data-testid="sales-kpi-revenue"
            className="mt-1 font-mono text-xl font-bold text-slate-900 tabular-nums"
          >
            {formatBRL(metrics.totalRevenue)}
          </p>
          <span className="mt-0.5 block text-xs text-slate-400 tabular-nums">
            {metrics.soldCount} {metrics.soldCount === 1 ? 'venda' : 'vendas'}
          </span>
        </div>

        <div className="px-5 py-4">
          <span className="block text-xs text-slate-500">Lucro líquido</span>
          <p
            data-testid="sales-kpi-profit"
            className="mt-1 font-mono text-xl font-bold text-emerald-700 tabular-nums"
          >
            {formatBRL(metrics.totalNetProfit)}
          </p>
          <span className="mt-0.5 block text-xs text-slate-400 tabular-nums">
            Margem {metrics.averageMarginPercent.toFixed(1).replace('.', ',')}%
          </span>
        </div>

        <div className="px-5 py-4">
          <span className="block text-xs text-slate-500">Ticket médio</span>
          <p
            data-testid="sales-kpi-ticket"
            className="mt-1 font-mono text-xl font-bold text-slate-900 tabular-nums"
          >
            {formatBRL(metrics.averageTicket)}
          </p>
          <span className="mt-0.5 block text-xs text-slate-400 tabular-nums">
            Lucro {formatBRL(metrics.averageProfitPerCar)} / carro
          </span>
        </div>

        <div className="px-5 py-4">
          <span className="block text-xs text-slate-500">Giro do estoque</span>
          <p
            data-testid="sales-kpi-conversion"
            className="mt-1 font-mono text-xl font-bold text-slate-900 tabular-nums"
          >
            {metrics.conversionRatePercent.toFixed(1).replace('.', ',')}%
          </p>
          <span className="mt-0.5 block text-xs text-slate-400 tabular-nums">
            {metrics.activeStockCount} ativos
          </span>
        </div>
      </section>

      {metrics.soldItems.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white px-6 py-12 text-center">
          <p className="font-display text-sm font-semibold text-slate-900">
            {periodFilter !== 'todos' || salespersonFilter !== 'todos'
              ? 'Nenhuma venda encontrada neste filtro'
              : 'Nenhuma venda registrada'}
          </p>
          {periodFilter !== 'todos' || salespersonFilter !== 'todos' ? (
            <button
              type="button"
              onClick={() => {
                setPeriodFilter('todos');
                setSalespersonFilter('todos');
              }}
              className="mt-3 cursor-pointer rounded-lg border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Limpar filtros
            </button>
          ) : (
            canEdit &&
            hasAvailableToSell && (
              <button
                type="button"
                onClick={onOpenRegisterSale}
                className="mt-4 inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-slate-800"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Registrar Venda</span>
              </button>
            )
          )}
        </div>
      ) : (
        <>
          {/* Analytics Split */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-start">
            {/* Left 7 cols: Cost vs Profit */}
            <section
              aria-label="Custo versus lucro por veículo vendido"
              className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-7"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3.5">
                <h2 className="text-xs font-semibold text-slate-500">
                  Custo vs. Lucro
                </h2>
                <div className="flex items-center gap-3 text-xs text-slate-500">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-xs bg-slate-400" aria-hidden="true" />
                    <span>Custo</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-xs bg-emerald-600" aria-hidden="true" />
                    <span>Lucro</span>
                  </span>
                </div>
              </div>

              <div className="mt-4 space-y-4">
                {metrics.soldItems.map((item) => {
                  const costPct = Math.min(
                    100,
                    Math.max(0, (item.totalInvested / maxSaleScale) * 100)
                  );
                  const profitPct = Math.min(
                    100 - costPct,
                    Math.max(0, (item.netProfit / maxSaleScale) * 100)
                  );
                  return (
                    <div key={item.vehicle.id} className="space-y-1">
                      <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs">
                        <span className="font-display text-sm font-semibold text-slate-900">
                          {item.vehicle.brand} {item.vehicle.model}
                        </span>
                        <span className="font-mono text-slate-500 tabular-nums">
                          {formatBRL(item.salePrice)} ·{' '}
                          <strong className="text-emerald-700">
                            +{formatBRL(item.netProfit)}
                          </strong>
                        </span>
                      </div>

                      <div className="flex h-2.5 w-full overflow-hidden rounded bg-slate-100">
                        <div
                          className="h-full bg-slate-400"
                          style={{ width: `${costPct}%` }}
                          title={`Custo Total: ${formatBRL(item.totalInvested)}`}
                        />
                        {item.netProfit > 0 && (
                          <div
                            className="h-full bg-emerald-600"
                            style={{ width: `${profitPct}%` }}
                            title={`Lucro Líquido: ${formatBRL(item.netProfit)}`}
                          />
                        )}
                      </div>

                      <div className="flex items-center justify-between text-[11px] text-slate-400 tabular-nums">
                        <span>Investido {formatBRL(item.totalInvested)}</span>
                        <span>
                          {item.metIdealTarget
                            ? 'Meta ideal'
                            : item.metMinFloor
                              ? 'Acima do piso'
                              : 'Abaixo do piso'}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Right 5 cols: Unified Hairline Salesperson & Payment Card */}
            <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white lg:col-span-5">
              <section aria-label="Ranking por vendedor" className="p-5">
                <h2 className="text-xs font-semibold text-slate-500">
                  Vendedores
                </h2>

                <ul className="mt-3 divide-y divide-slate-100">
                  {metrics.bySalesperson.map((seller, idx) => (
                    <li
                      key={seller.salesperson}
                      className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-slate-900">
                          {idx + 1}. {seller.salesperson}
                        </p>
                        <p className="text-xs text-slate-400 tabular-nums">
                          {seller.unitsSold} {seller.unitsSold === 1 ? 'venda' : 'vendas'} ·{' '}
                          {formatBRL(seller.totalRevenue)}
                        </p>
                      </div>
                      <span className="shrink-0 font-mono text-sm font-semibold text-emerald-700 tabular-nums">
                        {formatBRL(seller.totalProfit)}
                      </span>
                    </li>
                  ))}
                </ul>
              </section>

              <section aria-label="Vendas por forma de pagamento" className="p-5">
                <h2 className="text-xs font-semibold text-slate-500">
                  Pagamentos
                </h2>

                <ul className="mt-3 divide-y divide-slate-100">
                  {metrics.byPaymentMethod.map((pay) => (
                    <li
                      key={pay.method}
                      className="flex items-center justify-between gap-3 py-2 text-sm first:pt-0 last:pb-0"
                    >
                      <span className="text-slate-700">
                        {pay.label}{' '}
                        <span className="font-mono text-xs text-slate-400">
                          ({pay.count})
                        </span>
                      </span>
                      <span className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
                        {formatBRL(pay.totalRevenue)}
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            </div>
          </div>

          {/* Sales History Table */}
          <section
            aria-label="Histórico de vendas realizadas"
            className="overflow-hidden rounded-xl border border-slate-200 bg-white"
          >
            <div className="border-b border-slate-100 px-5 py-3.5">
              <h2 className="text-xs font-semibold text-slate-500">
                Vendas Realizadas ({metrics.soldItems.length})
              </h2>
            </div>

            {/* Mobile Compact Sales List */}
            <ul className="divide-y divide-slate-100 sm:hidden">
              {metrics.soldItems.map((item) => (
                <li key={item.vehicle.id} className="p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <span className="block font-mono text-[11px] text-slate-400 tabular-nums">
                        {formatDateBR(item.saleDate)} · {item.salesperson}
                      </span>
                      <p className="mt-0.5 truncate font-display text-sm font-bold text-slate-900">
                        {item.vehicle.brand} {item.vehicle.model}
                      </p>
                      <p className="mt-0.5 truncate text-xs text-slate-500">
                        {item.buyerName} · {PAYMENT_METHOD_LABELS[item.paymentMethod]}
                      </p>
                    </div>
                    <MercosulPlate plate={item.vehicle.plate} size="sm" />
                  </div>

                  <div className="mt-3 flex items-center justify-between gap-3 border-t border-slate-100 pt-2.5 text-xs tabular-nums">
                    <div className="flex items-center gap-4">
                      <div>
                        <span className="block text-[10px] text-slate-400">Venda</span>
                        <span className="font-mono font-semibold text-slate-900">
                          {formatBRL(item.salePrice)}
                        </span>
                      </div>
                      <div>
                        <span className="block text-[10px] text-slate-400">Lucro</span>
                        <span
                          className={`font-mono font-bold ${
                            item.netProfit >= 0 ? 'text-emerald-700' : 'text-red-600'
                          }`}
                        >
                          {item.netProfit >= 0 ? '+' : ''}
                          {formatBRL(item.netProfit)}
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => onInspectVehicle(item.vehicle)}
                      aria-label={`Ver detalhes de venda de ${item.vehicle.brand} ${item.vehicle.model}`}
                      className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Detalhes</span>
                    </button>
                  </div>
                </li>
              ))}
            </ul>

            <div className="hidden overflow-x-auto sm:block">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/60 font-semibold text-slate-500">
                    <th scope="col" className="px-2 py-2.5">
                      Data
                    </th>
                    <th scope="col" className="min-w-[160px] px-2 py-2.5">
                      Veículo
                    </th>
                    <th scope="col" className="px-2 py-2.5">
                      Placa
                    </th>
                    <th scope="col" className="px-2 py-2.5">
                      Comprador
                    </th>
                    <th scope="col" className="px-2 py-2.5">
                      Vendedor
                    </th>
                    <th scope="col" className="px-2 py-2.5">
                      Pagamento
                    </th>
                    <th scope="col" className="px-2 py-2.5 text-right">
                      Custo
                    </th>
                    <th scope="col" className="px-2 py-2.5 text-right">
                      Venda
                    </th>
                    <th scope="col" className="px-2 py-2.5 text-right">
                      Lucro
                    </th>
                    <th scope="col" className="px-2 py-2.5 text-right">
                      <span className="sr-only">Ação</span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {metrics.soldItems.map((item) => (
                    <tr key={item.vehicle.id} className="hover:bg-slate-50/60">
                      <td className="whitespace-nowrap px-2 py-3 font-mono text-slate-500 tabular-nums">
                        {formatDateBR(item.saleDate)}
                      </td>
                      <td className="px-2 py-3">
                        <span className="block text-[13px] leading-snug font-semibold text-slate-900">
                          {item.vehicle.brand} {item.vehicle.model}
                        </span>
                        <span className="block text-[11px] text-slate-400">
                          {item.vehicle.yearFab}/{item.vehicle.yearModel} · {item.vehicle.color}
                        </span>
                      </td>
                      <td className="px-2 py-3">
                        <MercosulPlate plate={item.vehicle.plate} size="sm" />
                      </td>
                      <td className="whitespace-nowrap px-2 py-3 text-slate-700">
                        {item.buyerName}
                      </td>
                      <td className="whitespace-nowrap px-2 py-3 text-slate-700">
                        {item.salesperson}
                      </td>
                      <td className="whitespace-nowrap px-2 py-3 text-slate-500">
                        {PAYMENT_METHOD_LABELS[item.paymentMethod]}
                      </td>
                      <td className="whitespace-nowrap px-2 py-3 text-right font-mono text-slate-500 tabular-nums">
                        {formatBRL(item.totalInvested)}
                      </td>
                      <td className="whitespace-nowrap px-2 py-3 text-right font-mono font-semibold text-slate-900 tabular-nums">
                        {formatBRL(item.salePrice)}
                      </td>
                      <td
                        className={`whitespace-nowrap px-2 py-3 text-right font-mono font-bold tabular-nums ${
                          item.netProfit >= 0 ? 'text-emerald-700' : 'text-red-600'
                        }`}
                      >
                        {item.netProfit >= 0 ? '+' : ''}
                        {formatBRL(item.netProfit)}
                      </td>
                      <td className="whitespace-nowrap px-2 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => onInspectVehicle(item.vehicle)}
                          aria-label={`Ver detalhes de venda de ${item.vehicle.brand} ${item.vehicle.model}`}
                          title="Ver detalhes"
                          className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-md text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
                        >
                          <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
