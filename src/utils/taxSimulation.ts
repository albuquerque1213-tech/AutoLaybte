import { roundBrl } from './pricing';

export type TaxSector =
  | 'anexo_1'
  | 'anexo_2'
  | 'anexo_3'
  | 'anexo_4'
  | 'anexo_5';

export type SimplesAnexoKey = 'anexo_1' | 'anexo_2' | 'anexo_3' | 'anexo_4' | 'anexo_5';

export interface TaxSectorInfo {
  id: TaxSector;
  label: string;
  shortLabel: string;
  description: string;
  taxType: 'icms' | 'iss';
  subjectToFactorR: boolean;
}

export const TAX_SECTORS: TaxSectorInfo[] = [
  {
    id: 'anexo_1',
    label: 'Comércio (Anexo I)',
    shortLabel: 'Comércio',
    description: 'Lojas, varejo, revenda de veículos e mercadorias',
    taxType: 'icms',
    subjectToFactorR: false,
  },
  {
    id: 'anexo_2',
    label: 'Indústria (Anexo II)',
    shortLabel: 'Indústria',
    description: 'Fábricas, manufatura e transformação industrial',
    taxType: 'icms',
    subjectToFactorR: false,
  },
  {
    id: 'anexo_3',
    label: 'Serviços Gerais / Instalação / Manutenção (Anexo III)',
    shortLabel: 'Serviços Gerais',
    description: 'Oficinas, instalação, manutenção, estética automotiva e locação',
    taxType: 'iss',
    subjectToFactorR: false,
  },
  {
    id: 'anexo_4',
    label: 'Engenharia / Construção / Advocacia / Limpeza (Anexo IV)',
    shortLabel: 'Anexo IV',
    description: 'Atividades com CPP recolhida separadamente do DAS',
    taxType: 'iss',
    subjectToFactorR: false,
  },
  {
    id: 'anexo_5',
    label: 'Serviços Intelectuais / Tecnologia / Consultoria (Anexo V / Fator R)',
    shortLabel: 'Tecnologia / Consultoria',
    description: 'Desenvolvimento de software, TI, consultoria e auditoria',
    taxType: 'iss',
    subjectToFactorR: true,
  },
];

interface SimplesBracket {
  maxRbt12: number;
  nominalRate: number; // decimal e.g. 0.135
  deduction: number;
  shares: {
    irpj: number;
    csll: number;
    cofins: number;
    pis: number;
    cpp: number;
    issOrIcms: number;
    ipi?: number;
  };
}

// Tabelas vigentes da Lei Complementar 123/2006 (Anexos I a V)
const SIMPLES_TABLES: Record<SimplesAnexoKey, SimplesBracket[]> = {
  anexo_1: [
    { maxRbt12: 180000, nominalRate: 0.04, deduction: 0, shares: { irpj: 0.055, csll: 0.035, cofins: 0.1274, pis: 0.0276, cpp: 0.415, issOrIcms: 0.34 } },
    { maxRbt12: 360000, nominalRate: 0.073, deduction: 5940, shares: { irpj: 0.055, csll: 0.035, cofins: 0.1274, pis: 0.0276, cpp: 0.415, issOrIcms: 0.34 } },
    { maxRbt12: 720000, nominalRate: 0.095, deduction: 13860, shares: { irpj: 0.055, csll: 0.035, cofins: 0.1274, pis: 0.0276, cpp: 0.42, issOrIcms: 0.335 } },
    { maxRbt12: 1800000, nominalRate: 0.107, deduction: 22500, shares: { irpj: 0.055, csll: 0.035, cofins: 0.1274, pis: 0.0276, cpp: 0.42, issOrIcms: 0.335 } },
    { maxRbt12: 3600000, nominalRate: 0.143, deduction: 87300, shares: { irpj: 0.055, csll: 0.035, cofins: 0.1274, pis: 0.0276, cpp: 0.42, issOrIcms: 0.335 } },
    { maxRbt12: 4800000, nominalRate: 0.19, deduction: 378000, shares: { irpj: 0.135, csll: 0.1, cofins: 0.2827, pis: 0.0613, cpp: 0.421, issOrIcms: 0 } },
  ],
  anexo_2: [
    { maxRbt12: 180000, nominalRate: 0.045, deduction: 0, shares: { irpj: 0.055, csll: 0.035, cofins: 0.1151, pis: 0.0249, cpp: 0.375, ipi: 0.075, issOrIcms: 0.32 } },
    { maxRbt12: 360000, nominalRate: 0.078, deduction: 5940, shares: { irpj: 0.055, csll: 0.035, cofins: 0.1151, pis: 0.0249, cpp: 0.375, ipi: 0.075, issOrIcms: 0.32 } },
    { maxRbt12: 720000, nominalRate: 0.1, deduction: 13860, shares: { irpj: 0.055, csll: 0.035, cofins: 0.1151, pis: 0.0249, cpp: 0.375, ipi: 0.075, issOrIcms: 0.32 } },
    { maxRbt12: 1800000, nominalRate: 0.112, deduction: 22500, shares: { irpj: 0.055, csll: 0.035, cofins: 0.1151, pis: 0.0249, cpp: 0.375, ipi: 0.075, issOrIcms: 0.32 } },
    { maxRbt12: 3600000, nominalRate: 0.147, deduction: 85500, shares: { irpj: 0.055, csll: 0.035, cofins: 0.1151, pis: 0.0249, cpp: 0.375, ipi: 0.075, issOrIcms: 0.32 } },
    { maxRbt12: 4800000, nominalRate: 0.3, deduction: 720000, shares: { irpj: 0.085, csll: 0.075, cofins: 0.2096, pis: 0.0454, cpp: 0.235, ipi: 0.35, issOrIcms: 0 } },
  ],
  anexo_3: [
    { maxRbt12: 180000, nominalRate: 0.06, deduction: 0, shares: { irpj: 0.04, csll: 0.035, cofins: 0.1282, pis: 0.0278, cpp: 0.434, issOrIcms: 0.335 } },
    { maxRbt12: 360000, nominalRate: 0.112, deduction: 9360, shares: { irpj: 0.04, csll: 0.035, cofins: 0.1405, pis: 0.0305, cpp: 0.434, issOrIcms: 0.32 } },
    { maxRbt12: 720000, nominalRate: 0.135, deduction: 17640, shares: { irpj: 0.04, csll: 0.035, cofins: 0.1364, pis: 0.0296, cpp: 0.434, issOrIcms: 0.325 } },
    { maxRbt12: 1800000, nominalRate: 0.16, deduction: 35640, shares: { irpj: 0.04, csll: 0.035, cofins: 0.1364, pis: 0.0296, cpp: 0.434, issOrIcms: 0.325 } },
    { maxRbt12: 3600000, nominalRate: 0.21, deduction: 125640, shares: { irpj: 0.04, csll: 0.035, cofins: 0.1282, pis: 0.0278, cpp: 0.434, issOrIcms: 0.335 } },
    { maxRbt12: 4800000, nominalRate: 0.33, deduction: 648000, shares: { irpj: 0.35, csll: 0.15, cofins: 0.1603, pis: 0.0347, cpp: 0.305, issOrIcms: 0 } },
  ],
  anexo_4: [
    { maxRbt12: 180000, nominalRate: 0.045, deduction: 0, shares: { irpj: 0.188, csll: 0.152, cofins: 0.1767, pis: 0.0383, cpp: 0, issOrIcms: 0.445 } },
    { maxRbt12: 360000, nominalRate: 0.09, deduction: 8100, shares: { irpj: 0.198, csll: 0.152, cofins: 0.2055, pis: 0.0445, cpp: 0, issOrIcms: 0.4 } },
    { maxRbt12: 720000, nominalRate: 0.102, deduction: 12420, shares: { irpj: 0.208, csll: 0.152, cofins: 0.1973, pis: 0.0427, cpp: 0, issOrIcms: 0.4 } },
    { maxRbt12: 1800000, nominalRate: 0.14, deduction: 39780, shares: { irpj: 0.178, csll: 0.192, cofins: 0.189, pis: 0.041, cpp: 0, issOrIcms: 0.4 } },
    { maxRbt12: 3600000, nominalRate: 0.22, deduction: 183780, shares: { irpj: 0.188, csll: 0.192, cofins: 0.1808, pis: 0.0392, cpp: 0, issOrIcms: 0.4 } },
    { maxRbt12: 4800000, nominalRate: 0.33, deduction: 828000, shares: { irpj: 0.535, csll: 0.215, cofins: 0.2055, pis: 0.0445, cpp: 0, issOrIcms: 0 } },
  ],
  anexo_5: [
    { maxRbt12: 180000, nominalRate: 0.155, deduction: 0, shares: { irpj: 0.25, csll: 0.15, cofins: 0.141, pis: 0.0305, cpp: 0.2885, issOrIcms: 0.14 } },
    { maxRbt12: 360000, nominalRate: 0.18, deduction: 4500, shares: { irpj: 0.23, csll: 0.15, cofins: 0.141, pis: 0.0305, cpp: 0.2785, issOrIcms: 0.17 } },
    { maxRbt12: 720000, nominalRate: 0.195, deduction: 9900, shares: { irpj: 0.24, csll: 0.15, cofins: 0.1492, pis: 0.0323, cpp: 0.2385, issOrIcms: 0.19 } },
    { maxRbt12: 1800000, nominalRate: 0.205, deduction: 17100, shares: { irpj: 0.21, csll: 0.15, cofins: 0.1574, pis: 0.0341, cpp: 0.2385, issOrIcms: 0.21 } },
    { maxRbt12: 3600000, nominalRate: 0.23, deduction: 62100, shares: { irpj: 0.23, csll: 0.125, cofins: 0.141, pis: 0.0305, cpp: 0.2385, issOrIcms: 0.235 } },
    { maxRbt12: 4800000, nominalRate: 0.305, deduction: 540000, shares: { irpj: 0.35, csll: 0.155, cofins: 0.1644, pis: 0.0356, cpp: 0.295, issOrIcms: 0 } },
  ],
};

export interface TaxSimulationInput {
  includeSimples: boolean;
  includePresumido: boolean;
  monthlyRevenue: number;
  rbt12: number;
  monthlyPayroll: number;
  sector: TaxSector;
  issRate: number; // percent e.g. 5
  icmsRate: number; // percent e.g. 18
  patronalRate: number; // percent e.g. 27.8
}

export interface TaxBreakdown {
  irpj: number;
  csll: number;
  pis: number;
  cofins: number;
  issOrIcms: number;
  cppOrInss: number;
  ipi: number;
}

export interface SimplesSimulationResult {
  appliedAnexo: SimplesAnexoKey;
  appliedAnexoLabel: string;
  bracketIndex: number; // 1..6
  nominalRate: number; // percentage e.g. 13.5
  deduction: number;
  effectiveDasRate: number; // percentage e.g. 9.3
  effectiveTotalRate: number; // percentage including CPP outside DAS for Anexo IV
  factorR: number; // percentage e.g. 28.57
  qualifiedForFactorR: boolean;
  dasMonthly: number;
  cppOutsideDas: number;
  totalTax: number;
  netBalance: number;
  exceedsLimit: boolean;
  breakdown: TaxBreakdown;
}

export interface PresumidoSimulationResult {
  irpjPresumptionRate: number; // percentage e.g. 32 or 8
  csllPresumptionRate: number; // percentage e.g. 32 or 12
  irpjBase: number;
  csllBase: number;
  irpjBaseTax: number;
  irpjAdditional: number;
  totalTax: number;
  effectiveTotalRate: number; // percentage
  netBalance: number;
  breakdown: TaxBreakdown;
}

export interface TaxSimulationOutput {
  simples: SimplesSimulationResult;
  presumido: PresumidoSimulationResult;
  bestRegime: 'simples' | 'presumido' | 'tie' | null;
  monthlySavings: number;
  annualSavings: number;
  municipalOrStateLabel: 'ISS' | 'ICMS';
}

export const DEFAULT_TAX_INPUT: TaxSimulationInput = {
  includeSimples: true,
  includePresumido: true,
  monthlyRevenue: 35000,
  rbt12: 420000,
  monthlyPayroll: 10000,
  sector: 'anexo_5',
  issRate: 5,
  icmsRate: 18,
  patronalRate: 27.8,
};

const ANEXO_DISPLAY_NAMES: Record<SimplesAnexoKey, string> = {
  anexo_1: 'Anexo I (Comércio)',
  anexo_2: 'Anexo II (Indústria)',
  anexo_3: 'Anexo III (Serviços)',
  anexo_4: 'Anexo IV (Serviços c/ CPP à parte)',
  anexo_5: 'Anexo V (Serviços Intelectuais)',
};

export function calculateSimplesNacional(input: TaxSimulationInput): SimplesSimulationResult {
  const revenue = Math.max(0, input.monthlyRevenue || 0);
  const rbt12 = Math.max(0, input.rbt12 || 0);
  const payroll12 = Math.max(0, (input.monthlyPayroll || 0) * 12);
  const patronalDecimal = Math.max(0, input.patronalRate || 0) / 100;

  const factorRDecimal = rbt12 > 0 ? payroll12 / rbt12 : 0;
  const factorRPercent = Math.round(factorRDecimal * 10000) / 100;

  let appliedAnexo: SimplesAnexoKey = input.sector;
  const qualifiedForFactorR = input.sector === 'anexo_5' && factorRDecimal >= 0.28;
  if (qualifiedForFactorR) {
    appliedAnexo = 'anexo_3';
  }

  const table = SIMPLES_TABLES[appliedAnexo];
  const exceedsLimit = rbt12 > 4800000;

  let bracketIndex = table.findIndex((b) => rbt12 <= b.maxRbt12);
  if (bracketIndex === -1) {
    bracketIndex = table.length - 1;
  }
  const bracket = table[bracketIndex];

  let effectiveDasDecimal = bracket.nominalRate;
  if (rbt12 > 0) {
    const computed = (rbt12 * bracket.nominalRate - bracket.deduction) / rbt12;
    effectiveDasDecimal = Math.max(0, computed);
  }

  const dasMonthly = roundBrl(revenue * effectiveDasDecimal);

  const irpj = roundBrl(dasMonthly * bracket.shares.irpj);
  const csll = roundBrl(dasMonthly * bracket.shares.csll);
  const cofins = roundBrl(dasMonthly * bracket.shares.cofins);
  const pis = roundBrl(dasMonthly * bracket.shares.pis);
  const ipi = roundBrl(dasMonthly * (bracket.shares.ipi ?? 0));
  const issOrIcms = roundBrl(dasMonthly * bracket.shares.issOrIcms);

  const cppInsideDas = roundBrl(dasMonthly - (irpj + csll + cofins + pis + ipi + issOrIcms));
  const cppOutsideDas =
    appliedAnexo === 'anexo_4'
      ? roundBrl(Math.max(0, input.monthlyPayroll || 0) * patronalDecimal)
      : 0;

  const cppOrInss = roundBrl(cppInsideDas + cppOutsideDas);
  const totalTax = roundBrl(dasMonthly + cppOutsideDas);

  const effectiveDasRate = Math.round(effectiveDasDecimal * 10000) / 100;
  const effectiveTotalRate =
    revenue > 0 ? Math.round((totalTax / revenue) * 10000) / 100 : 0;
  const netBalance = roundBrl(Math.max(0, revenue - totalTax));

  return {
    appliedAnexo,
    appliedAnexoLabel: ANEXO_DISPLAY_NAMES[appliedAnexo],
    bracketIndex: bracketIndex + 1,
    nominalRate: Math.round(bracket.nominalRate * 10000) / 100,
    deduction: bracket.deduction,
    effectiveDasRate,
    effectiveTotalRate,
    factorR: factorRPercent,
    qualifiedForFactorR,
    dasMonthly,
    cppOutsideDas,
    totalTax,
    netBalance,
    exceedsLimit,
    breakdown: {
      irpj,
      csll,
      pis,
      cofins,
      issOrIcms,
      cppOrInss,
      ipi,
    },
  };
}

export function calculateLucroPresumido(input: TaxSimulationInput): PresumidoSimulationResult {
  const revenue = Math.max(0, input.monthlyRevenue || 0);
  const payroll = Math.max(0, input.monthlyPayroll || 0);
  const isGoods = input.sector === 'anexo_1' || input.sector === 'anexo_2';

  const irpjPresumptionRate = isGoods ? 8 : 32;
  const csllPresumptionRate = isGoods ? 12 : 32;

  const irpjBase = roundBrl(revenue * (irpjPresumptionRate / 100));
  const csllBase = roundBrl(revenue * (csllPresumptionRate / 100));

  const irpjBaseTax = roundBrl(irpjBase * 0.15);
  const irpjAdditional = irpjBase > 20000 ? roundBrl((irpjBase - 20000) * 0.1) : 0;
  const irpj = roundBrl(irpjBaseTax + irpjAdditional);
  const csll = roundBrl(csllBase * 0.09);

  const pis = roundBrl(revenue * 0.0065);
  const cofins = roundBrl(revenue * 0.03);

  const municipalOrStateRate = isGoods
    ? Math.max(0, input.icmsRate || 0)
    : Math.max(0, input.issRate || 0);
  const issOrIcms = roundBrl(revenue * (municipalOrStateRate / 100));

  const patronalDecimal = Math.max(0, input.patronalRate || 0) / 100;
  const cppOrInss = roundBrl(payroll * patronalDecimal);

  const totalTax = roundBrl(irpj + csll + pis + cofins + issOrIcms + cppOrInss);
  const effectiveTotalRate =
    revenue > 0 ? Math.round((totalTax / revenue) * 10000) / 100 : 0;
  const netBalance = roundBrl(Math.max(0, revenue - totalTax));

  return {
    irpjPresumptionRate,
    csllPresumptionRate,
    irpjBase,
    csllBase,
    irpjBaseTax,
    irpjAdditional,
    totalTax,
    effectiveTotalRate,
    netBalance,
    breakdown: {
      irpj,
      csll,
      pis,
      cofins,
      issOrIcms,
      cppOrInss,
      ipi: 0,
    },
  };
}

export function simulateTaxComparison(input: TaxSimulationInput): TaxSimulationOutput {
  const simples = calculateSimplesNacional(input);
  const presumido = calculateLucroPresumido(input);

  const sectorInfo = TAX_SECTORS.find((s) => s.id === input.sector);
  const municipalOrStateLabel: 'ISS' | 'ICMS' =
    sectorInfo?.taxType === 'icms' ? 'ICMS' : 'ISS';

  let bestRegime: 'simples' | 'presumido' | 'tie' | null = null;
  let monthlySavings = 0;
  let annualSavings = 0;

  if (input.includeSimples && input.includePresumido) {
    const diff = roundBrl(Math.abs(simples.totalTax - presumido.totalTax));
    if (diff < 0.01) {
      bestRegime = 'tie';
    } else if (simples.totalTax < presumido.totalTax) {
      bestRegime = 'simples';
      monthlySavings = diff;
      annualSavings = roundBrl(diff * 12);
    } else {
      bestRegime = 'presumido';
      monthlySavings = diff;
      annualSavings = roundBrl(diff * 12);
    }
  }

  return {
    simples,
    presumido,
    bestRegime,
    monthlySavings,
    annualSavings,
    municipalOrStateLabel,
  };
}

export function formatPercentBR(value: number): string {
  return `${new Intl.NumberFormat('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value)}%`;
}

export function buildTaxSummaryClipboardText(
  input: TaxSimulationInput,
  output: TaxSimulationOutput,
  formatCurrency: (val: number) => string
): string {
  const sectorLabel =
    TAX_SECTORS.find((s) => s.id === input.sector)?.label ?? input.sector;
  const lines: string[] = [
    'SIMULAÇÃO TRIBUTÁRIA — AUTOGESTOR PRO',
    `Setor: ${sectorLabel}`,
    `Faturamento Mensal: ${formatCurrency(input.monthlyRevenue)} | RBT12: ${formatCurrency(input.rbt12)}`,
    `Folha + Pró-labore: ${formatCurrency(input.monthlyPayroll)}`,
    '',
  ];

  if (input.includeSimples) {
    lines.push(
      `[Simples Nacional - ${output.simples.appliedAnexoLabel}]`,
      `• Imposto Total Mensal: ${formatCurrency(output.simples.totalTax)} (${formatPercentBR(output.simples.effectiveTotalRate)})`,
      `• Saldo Líquido Estimado: ${formatCurrency(output.simples.netBalance)}`
    );
    if (input.sector === 'anexo_5') {
      lines.push(
        `• Fator R: ${formatPercentBR(output.simples.factorR)} (${output.simples.qualifiedForFactorR ? 'Enquadrado no Anexo III' : 'Mantido no Anexo V'})`
      );
    }
    lines.push('');
  }

  if (input.includePresumido) {
    lines.push(
      '[Lucro Presumido]',
      `• Imposto Total Mensal: ${formatCurrency(output.presumido.totalTax)} (${formatPercentBR(output.presumido.effectiveTotalRate)})`,
      `• Saldo Líquido Estimado: ${formatCurrency(output.presumido.netBalance)}`,
      ''
    );
  }

  if (output.bestRegime === 'simples' || output.bestRegime === 'presumido') {
    const winnerName =
      output.bestRegime === 'simples' ? 'Simples Nacional' : 'Lucro Presumido';
    lines.push(
      `Opção mais econômica: ${winnerName}`,
      `Economia estimada: ${formatCurrency(output.monthlySavings)}/mês (${formatCurrency(output.annualSavings)}/ano)`
    );
  }

  lines.push('', '* Valores estimativos para fins de simulação gerencial.');
  return lines.join('\n');
}
