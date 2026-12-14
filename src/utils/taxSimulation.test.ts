import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateLucroPresumido,
  calculateSimplesNacional,
  DEFAULT_TAX_INPUT,
  simulateTaxComparison,
} from './taxSimulation';

test('default technology example qualifies for Fator R >= 28% and routes to Anexo III', () => {
  const result = simulateTaxComparison(DEFAULT_TAX_INPUT);

  // Fator R = (10.000 * 12) / 420.000 = 28.57%
  assert.equal(result.simples.factorR, 28.57);
  assert.equal(result.simples.qualifiedForFactorR, true);
  assert.equal(result.simples.appliedAnexo, 'anexo_3');
  // Anexo III Faixa 3: (420000 * 0.135 - 17640) / 420000 = 9.30%
  assert.equal(result.simples.effectiveDasRate, 9.3);
  assert.equal(result.simples.totalTax, 3255);

  // Lucro Presumido: PIS 227.50 + COFINS 1050 + ISS 1750 + IRPJ 1680 + CSLL 1008 + INSS 2780 = 8495.50
  assert.equal(result.presumido.totalTax, 8495.5);
  assert.equal(result.bestRegime, 'simples');
  assert.equal(result.monthlySavings, 5240.5);
  assert.equal(result.annualSavings, 62886);
});

test('Anexo V keeps Anexo V when Fator R is below 28%', () => {
  const result = calculateSimplesNacional({
    ...DEFAULT_TAX_INPUT,
    monthlyPayroll: 5000, // 60k / 420k = 14.29%
  });

  assert.equal(result.factorR, 14.29);
  assert.equal(result.qualifiedForFactorR, false);
  assert.equal(result.appliedAnexo, 'anexo_5');
  // Anexo V Faixa 3: (420000 * 0.195 - 9900) / 420000 = 17.14%
  assert.equal(result.effectiveDasRate, 17.14);
});

test('Anexo IV adds CPP outside DAS on top of DAS total', () => {
  const result = calculateSimplesNacional({
    ...DEFAULT_TAX_INPUT,
    sector: 'anexo_4',
    monthlyRevenue: 30000,
    rbt12: 360000,
    monthlyPayroll: 10000,
    patronalRate: 27.8,
  });

  // Anexo IV Faixa 2 (360k): (360000 * 0.09 - 8100) / 360000 = 6.75% -> DAS = 2025
  assert.equal(result.dasMonthly, 2025);
  assert.equal(result.cppOutsideDas, 2780);
  assert.equal(result.totalTax, 4805);
});

test('Lucro Presumido triggers 10% IRPJ additional when presumption base exceeds R$ 20.000/month', () => {
  const result = calculateLucroPresumido({
    ...DEFAULT_TAX_INPUT,
    monthlyRevenue: 100000, // 32% = 32.000 base -> 12.000 excess -> 1.200 additional
    monthlyPayroll: 0,
    issRate: 5,
  });

  assert.equal(result.irpjBase, 32000);
  assert.equal(result.irpjBaseTax, 4800);
  assert.equal(result.irpjAdditional, 1200);
  assert.equal(result.breakdown.irpj, 6000);
  assert.equal(result.breakdown.csll, 2880);
});

test('Lucro Presumido uses 8% IRPJ and 12% CSLL presumption with ICMS for Comércio', () => {
  const result = calculateLucroPresumido({
    ...DEFAULT_TAX_INPUT,
    sector: 'anexo_1',
    monthlyRevenue: 100000,
    monthlyPayroll: 10000,
    icmsRate: 18,
  });

  assert.equal(result.irpjPresumptionRate, 8);
  assert.equal(result.csllPresumptionRate, 12);
  assert.equal(result.breakdown.irpj, 1200); // 8000 * 0.15
  assert.equal(result.breakdown.csll, 1080); // 12000 * 0.09
  assert.equal(result.breakdown.issOrIcms, 18000); // 18% ICMS
});
