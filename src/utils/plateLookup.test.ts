import test from 'node:test';
import assert from 'node:assert/strict';
import type { Vehicle } from '../types/vehicle';
import {
  applyPlateLookupToDraft,
  findBestFipeBrand,
  findBestFipeModels,
  findBestFipeYear,
  formatBrazilianBrand,
  formatBrazilianModel,
  formatBrazilianTitle,
  normalizePlateApiResponse,
  parseFipeDetailResponse,
  parseYearPair,
} from './plateLookup';

const BASE_DRAFT: Vehicle = {
  id: 'veh-new',
  plate: 'BRA2E19',
  brand: '',
  model: '',
  yearFab: 2024,
  yearModel: 2025,
  color: '',
  mileage: 0,
  entryDate: '2026-12-12',
  status: 'em_preparacao',
  purchaseCost: 0,
  expenses: [],
  minProfit: 5000,
  idealProfit: 10000,
};

test('formatBrazilianBrand normalizes DETRAN brand names and acronyms', () => {
  assert.equal(formatBrazilianBrand('FORD'), 'Ford');
  assert.equal(formatBrazilianBrand('VW - VOLKSWAGEN'), 'Volkswagen');
  assert.equal(formatBrazilianBrand('GM - CHEVROLET'), 'Chevrolet');
  assert.equal(formatBrazilianBrand('BMW'), 'BMW');
  assert.equal(formatBrazilianBrand('BYD'), 'BYD');
  assert.equal(formatBrazilianBrand('CAOA CHERY'), 'CAOA Chery');
});

test('formatBrazilianTitle keeps Portuguese prepositions lowercase', () => {
  assert.equal(formatBrazilianTitle('VITORIA DE SANTO ANTAO'), 'Vitoria de Santo Antao');
  assert.equal(formatBrazilianTitle('BRANCA'), 'Branca');
  assert.equal(formatBrazilianTitle('PRATA PLATINUM'), 'Prata Platinum');
});

test('formatBrazilianModel preserves engine and trim codes', () => {
  assert.equal(formatBrazilianModel('HB20 VISION 1.0 FLEX'), 'HB20 Vision 1.0 Flex');
  assert.equal(formatBrazilianModel('POLO HIGHLINE 200 TSI'), 'Polo Highline 200 TSI');
  assert.equal(formatBrazilianModel('F14000 HD'), 'F14000 HD');
});

test('parseYearPair handles single years, slash pairs, and explicit modelYear', () => {
  assert.deepEqual(parseYearPair('1994', undefined, 2027), { yearFab: 1994, yearModel: 1994 });
  assert.deepEqual(parseYearPair('2020/2021', undefined, 2027), {
    yearFab: 2020,
    yearModel: 2021,
  });
  assert.deepEqual(parseYearPair('2021', 2022, 2027), { yearFab: 2021, yearModel: 2022 });
  assert.deepEqual(parseYearPair('invalido', undefined, 2027), {
    yearFab: null,
    yearModel: null,
  });
});

test('normalizePlateApiResponse parses Parallelum plate payload cleanly', () => {
  const result = normalizePlateApiResponse({
    plate: 'BRA2E19',
    brand: 'FORD',
    model: 'F14000 HD',
    year: '1994',
    color: 'BRANCA',
    fuel: 'DIESEL',
    state: 'PE',
    city: 'VITORIA DE SANTO ANTAO',
    quotaRemaining: 4,
    fipePrices: [
      {
        codeFipe: '504064-7',
        model: 'F-14000 HD 2p (diesel)',
        price: 'R$ 30.761,00',
      },
      {
        codeFipe: '504065-5',
        model: 'F-14000 HD 3-Eixos 2p (diesel)',
        price: 'R$ 32.117,00',
      },
    ],
  });

  assert.equal(result.plate, 'BRA2E19');
  assert.equal(result.brand, 'Ford');
  assert.equal(result.model, 'F14000 HD');
  assert.equal(result.yearFab, 1994);
  assert.equal(result.yearModel, 1994);
  assert.equal(result.color, 'Branca');
  assert.equal(result.city, 'Vitoria de Santo Antao');
  assert.equal(result.state, 'PE');
  assert.equal(result.fipeMatches.length, 2);
  assert.equal(result.fipeMatches[0].priceNumeric, 30761);
});

test('applyPlateLookupToDraft populates vehicle fields without overwriting financial settings', () => {
  const lookup = normalizePlateApiResponse({
    plate: 'BRA2E19',
    brand: 'HONDA',
    model: 'CIVIC TOURING',
    year: '2020/2021',
    color: 'PRATA',
    fipePrices: [
      { codeFipe: '014099-1', model: 'Civic Sedan Touring 1.5 Turbo 16V Aut.', price: 'R$ 134.500,00' },
    ],
  });

  const updated = applyPlateLookupToDraft({ ...BASE_DRAFT, purchaseCost: 115000 }, lookup, 0);
  assert.equal(updated.brand, 'Honda');
  assert.equal(updated.model, 'Civic Sedan Touring 1.5 Turbo 16V Aut.');
  assert.equal(updated.yearFab, 2020);
  assert.equal(updated.yearModel, 2021);
  assert.equal(updated.color, 'Prata');
  assert.equal(updated.fipePrice, 134500);
  assert.equal(updated.purchaseCost, 115000);
  assert.equal(updated.minProfit, 5000);
});

test('parseFipeDetailResponse parses FIPE vehicle detail payload', () => {
  const detail = parseFipeDetailResponse({
    brand: 'VW - VOLKSWAGEN',
    model: 'Polo Highline 200 TSI 1.0 Flex 12V Aut.',
    modelYear: 2023,
    fuel: 'Flex',
    codeFipe: '005533-6',
    price: 'R$ 92.450,00',
    referenceMonth: 'dezembro de 2026',
  });

  assert.ok(detail);
  assert.equal(detail.brand, 'Volkswagen');
  assert.equal(detail.modelYear, 2023);
  assert.equal(detail.priceNumeric, 92450);
});

test('findBestFipeBrand matches DETRAN brand names against FIPE catalog', () => {
  const brands = [
    { code: '21', name: 'Fiat' },
    { code: '23', name: 'GM - Chevrolet' },
    { code: '59', name: 'VW - VolksWagen' },
    { code: '26', name: 'Hyundai' },
  ];

  assert.equal(findBestFipeBrand('VW - VOLKSWAGEN', brands)?.code, '59');
  assert.equal(findBestFipeBrand('GM - CHEVROLET', brands)?.code, '23');
  assert.equal(findBestFipeBrand('HYUNDAI', brands)?.code, '26');
  assert.equal(findBestFipeBrand('MARCA DESCONHECIDA', brands), null);
});

test('findBestFipeModels ranks matching trims and engines highest', () => {
  const models = [
    { code: '1', name: 'HB20 Comfort Plus 1.0 Flex 12V Mec.' },
    { code: '2', name: 'HB20 Vision 1.0 Flex 12V Mec.' },
    { code: '3', name: 'HB20S Diamond 1.0 Turbo Flex 12V Aut.' },
    { code: '4', name: 'Creta Platinum 1.0 TB 12V Flex Aut.' },
  ];

  const ranked = findBestFipeModels('HB20 VISION 1.0 FLEX', models, 2);
  assert.equal(ranked.length, 2);
  assert.equal(ranked[0].code, '2');
});

test('findBestFipeYear prefers exact year and matching fuel suffix', () => {
  const years = [
    { code: '32000-1', name: 'Zero KM Gasolina' },
    { code: '2022-1', name: '2022 Gasolina' },
    { code: '2022-3', name: '2022 Diesel' },
    { code: '2021-1', name: '2021 Gasolina' },
  ];

  assert.equal(findBestFipeYear(2022, 'DIESEL', years)?.code, '2022-3');
  assert.equal(findBestFipeYear(2022, 'FLEX', years)?.code, '2022-1');
  assert.equal(findBestFipeYear(2023, 'GASOLINA', years)?.code, '2022-1');
});
