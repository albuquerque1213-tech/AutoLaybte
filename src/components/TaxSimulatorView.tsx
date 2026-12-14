import { useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  RotateCcw,
  TrendingDown,
} from 'lucide-react';
import { formatBRL, roundBrl } from '../utils/pricing';
import {
  buildTaxSummaryClipboardText,
  DEFAULT_TAX_INPUT,
  formatPercentBR,
  simulateTaxComparison,
  TAX_SECTORS,
  type TaxSector,
  type TaxSimulationInput,
} from '../utils/taxSimulation';
import { CurrencyInput } from './CurrencyInput';
import { TaxComparisonChart } from './TaxComparisonChart';

export function TaxSimulatorView() {
  const [input, setInput] = useState<TaxSimulationInput>(() => ({
    ...DEFAULT_TAX_INPUT,
  }));
  const [autoRbt12, setAutoRbt12] = useState(true);
  const [showCustomRates, setShowCustomRates] = useState(false);
  const [copied, setCopied] = useState(false);

  const output = simulateTaxComparison(input);
  const currentSector =
    TAX_SECTORS.find((s) => s.id === input.sector) ?? TAX_SECTORS[4];

  const handleCopySummary = async () => {
    const text = buildTaxSummaryClipboardText(input, output, formatBRL);
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      // Fallback for non-clipboard contexts
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    }
  };

  const chartRegimes = [
    ...(input.includeSimples
      ? [
          {
            key: 'simples' as const,
            label: `Simples Nacional (${output.simples.appliedAnexoLabel})`,
            taxTotal: output.simples.totalTax,
            netBalance: output.simples.netBalance,
            effectiveRate: output.simples.effectiveTotalRate,
          },
        ]
      : []),
    ...(input.includePresumido
      ? [
          {
            key: 'presumido' as const,
            label: 'Lucro Presumido',
            taxTotal: output.presumido.totalTax,
            netBalance: output.presumido.netBalance,
            effectiveRate: output.presumido.effectiveTotalRate,
          },
        ]
      : []),
  ];

  const tableRows: {
    id: string;
    label: string;
    simplesVal: number;
    presumidoVal: number;
    hidden?: boolean;
  }[] = [
    {
      id: 'irpj',
      label: 'IRPJ',
      simplesVal: output.simples.breakdown.irpj,
      presumidoVal: output.presumido.breakdown.irpj,
    },
    {
      id: 'csll',
      label: 'CSLL',
      simplesVal: output.simples.breakdown.csll,
      presumidoVal: output.presumido.breakdown.csll,
    },
    {
      id: 'pis',
      label: 'PIS',
      simplesVal: output.simples.breakdown.pis,
      presumidoVal: output.presumido.breakdown.pis,
    },
    {
      id: 'cofins',
      label: 'COFINS',
      simplesVal: output.simples.breakdown.cofins,
      presumidoVal: output.presumido.breakdown.cofins,
    },
    {
      id: 'iss-icms',
      label: output.municipalOrStateLabel,
      simplesVal: output.simples.breakdown.issOrIcms,
      presumidoVal: output.presumido.breakdown.issOrIcms,
    },
    {
      id: 'cpp-inss',
      label: 'INSS Patronal / CPP',
      simplesVal: output.simples.breakdown.cppOrInss,
      presumidoVal: output.presumido.breakdown.cppOrInss,
    },
    {
      id: 'ipi',
      label: 'IPI (Indústria)',
      simplesVal: output.simples.breakdown.ipi,
      presumidoVal: output.presumido.breakdown.ipi,
      hidden: output.simples.breakdown.ipi === 0 && output.presumido.breakdown.ipi === 0,
    },
  ];

  const hasAnyRegime = input.includeSimples || input.includePresumido;
  const bothRegimes = input.includeSimples && input.includePresumido;

  return (
    <div className="space-y-6 pb-8">
      {/* Minimal Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
        <h1 className="font-display text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
          Simulador Tributário
        </h1>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setInput({ ...DEFAULT_TAX_INPUT });
              setAutoRbt12(true);
              setShowCustomRates(false);
            }}
            className="inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Exemplo</span>
          </button>

          <button
            type="button"
            onClick={handleCopySummary}
            disabled={!hasAnyRegime}
            className="inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-medium text-white transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                <span>Copiado</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Copiar Resumo</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Main Split Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        {/* Left 4 Cols: Single Minimalist Parameter Sheet */}
        <aside
          aria-label="Parâmetros da simulação tributária"
          className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white lg:col-span-4"
        >
          {/* Regimes */}
          <section className="p-5">
            <h2 className="text-xs font-semibold text-slate-500">Regimes</h2>
            <div className="mt-3 flex flex-col gap-2.5">
              <label
                htmlFor="regime-simples-checkbox"
                className="flex cursor-pointer items-center gap-2.5 text-sm font-medium text-slate-900"
              >
                <input
                  id="regime-simples-checkbox"
                  type="checkbox"
                  checked={input.includeSimples}
                  onChange={(e) =>
                    setInput((prev) => ({ ...prev, includeSimples: e.target.checked }))
                  }
                  className="h-4 w-4 cursor-pointer rounded border-slate-300 text-slate-900 focus:ring-slate-900"
                />
                <span>Simples Nacional</span>
              </label>

              <label
                htmlFor="regime-presumido-checkbox"
                className="flex cursor-pointer items-center gap-2.5 text-sm font-medium text-slate-900"
              >
                <input
                  id="regime-presumido-checkbox"
                  type="checkbox"
                  checked={input.includePresumido}
                  onChange={(e) =>
                    setInput((prev) => ({
                      ...prev,
                      includePresumido: e.target.checked,
                    }))
                  }
                  className="h-4 w-4 cursor-pointer rounded border-slate-300 text-slate-900 focus:ring-slate-900"
                />
                <span>Lucro Presumido</span>
              </label>
            </div>
          </section>

          {/* Financial Inputs */}
          <section className="space-y-3.5 p-5">
            <h2 className="text-xs font-semibold text-slate-500">Valores (R$)</h2>

            <div>
              <label
                htmlFor="tax-monthly-revenue"
                className="block text-xs font-medium text-slate-600"
              >
                Faturamento Mensal
              </label>
              <div className="mt-1">
                <CurrencyInput
                  id="tax-monthly-revenue"
                  value={input.monthlyRevenue}
                  onChange={(val) =>
                    setInput((prev) => ({
                      ...prev,
                      monthlyRevenue: val,
                      rbt12: autoRbt12 ? roundBrl(val * 12) : prev.rbt12,
                    }))
                  }
                  placeholder="35.000,00"
                />
              </div>
              {autoRbt12 && (
                <div className="mt-1.5 flex items-center justify-between gap-2 text-[11px] text-slate-400">
                  <span className="font-mono tabular-nums">
                    RBT12 (12x): {formatBRL(input.rbt12)}
                  </span>
                  <button
                    type="button"
                    onClick={() => setAutoRbt12(false)}
                    className="cursor-pointer font-medium text-blue-600 hover:underline"
                  >
                    Personalizar
                  </button>
                </div>
              )}
            </div>

            {!autoRbt12 && (
              <div>
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="tax-rbt12"
                    className="block text-xs font-medium text-slate-600"
                  >
                    RBT12 (12 meses)
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setAutoRbt12(true);
                      setInput((prev) => ({
                        ...prev,
                        rbt12: roundBrl(prev.monthlyRevenue * 12),
                      }));
                    }}
                    className="cursor-pointer text-[11px] font-medium text-blue-600 hover:underline"
                  >
                    Usar 12x automático
                  </button>
                </div>
                <div className="mt-1">
                  <CurrencyInput
                    id="tax-rbt12"
                    value={input.rbt12}
                    onChange={(val) => setInput((prev) => ({ ...prev, rbt12: val }))}
                    placeholder="420.000,00"
                  />
                </div>
              </div>
            )}

            <div>
              <label
                htmlFor="tax-monthly-payroll"
                className="block text-xs font-medium text-slate-600"
              >
                Folha + Pró-labore
              </label>
              <div className="mt-1">
                <CurrencyInput
                  id="tax-monthly-payroll"
                  value={input.monthlyPayroll}
                  onChange={(val) =>
                    setInput((prev) => ({ ...prev, monthlyPayroll: val }))
                  }
                  placeholder="10.000,00"
                />
              </div>
            </div>
          </section>

          {/* Sector & Rates */}
          <section className="space-y-3.5 p-5">
            <h2 className="text-xs font-semibold text-slate-500">Atividade</h2>

            <div>
              <label
                htmlFor="tax-sector-select"
                className="sr-only"
              >
                Atividade
              </label>
              <select
                id="tax-sector-select"
                value={input.sector}
                onChange={(e) =>
                  setInput((prev) => ({
                    ...prev,
                    sector: e.target.value as TaxSector,
                  }))
                }
                className="w-full cursor-pointer rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
              >
                {TAX_SECTORS.map((sector) => (
                  <option key={sector.id} value={sector.id}>
                    {sector.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500">
              <span className="font-mono tabular-nums">
                {currentSector.taxType === 'iss'
                  ? `ISS ${input.issRate.toString().replace('.', ',')}%`
                  : `ICMS ${input.icmsRate.toString().replace('.', ',')}%`}{' '}
                · INSS {input.patronalRate.toString().replace('.', ',')}%
              </span>
              <button
                type="button"
                onClick={() => setShowCustomRates((prev) => !prev)}
                aria-expanded={showCustomRates}
                className="cursor-pointer font-medium text-blue-600 hover:underline"
              >
                {showCustomRates ? 'Ocultar alíquotas' : 'Ajustar alíquotas'}
              </button>
            </div>

            {showCustomRates && (
              <div className="grid grid-cols-2 gap-3 pt-1">
                {currentSector.taxType === 'iss' ? (
                  <div>
                    <label
                      htmlFor="tax-iss-rate"
                      className="block text-xs font-medium text-slate-600"
                    >
                      ISS (%)
                    </label>
                    <input
                      id="tax-iss-rate"
                      type="number"
                      min={2}
                      max={5}
                      step={0.5}
                      value={input.issRate}
                      onChange={(e) => {
                        const val = Number.parseFloat(e.target.value || '0');
                        setInput((prev) => ({
                          ...prev,
                          issRate: Number.isFinite(val)
                            ? Math.min(5, Math.max(0, val))
                            : 0,
                        }));
                      }}
                      className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-sm text-slate-900 tabular-nums focus:border-slate-900 focus:outline-none"
                    />
                  </div>
                ) : (
                  <div>
                    <label
                      htmlFor="tax-icms-rate"
                      className="block text-xs font-medium text-slate-600"
                    >
                      ICMS (%)
                    </label>
                    <input
                      id="tax-icms-rate"
                      type="number"
                      min={0}
                      max={30}
                      step={0.5}
                      value={input.icmsRate}
                      onChange={(e) => {
                        const val = Number.parseFloat(e.target.value || '0');
                        setInput((prev) => ({
                          ...prev,
                          icmsRate: Number.isFinite(val)
                            ? Math.min(35, Math.max(0, val))
                            : 0,
                        }));
                      }}
                      className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-sm text-slate-900 tabular-nums focus:border-slate-900 focus:outline-none"
                    />
                  </div>
                )}

                <div>
                  <label
                    htmlFor="tax-patronal-rate"
                    className="block text-xs font-medium text-slate-600"
                  >
                    INSS Patr. (%)
                  </label>
                  <input
                    id="tax-patronal-rate"
                    type="number"
                    min={0}
                    max={40}
                    step={0.1}
                    value={input.patronalRate}
                    onChange={(e) => {
                      const val = Number.parseFloat(e.target.value || '0');
                      setInput((prev) => ({
                        ...prev,
                        patronalRate: Number.isFinite(val)
                          ? Math.min(45, Math.max(0, val))
                          : 0,
                      }));
                    }}
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-sm text-slate-900 tabular-nums focus:border-slate-900 focus:outline-none"
                  />
                </div>
              </div>
            )}
          </section>
        </aside>

        {/* Right 8 Cols: Results */}
        <div className="space-y-5 lg:col-span-8">
          {!hasAnyRegime ? (
            <div className="rounded-xl border border-slate-200 bg-white px-6 py-12 text-center">
              <p className="font-display text-sm font-semibold text-slate-900">
                Selecione ao menos um regime
              </p>
              <button
                type="button"
                onClick={() =>
                  setInput((prev) => ({
                    ...prev,
                    includeSimples: true,
                    includePresumido: true,
                  }))
                }
                className="mt-4 cursor-pointer rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-slate-800"
              >
                Comparar Ambos
              </button>
            </div>
          ) : (
            <>
              {input.includeSimples && output.simples.exceedsLimit && (
                <div
                  role="alert"
                  className="flex items-center gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-medium text-amber-900"
                >
                  <AlertTriangle className="h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
                  <span>
                    RBT12 acima do teto de R$ 4.800.000,00 do Simples Nacional (valor estimativo pela última faixa).
                  </span>
                </div>
              )}

              {/* Unified Summary Strip */}
              <section
                aria-label="Resumo dos regimes selecionados"
                className={`grid grid-cols-1 divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white md:divide-x md:divide-y-0 ${
                  bothRegimes ? 'md:grid-cols-3' : 'md:grid-cols-2'
                }`}
              >
                {input.includeSimples && (
                  <div data-testid="summary-card-simples" className="p-5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs text-slate-500">Simples Nacional</span>
                      <span className="font-mono text-xs font-semibold text-slate-600 tabular-nums">
                        {formatPercentBR(output.simples.effectiveTotalRate)}
                      </span>
                    </div>
                    <p
                      data-testid="simples-total-tax"
                      className={`mt-1 font-mono text-xl font-bold tabular-nums ${
                        output.bestRegime === 'simples' ? 'text-emerald-700' : 'text-slate-900'
                      }`}
                    >
                      {formatBRL(output.simples.totalTax)}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-400">
                      {output.simples.appliedAnexoLabel} · Faixa {output.simples.bracketIndex}
                    </p>
                  </div>
                )}

                {input.includePresumido && (
                  <div data-testid="summary-card-presumido" className="p-5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs text-slate-500">Lucro Presumido</span>
                      <span className="font-mono text-xs font-semibold text-slate-600 tabular-nums">
                        {formatPercentBR(output.presumido.effectiveTotalRate)}
                      </span>
                    </div>
                    <p
                      data-testid="presumido-total-tax"
                      className={`mt-1 font-mono text-xl font-bold tabular-nums ${
                        output.bestRegime === 'presumido' ? 'text-emerald-700' : 'text-slate-900'
                      }`}
                    >
                      {formatBRL(output.presumido.totalTax)}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-400">
                      {output.presumido.irpjPresumptionRate}% IRPJ / {output.presumido.csllPresumptionRate}% CSLL
                    </p>
                  </div>
                )}

                {bothRegimes && (
                  <div data-testid="summary-card-savings" className="p-5">
                    <div className="flex items-center gap-1.5 text-xs text-blue-700">
                      <TrendingDown className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>
                        {output.bestRegime === 'simples'
                          ? 'Melhor: Simples'
                          : output.bestRegime === 'presumido'
                            ? 'Melhor: Presumido'
                            : 'Empate'}
                      </span>
                    </div>
                    <p
                      data-testid="monthly-savings-value"
                      className="mt-1 font-mono text-xl font-bold text-slate-900 tabular-nums"
                    >
                      {formatBRL(output.monthlySavings)}
                      <span className="ml-1 font-sans text-xs font-normal text-slate-400">
                        /mês
                      </span>
                    </p>
                    <p className="mt-0.5 font-mono text-xs text-slate-400 tabular-nums">
                      {formatBRL(output.annualSavings)} / ano
                    </p>
                  </div>
                )}
              </section>

              {/* Fator R */}
              {input.includeSimples && currentSector.subjectToFactorR && (
                <section
                  aria-label="Indicador do Fator R"
                  data-testid="factor-r-card"
                  className="rounded-xl border border-slate-200 bg-white px-5 py-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-mono font-semibold text-slate-900 tabular-nums">
                      Fator R: {formatPercentBR(output.simples.factorR)}
                    </span>
                    {output.simples.qualifiedForFactorR ? (
                      <span className="inline-flex items-center gap-1 font-medium text-emerald-700">
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Anexo III (≥ 28%)</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 font-medium text-amber-700">
                        <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Anexo V (&lt; 28%)</span>
                      </span>
                    )}
                  </div>
                  <div className="relative mt-2.5 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className={`h-full rounded-full transition-[width] duration-200 ${
                        output.simples.qualifiedForFactorR
                          ? 'bg-emerald-600'
                          : 'bg-amber-500'
                      }`}
                      style={{
                        width: `${Math.min(100, Math.max(0, (output.simples.factorR / 40) * 100))}%`,
                      }}
                    />
                    <div
                      aria-hidden="true"
                      className="absolute top-0 bottom-0 left-[70%] w-0.5 bg-slate-900/60"
                    />
                  </div>
                </section>
              )}

              {/* Chart */}
              <TaxComparisonChart
                monthlyRevenue={input.monthlyRevenue}
                regimes={chartRegimes}
              />

              {/* Detailed Table */}
              <section
                aria-label="Detalhamento comparativo por tributo"
                className="overflow-hidden rounded-xl border border-slate-200 bg-white"
              >
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-left text-sm">
                    <thead>
                      <tr className="border-b border-slate-100 text-xs font-medium text-slate-500">
                        <th scope="col" className="px-5 py-3">
                          Tributo
                        </th>
                        {input.includeSimples && (
                          <th scope="col" className="px-5 py-3 text-right">
                            Simples Nacional
                          </th>
                        )}
                        {input.includePresumido && (
                          <th scope="col" className="px-5 py-3 text-right">
                            Lucro Presumido
                          </th>
                        )}
                        {bothRegimes && (
                          <th scope="col" className="px-5 py-3 text-right">
                            Diferença
                          </th>
                        )}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {tableRows
                        .filter((r) => !r.hidden)
                        .map((row) => {
                          const diff = roundBrl(row.presumidoVal - row.simplesVal);
                          return (
                            <tr key={row.id} className="hover:bg-slate-50/60">
                              <td className="px-5 py-2.5 text-slate-800">{row.label}</td>
                              {input.includeSimples && (
                                <td className="px-5 py-2.5 text-right font-mono text-xs text-slate-700 tabular-nums">
                                  {formatBRL(row.simplesVal)}
                                </td>
                              )}
                              {input.includePresumido && (
                                <td className="px-5 py-2.5 text-right font-mono text-xs text-slate-700 tabular-nums">
                                  {formatBRL(row.presumidoVal)}
                                </td>
                              )}
                              {bothRegimes && (
                                <td
                                  className={`px-5 py-2.5 text-right font-mono text-xs font-semibold tabular-nums ${
                                    diff > 0
                                      ? 'text-emerald-700'
                                      : diff < 0
                                        ? 'text-amber-700'
                                        : 'text-slate-400'
                                  }`}
                                >
                                  {diff > 0 ? `+${formatBRL(diff)}` : formatBRL(diff)}
                                </td>
                              )}
                            </tr>
                          );
                        })}
                    </tbody>
                    <tfoot>
                      <tr className="border-t border-slate-200 bg-slate-50/70 font-bold text-slate-900">
                        <td className="px-5 py-3">Total Mensal</td>
                        {input.includeSimples && (
                          <td className="px-5 py-3 text-right font-mono text-sm tabular-nums">
                            {formatBRL(output.simples.totalTax)}
                          </td>
                        )}
                        {input.includePresumido && (
                          <td className="px-5 py-3 text-right font-mono text-sm tabular-nums">
                            {formatBRL(output.presumido.totalTax)}
                          </td>
                        )}
                        {bothRegimes && (
                          <td className="px-5 py-3 text-right font-mono text-sm text-blue-700 tabular-nums">
                            {formatBRL(
                              roundBrl(output.presumido.totalTax - output.simples.totalTax)
                            )}
                          </td>
                        )}
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </section>
            </>
          )}

          <p className="text-[11px] text-slate-400">
            Cálculo estimativo baseado na LC 123/2006 e regras gerais do Lucro Presumido.
          </p>
        </div>
      </div>
    </div>
  );
}
