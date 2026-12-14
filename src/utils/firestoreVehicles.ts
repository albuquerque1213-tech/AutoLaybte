import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
  type DocumentData,
  type Unsubscribe,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { SEED_VEHICLES } from '../data/seedVehicles';
import {
  EXPENSE_CATEGORY_LABELS,
  type ExpenseCategory,
  type PaymentMethod,
  type SaleRecord,
  type Vehicle,
  type VehicleExpense,
  type VehicleStatus,
} from '../types/vehicle';
import { normalizePlate, roundBrl } from './pricing';

const VEHICLES_COLLECTION = 'vehicles';
const VALID_STATUSES: VehicleStatus[] = ['em_preparacao', 'disponivel', 'vendido'];
const VALID_CATEGORIES: ExpenseCategory[] = [
  'mecanica',
  'funilaria',
  'estetica',
  'documentacao',
  'pneus_pecas',
  'outros',
];
const VALID_PAYMENT_METHODS: PaymentMethod[] = [
  'pix_ted',
  'financiamento',
  'troca_mais_volta',
  'cartao_entrada',
];

export function sanitizeDocumentId(raw: string, fallbackPrefix = 'id'): string {
  const cleaned = String(raw || '')
    .replace(/[^a-zA-Z0-9_-]/g, '')
    .slice(0, 128);
  if (cleaned.length >= 1) return cleaned;
  return `${fallbackPrefix}-${Date.now()}`;
}

function clampString(value: string, maxLen: number, fallback: string): string {
  const trimmed = String(value || '').trim();
  if (!trimmed) return fallback.slice(0, maxLen);
  return trimmed.slice(0, maxLen);
}

function clampIsoDate(value: string): string {
  const trimmed = String(value || '').trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
  return new Date().toISOString().slice(0, 10);
}

function clampAmount(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return roundBrl(Math.min(max, Math.max(min, value)));
}

export function sanitizeExpensesList(expenses: VehicleExpense[]): VehicleExpense[] {
  return (Array.isArray(expenses) ? expenses : []).slice(0, 30).map((exp, index) => {
    const category: ExpenseCategory = VALID_CATEGORIES.includes(exp.category)
      ? exp.category
      : 'outros';
    return {
      id: sanitizeDocumentId(exp.id || `exp-${Date.now()}-${index}`, `exp-${index}`),
      category,
      description: clampString(
        exp.description,
        200,
        EXPENSE_CATEGORY_LABELS[category] || 'Despesa'
      ),
      amount: clampAmount(Number(exp.amount || 0), 0, 50_000_000),
    };
  });
}

export function sanitizeSaleRecord(sale: SaleRecord): SaleRecord {
  const paymentMethod: PaymentMethod = VALID_PAYMENT_METHODS.includes(sale.paymentMethod)
    ? sale.paymentMethod
    : 'pix_ted';
  return {
    salePrice: clampAmount(Number(sale.salePrice || 1), 1, 50_000_000),
    saleDate: clampIsoDate(sale.saleDate),
    buyerName: clampString(sale.buyerName, 120, 'Cliente Balcão'),
    salesperson: clampString(sale.salesperson, 120, 'Equipe Loja'),
    paymentMethod,
  };
}

export interface VehicleMutablePayload {
  plate: string;
  brand: string;
  model: string;
  yearFab: number;
  yearModel: number;
  color: string;
  mileage: number;
  entryDate: string;
  status: VehicleStatus;
  purchaseCost: number;
  expenses: VehicleExpense[];
  minProfit: number;
  idealProfit: number;
  fipePrice?: number;
  imageUrl?: string;
}

export interface VehicleCreatePayload extends VehicleMutablePayload {
  id: string;
  ownerId: string;
  sale?: SaleRecord;
}

export function buildVehicleMutablePayload(vehicle: Vehicle): VehicleMutablePayload {
  const yearFab = Math.min(
    2035,
    Math.max(1980, Math.round(Number(vehicle.yearFab) || new Date().getFullYear()))
  );
  const yearModel = Math.min(
    yearFab + 1,
    Math.max(yearFab, Math.round(Number(vehicle.yearModel) || yearFab))
  );
  const minProfit = clampAmount(Number(vehicle.minProfit || 0), 0, 50_000_000);
  const idealProfit = Math.max(
    minProfit,
    clampAmount(Number(vehicle.idealProfit || 0), 0, 50_000_000)
  );
  const status: VehicleStatus = VALID_STATUSES.includes(vehicle.status)
    ? vehicle.status
    : 'em_preparacao';

  const normalizedPlate = normalizePlate(vehicle.plate).padEnd(7, '0').slice(0, 7);

  const payload: VehicleMutablePayload = {
    plate: normalizedPlate,
    brand: clampString(vehicle.brand, 80, 'Marca'),
    model: clampString(vehicle.model, 120, 'Modelo'),
    yearFab,
    yearModel,
    color: clampString(vehicle.color, 60, 'Não informada'),
    mileage: Math.min(2_000_000, Math.max(0, Math.round(Number(vehicle.mileage) || 0))),
    entryDate: clampIsoDate(vehicle.entryDate),
    status,
    purchaseCost: clampAmount(Number(vehicle.purchaseCost || 1), 1, 50_000_000),
    expenses: sanitizeExpensesList(vehicle.expenses),
    minProfit,
    idealProfit,
  };

  if (
    typeof vehicle.fipePrice === 'number' &&
    Number.isFinite(vehicle.fipePrice) &&
    vehicle.fipePrice > 0
  ) {
    payload.fipePrice = clampAmount(vehicle.fipePrice, 0, 50_000_000);
  }

  const trimmedImage = typeof vehicle.imageUrl === 'string' ? vehicle.imageUrl.trim() : '';
  if (trimmedImage.length > 0 && trimmedImage.length <= 500) {
    payload.imageUrl = trimmedImage;
  }

  return payload;
}

export function buildVehicleCreatePayload(
  vehicle: Vehicle,
  ownerId: string
): VehicleCreatePayload {
  const base = buildVehicleMutablePayload(vehicle);
  const cleanId = sanitizeDocumentId(vehicle.id, 'veh');
  const cleanOwnerId = sanitizeDocumentId(ownerId, 'user');

  const payload: VehicleCreatePayload = {
    id: cleanId,
    ownerId: cleanOwnerId,
    ...base,
  };

  if (payload.status === 'vendido' && vehicle.sale) {
    payload.sale = sanitizeSaleRecord(vehicle.sale);
  } else if (payload.status === 'vendido') {
    payload.status = 'disponivel';
  }

  return payload;
}

export function docToVehicle(docId: string, data: DocumentData): Vehicle {
  const status: VehicleStatus = VALID_STATUSES.includes(data.status)
    ? data.status
    : 'em_preparacao';

  const expenses: VehicleExpense[] = Array.isArray(data.expenses)
    ? data.expenses.map((item, idx) => ({
        id: typeof item?.id === 'string' ? item.id : `exp-${idx}`,
        category: VALID_CATEGORIES.includes(item?.category) ? item.category : 'outros',
        description: typeof item?.description === 'string' ? item.description : '',
        amount: typeof item?.amount === 'number' ? item.amount : 0,
      }))
    : [];

  const vehicle: Vehicle = {
    id: typeof data.id === 'string' ? data.id : docId,
    plate: typeof data.plate === 'string' ? data.plate : '',
    brand: typeof data.brand === 'string' ? data.brand : '',
    model: typeof data.model === 'string' ? data.model : '',
    yearFab: typeof data.yearFab === 'number' ? data.yearFab : new Date().getFullYear(),
    yearModel: typeof data.yearModel === 'number' ? data.yearModel : new Date().getFullYear(),
    color: typeof data.color === 'string' ? data.color : 'Não informada',
    mileage: typeof data.mileage === 'number' ? data.mileage : 0,
    entryDate: typeof data.entryDate === 'string' ? data.entryDate : '',
    status,
    purchaseCost: typeof data.purchaseCost === 'number' ? data.purchaseCost : 0,
    expenses,
    minProfit: typeof data.minProfit === 'number' ? data.minProfit : 0,
    idealProfit: typeof data.idealProfit === 'number' ? data.idealProfit : 0,
  };

  if (typeof data.fipePrice === 'number' && Number.isFinite(data.fipePrice) && data.fipePrice > 0) {
    vehicle.fipePrice = data.fipePrice;
  }

  if (typeof data.imageUrl === 'string' && data.imageUrl.trim().length > 0) {
    vehicle.imageUrl = data.imageUrl;
  }

  if (status === 'vendido' && data.sale && typeof data.sale === 'object') {
    vehicle.sale = {
      salePrice: typeof data.sale.salePrice === 'number' ? data.sale.salePrice : 0,
      saleDate: typeof data.sale.saleDate === 'string' ? data.sale.saleDate : vehicle.entryDate,
      buyerName:
        typeof data.sale.buyerName === 'string' ? data.sale.buyerName : 'Cliente Balcão',
      salesperson:
        typeof data.sale.salesperson === 'string' ? data.sale.salesperson : 'Equipe Loja',
      paymentMethod: VALID_PAYMENT_METHODS.includes(data.sale.paymentMethod)
        ? data.sale.paymentMethod
        : 'pix_ted',
    };
  }

  return vehicle;
}

export function subscribeUserVehicles(
  _uid: string,
  onData: (vehicles: Vehicle[]) => void,
  onError?: (error: Error) => void
): Unsubscribe {
  const q = query(collection(db, VEHICLES_COLLECTION), limit(500));

  return onSnapshot(
    q,
    (snapshot) => {
      const parsed = snapshot.docs.map((docSnap) => docToVehicle(docSnap.id, docSnap.data()));
      parsed.sort((a, b) => (b.entryDate || '').localeCompare(a.entryDate || ''));
      onData(parsed);
    },
    (error) => {
      if (onError) {
        try {
          handleFirestoreError(error, OperationType.LIST, VEHICLES_COLLECTION);
        } catch (wrapped) {
          onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      } else {
        handleFirestoreError(error, OperationType.LIST, VEHICLES_COLLECTION);
      }
    }
  );
}

export async function createVehicleInFirestore(uid: string, vehicle: Vehicle): Promise<void> {
  const payload = buildVehicleCreatePayload(vehicle, uid);
  const path = `${VEHICLES_COLLECTION}/${payload.id}`;
  try {
    await setDoc(doc(db, VEHICLES_COLLECTION, payload.id), {
      ...payload,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateVehicleInFirestore(vehicle: Vehicle): Promise<void> {
  const cleanId = sanitizeDocumentId(vehicle.id, 'veh');
  const mutable = buildVehicleMutablePayload(vehicle);
  if (mutable.status === 'vendido') {
    mutable.status = 'disponivel';
  }
  const path = `${VEHICLES_COLLECTION}/${cleanId}`;
  try {
    await updateDoc(doc(db, VEHICLES_COLLECTION, cleanId), {
      ...mutable,
      ...(mutable.imageUrl ? {} : { imageUrl: deleteField() }),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateVehicleStatusInFirestore(
  vehicleId: string,
  status: Exclude<VehicleStatus, 'vendido'>
): Promise<void> {
  const cleanId = sanitizeDocumentId(vehicleId, 'veh');
  const path = `${VEHICLES_COLLECTION}/${cleanId}`;
  try {
    await updateDoc(doc(db, VEHICLES_COLLECTION, cleanId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function registerSaleInFirestore(
  vehicleId: string,
  sale: SaleRecord
): Promise<void> {
  const cleanId = sanitizeDocumentId(vehicleId, 'veh');
  const path = `${VEHICLES_COLLECTION}/${cleanId}`;
  const cleanSale = sanitizeSaleRecord(sale);
  try {
    await updateDoc(doc(db, VEHICLES_COLLECTION, cleanId), {
      status: 'vendido',
      sale: cleanSale,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function revertSaleToStockInFirestore(
  vehicleId: string,
  nextStatus: Exclude<VehicleStatus, 'vendido'> = 'disponivel'
): Promise<void> {
  const cleanId = sanitizeDocumentId(vehicleId, 'veh');
  const path = `${VEHICLES_COLLECTION}/${cleanId}`;
  try {
    await updateDoc(doc(db, VEHICLES_COLLECTION, cleanId), {
      status: nextStatus,
      sale: deleteField(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteVehicleFromFirestore(vehicleId: string): Promise<void> {
  const cleanId = sanitizeDocumentId(vehicleId, 'veh');
  const path = `${VEHICLES_COLLECTION}/${cleanId}`;
  try {
    await deleteDoc(doc(db, VEHICLES_COLLECTION, cleanId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function seedSampleVehiclesInFirestore(
  uid: string,
  existingVehicles: Vehicle[]
): Promise<number> {
  const existingIds = new Set(existingVehicles.map((v) => v.id));
  const missingSeeds = SEED_VEHICLES.filter((seed) => !existingIds.has(seed.id));
  if (missingSeeds.length === 0) return 0;

  const batch = writeBatch(db);
  for (const seed of missingSeeds) {
    const payload = buildVehicleCreatePayload(seed, uid);
    const ref = doc(db, VEHICLES_COLLECTION, payload.id);
    batch.set(ref, {
      ...payload,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
    return missingSeeds.length;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, VEHICLES_COLLECTION);
  }
}

export async function importVehiclesToFirestore(
  uid: string,
  localVehicles: Vehicle[],
  existingVehicles: Vehicle[]
): Promise<number> {
  const existingIds = new Set(existingVehicles.map((v) => v.id));
  const existingPlates = new Set(existingVehicles.map((v) => normalizePlate(v.plate)));

  const toImport = localVehicles
    .filter(
      (v) =>
        !existingIds.has(v.id) && !existingPlates.has(normalizePlate(v.plate))
    )
    .slice(0, 50);

  if (toImport.length === 0) return 0;

  const batch = writeBatch(db);
  for (const item of toImport) {
    const payload = buildVehicleCreatePayload(item, uid);
    const ref = doc(db, VEHICLES_COLLECTION, payload.id);
    batch.set(ref, {
      ...payload,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
    return toImport.length;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, VEHICLES_COLLECTION);
  }
}
