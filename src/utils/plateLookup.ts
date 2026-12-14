import type { Vehicle } from '../types/vehicle';
import { formatBRL, normalizePlate, parseBRLInput } from './pricing';

export interface FipeMatch {
  codeFipe: string;
  model: string;
  price: string;
  priceNumeric: number;
}

export interface PlateLookupResult {
  plate: string;
  brand: string;
  model: string;
  yearFab: number | null;
  yearModel: number | null;
  color: string;
  fuel: string;
  city: string;
  state: string;
  fipeMatches: FipeMatch[];
  quotaRemaining: number | null;
  cached?: boolean;
}

export interface FipeOption {
  code: string;
  name: string;
}

export interface FipeDetailResult {
  brand: string;
  model: string;
  modelYear: number;
  fuel: string;
  codeFipe: string;
  price: string;
  priceNumeric: number;
  referenceMonth: string;
}

const UPPERCASE_ACRONYMS = new Set([
  'BMW',
  'BYD',
  'GWM',
  'JAC',
  'RAM',
  'CAOA',
  'MINI',
  'TSI',
  'TDI',
  'CDI',
  'GTI',
  'GTS',
  'GLX',
  'GLS',
  'LTZ',
  'LS',
  'LT',
  'RS',
  'SS',
  'SE',
  'SEL',
  'SL',
  'SX',
  'EX',
  'EXL',
  'LX',
  'HD',
  'CD',
  'CS',
  'CE',
  'SUV',
  'CVT',
  'AT',
  'MT',
  'MPFI',
  'MPI',
  'VVT',
  'VVTI',
  'TFSI',
  '4X4',
  '4WD',
  'AWD',
  '8V',
  '16V',
  '20V',
  '24V',
]);

const LOWERCASE_PARTICLES = new Set(['de', 'da', 'do', 'dos', 'das', 'e', 'em', 'com']);

function titleCaseToken(token: string, index: number, preserveAcronyms: boolean): string {
  if (!token) return '';
  const upper = token.toUpperCase();
  if (preserveAcronyms && UPPERCASE_ACRONYMS.has(upper)) {
    return upper;
  }
  const lower = token.toLowerCase();
  if (index > 0 && LOWERCASE_PARTICLES.has(lower)) {
    return lower;
  }
  if (/^[a-z0-9]+-[a-z0-9]+$/i.test(token)) {
    return token
      .split('-')
      .map((part, idx) => titleCaseToken(part, idx === 0 ? index : 1, preserveAcronyms))
      .join('-');
  }
  // Keep mixed alphanumeric model codes like HB20, T270, X1, C180, Q3, F14000 readable
  if (/^[a-z]{1,4}\d+[a-z0-9]*$/i.test(token) && token.length <= 7) {
    return upper;
  }
  return lower.charAt(0).toUpperCase() + lower.slice(1);
}

export function formatBrazilianTitle(raw: string): string {
  const cleaned = raw.trim().replace(/\s+/g, ' ');
  if (!cleaned) return '';
  return cleaned
    .split(' ')
    .map((word, index) => titleCaseToken(word, index, false))
    .join(' ');
}

export function formatBrazilianBrand(raw: string): string {
  const cleaned = raw.trim().replace(/\s+/g, ' ');
  if (!cleaned) return '';

  const upper = cleaned.toUpperCase();
  if (upper === 'VW' || upper.startsWith('VW -') || upper.startsWith('VW/')) {
    return 'Volkswagen';
  }
  if (upper === 'GM' || upper.includes('GM - CHEVROLET') || upper === 'GM/CHEVROLET') {
    return 'Chevrolet';
  }
  if (upper === 'M.BENZ' || upper === 'MERCEDES BENZ' || upper === 'MERCEDES-BENZ') {
    return 'Mercedes-Benz';
  }
  if (upper === 'CAOA CHERY' || upper === 'CHERY') {
    return upper === 'CAOA CHERY' ? 'CAOA Chery' : 'Chery';
  }

  return cleaned
    .split(' ')
    .map((word, index) => titleCaseToken(word, index, true))
    .join(' ');
}

export function formatBrazilianModel(raw: string): string {
  const cleaned = raw.trim().replace(/\s+/g, ' ');
  if (!cleaned) return '';
  return cleaned
    .split(' ')
    .map((word, index) => titleCaseToken(word, index, true))
    .join(' ');
}

export function parseYearPair(
  rawYear: unknown,
  rawModelYear?: unknown,
  maxYear: number = new Date().getFullYear() + 1
): { yearFab: number | null; yearModel: number | null } {
  const isValidYear = (y: number | null): y is number =>
    y !== null && Number.isInteger(y) && y >= 1950 && y <= maxYear;

  const parseSingle = (val: unknown): number | null => {
    if (typeof val === 'number' && Number.isFinite(val)) {
      const rounded = Math.trunc(val);
      return isValidYear(rounded) ? rounded : null;
    }
    if (typeof val === 'string') {
      const match = /\b(19\d{2}|20\d{2})\b/.exec(val.trim());
      if (match) {
        const parsed = Number.parseInt(match[1], 10);
        return isValidYear(parsed) ? parsed : null;
      }
    }
    return null;
  };

  if (typeof rawYear === 'string' && rawYear.includes('/')) {
    const [fabPart, modPart] = rawYear.split('/');
    const fab = parseSingle(fabPart);
    const mod = parseSingle(modPart) ?? fab;
    return {
      yearFab: fab,
      yearModel: fab !== null && mod !== null && mod < fab ? fab : mod,
    };
  }

  const fab = parseSingle(rawYear);
  const explicitMod = parseSingle(rawModelYear);
  const yearModel = explicitMod ?? fab;

  return {
    yearFab: fab ?? explicitMod,
    yearModel:
      fab !== null && yearModel !== null && yearModel < fab ? fab : yearModel,
  };
}

export function normalizePlateApiResponse(payload: unknown): PlateLookupResult {
  const data = (payload && typeof payload === 'object' ? payload : {}) as Record<string, unknown>;
  const rawList = Array.isArray(data.fipePrices)
    ? data.fipePrices
    : Array.isArray(data.fipe)
      ? data.fipe
      : [];

  const fipeMatches: FipeMatch[] = rawList
    .map((item) => {
      const obj = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
      const rawPrice = obj.price ?? obj.valor;
      const priceNumeric =
        typeof rawPrice === 'number' && Number.isFinite(rawPrice)
          ? rawPrice
          : typeof rawPrice === 'string'
            ? parseBRLInput(rawPrice)
            : 0;
      const price =
        typeof rawPrice === 'string' && rawPrice.trim()
          ? rawPrice.trim()
          : priceNumeric > 0
            ? formatBRL(priceNumeric)
            : '';
      return {
        codeFipe: typeof obj.codeFipe === 'string' ? obj.codeFipe.trim() : '',
        model: typeof obj.model === 'string' ? obj.model.trim() : '',
        price,
        priceNumeric,
      };
    })
    .filter((item) => item.model !== '' || item.priceNumeric > 0);

  const { yearFab, yearModel } = parseYearPair(data.year, data.modelYear);

  return {
    plate: normalizePlate(typeof data.plate === 'string' ? data.plate : ''),
    brand: formatBrazilianBrand(typeof data.brand === 'string' ? data.brand : ''),
    model: formatBrazilianModel(typeof data.model === 'string' ? data.model : ''),
    yearFab,
    yearModel,
    color: formatBrazilianTitle(typeof data.color === 'string' ? data.color : ''),
    fuel: formatBrazilianTitle(typeof data.fuel === 'string' ? data.fuel : ''),
    city: formatBrazilianTitle(typeof data.city === 'string' ? data.city : ''),
    state: typeof data.state === 'string' ? data.state.trim().toUpperCase() : '',
    fipeMatches,
    quotaRemaining:
      typeof data.quotaRemaining === 'number' && Number.isFinite(data.quotaRemaining)
        ? data.quotaRemaining
        : null,
    cached: Boolean(data.cached),
  };
}

export function parseFipeDetailResponse(payload: unknown): FipeDetailResult | null {
  if (!payload || typeof payload !== 'object') return null;
  const data = payload as Record<string, unknown>;
  const price = typeof data.price === 'string' ? data.price.trim() : '';
  const model = typeof data.model === 'string' ? data.model.trim() : '';
  const brand = formatBrazilianBrand(typeof data.brand === 'string' ? data.brand : '');
  const modelYear =
    typeof data.modelYear === 'number' && Number.isFinite(data.modelYear)
      ? Math.trunc(data.modelYear)
      : 0;

  if (!brand && !model) return null;

  return {
    brand,
    model,
    modelYear,
    fuel: typeof data.fuel === 'string' ? data.fuel.trim() : '',
    codeFipe: typeof data.codeFipe === 'string' ? data.codeFipe.trim() : '',
    price,
    priceNumeric: parseBRLInput(price),
    referenceMonth: typeof data.referenceMonth === 'string' ? data.referenceMonth.trim() : '',
  };
}

export function applyPlateLookupToDraft(
  draft: Vehicle,
  lookup: PlateLookupResult,
  selectedFipeIndex = 0
): Vehicle {
  const chosenFipe = lookup.fipeMatches[selectedFipeIndex] ?? lookup.fipeMatches[0];
  const resolvedModel = chosenFipe?.model || lookup.model || draft.model;
  const nextYearFab = lookup.yearFab ?? draft.yearFab;
  const nextYearModel = lookup.yearModel ?? lookup.yearFab ?? draft.yearModel;
  const nextFipePrice =
    chosenFipe && chosenFipe.priceNumeric > 0 ? chosenFipe.priceNumeric : draft.fipePrice;

  return {
    ...draft,
    plate: lookup.plate || draft.plate,
    brand: lookup.brand || draft.brand,
    model: resolvedModel,
    yearFab: nextYearFab,
    yearModel: nextYearModel < nextYearFab ? nextYearFab : nextYearModel,
    color: lookup.color || draft.color,
    ...(nextFipePrice && nextFipePrice > 0 ? { fipePrice: nextFipePrice } : {}),
  };
}

function normalizeMatchText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9.]+/g, ' ')
    .trim();
}

export function findBestFipeBrand(brandRaw: string, brands: FipeOption[]): FipeOption | null {
  const formatted = formatBrazilianBrand(brandRaw);
  const target = normalizeMatchText(formatted || brandRaw);
  const rawNorm = normalizeMatchText(brandRaw);
  if (!target && !rawNorm) return null;

  let best: { option: FipeOption; score: number } | null = null;
  for (const option of brands) {
    const optNorm = normalizeMatchText(option.name);
    const optFormattedNorm = normalizeMatchText(formatBrazilianBrand(option.name));
    let score = 0;

    if (optNorm === target || optFormattedNorm === target || optNorm === rawNorm) {
      score = 100;
    } else if (
      optFormattedNorm.includes(target) ||
      target.includes(optFormattedNorm) ||
      optNorm.includes(target)
    ) {
      score = 70;
    } else {
      const targetWords = target.split(' ').filter((w) => w.length >= 2);
      const optWords = new Set(optNorm.split(' '));
      const overlap = targetWords.filter((w) => optWords.has(w)).length;
      if (overlap > 0) score = overlap * 20;
    }

    if (score > 0 && (!best || score > best.score)) {
      best = { option, score };
    }
  }

  return best ? best.option : null;
}

const GENERIC_MODEL_TOKENS = new Set(['flex', '4p', '2p', '5p', 'aut', 'mec', 'mt', 'at', 'cvt']);

export function findBestFipeModels(
  modelRaw: string,
  models: FipeOption[],
  maxResults = 3
): FipeOption[] {
  const norm = normalizeMatchText(modelRaw);
  if (!norm) return [];
  const rawTokens = norm.split(' ').filter((t) => t.length >= 2 || /\d/.test(t));
  const primaryToken = rawTokens[0] || '';
  const compactPrimary = primaryToken.replace(/\./g, '');

  const scored: { option: FipeOption; score: number }[] = [];

  for (const option of models) {
    const optNorm = normalizeMatchText(option.name);
    const optTokens = optNorm.split(' ');
    const optTokenSet = new Set(optTokens);
    const optCompact = optNorm.replace(/[\s.]+/g, '');

    let score = 0;
    if (optNorm === norm) {
      score += 100;
    }
    if (compactPrimary && (optTokens[0]?.replace(/\./g, '') === compactPrimary || optCompact.startsWith(compactPrimary))) {
      score += 20;
    } else if (primaryToken && optTokenSet.has(primaryToken)) {
      score += 12;
    }

    for (let i = 1; i < rawTokens.length; i += 1) {
      const token = rawTokens[i];
      if (optTokenSet.has(token) || optNorm.includes(token)) {
        if (/\d/.test(token)) {
          score += 8;
        } else if (!GENERIC_MODEL_TOKENS.has(token)) {
          score += 6;
        } else {
          score += 2;
        }
      }
    }

    if (score >= 12) {
      scored.push({ option, score });
    }
  }

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, maxResults).map((item) => item.option);
}

export function findBestFipeYear(
  targetYear: number | null,
  fuelRaw: string,
  years: FipeOption[]
): FipeOption | null {
  if (years.length === 0) return null;
  const fuelNorm = normalizeMatchText(fuelRaw);
  const preferredSuffix = fuelNorm.includes('diesel')
    ? '-3'
    : fuelNorm.includes('alcool') || fuelNorm.includes('etanol')
      ? '-2'
      : '-1';

  const nonZeroKmYears = years.filter((y) => !y.code.startsWith('32000'));
  const pool = nonZeroKmYears.length > 0 ? nonZeroKmYears : years;

  if (!targetYear) {
    return pool[0] ?? null;
  }

  const exactYearMatches = pool.filter((y) => y.code.startsWith(`${targetYear}-`));
  if (exactYearMatches.length > 0) {
    return (
      exactYearMatches.find((y) => y.code.endsWith(preferredSuffix)) ?? exactYearMatches[0]
    );
  }

  const adjacentMatches = pool.filter(
    (y) =>
      y.code.startsWith(`${targetYear - 1}-`) || y.code.startsWith(`${targetYear + 1}-`)
  );
  if (adjacentMatches.length > 0) {
    return adjacentMatches.find((y) => y.code.endsWith(preferredSuffix)) ?? adjacentMatches[0];
  }

  return null;
}
