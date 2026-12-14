import type { InventoryKPIs, Vehicle, VehiclePricingSummary, VehicleStatus } from '../types/vehicle';

export function roundBrl(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round(value * 100) / 100;
}

export function normalizePlate(input: string): string {
  return input
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 7);
}

export function isMercosulPlate(plate: string): boolean {
  const clean = normalizePlate(plate);
  return /^[A-Z]{3}[0-9][A-Z][0-9]{2}$/.test(clean);
}

export function isValidBrazilianPlate(plate: string): boolean {
  const clean = normalizePlate(plate);
  return isMercosulPlate(clean) || /^[A-Z]{3}[0-9]{4}$/.test(clean);
}

export function formatPlateDisplay(plate: string): string {
  const clean = normalizePlate(plate);
  if (/^[A-Z]{3}[0-9]{4}$/.test(clean)) {
    return `${clean.slice(0, 3)}-${clean.slice(3)}`;
  }
  return clean;
}

export function formatBRL(value: number): string {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(roundBrl(value));
}

export function formatBRLCompactInput(value: number): string {
  return new Intl.NumberFormat('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(roundBrl(value));
}

export function parseBRLInput(raw: string): number {
  const trimmed = raw.trim();
  if (!trimmed) return 0;

  // Remove currency symbol, spaces, and anything except digits, commas, dots, minus
  const cleaned = trimmed.replace(/[^\d.,-]/g, '');
  if (!cleaned) return 0;

  const hasComma = cleaned.includes(',');
  const hasDot = cleaned.includes('.');

  let normalized = cleaned;
  if (hasComma && hasDot) {
    // Brazilian format: 45.000,00 -> remove dots, comma -> dot
    if (cleaned.lastIndexOf(',') > cleaned.lastIndexOf('.')) {
      normalized = cleaned.replace(/\./g, '').replace(',', '.');
    } else {
      // US format: 45,000.00 -> remove commas
      normalized = cleaned.replace(/,/g, '');
    }
  } else if (hasComma) {
    normalized = cleaned.replace(',', '.');
  } else if (hasDot) {
    // Check if dot is thousands separator (e.g. "45.000" or "120.000")
    const parts = cleaned.split('.');
    if (parts.length > 1 && parts[parts.length - 1].length === 3) {
      normalized = cleaned.replace(/\./g, '');
    }
  }

  const parsed = Number.parseFloat(normalized);
  if (!Number.isFinite(parsed) || parsed < 0) return 0;
  return roundBrl(parsed);
}

export function formatMileage(km: number): string {
  const safe = Math.max(0, Math.round(km || 0));
  return `${new Intl.NumberFormat('pt-BR').format(safe)} km`;
}

export function formatDateBR(isoDate: string): string {
  if (!isoDate) return '—';
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!match) return isoDate;
  return `${match[3]}/${match[2]}/${match[1]}`;
}

export function calculateVehiclePricing(
  vehicle: Pick<Vehicle, 'purchaseCost' | 'expenses' | 'minProfit' | 'idealProfit'>
): VehiclePricingSummary {
  const purchase = roundBrl(Math.max(0, vehicle.purchaseCost || 0));
  const expensesTotal = roundBrl(
    (vehicle.expenses || []).reduce((acc, item) => acc + Math.max(0, item.amount || 0), 0)
  );
  const totalInvested = roundBrl(purchase + expensesTotal);
  const minProfit = roundBrl(Math.max(0, vehicle.minProfit || 0));
  const idealProfit = roundBrl(Math.max(minProfit, vehicle.idealProfit || 0));
  const minPrice = roundBrl(totalInvested + minProfit);
  const suggestedPrice = roundBrl(totalInvested + idealProfit);
  const negotiationMargin = roundBrl(suggestedPrice - minPrice);

  return {
    expensesTotal,
    totalInvested,
    minPrice,
    suggestedPrice,
    negotiationMargin,
  };
}

export function calculateInventoryKPIs(vehicles: Vehicle[]): InventoryKPIs {
  let activeCount = 0;
  let availableCount = 0;
  let prepCount = 0;
  let soldCount = 0;
  let totalCapitalInvested = 0;
  let estimatedIdealProfit = 0;
  let estimatedMinProfit = 0;

  for (const car of vehicles) {
    if (car.status === 'vendido') {
      soldCount += 1;
      continue;
    }

    activeCount += 1;
    if (car.status === 'disponivel') availableCount += 1;
    if (car.status === 'em_preparacao') prepCount += 1;

    const pricing = calculateVehiclePricing(car);
    totalCapitalInvested = roundBrl(totalCapitalInvested + pricing.totalInvested);
    estimatedIdealProfit = roundBrl(estimatedIdealProfit + Math.max(0, car.idealProfit || 0));
    estimatedMinProfit = roundBrl(estimatedMinProfit + Math.max(0, car.minProfit || 0));
  }

  return {
    activeCount,
    totalCount: vehicles.length,
    availableCount,
    prepCount,
    soldCount,
    totalCapitalInvested,
    estimatedIdealProfit,
    estimatedMinProfit,
  };
}

export function searchVehicles(
  vehicles: Vehicle[],
  query: string,
  statusFilter: VehicleStatus | 'todos' = 'todos'
): Vehicle[] {
  const filteredByStatus =
    statusFilter === 'todos' ? vehicles : vehicles.filter((v) => v.status === statusFilter);

  const trimmed = query.trim();
  if (!trimmed) return filteredByStatus;

  const lowerQuery = trimmed.toLowerCase();
  const normalizedQueryPlate = trimmed.toUpperCase().replace(/[^A-Z0-9]/g, '');

  const scored = filteredByStatus
    .map((vehicle) => {
      const carPlate = normalizePlate(vehicle.plate);
      const fullName = `${vehicle.brand} ${vehicle.model} ${vehicle.color} ${vehicle.yearFab}/${vehicle.yearModel}`.toLowerCase();

      let score = 0;
      if (normalizedQueryPlate && carPlate === normalizedQueryPlate) {
        score = 100;
      } else if (normalizedQueryPlate && carPlate.startsWith(normalizedQueryPlate)) {
        score = 80;
      } else if (normalizedQueryPlate && carPlate.includes(normalizedQueryPlate)) {
        score = 60;
      } else if (fullName.includes(lowerQuery)) {
        score = 40;
      }

      return { vehicle, score };
    })
    .filter((item) => item.score > 0);

  scored.sort((a, b) => b.score - a.score);
  return scored.map((item) => item.vehicle);
}

export function pickDefaultCostVehicleId(vehicles: Vehicle[]): string | null {
  const prep = vehicles.find((v) => v.status === 'em_preparacao');
  if (prep) return prep.id;
  const available = vehicles.find((v) => v.status === 'disponivel');
  if (available) return available.id;
  return vehicles[0]?.id ?? null;
}

export function calculateMarginPercent(profit: number, salePrice: number): number {
  if (!Number.isFinite(profit) || !Number.isFinite(salePrice) || salePrice <= 0) {
    return 0;
  }
  return roundBrl((profit / salePrice) * 100);
}

export function calculateFipeDifferencePercent(
  price: number,
  fipePrice?: number
): number | null {
  if (
    !Number.isFinite(price) ||
    price <= 0 ||
    typeof fipePrice !== 'number' ||
    !Number.isFinite(fipePrice) ||
    fipePrice <= 0
  ) {
    return null;
  }
  return Math.round(((price - fipePrice) / fipePrice) * 1000) / 10;
}

export function validateVehicleDraft(
  draft: Vehicle,
  existingVehicles: Vehicle[],
  currentYear: number = new Date().getFullYear()
): Record<string, string> {
  const errors: Record<string, string> = {};
  const normalizedPlate = normalizePlate(draft.plate);

  if (!isValidBrazilianPlate(normalizedPlate)) {
    errors.plate = 'Informe uma placa válida (ex: BRA2E19 ou ABC-1234).';
  } else {
    const duplicate = existingVehicles.find(
      (v) => normalizePlate(v.plate) === normalizedPlate && v.id !== draft.id
    );
    if (duplicate) {
      errors.plate = `Já existe um veículo com a placa ${formatPlateDisplay(normalizedPlate)}.`;
    }
  }

  if (!draft.brand.trim()) {
    errors.brand = 'Informe a marca do veículo.';
  }

  if (!draft.model.trim()) {
    errors.model = 'Informe o modelo do veículo.';
  }

  if (!Number.isFinite(draft.yearFab) || draft.yearFab < 1980 || draft.yearFab > currentYear + 1) {
    errors.yearFab = 'Ano de fabricação inválido.';
  } else if (
    !Number.isFinite(draft.yearModel) ||
    draft.yearModel < draft.yearFab ||
    draft.yearModel > draft.yearFab + 1
  ) {
    errors.yearModel = 'Ano do modelo deve ser igual ou +1 ao de fabricação.';
  }

  if (draft.purchaseCost <= 0) {
    errors.purchaseCost = 'Informe o valor de aquisição maior que zero.';
  }

  if (draft.idealProfit < draft.minProfit) {
    errors.idealProfit = 'O lucro ideal deve ser maior ou igual ao lucro mínimo.';
  }

  for (const exp of draft.expenses) {
    if (exp.amount > 0 && !exp.description.trim()) {
      errors[`exp_${exp.id}`] = 'Descreva esta despesa antes de salvar.';
    }
  }

  return errors;
}

