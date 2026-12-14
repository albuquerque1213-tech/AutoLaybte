import { formatBRL } from '../utils/pricing';
import { formatPercentBR } from '../utils/taxSimulation';

interface RegimeBarData {
  key: 'simples' | 'presumido';
  label: string;
  taxTotal: number;
  netBalance: number;
  effectiveRate: number;
}

interface TaxComparisonChartProps {
  monthlyRevenue: number;
  regimes: RegimeBarData[];
}

export function TaxComparisonChart({
  monthlyRevenue,
  regimes,
}: TaxComparisonChartProps) {
  if (regimes.length === 0) return null;

  const maxScale = Math.max(
    monthlyRevenue,
    ...regimes.map((r) => Math.max(r.taxTotal, r.netBalance)),
    1
  );

  return (
    <section
      aria-label="Gráfico comparativo de impostos e saldo líquido"
      className="rounded-xl border border-slate-200 bg-white p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
        <h2 className="font-display text-sm font-bold text-slate-900">
          Imposto vs. Saldo Líquido
        </h2>

        <div className="flex items-center gap-4 text-xs text-slate-500">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-xs bg-amber-500" aria-hidden="true" />
            <span>Imposto</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-xs bg-emerald-600" aria-hidden="true" />
            <span>Saldo líquido</span>
          </span>
        </div>
      </div>

      <div className="mt-4 space-y-5">
        {regimes.map((regime) => {
          const taxWidth = Math.min(100, Math.max(0, (regime.taxTotal / maxScale) * 100));
          const netWidth = Math.min(100, Math.max(0, (regime.netBalance / maxScale) * 100));

          return (
            <div key={regime.key} className="space-y-2">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <span className="text-xs font-semibold text-slate-900">
                  {regime.label}
                </span>
                <span className="font-mono text-xs text-slate-400 tabular-nums">
                  {formatPercentBR(regime.effectiveRate)}
                </span>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-500">Imposto</span>
                  <span className="font-mono font-semibold text-amber-800 tabular-nums">
                    {formatBRL(regime.taxTotal)}
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full bg-amber-500 transition-[width] duration-200"
                    style={{ width: `${taxWidth}%` }}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-500">Saldo líquido</span>
                  <span className="font-mono font-semibold text-emerald-800 tabular-nums">
                    {formatBRL(regime.netBalance)}
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full bg-emerald-600 transition-[width] duration-200"
                    style={{ width: `${netWidth}%` }}
                  />
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
