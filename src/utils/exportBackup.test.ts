import assert from 'node:assert/strict';
import test from 'node:test';
import * as XLSX from 'xlsx';
import type { AllowedUser } from '../types/auth';
import type { Vehicle } from '../types/vehicle';
import { buildBackupWorkbook, formatBackupFilename } from './exportBackup';

const sampleVehicles: Vehicle[] = [
  {
    id: 'veh-1',
    plate: 'BRA2E19',
    brand: 'Toyota',
    model: 'Corolla XEi 2.0',
    yearFab: 2021,
    yearModel: 2022,
    color: 'Prata',
    mileage: 41200,
    entryDate: '2026-01-10',
    status: 'disponivel',
    fipePrice: 118500,
    purchaseCost: 98000,
    expenses: [
      {
        id: 'exp-1',
        category: 'mecanica',
        description: 'Revisão 40 mil km',
        amount: 1450,
      },
      {
        id: 'exp-2',
        category: 'estetica',
        description: 'Polimento técnico',
        amount: 650,
      },
    ],
    minProfit: 7000,
    idealProfit: 11900,
  },
  {
    id: 'veh-2',
    plate: 'ABC1234',
    brand: 'Honda',
    model: 'HR-V EXL',
    yearFab: 2020,
    yearModel: 2020,
    color: 'Branco',
    mileage: 55000,
    entryDate: '2026-01-02',
    status: 'vendido',
    fipePrice: 109000,
    purchaseCost: 90000,
    expenses: [
      {
        id: 'exp-3',
        category: 'documentacao',
        description: 'IPVA quitado',
        amount: 2000,
      },
    ],
    minProfit: 6000,
    idealProfit: 10000,
    sale: {
      salePrice: 106000,
      saleDate: '2026-01-20',
      buyerName: 'Carlos Henrique',
      salesperson: 'Marina',
      paymentMethod: 'pix_ted',
    },
  },
];

const sampleUsers: AllowedUser[] = [
  {
    email: 'albuquerque1213@gmail.com',
    name: 'Admin Master',
    role: 'ADMIN',
    active: true,
    isMaster: true,
  },
  {
    email: 'vendedor@loja.com',
    name: 'Marina Silva',
    role: 'EDITOR',
    active: true,
    isMaster: false,
  },
];

test('formatBackupFilename formats local date and time cleanly', () => {
  const fixedDate = new Date(2026, 2, 15, 9, 5);
  assert.equal(
    formatBackupFilename(fixedDate),
    'backup-autolaybte-2026-03-15_09-05.xlsx'
  );
});

test('buildBackupWorkbook generates all 5 sheets with accurate counts and calculations', () => {
  const fixedDate = new Date(2026, 1, 1, 14, 30);
  const { workbook, filename, summary } = buildBackupWorkbook({
    vehicles: sampleVehicles,
    allowedUsers: sampleUsers,
    exportedBy: 'albuquerque1213@gmail.com',
    exportedAt: fixedDate,
  });

  assert.equal(filename, 'backup-autolaybte-2026-02-01_14-30.xlsx');
  assert.deepEqual(workbook.SheetNames, [
    'Resumo Backup',
    'Veículos',
    'Despesas',
    'Vendas',
    'Usuários',
  ]);
  assert.deepEqual(summary, {
    vehiclesCount: 2,
    expensesCount: 3,
    salesCount: 1,
    usersCount: 2,
  });

  const summaryRows = XLSX.utils.sheet_to_json<{ Indicador: string; Valor: unknown }>(
    workbook.Sheets['Resumo Backup']
  );
  const activeCapitalRow = summaryRows.find(
    (r) => r.Indicador === 'Capital Imobilizado no Pátio (R$)'
  );
  assert.equal(activeCapitalRow?.Valor, 100100);
  const realizedProfitRow = summaryRows.find(
    (r) => r.Indicador === 'Lucro Realizado (R$)'
  );
  assert.equal(realizedProfitRow?.Valor, 14000);

  const vehicleRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(
    workbook.Sheets['Veículos']
  );
  assert.equal(vehicleRows.length, 2);
  assert.equal(vehicleRows[0]['Placa'], 'BRA2E19');
  assert.equal(vehicleRows[0]['Total Despesas (R$)'], 2100);
  assert.equal(vehicleRows[0]['Total Investido (R$)'], 100100);
  assert.equal(vehicleRows[0]['Preço Sugerido / Meta (R$)'], 112000);
  assert.equal(vehicleRows[1]['Placa'], 'ABC-1234');
  assert.equal(vehicleRows[1]['Lucro Realizado (R$)'], 14000);

  const expenseRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(
    workbook.Sheets['Despesas']
  );
  assert.equal(expenseRows.length, 3);
  assert.equal(expenseRows[0]['Descrição'], 'Revisão 40 mil km');
  assert.equal(expenseRows[2]['Categoria'], 'Documentação / IPVA / Multas');

  const saleRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(
    workbook.Sheets['Vendas']
  );
  assert.equal(saleRows.length, 1);
  assert.equal(saleRows[0]['Comprador'], 'Carlos Henrique');
  assert.equal(saleRows[0]['Lucro Líquido (R$)'], 14000);

  const userRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(
    workbook.Sheets['Usuários']
  );
  assert.equal(userRows.length, 2);
  assert.equal(userRows[0]['Admin Master'], 'Sim');
  assert.equal(userRows[1]['Admin Master'], 'Não');
});

test('buildBackupWorkbook preserves headers on empty datasets', () => {
  const { workbook, summary } = buildBackupWorkbook({
    vehicles: [],
    allowedUsers: [],
    exportedAt: new Date(2026, 0, 1, 8, 0),
  });

  assert.deepEqual(summary, {
    vehiclesCount: 0,
    expensesCount: 0,
    salesCount: 0,
    usersCount: 0,
  });

  const vehicleHeaders = XLSX.utils.sheet_to_json<string[]>(
    workbook.Sheets['Veículos'],
    { header: 1 }
  )[0];
  assert.ok(vehicleHeaders.includes('Placa'));
  assert.ok(vehicleHeaders.includes('Tabela FIPE (R$)'));

  const saleHeaders = XLSX.utils.sheet_to_json<string[]>(
    workbook.Sheets['Vendas'],
    { header: 1 }
  )[0];
  assert.ok(saleHeaders.includes('Valor Vendido (R$)'));
});
