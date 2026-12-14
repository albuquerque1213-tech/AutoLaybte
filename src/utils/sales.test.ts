import test from 'node:test';
import assert from 'node:assert/strict';
import { SEED_VEHICLES } from '../data/seedVehicles';
import {
  calculateSalesDashboardMetrics,
  calculateSoldVehicleItem,
  filterVehiclesBySalePeriod,
  registerVehicleSale,
} from './sales';

test('calculateSoldVehicleItem computes realized net profit and target attainment', () => {
  const polo = SEED_VEHICLES.find((v) => v.id === 'veh-polo-sold-05')!;
  const item = calculateSoldVehicleItem(polo);

  // Purchase 75000 + expenses (950 + 550 + 400 = 1900) = 76900 invested
  // Sold for 86800 -> netProfit = 9900
  assert.equal(item.totalInvested, 76900);
  assert.equal(item.salePrice, 86800);
  assert.equal(item.netProfit, 9900);
  assert.equal(item.metMinFloor, true);
  assert.equal(item.metIdealTarget, false);
});

test('calculateSalesDashboardMetrics aggregates revenue, profit, and seller rankings', () => {
  const metrics = calculateSalesDashboardMetrics(SEED_VEHICLES);

  assert.equal(metrics.soldCount, 2);
  assert.equal(metrics.activeStockCount, 4);
  // Polo 86800 + Onix 90900 = 177700
  assert.equal(metrics.totalRevenue, 177700);
  // Polo profit 9900 + Onix (90900 - 82000 = 8900) = 18800
  assert.equal(metrics.totalNetProfit, 18800);
  assert.equal(metrics.bySalesperson.length, 2);
  assert.equal(metrics.bySalesperson[0].salesperson, 'Rafael Mendes');
});

test('registerVehicleSale transitions active vehicle to vendido with sale metadata', () => {
  const civic = SEED_VEHICLES.find((v) => v.id === 'veh-civic-01')!;
  const soldCivic = registerVehicleSale(civic, {
    salePrice: 132000,
    saleDate: '2026-12-12',
    buyerName: 'João Pereira',
    salesperson: 'Rafael Mendes',
    paymentMethod: 'pix_ted',
  });

  assert.equal(soldCivic.status, 'vendido');
  assert.equal(soldCivic.sale?.buyerName, 'João Pereira');

  const updatedMetrics = calculateSalesDashboardMetrics([
    ...SEED_VEHICLES.filter((v) => v.id !== 'veh-civic-01'),
    soldCivic,
  ]);
  assert.equal(updatedMetrics.soldCount, 3);
});

test('filterVehiclesBySalePeriod preserves active vehicles and filters sold vehicles by timeframe', () => {
  const historicalSale = {
    ...SEED_VEHICLES.find((v) => v.id === 'veh-polo-sold-05')!,
    id: 'veh-old-sold',
    sale: {
      salePrice: 80000,
      saleDate: '2025-10-15',
      buyerName: 'Ana',
      salesperson: 'Rafael Mendes',
      paymentMethod: 'pix_ted' as const,
    },
  };
  const dataset = [...SEED_VEHICLES, historicalSale];

  // Reference 2026-12-14 -> mes_atual 2026-12 keeps 2 sold in Dec 2026 + 4 active = 6
  const thisMonth = filterVehiclesBySalePeriod(dataset, 'mes_atual', '2026-12-14');
  assert.equal(thisMonth.filter((v) => v.status === 'vendido').length, 2);
  assert.equal(thisMonth.filter((v) => v.status !== 'vendido').length, 4);

  const all = filterVehiclesBySalePeriod(dataset, 'todos', '2026-12-14');
  assert.equal(all.filter((v) => v.status === 'vendido').length, 3);
});
