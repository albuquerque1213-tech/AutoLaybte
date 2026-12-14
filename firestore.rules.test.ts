import assert from 'node:assert/strict';
import test from 'node:test';
import { SEED_VEHICLES } from './src/data/seedVehicles.ts';
import {
  getPermissionsForRole,
  isMasterAdminEmail,
  MASTER_ADMIN_EMAIL,
  normalizeUserEmail,
} from './src/types/auth.ts';
import type { Vehicle } from './src/types/vehicle.ts';
import {
  buildAllowedUserCreatePayload,
  buildAllowedUserUpdatePayload,
  isValidEmailAddress,
} from './src/utils/firestoreUsers.ts';
import {
  buildVehicleCreatePayload,
  buildVehicleMutablePayload,
  sanitizeExpensesList,
  sanitizeSaleRecord,
} from './src/utils/firestoreVehicles.ts';

function assertMatchesFirestoreVehicleRules(
  payload: Record<string, unknown>,
  authUid: string
): boolean {
  const requiredKeys = [
    'id',
    'ownerId',
    'plate',
    'brand',
    'model',
    'yearFab',
    'yearModel',
    'color',
    'mileage',
    'entryDate',
    'status',
    'purchaseCost',
    'expenses',
    'minProfit',
    'idealProfit',
    'createdAt',
    'updatedAt',
  ];
  const allowedKeys = new Set([...requiredKeys, 'fipePrice', 'imageUrl', 'sale']);
  const keys = Object.keys(payload);

  if (!requiredKeys.every((k) => keys.includes(k))) return false;
  if (!keys.every((k) => allowedKeys.has(k))) return false;

  const isValidId = (val: unknown): val is string =>
    typeof val === 'string' &&
    val.length >= 1 &&
    val.length <= 128 &&
    /^[a-zA-Z0-9_-]+$/.test(val);

  if (!isValidId(payload.id) || !isValidId(payload.ownerId)) return false;
  if (payload.ownerId !== authUid) return false;

  if (typeof payload.plate !== 'string' || !/^[A-Z0-9]{7}$/.test(payload.plate)) return false;
  if (typeof payload.brand !== 'string' || payload.brand.length < 1 || payload.brand.length > 80)
    return false;
  if (typeof payload.model !== 'string' || payload.model.length < 1 || payload.model.length > 120)
    return false;
  if (typeof payload.yearFab !== 'number' || payload.yearFab < 1980 || payload.yearFab > 2035)
    return false;
  if (
    typeof payload.yearModel !== 'number' ||
    payload.yearModel < payload.yearFab ||
    payload.yearModel > payload.yearFab + 1
  )
    return false;
  if (typeof payload.color !== 'string' || payload.color.length < 1 || payload.color.length > 60)
    return false;
  if (typeof payload.mileage !== 'number' || payload.mileage < 0 || payload.mileage > 2_000_000)
    return false;
  if (typeof payload.entryDate !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(payload.entryDate))
    return false;
  if (
    payload.status !== 'em_preparacao' &&
    payload.status !== 'disponivel' &&
    payload.status !== 'vendido'
  )
    return false;
  if (
    typeof payload.purchaseCost !== 'number' ||
    payload.purchaseCost <= 0 ||
    payload.purchaseCost > 50_000_000
  )
    return false;
  if (!Array.isArray(payload.expenses) || payload.expenses.length > 30) return false;
  if (
    typeof payload.minProfit !== 'number' ||
    payload.minProfit < 0 ||
    payload.minProfit > 50_000_000
  )
    return false;
  if (
    typeof payload.idealProfit !== 'number' ||
    payload.idealProfit < payload.minProfit ||
    payload.idealProfit > 50_000_000
  )
    return false;

  if ('fipePrice' in payload) {
    if (
      typeof payload.fipePrice !== 'number' ||
      payload.fipePrice < 0 ||
      payload.fipePrice > 50_000_000
    )
      return false;
  }

  if ('imageUrl' in payload) {
    if (typeof payload.imageUrl !== 'string' || payload.imageUrl.length > 500) return false;
  }

  if (payload.status === 'vendido') {
    const sale = payload.sale as Record<string, unknown> | undefined;
    if (!sale || typeof sale !== 'object') return false;
    if (
      typeof sale.salePrice !== 'number' ||
      sale.salePrice <= 0 ||
      sale.salePrice > 50_000_000
    )
      return false;
    if (typeof sale.saleDate !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(sale.saleDate))
      return false;
    if (
      typeof sale.buyerName !== 'string' ||
      sale.buyerName.length < 1 ||
      sale.buyerName.length > 120
    )
      return false;
    if (
      typeof sale.salesperson !== 'string' ||
      sale.salesperson.length < 1 ||
      sale.salesperson.length > 120
    )
      return false;
  } else if ('sale' in payload) {
    return false;
  }

  return true;
}

function assertMatchesAllowedUserRules(payload: Record<string, unknown>): boolean {
  const required = ['email', 'name', 'role', 'active', 'isMaster', 'createdAt', 'updatedAt'];
  const keys = Object.keys(payload);
  if (!required.every((k) => keys.includes(k))) return false;
  if (!keys.every((k) => required.includes(k))) return false;

  if (
    typeof payload.email !== 'string' ||
    payload.email !== payload.email.toLowerCase() ||
    !isValidEmailAddress(payload.email)
  ) {
    return false;
  }
  if (typeof payload.name !== 'string' || payload.name.length < 1 || payload.name.length > 100) {
    return false;
  }
  if (payload.role !== 'ADMIN' && payload.role !== 'EDITOR' && payload.role !== 'VIEWER') {
    return false;
  }
  if (typeof payload.active !== 'boolean' || typeof payload.isMaster !== 'boolean') {
    return false;
  }
  if (payload.email === MASTER_ADMIN_EMAIL) {
    return payload.role === 'ADMIN' && payload.active === true && payload.isMaster === true;
  }
  return payload.isMaster === false;
}

test('all seed vehicles produce valid Firestore payloads without undefined fields', () => {
  const uid = 'uid_dealer_123';
  for (const seed of SEED_VEHICLES) {
    const payload = buildVehicleCreatePayload(seed, uid);
    const fullDoc = {
      ...payload,
      createdAt: 'SERVER_TIMESTAMP',
      updatedAt: 'SERVER_TIMESTAMP',
    };
    assert.equal(assertMatchesFirestoreVehicleRules(fullDoc, uid), true);
    for (const value of Object.values(payload)) {
      assert.notEqual(value, undefined);
    }
  }
});

test('Dirty Dozen adversarial payloads are rejected or sanitized safely', () => {
  const uid = 'uid_dealer_123';
  const baseValid = {
    ...buildVehicleCreatePayload(SEED_VEHICLES[0], uid),
    createdAt: 'SERVER_TIMESTAMP',
    updatedAt: 'SERVER_TIMESTAMP',
  };

  // 1. Cross-user ownerId spoofing
  assert.equal(
    assertMatchesFirestoreVehicleRules({ ...baseValid, ownerId: 'other_user' }, uid),
    false
  );

  // 2. Ghost / undeclared field injection
  assert.equal(
    assertMatchesFirestoreVehicleRules({ ...baseValid, adminOverride: true }, uid),
    false
  );

  // 3. Path / invalid ID injection
  assert.equal(
    assertMatchesFirestoreVehicleRules({ ...baseValid, id: '../hack' }, uid),
    false
  );

  // 4. Sold vehicle missing sale record
  assert.equal(
    assertMatchesFirestoreVehicleRules({ ...baseValid, status: 'vendido' }, uid),
    false
  );

  // 5. Available vehicle smuggling a sale record
  assert.equal(
    assertMatchesFirestoreVehicleRules(
      {
        ...baseValid,
        status: 'disponivel',
        sale: {
          salePrice: 120000,
          saleDate: '2026-12-10',
          buyerName: 'Teste',
          salesperson: 'Equipe Loja',
          paymentMethod: 'pix_ted',
        },
      },
      uid
    ),
    false
  );

  // 6. Oversized expenses list (> 30)
  const manyExpenses = Array.from({ length: 31 }, (_, i) => ({
    id: `exp-${i}`,
    category: 'outros' as const,
    description: 'Item',
    amount: 100,
  }));
  assert.equal(
    assertMatchesFirestoreVehicleRules({ ...baseValid, expenses: manyExpenses }, uid),
    false
  );
  assert.equal(sanitizeExpensesList(manyExpenses).length, 30);

  // 7. Base64 blob in imageUrl (> 500 chars)
  const hugeBlob = `data:image/png;base64,${'A'.repeat(600)}`;
  assert.equal(
    assertMatchesFirestoreVehicleRules({ ...baseValid, imageUrl: hugeBlob }, uid),
    false
  );

  const sanitizedOversized = buildVehicleMutablePayload({
    ...SEED_VEHICLES[0],
    imageUrl: hugeBlob,
  });
  assert.equal('imageUrl' in sanitizedOversized, false);

  // 8. Negative purchase cost or idealProfit < minProfit
  assert.equal(
    assertMatchesFirestoreVehicleRules({ ...baseValid, purchaseCost: 0 }, uid),
    false
  );
  assert.equal(
    assertMatchesFirestoreVehicleRules({ ...baseValid, minProfit: 10000, idealProfit: 5000 }, uid),
    false
  );
});

test('buildVehicleCreatePayload normalizes edge-case user input to strict schema bounds', () => {
  const messyVehicle: Vehicle = {
    id: 'veh/bad id!',
    plate: 'bra-2e19',
    brand: '  Honda  ',
    model: '  Civic  ',
    yearFab: 2020,
    yearModel: 2025,
    color: '',
    mileage: -50,
    entryDate: 'invalid',
    status: 'vendido',
    purchaseCost: 0,
    expenses: [],
    minProfit: 12000,
    idealProfit: 4000,
    imageUrl: '   ',
  };

  const payload = buildVehicleCreatePayload(messyVehicle, 'user_abc');
  assert.equal(payload.id, 'vehbadid');
  assert.equal(payload.plate, 'BRA2E19');
  assert.equal(payload.yearModel, 2021);
  assert.equal(payload.color, 'Não informada');
  assert.equal(payload.mileage, 0);
  assert.equal(payload.status, 'disponivel');
  assert.equal(payload.purchaseCost, 1);
  assert.equal(payload.idealProfit, 12000);
  assert.equal('imageUrl' in payload, false);
  assert.equal('sale' in payload, false);

  const sanitizedSale = sanitizeSaleRecord({
    salePrice: 95000,
    saleDate: '2026-12-14',
    buyerName: '',
    salesperson: 'Carlos Silva',
    paymentMethod: 'pix_ted',
  });
  assert.equal(sanitizedSale.buyerName, 'Cliente Balcão');
});

test('RBAC role permissions enforce ADMIN, EDITOR, VIEWER, and Master Admin invariants', () => {
  assert.equal(isMasterAdminEmail('Albuquerque1213@gmail.com'), true);
  assert.equal(normalizeUserEmail(' Albuquerque1213@GMAIL.com '), MASTER_ADMIN_EMAIL);

  const adminPerms = getPermissionsForRole('ADMIN');
  assert.equal(adminPerms.canView, true);
  assert.equal(adminPerms.canCreate, true);
  assert.equal(adminPerms.canEdit, true);
  assert.equal(adminPerms.canDelete, true);
  assert.equal(adminPerms.canManageUsers, true);

  const editorPerms = getPermissionsForRole('EDITOR');
  assert.equal(editorPerms.canView, true);
  assert.equal(editorPerms.canCreate, true);
  assert.equal(editorPerms.canEdit, true);
  assert.equal(editorPerms.canDelete, false);
  assert.equal(editorPerms.canManageUsers, false);

  const viewerPerms = getPermissionsForRole('VIEWER');
  assert.equal(viewerPerms.canView, true);
  assert.equal(viewerPerms.canCreate, false);
  assert.equal(viewerPerms.canEdit, false);
  assert.equal(viewerPerms.canDelete, false);
  assert.equal(viewerPerms.canManageUsers, false);

  const masterDoc = {
    ...buildAllowedUserCreatePayload({
      email: 'Albuquerque1213@gmail.com',
      name: 'Master Admin',
      role: 'VIEWER', // Master is always forced to ADMIN
    }),
    createdAt: 'SERVER_TIMESTAMP',
    updatedAt: 'SERVER_TIMESTAMP',
  };
  assert.equal(masterDoc.email, MASTER_ADMIN_EMAIL);
  assert.equal(masterDoc.role, 'ADMIN');
  assert.equal(masterDoc.isMaster, true);
  assert.equal(assertMatchesAllowedUserRules(masterDoc), true);

  // Attempting to demote or deactivate Master Admin throws and fails rules check
  assert.throws(() => buildAllowedUserUpdatePayload(MASTER_ADMIN_EMAIL, { role: 'EDITOR' }));
  assert.throws(() => buildAllowedUserUpdatePayload(MASTER_ADMIN_EMAIL, { active: false }));
  assert.equal(
    assertMatchesAllowedUserRules({ ...masterDoc, role: 'EDITOR' }),
    false
  );
  assert.equal(
    assertMatchesAllowedUserRules({ ...masterDoc, active: false }),
    false
  );

  // Non-master user cannot claim isMaster: true or inject ghost fields
  const editorDoc = {
    ...buildAllowedUserCreatePayload({
      email: 'Vendedor@Loja.com',
      name: 'Vendedor',
      role: 'EDITOR',
    }),
    createdAt: 'SERVER_TIMESTAMP',
    updatedAt: 'SERVER_TIMESTAMP',
  };
  assert.equal(editorDoc.isMaster, false);
  assert.equal(assertMatchesAllowedUserRules(editorDoc), true);
  assert.equal(assertMatchesAllowedUserRules({ ...editorDoc, isMaster: true }), false);
  assert.equal(assertMatchesAllowedUserRules({ ...editorDoc, ghost: 1 }), false);
});
