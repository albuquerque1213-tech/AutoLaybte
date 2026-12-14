import {
  EXPENSE_CATEGORY_LABELS,
  type ExpenseCategory,
  type Vehicle,
  type VehiclePricingSummary,
} from '../types/vehicle';
import { calculateMarginPercent, calculateVehiclePricing, roundBrl } from './pricing';

export type AgingLevel = 'normal' | 'atencao' | 'critico';

export interface ActiveStockHealthItem {
  vehicle: Vehicle;
  pricing: VehiclePricingSummary;
  daysInStock: number;
  projectedMarginPercent: number;
  expensesRatioPercent: number;
  agingLevel: AgingLevel;
}

export interface CategoryExpenseSummary {
  category: ExpenseCategory;
  label: string;
  count: number;
  totalAmount: number;
  sharePercent: number;
}

export interface BrandPerformanceSummary {
  brand: string;
  activeCount: number;
  soldCount: number;
  activeInvested: number;
  realizedRevenue: number;
  realizedProfit: number;
}

export type SellerSortKey = 'lucro' | 'faturamento' | 'vendas';

export interface SellerRankingSummary {
  salesperson: string;
  unitsSold: number;
  totalRevenue: number;
  totalProfit: number;
  averageTicket: number;
  averageMarginPercent: number;
  idealTargetMetCount: number;
  profitSharePercent: number;
}

export interface OwnerAlert {
  id: string;
  vehicle: Vehicle;
  severity: 'warning' | 'info';
  title: string;
  detail: string;
  actionTab: 'custos' | 'inspect';
}

export interface OwnerDashboardMetrics {
  referenceDate: string;
  totalVehicles: number;
  activeCount: number;
  availableCount: number;
  prepCount: number;
  soldCount: number;
  activeInvested: number;
  activePurchaseTotal: number;
  activeExpensesTotal: number;
  potentialRevenueSuggested: number;
  potentialRevenueMin: number;
  potentialIdealProfit: number;
  potentialMinProfit: number;
  projectedMarkupPercent: number;
  realizedRevenue: number;
  realizedCost: number;
  realizedProfit: number;
  realizedMarginPercent: number;
  realizedRoiPercent: number;
  idealTargetMetCount: number;
  minFloorMetCount: number;
  avgDaysInStock: number;
  avgDaysToSell: number;
  totalExpensesAll: number;
  avgExpensePerVehicle: number;
  expenseRatioOverPurchasePercent: number;
  stockItems: ActiveStockHealthItem[];
  expensesByCategory: CategoryExpenseSummary[];
  byBrand: BrandPerformanceSummary[];
  sellerRanking: SellerRankingSummary[];
  alerts: OwnerAlert[];
}

export function calculateDaysBetweenISO(startISO: string, endISO: string): number {
  const startMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(startISO);
  const endMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(endISO);
  if (!startMatch || !endMatch) return 0;

  const startMs = Date.UTC(
    Number.parseInt(startMatch[1], 10),
    Number.parseInt(startMatch[2], 10) - 1,
    Number.parseInt(startMatch[3], 10)
  );
  const endMs = Date.UTC(
    Number.parseInt(endMatch[1], 10),
    Number.parseInt(endMatch[2], 10) - 1,
    Number.parseInt(endMatch[3], 10)
  );
  const diffDays = Math.round((endMs - startMs) / (1000 * 60 * 60 * 24));
  return Math.max(0, diffDays);
}

export function getAgingLevel(daysInStock: number): AgingLevel {
  if (daysInStock >= 45) return 'critico';
  if (daysInStock >= 21) return 'atencao';
  return 'normal';
}

export function sortSellerRanking(
  items: SellerRankingSummary[],
  sortBy: SellerSortKey = 'lucro'
): SellerRankingSummary[] {
  return [...items].sort((a, b) => {
    if (sortBy === 'faturamento') {
      return (
        b.totalRevenue - a.totalRevenue ||
        b.totalProfit - a.totalProfit ||
        b.unitsSold - a.unitsSold ||
        a.salesperson.localeCompare(b.salesperson, 'pt-BR')
      );
    }
    if (sortBy === 'vendas') {
      return (
        b.unitsSold - a.unitsSold ||
        b.totalProfit - a.totalProfit ||
        b.totalRevenue - a.totalRevenue ||
        a.salesperson.localeCompare(b.salesperson, 'pt-BR')
      );
    }
    return (
      b.totalProfit - a.totalProfit ||
      b.totalRevenue - a.totalRevenue ||
      b.unitsSold - a.unitsSold ||
      a.salesperson.localeCompare(b.salesperson, 'pt-BR')
    );
  });
}

export function calculateOwnerDashboardMetrics(
  vehicles: Vehicle[],
  referenceDateISO: string = new Date().toISOString().slice(0, 10)
): OwnerDashboardMetrics {
  let activeCount = 0;
  let availableCount = 0;
  let prepCount = 0;
  let soldCount = 0;

  let activeInvested = 0;
  let activePurchaseTotal = 0;
  let activeExpensesTotal = 0;
  let potentialRevenueSuggested = 0;
  let potentialRevenueMin = 0;
  let potentialIdealProfit = 0;
  let potentialMinProfit = 0;

  let realizedRevenue = 0;
  let realizedCost = 0;
  let realizedProfit = 0;
  let idealTargetMetCount = 0;
  let minFloorMetCount = 0;

  let totalPurchaseAll = 0;
  let totalExpensesAll = 0;
  let activeDaysSum = 0;
  let soldDaysSum = 0;

  const stockItems: ActiveStockHealthItem[] = [];
  const alerts: OwnerAlert[] = [];

  const categoryMap = new Map<ExpenseCategory, { count: number; totalAmount: number }>();
  for (const key of Object.keys(EXPENSE_CATEGORY_LABELS) as ExpenseCategory[]) {
    categoryMap.set(key, { count: 0, totalAmount: 0 });
  }

  const brandMap = new Map<string, BrandPerformanceSummary>();
  const sellerMap = new Map<
    string,
    {
      salesperson: string;
      unitsSold: number;
      totalRevenue: number;
      totalProfit: number;
      idealTargetMetCount: number;
    }
  >();

  for (const vehicle of vehicles) {
    const pricing = calculateVehiclePricing(vehicle);
    const purchase = roundBrl(Math.max(0, vehicle.purchaseCost || 0));
    totalPurchaseAll = roundBrl(totalPurchaseAll + purchase);
    totalExpensesAll = roundBrl(totalExpensesAll + pricing.expensesTotal);

    for (const exp of vehicle.expenses || []) {
      const amount = Math.max(0, exp.amount || 0);
      if (amount <= 0) continue;
      const bucket = categoryMap.get(exp.category) ?? { count: 0, totalAmount: 0 };
      bucket.count += 1;
      bucket.totalAmount = roundBrl(bucket.totalAmount + amount);
      categoryMap.set(exp.category, bucket);
    }

    const brandKey = vehicle.brand.trim() || 'Outras';
    const brandEntry = brandMap.get(brandKey) ?? {
      brand: brandKey,
      activeCount: 0,
      soldCount: 0,
      activeInvested: 0,
      realizedRevenue: 0,
      realizedProfit: 0,
    };

    if (vehicle.status === 'vendido') {
      soldCount += 1;
      const salePrice = roundBrl(vehicle.sale?.salePrice ?? pricing.suggestedPrice);
      const netProfit = roundBrl(salePrice - pricing.totalInvested);
      const saleDate = vehicle.sale?.saleDate || referenceDateISO;

      realizedRevenue = roundBrl(realizedRevenue + salePrice);
      realizedCost = roundBrl(realizedCost + pricing.totalInvested);
      realizedProfit = roundBrl(realizedProfit + netProfit);
      soldDaysSum += calculateDaysBetweenISO(vehicle.entryDate, saleDate);

      if (salePrice >= pricing.suggestedPrice) idealTargetMetCount += 1;
      if (salePrice >= pricing.minPrice) minFloorMetCount += 1;

      if (salePrice < pricing.minPrice) {
        alerts.push({
          id: `alert-floor-${vehicle.id}`,
          vehicle,
          severity: 'warning',
          title: `${vehicle.brand} ${vehicle.model} vendido abaixo do piso`,
          detail: `Fechado com diferença de ${roundBrl(salePrice - pricing.minPrice).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })} sobre o mínimo.`,
          actionTab: 'inspect',
        });
      }

      brandEntry.soldCount += 1;
      brandEntry.realizedRevenue = roundBrl(brandEntry.realizedRevenue + salePrice);
      brandEntry.realizedProfit = roundBrl(brandEntry.realizedProfit + netProfit);

      const sellerKey = vehicle.sale?.salesperson?.trim() || 'Equipe Loja';
      const sellerEntry = sellerMap.get(sellerKey) ?? {
        salesperson: sellerKey,
        unitsSold: 0,
        totalRevenue: 0,
        totalProfit: 0,
        idealTargetMetCount: 0,
      };
      sellerEntry.unitsSold += 1;
      sellerEntry.totalRevenue = roundBrl(sellerEntry.totalRevenue + salePrice);
      sellerEntry.totalProfit = roundBrl(sellerEntry.totalProfit + netProfit);
      if (salePrice >= pricing.suggestedPrice) {
        sellerEntry.idealTargetMetCount += 1;
      }
      sellerMap.set(sellerKey, sellerEntry);
    } else {
      activeCount += 1;
      if (vehicle.status === 'disponivel') availableCount += 1;
      if (vehicle.status === 'em_preparacao') prepCount += 1;

      activeInvested = roundBrl(activeInvested + pricing.totalInvested);
      activePurchaseTotal = roundBrl(activePurchaseTotal + purchase);
      activeExpensesTotal = roundBrl(activeExpensesTotal + pricing.expensesTotal);
      potentialRevenueSuggested = roundBrl(
        potentialRevenueSuggested + pricing.suggestedPrice
      );
      potentialRevenueMin = roundBrl(potentialRevenueMin + pricing.minPrice);
      potentialIdealProfit = roundBrl(
        potentialIdealProfit + Math.max(0, vehicle.idealProfit || 0)
      );
      potentialMinProfit = roundBrl(
        potentialMinProfit + Math.max(0, vehicle.minProfit || 0)
      );

      const daysInStock = calculateDaysBetweenISO(vehicle.entryDate, referenceDateISO);
      activeDaysSum += daysInStock;
      const agingLevel = getAgingLevel(daysInStock);
      const projectedMarginPercent = calculateMarginPercent(
        Math.max(0, vehicle.idealProfit || 0),
        pricing.suggestedPrice
      );
      const expensesRatioPercent =
        purchase > 0 ? roundBrl((pricing.expensesTotal / purchase) * 100) : 0;

      stockItems.push({
        vehicle,
        pricing,
        daysInStock,
        projectedMarginPercent,
        expensesRatioPercent,
        agingLevel,
      });

      if (agingLevel !== 'normal') {
        alerts.push({
          id: `alert-age-${vehicle.id}`,
          vehicle,
          severity: agingLevel === 'critico' ? 'warning' : 'info',
          title: `${vehicle.brand} ${vehicle.model} com ${daysInStock} dias de pátio`,
          detail:
            agingLevel === 'critico'
              ? 'Giro crítico — avalie ajustar o preço para acelerar a venda.'
              : 'Atenção ao giro — monitore propostas próximas ao piso.',
          actionTab: 'inspect',
        });
      }

      if (vehicle.status === 'em_preparacao') {
        alerts.push({
          id: `alert-prep-${vehicle.id}`,
          vehicle,
          severity: 'info',
          title: `${vehicle.brand} ${vehicle.model} em preparação`,
          detail: `${vehicle.expenses.length} ${vehicle.expenses.length === 1 ? 'despesa lançada' : 'despesas lançadas'} · libere para venda ao concluir.`,
          actionTab: 'custos',
        });
      }

      if (expensesRatioPercent >= 8) {
        alerts.push({
          id: `alert-exp-${vehicle.id}`,
          vehicle,
          severity: 'warning',
          title: `Despesa elevada em ${vehicle.brand} ${vehicle.model}`,
          detail: `Gastos somam ${expensesRatioPercent.toFixed(1).replace('.', ',')}% do valor de aquisição.`,
          actionTab: 'custos',
        });
      }

      brandEntry.activeCount += 1;
      brandEntry.activeInvested = roundBrl(brandEntry.activeInvested + pricing.totalInvested);
    }

    brandMap.set(brandKey, brandEntry);
  }

  stockItems.sort((a, b) => b.daysInStock - a.daysInStock);

  const expensesByCategory: CategoryExpenseSummary[] = Array.from(categoryMap.entries())
    .map(([category, bucket]) => ({
      category,
      label: EXPENSE_CATEGORY_LABELS[category],
      count: bucket.count,
      totalAmount: bucket.totalAmount,
      sharePercent:
        totalExpensesAll > 0
          ? roundBrl((bucket.totalAmount / totalExpensesAll) * 100)
          : 0,
    }))
    .filter((item) => item.totalAmount > 0)
    .sort((a, b) => b.totalAmount - a.totalAmount);

  const byBrand = Array.from(brandMap.values()).sort(
    (a, b) => b.activeInvested + b.realizedRevenue - (a.activeInvested + a.realizedRevenue)
  );

  const sellerRanking = sortSellerRanking(
    Array.from(sellerMap.values()).map((entry) => ({
      salesperson: entry.salesperson,
      unitsSold: entry.unitsSold,
      totalRevenue: entry.totalRevenue,
      totalProfit: entry.totalProfit,
      averageTicket: entry.unitsSold > 0 ? roundBrl(entry.totalRevenue / entry.unitsSold) : 0,
      averageMarginPercent: calculateMarginPercent(entry.totalProfit, entry.totalRevenue),
      idealTargetMetCount: entry.idealTargetMetCount,
      profitSharePercent:
        realizedProfit > 0
          ? roundBrl((Math.max(0, entry.totalProfit) / realizedProfit) * 100)
          : 0,
    })),
    'lucro'
  );

  alerts.sort((a, b) => {
    if (a.severity !== b.severity) return a.severity === 'warning' ? -1 : 1;
    return 0;
  });

  return {
    referenceDate: referenceDateISO,
    totalVehicles: vehicles.length,
    activeCount,
    availableCount,
    prepCount,
    soldCount,
    activeInvested,
    activePurchaseTotal,
    activeExpensesTotal,
    potentialRevenueSuggested,
    potentialRevenueMin,
    potentialIdealProfit,
    potentialMinProfit,
    projectedMarkupPercent:
      activeInvested > 0 ? roundBrl((potentialIdealProfit / activeInvested) * 100) : 0,
    realizedRevenue,
    realizedCost,
    realizedProfit,
    realizedMarginPercent: calculateMarginPercent(realizedProfit, realizedRevenue),
    realizedRoiPercent:
      realizedCost > 0 ? roundBrl((realizedProfit / realizedCost) * 100) : 0,
    idealTargetMetCount,
    minFloorMetCount,
    avgDaysInStock: activeCount > 0 ? Math.round(activeDaysSum / activeCount) : 0,
    avgDaysToSell: soldCount > 0 ? Math.round(soldDaysSum / soldCount) : 0,
    totalExpensesAll,
    avgExpensePerVehicle:
      vehicles.length > 0 ? roundBrl(totalExpensesAll / vehicles.length) : 0,
    expenseRatioOverPurchasePercent:
      totalPurchaseAll > 0 ? roundBrl((totalExpensesAll / totalPurchaseAll) * 100) : 0,
    stockItems,
    expensesByCategory,
    byBrand,
    sellerRanking,
    alerts,
  };
}
