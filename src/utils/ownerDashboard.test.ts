import test from 'node:test';
import assert from 'node:assert/strict';
import { SEED_VEHICLES } from '../data/seedVehicles';
import {
  calculateDaysBetweenISO,
  calculateOwnerDashboardMetrics,
  getAgingLevel,
  sortSellerRanking,
} from './ownerDashboard';

test('calculateDaysBetweenISO computes non-negative day differences', () => {
  assert.equal(calculateDaysBetweenISO('2026-11-18', '2026-12-12'), 24);
  assert.equal(calculateDaysBetweenISO('2026-12-15', '2026-12-12'), 0);
  assert.equal(calculateDaysBetweenISO('invalid', '2026-12-12'), 0);
});

test('getAgingLevel classifies normal, atencao, and critico thresholds', () => {
  assert.equal(getAgingLevel(12), 'normal');
  assert.equal(getAgingLevel(21), 'atencao');
  assert.equal(getAgingLevel(45), 'critico');
});

test('calculateOwnerDashboardMetrics aggregates capital, profit, aging, expenses, and alerts', () => {
  const metrics = calculateOwnerDashboardMetrics(SEED_VEHICLES, '2026-12-12');

  assert.equal(metrics.totalVehicles, 6);
  assert.equal(metrics.activeCount, 4);
  assert.equal(metrics.availableCount, 3);
  assert.equal(metrics.prepCount, 1);
  assert.equal(metrics.soldCount, 2);

  // Active capital: Civic (122800) + Corolla (135000) + HB20 (56550) + Compass (130650) = 445000
  assert.equal(metrics.activeInvested, 445000);
  assert.equal(metrics.potentialIdealProfit, 40000);
  assert.equal(metrics.potentialRevenueSuggested, 485000);

  // Realized profit: Polo (86800 - 76900 = 9900) + Onix (90900 - 82000 = 8900) = 18800
  assert.equal(metrics.realizedRevenue, 177700);
  assert.equal(metrics.realizedProfit, 18800);
  assert.equal(metrics.minFloorMetCount, 2);

  // Aging sorted descending: Civic entered 2026-11-18 = 24 days first
  assert.equal(metrics.stockItems[0].vehicle.plate, 'BRA2E19');
  assert.equal(metrics.stockItems[0].daysInStock, 24);
  assert.equal(metrics.stockItems[0].agingLevel, 'atencao');

  // Average days to sell: Polo (29d) + Onix (27d) = 28d
  assert.equal(metrics.avgDaysToSell, 28);

  // Expense categories exist and sum to totalExpensesAll
  const sumCats = metrics.expensesByCategory.reduce((acc, c) => acc + c.totalAmount, 0);
  assert.equal(Math.round(sumCats * 100) / 100, metrics.totalExpensesAll);

  // Alerts include Civic aging (24d) and HB20 em_preparacao
  assert.ok(metrics.alerts.some((a) => a.id === 'alert-age-veh-civic-01'));
  assert.ok(metrics.alerts.some((a) => a.id === 'alert-prep-veh-hb20-03'));

  // Seller ranking defaults to descending totalProfit
  assert.equal(metrics.sellerRanking.length, 2);
  assert.equal(metrics.sellerRanking[0].salesperson, 'Rafael Mendes');
  assert.equal(metrics.sellerRanking[0].totalProfit, 9900);
  assert.equal(metrics.sellerRanking[1].salesperson, 'Camila Duarte');
  assert.equal(metrics.sellerRanking[1].totalRevenue, 90900);
});

test('sortSellerRanking sorts by lucro, faturamento, and vendas accurately', () => {
  const sample = [
    {
      salesperson: 'Rafael Mendes',
      unitsSold: 1,
      totalRevenue: 86800,
      totalProfit: 9900,
      averageTicket: 86800,
      averageMarginPercent: 11.41,
      idealTargetMetCount: 0,
      profitSharePercent: 40,
    },
    {
      salesperson: 'Camila Duarte',
      unitsSold: 2,
      totalRevenue: 150000,
      totalProfit: 9500,
      averageTicket: 75000,
      averageMarginPercent: 6.33,
      idealTargetMetCount: 1,
      profitSharePercent: 60,
    },
  ];

  assert.equal(sortSellerRanking(sample, 'lucro')[0].salesperson, 'Rafael Mendes');
  assert.equal(sortSellerRanking(sample, 'faturamento')[0].salesperson, 'Camila Duarte');
  assert.equal(sortSellerRanking(sample, 'vendas')[0].salesperson, 'Camila Duarte');
});

