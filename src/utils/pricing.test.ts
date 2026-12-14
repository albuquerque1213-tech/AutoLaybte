import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateFipeDifferencePercent,
  calculateInventoryKPIs,
  calculateMarginPercent,
  calculateVehiclePricing,
  formatPlateDisplay,
  isMercosulPlate,
  isValidBrazilianPlate,
  normalizePlate,
  parseBRLInput,
  pickDefaultCostVehicleId,
  searchVehicles,
  validateVehicleDraft,
} from './pricing';
import type { Vehicle } from '../types/vehicle';

test('normalizePlate and formatPlateDisplay handle Mercosul and legacy plates', () => {
  assert.equal(normalizePlate('bra-2e19'), 'BRA2E19');
  assert.equal(formatPlateDisplay('bra2e19'), 'BRA2E19');
  assert.equal(isMercosulPlate('BRA2E19'), true);
  assert.equal(isValidBrazilianPlate('BRA2E19'), true);

  assert.equal(normalizePlate('plq-3481'), 'PLQ3481');
  assert.equal(formatPlateDisplay('plq3481'), 'PLQ-3481');
  assert.equal(isMercosulPlate('PLQ3481'), false);
  assert.equal(isValidBrazilianPlate('PLQ3481'), true);
  assert.equal(isValidBrazilianPlate('123'), false);
});

test('parseBRLInput handles Brazilian currency strings accurately', () => {
  assert.equal(parseBRLInput('R$ 45.000,00'), 45000);
  assert.equal(parseBRLInput('1.250,75'), 1250.75);
  assert.equal(parseBRLInput('5000'), 5000);
  assert.equal(parseBRLInput('45.000'), 45000);
  assert.equal(parseBRLInput(''), 0);
});

test('calculateVehiclePricing computes total invested, min price, and suggested price', () => {
  const summary = calculateVehiclePricing({
    purchaseCost: 54500,
    expenses: [
      { id: '1', category: 'funilaria', description: 'Martelinho', amount: 850.5 },
      { id: '2', category: 'mecanica', description: 'Pastilhas', amount: 649.5 },
    ],
    minProfit: 5000,
    idealProfit: 10000,
  });

  assert.equal(summary.expensesTotal, 1500);
  assert.equal(summary.totalInvested, 56000);
  assert.equal(summary.minPrice, 61000);
  assert.equal(summary.suggestedPrice, 66000);
  assert.equal(summary.negotiationMargin, 5000);
});

test('calculateInventoryKPIs excludes sold vehicles from active capital and potential profit', () => {
  const sample: Vehicle[] = [
    {
      id: 'v1',
      plate: 'BRA2E19',
      brand: 'Honda',
      model: 'Civic Touring',
      yearFab: 2021,
      yearModel: 2021,
      color: 'Prata',
      mileage: 40000,
      entryDate: '2026-11-01',
      status: 'disponivel',
      purchaseCost: 100000,
      expenses: [{ id: 'e1', category: 'mecanica', description: 'Revisão', amount: 2000 }],
      minProfit: 5000,
      idealProfit: 10000,
    },
    {
      id: 'v2',
      plate: 'PLQ3481',
      brand: 'Hyundai',
      model: 'HB20',
      yearFab: 2021,
      yearModel: 2021,
      color: 'Azul',
      mileage: 50000,
      entryDate: '2026-11-05',
      status: 'vendido',
      purchaseCost: 50000,
      expenses: [],
      minProfit: 5000,
      idealProfit: 10000,
    },
  ];

  const kpis = calculateInventoryKPIs(sample);
  assert.equal(kpis.activeCount, 1);
  assert.equal(kpis.soldCount, 1);
  assert.equal(kpis.totalCapitalInvested, 102000);
  assert.equal(kpis.estimatedIdealProfit, 10000);
});

test('searchVehicles matches plates regardless of hyphen and prioritizes exact plate match', () => {
  const sample: Vehicle[] = [
    {
      id: 'v1',
      plate: 'BRA2E19',
      brand: 'Honda',
      model: 'Civic',
      yearFab: 2021,
      yearModel: 2021,
      color: 'Prata',
      mileage: 40000,
      entryDate: '2026-11-01',
      status: 'disponivel',
      purchaseCost: 100000,
      expenses: [],
      minProfit: 5000,
      idealProfit: 10000,
    },
    {
      id: 'v2',
      plate: 'PLQ3481',
      brand: 'Hyundai',
      model: 'HB20',
      yearFab: 2021,
      yearModel: 2021,
      color: 'Azul',
      mileage: 50000,
      entryDate: '2026-11-05',
      status: 'em_preparacao',
      purchaseCost: 50000,
      expenses: [],
      minProfit: 5000,
      idealProfit: 10000,
    },
  ];

  assert.equal(searchVehicles(sample, 'plq-3481').length, 1);
  assert.equal(searchVehicles(sample, 'plq-3481')[0].id, 'v2');
  assert.equal(searchVehicles(sample, 'Civic', 'disponivel').length, 1);
  assert.equal(searchVehicles(sample, 'Civic', 'em_preparacao').length, 0);
});

test('pickDefaultCostVehicleId prioritizes em_preparacao then disponivel', () => {
  const soldOnly: Vehicle[] = [
    {
      id: 'sold-1',
      plate: 'GTR5C90',
      brand: 'VW',
      model: 'Polo',
      yearFab: 2022,
      yearModel: 2023,
      color: 'Cinza',
      mileage: 29000,
      entryDate: '2026-11-01',
      status: 'vendido',
      purchaseCost: 75000,
      expenses: [],
      minProfit: 5000,
      idealProfit: 10000,
    },
  ];
  assert.equal(pickDefaultCostVehicleId([]), null);
  assert.equal(pickDefaultCostVehicleId(soldOnly), 'sold-1');

  const mixed: Vehicle[] = [
    ...soldOnly,
    { ...soldOnly[0], id: 'disp-1', status: 'disponivel', plate: 'BRA2E19' },
    { ...soldOnly[0], id: 'prep-1', status: 'em_preparacao', plate: 'PLQ3481' },
  ];
  assert.equal(pickDefaultCostVehicleId(mixed), 'prep-1');
});

test('validateVehicleDraft checks year range and expense descriptions with amount > 0', () => {
  const base: Vehicle = {
    id: 'v-new',
    plate: 'TST9A99',
    brand: 'Fiat',
    model: 'Pulse',
    yearFab: 2024,
    yearModel: 2022,
    color: 'Branco',
    mileage: 12000,
    entryDate: '2026-12-12',
    status: 'em_preparacao',
    purchaseCost: 80000,
    expenses: [{ id: 'e1', category: 'mecanica', description: '', amount: 900 }],
    minProfit: 5000,
    idealProfit: 10000,
  };

  const errs = validateVehicleDraft(base, [], 2026);
  assert.ok(errs.yearModel);
  assert.ok(errs.exp_e1);
  assert.equal(calculateMarginPercent(10000, 100000), 10);
});

test('calculateFipeDifferencePercent computes signed percentage vs FIPE', () => {
  assert.equal(calculateFipeDifferencePercent(95000, 100000), -5);
  assert.equal(calculateFipeDifferencePercent(104500, 100000), 4.5);
  assert.equal(calculateFipeDifferencePercent(100000, 100000), 0);
  assert.equal(calculateFipeDifferencePercent(95000, undefined), null);
  assert.equal(calculateFipeDifferencePercent(95000, 0), null);
});

