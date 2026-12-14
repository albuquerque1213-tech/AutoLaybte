import {
  PAYMENT_METHOD_LABELS,
  type PaymentMethod,
  type SaleRecord,
  type Vehicle,
} from '../types/vehicle';
import { calculateVehiclePricing, roundBrl } from './pricing';

export type SalePeriodFilter = 'todos' | '30d' | 'mes_atual' | 'ano_atual';

export const SALE_PERIOD_LABELS: Record<SalePeriodFilter, string> = {
  todos: 'Todo o período',
  '30d': 'Últimos 30 dias',
  mes_atual: 'Este mês',
  ano_atual: 'Este ano',
};

export function filterVehiclesBySalePeriod(
  vehicles: Vehicle[],
  period: SalePeriodFilter,
  referenceDateISO: string = new Date().toISOString().slice(0, 10)
): Vehicle[] {
  if (period === 'todos') return vehicles;
  const refMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(referenceDateISO);
  if (!refMatch) return vehicles;

  const refYear = refMatch[1];
  const refMonth = `${refMatch[1]}-${refMatch[2]}`;
  const refMs = Date.UTC(
    Number.parseInt(refMatch[1], 10),
    Number.parseInt(refMatch[2], 10) - 1,
    Number.parseInt(refMatch[3], 10)
  );
  const cutoffMs = refMs - 30 * 24 * 60 * 60 * 1000;

  return vehicles.filter((vehicle) => {
    if (vehicle.status !== 'vendido') return true;
    const saleDate = vehicle.sale?.saleDate || vehicle.entryDate;
    if (!saleDate) return false;
    if (period === 'mes_atual') {
      return saleDate.startsWith(refMonth);
    }
    if (period === 'ano_atual') {
      return saleDate.startsWith(refYear);
    }
    const saleMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(saleDate);
    if (!saleMatch) return false;
    const saleMs = Date.UTC(
      Number.parseInt(saleMatch[1], 10),
      Number.parseInt(saleMatch[2], 10) - 1,
      Number.parseInt(saleMatch[3], 10)
    );
    return saleMs >= cutoffMs && saleMs <= refMs;
  });
}

export interface SoldVehicleItem {
  vehicle: Vehicle;
  totalInvested: number;
  salePrice: number;
  netProfit: number;
  marginPercent: number;
  vsMinPrice: number;
  vsSuggestedPrice: number;
  metIdealTarget: boolean;
  metMinFloor: boolean;
  saleDate: string;
  buyerName: string;
  salesperson: string;
  paymentMethod: PaymentMethod;
}

export interface SalespersonPerformance {
  salesperson: string;
  unitsSold: number;
  totalRevenue: number;
  totalProfit: number;
}

export interface PaymentMethodBreakdown {
  method: PaymentMethod;
  label: string;
  count: number;
  totalRevenue: number;
}

export interface SalesDashboardMetrics {
  soldCount: number;
  activeStockCount: number;
  totalRevenue: number;
  totalCostOfSold: number;
  totalNetProfit: number;
  averageTicket: number;
  averageProfitPerCar: number;
  averageMarginPercent: number;
  conversionRatePercent: number;
  soldItems: SoldVehicleItem[];
  bySalesperson: SalespersonPerformance[];
  byPaymentMethod: PaymentMethodBreakdown[];
}

export function calculateSoldVehicleItem(vehicle: Vehicle): SoldVehicleItem {
  const pricing = calculateVehiclePricing(vehicle);
  const salePrice = roundBrl(
    vehicle.sale?.salePrice ?? pricing.suggestedPrice
  );
  const netProfit = roundBrl(salePrice - pricing.totalInvested);
  const marginPercent =
    salePrice > 0 ? Math.round((netProfit / salePrice) * 10000) / 100 : 0;

  const vsMinPrice = roundBrl(salePrice - pricing.minPrice);
  const vsSuggestedPrice = roundBrl(salePrice - pricing.suggestedPrice);

  return {
    vehicle,
    totalInvested: pricing.totalInvested,
    salePrice,
    netProfit,
    marginPercent,
    vsMinPrice,
    vsSuggestedPrice,
    metIdealTarget: salePrice >= pricing.suggestedPrice,
    metMinFloor: salePrice >= pricing.minPrice,
    saleDate: vehicle.sale?.saleDate || vehicle.entryDate,
    buyerName: vehicle.sale?.buyerName || 'Cliente Balcão',
    salesperson: vehicle.sale?.salesperson || 'Equipe Loja',
    paymentMethod: vehicle.sale?.paymentMethod || 'pix_ted',
  };
}

export function calculateSalesDashboardMetrics(
  vehicles: Vehicle[],
  salespersonFilter: string = 'todos'
): SalesDashboardMetrics {
  const allSold = vehicles.filter((v) => v.status === 'vendido');
  const activeStockCount = vehicles.length - allSold.length;

  const allSoldItems = allSold
    .map(calculateSoldVehicleItem)
    .sort((a, b) => b.saleDate.localeCompare(a.saleDate));

  const filteredItems =
    salespersonFilter === 'todos'
      ? allSoldItems
      : allSoldItems.filter((item) => item.salesperson === salespersonFilter);

  let totalRevenue = 0;
  let totalCostOfSold = 0;
  let totalNetProfit = 0;

  const sellerMap = new Map<string, SalespersonPerformance>();
  const paymentMap = new Map<PaymentMethod, PaymentMethodBreakdown>();

  for (const item of filteredItems) {
    totalRevenue = roundBrl(totalRevenue + item.salePrice);
    totalCostOfSold = roundBrl(totalCostOfSold + item.totalInvested);
    totalNetProfit = roundBrl(totalNetProfit + item.netProfit);

    const existingSeller = sellerMap.get(item.salesperson);
    if (existingSeller) {
      existingSeller.unitsSold += 1;
      existingSeller.totalRevenue = roundBrl(existingSeller.totalRevenue + item.salePrice);
      existingSeller.totalProfit = roundBrl(existingSeller.totalProfit + item.netProfit);
    } else {
      sellerMap.set(item.salesperson, {
        salesperson: item.salesperson,
        unitsSold: 1,
        totalRevenue: item.salePrice,
        totalProfit: item.netProfit,
      });
    }

    const existingPay = paymentMap.get(item.paymentMethod);
    if (existingPay) {
      existingPay.count += 1;
      existingPay.totalRevenue = roundBrl(existingPay.totalRevenue + item.salePrice);
    } else {
      paymentMap.set(item.paymentMethod, {
        method: item.paymentMethod,
        label: PAYMENT_METHOD_LABELS[item.paymentMethod],
        count: 1,
        totalRevenue: item.salePrice,
      });
    }
  }

  const soldCount = filteredItems.length;
  const averageTicket = soldCount > 0 ? roundBrl(totalRevenue / soldCount) : 0;
  const averageProfitPerCar = soldCount > 0 ? roundBrl(totalNetProfit / soldCount) : 0;
  const averageMarginPercent =
    totalRevenue > 0 ? Math.round((totalNetProfit / totalRevenue) * 10000) / 100 : 0;
  const conversionRatePercent =
    vehicles.length > 0
      ? Math.round((allSold.length / vehicles.length) * 1000) / 10
      : 0;

  const bySalesperson = Array.from(sellerMap.values()).sort(
    (a, b) => b.totalProfit - a.totalProfit
  );
  const byPaymentMethod = Array.from(paymentMap.values()).sort(
    (a, b) => b.totalRevenue - a.totalRevenue
  );

  return {
    soldCount,
    activeStockCount,
    totalRevenue,
    totalCostOfSold,
    totalNetProfit,
    averageTicket,
    averageProfitPerCar,
    averageMarginPercent,
    conversionRatePercent,
    soldItems: filteredItems,
    bySalesperson,
    byPaymentMethod,
  };
}

export function getUniqueSalespeople(vehicles: Vehicle[]): string[] {
  const names = new Set<string>();
  for (const v of vehicles) {
    if (v.status === 'vendido') {
      names.add(v.sale?.salesperson || 'Equipe Loja');
    }
  }
  return Array.from(names).sort();
}

export function registerVehicleSale(vehicle: Vehicle, sale: SaleRecord): Vehicle {
  return {
    ...vehicle,
    status: 'vendido',
    sale,
  };
}
