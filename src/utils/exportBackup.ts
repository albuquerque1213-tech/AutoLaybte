import * as XLSX from 'xlsx';
import { ROLE_LABELS, type AllowedUser } from '../types/auth';
import {
  EXPENSE_CATEGORY_LABELS,
  PAYMENT_METHOD_LABELS,
  VEHICLE_STATUS_LABELS,
  type Vehicle,
} from '../types/vehicle';
import { calculateOwnerDashboardMetrics } from './ownerDashboard';
import {
  calculateFipeDifferencePercent,
  calculateMarginPercent,
  calculateVehiclePricing,
  formatPlateDisplay,
  roundBrl,
} from './pricing';

export interface BackupSummary {
  vehiclesCount: number;
  expensesCount: number;
  salesCount: number;
  usersCount: number;
}

export interface BuildBackupWorkbookParams {
  vehicles: Vehicle[];
  allowedUsers: AllowedUser[];
  exportedBy?: string;
  exportedAt?: Date;
}

export interface BuildBackupWorkbookResult {
  workbook: XLSX.WorkBook;
  filename: string;
  summary: BackupSummary;
}

const VEHICLE_HEADERS = [
  'ID',
  'Placa',
  'Marca',
  'Modelo',
  'Ano Fab.',
  'Ano Mod.',
  'Cor',
  'Quilometragem (km)',
  'Data de Entrada',
  'Status',
  'Tabela FIPE (R$)',
  'Diferença vs FIPE (%)',
  'Valor de Compra (R$)',
  'Qtd. Despesas',
  'Total Despesas (R$)',
  'Total Investido (R$)',
  'Lucro Mínimo (R$)',
  'Lucro Ideal (R$)',
  'Preço Mínimo / Piso (R$)',
  'Preço Sugerido / Meta (R$)',
  'Valor da Venda (R$)',
  'Data da Venda',
  'Comprador',
  'Vendedor',
  'Forma de Pagamento',
  'Lucro Realizado (R$)',
  'URL da Foto',
  'Resumo das Despesas',
] as const;

const EXPENSE_HEADERS = [
  'ID Veículo',
  'Placa',
  'Veículo',
  'Status do Veículo',
  'ID Despesa',
  'Categoria',
  'Descrição',
  'Valor (R$)',
] as const;

const SALE_HEADERS = [
  'ID Veículo',
  'Data da Venda',
  'Placa',
  'Veículo',
  'Comprador',
  'Vendedor',
  'Forma de Pagamento',
  'Total Investido (R$)',
  'Preço Sugerido (R$)',
  'Valor Vendido (R$)',
  'Lucro Líquido (R$)',
  'Margem (%)',
] as const;

const USER_HEADERS = [
  'Nome',
  'E-mail Google',
  'Nível de Acesso',
  'Descrição do Nível',
  'Status',
  'Admin Master',
] as const;

function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

export function formatBackupFilename(date: Date): string {
  const year = date.getFullYear();
  const month = pad2(date.getMonth() + 1);
  const day = pad2(date.getDate());
  const hours = pad2(date.getHours());
  const minutes = pad2(date.getMinutes());
  return `backup-autolaybte-${year}-${month}-${day}_${hours}-${minutes}.xlsx`;
}

function formatExportTimestamp(date: Date): string {
  const day = pad2(date.getDate());
  const month = pad2(date.getMonth() + 1);
  const year = date.getFullYear();
  const hours = pad2(date.getHours());
  const minutes = pad2(date.getMinutes());
  return `${day}/${month}/${year} ${hours}:${minutes}`;
}

function makeSheetWithWidths<T extends Record<string, unknown>>(
  rows: T[],
  headers: readonly string[],
  widths: number[]
): XLSX.WorkSheet {
  const sheet = XLSX.utils.json_to_sheet(rows, { header: [...headers] });
  sheet['!cols'] = widths.map((wch) => ({ wch }));
  return sheet;
}

export function buildBackupWorkbook({
  vehicles,
  allowedUsers,
  exportedBy = 'Administrador',
  exportedAt = new Date(),
}: BuildBackupWorkbookParams): BuildBackupWorkbookResult {
  const referenceDateISO = `${exportedAt.getFullYear()}-${pad2(exportedAt.getMonth() + 1)}-${pad2(exportedAt.getDate())}`;
  const metrics = calculateOwnerDashboardMetrics(vehicles, referenceDateISO);

  const vehicleRows = vehicles.map((vehicle) => {
    const pricing = calculateVehiclePricing(vehicle);
    const hasSale = vehicle.status === 'vendido' && Boolean(vehicle.sale);
    const salePrice = hasSale && vehicle.sale ? roundBrl(vehicle.sale.salePrice) : null;
    const realizedProfit =
      salePrice !== null ? roundBrl(salePrice - pricing.totalInvested) : null;
    const referencePriceForFipe =
      salePrice !== null ? salePrice : pricing.suggestedPrice;
    const fipeDiff = calculateFipeDifferencePercent(
      referencePriceForFipe,
      vehicle.fipePrice
    );
    const expensesSummary = (vehicle.expenses || [])
      .map(
        (exp) =>
          `${EXPENSE_CATEGORY_LABELS[exp.category] ?? exp.category}: ${exp.description || 'Sem descrição'} (R$ ${roundBrl(exp.amount).toFixed(2)})`
      )
      .join(' | ');

    return {
      ID: vehicle.id,
      Placa: formatPlateDisplay(vehicle.plate),
      Marca: vehicle.brand,
      Modelo: vehicle.model,
      'Ano Fab.': vehicle.yearFab,
      'Ano Mod.': vehicle.yearModel,
      Cor: vehicle.color,
      'Quilometragem (km)': Math.max(0, Math.round(vehicle.mileage || 0)),
      'Data de Entrada': vehicle.entryDate,
      Status: VEHICLE_STATUS_LABELS[vehicle.status] ?? vehicle.status,
      'Tabela FIPE (R$)':
        typeof vehicle.fipePrice === 'number' && vehicle.fipePrice > 0
          ? roundBrl(vehicle.fipePrice)
          : null,
      'Diferença vs FIPE (%)': fipeDiff,
      'Valor de Compra (R$)': roundBrl(vehicle.purchaseCost),
      'Qtd. Despesas': (vehicle.expenses || []).length,
      'Total Despesas (R$)': pricing.expensesTotal,
      'Total Investido (R$)': pricing.totalInvested,
      'Lucro Mínimo (R$)': roundBrl(vehicle.minProfit),
      'Lucro Ideal (R$)': roundBrl(vehicle.idealProfit),
      'Preço Mínimo / Piso (R$)': pricing.minPrice,
      'Preço Sugerido / Meta (R$)': pricing.suggestedPrice,
      'Valor da Venda (R$)': salePrice,
      'Data da Venda': vehicle.sale?.saleDate ?? '',
      Comprador: vehicle.sale?.buyerName ?? '',
      Vendedor: vehicle.sale?.salesperson ?? '',
      'Forma de Pagamento': vehicle.sale
        ? (PAYMENT_METHOD_LABELS[vehicle.sale.paymentMethod] ??
            vehicle.sale.paymentMethod)
        : '',
      'Lucro Realizado (R$)': realizedProfit,
      'URL da Foto': vehicle.imageUrl ?? '',
      'Resumo das Despesas': expensesSummary,
    };
  });

  const expenseRows = vehicles.flatMap((vehicle) => {
    const vehicleLabel = `${vehicle.brand} ${vehicle.model} ${vehicle.yearFab}/${vehicle.yearModel}`;
    const plate = formatPlateDisplay(vehicle.plate);
    const statusLabel = VEHICLE_STATUS_LABELS[vehicle.status] ?? vehicle.status;

    return (vehicle.expenses || []).map((expense) => ({
      'ID Veículo': vehicle.id,
      Placa: plate,
      Veículo: vehicleLabel,
      'Status do Veículo': statusLabel,
      'ID Despesa': expense.id,
      Categoria: EXPENSE_CATEGORY_LABELS[expense.category] ?? expense.category,
      Descrição: expense.description,
      'Valor (R$)': roundBrl(expense.amount),
    }));
  });

  const saleRows = vehicles
    .filter((vehicle) => vehicle.status === 'vendido')
    .map((vehicle) => {
      const pricing = calculateVehiclePricing(vehicle);
      const salePrice = roundBrl(vehicle.sale?.salePrice ?? pricing.suggestedPrice);
      const netProfit = roundBrl(salePrice - pricing.totalInvested);
      const marginPercent = calculateMarginPercent(netProfit, salePrice);

      return {
        'ID Veículo': vehicle.id,
        'Data da Venda': vehicle.sale?.saleDate ?? '',
        Placa: formatPlateDisplay(vehicle.plate),
        Veículo: `${vehicle.brand} ${vehicle.model} ${vehicle.yearFab}/${vehicle.yearModel}`,
        Comprador: vehicle.sale?.buyerName ?? '',
        Vendedor: vehicle.sale?.salesperson ?? '',
        'Forma de Pagamento': vehicle.sale
          ? (PAYMENT_METHOD_LABELS[vehicle.sale.paymentMethod] ??
              vehicle.sale.paymentMethod)
          : '',
        'Total Investido (R$)': pricing.totalInvested,
        'Preço Sugerido (R$)': pricing.suggestedPrice,
        'Valor Vendido (R$)': salePrice,
        'Lucro Líquido (R$)': netProfit,
        'Margem (%)': marginPercent,
      };
    });

  const userRows = allowedUsers.map((account) => ({
    Nome: account.name,
    'E-mail Google': account.email,
    'Nível de Acesso': account.role,
    'Descrição do Nível': ROLE_LABELS[account.role] ?? account.role,
    Status: account.active ? 'Ativo' : 'Inativo',
    'Admin Master': account.isMaster ? 'Sim' : 'Não',
  }));

  const summaryRows = [
    { Indicador: 'Data/Hora da Exportação', Valor: formatExportTimestamp(exportedAt) },
    { Indicador: 'Exportado por', Valor: exportedBy },
    { Indicador: 'Total de Veículos Cadastrados', Valor: vehicles.length },
    { Indicador: 'Veículos Ativos no Pátio', Valor: metrics.activeCount },
    { Indicador: 'Em Preparação', Valor: metrics.prepCount },
    { Indicador: 'Disponíveis para Venda', Valor: metrics.availableCount },
    { Indicador: 'Veículos Vendidos', Valor: metrics.soldCount },
    { Indicador: 'Qtd. Total de Despesas Lançadas', Valor: expenseRows.length },
    { Indicador: 'Capital Imobilizado no Pátio (R$)', Valor: metrics.activeInvested },
    { Indicador: 'Total Geral em Despesas (R$)', Valor: metrics.totalExpensesAll },
    { Indicador: 'Faturamento Realizado (R$)', Valor: metrics.realizedRevenue },
    { Indicador: 'Lucro Realizado (R$)', Valor: metrics.realizedProfit },
    { Indicador: 'Usuários Autorizados Cadastrados', Valor: allowedUsers.length },
    {
      Indicador: 'Usuários Ativos',
      Valor: allowedUsers.filter((u) => u.active).length,
    },
  ];

  const workbook = XLSX.utils.book_new();

  XLSX.utils.book_append_sheet(
    workbook,
    makeSheetWithWidths(summaryRows, ['Indicador', 'Valor'], [36, 28]),
    'Resumo Backup'
  );
  XLSX.utils.book_append_sheet(
    workbook,
    makeSheetWithWidths(
      vehicleRows,
      VEHICLE_HEADERS,
      [
        22, 12, 14, 24, 10, 10, 14, 18, 15, 22, 16, 20, 18, 13, 18, 18, 16, 16,
        22, 22, 18, 14, 22, 18, 22, 18, 36, 48,
      ]
    ),
    'Veículos'
  );
  XLSX.utils.book_append_sheet(
    workbook,
    makeSheetWithWidths(
      expenseRows,
      EXPENSE_HEADERS,
      [22, 12, 28, 22, 18, 24, 34, 14]
    ),
    'Despesas'
  );
  XLSX.utils.book_append_sheet(
    workbook,
    makeSheetWithWidths(
      saleRows,
      SALE_HEADERS,
      [22, 14, 12, 28, 24, 18, 22, 18, 18, 18, 18, 12]
    ),
    'Vendas'
  );
  XLSX.utils.book_append_sheet(
    workbook,
    makeSheetWithWidths(userRows, USER_HEADERS, [24, 32, 16, 18, 12, 14]),
    'Usuários'
  );

  return {
    workbook,
    filename: formatBackupFilename(exportedAt),
    summary: {
      vehiclesCount: vehicleRows.length,
      expensesCount: expenseRows.length,
      salesCount: saleRows.length,
      usersCount: userRows.length,
    },
  };
}

export function exportBackupWorkbook(params: BuildBackupWorkbookParams): {
  filename: string;
  summary: BackupSummary;
} {
  const { workbook, filename, summary } = buildBackupWorkbook(params);
  XLSX.writeFile(workbook, filename);
  return { filename, summary };
}
