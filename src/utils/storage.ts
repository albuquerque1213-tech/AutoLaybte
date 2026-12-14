import { SEED_VEHICLES } from '../data/seedVehicles';
import type { Vehicle } from '../types/vehicle';

const STORAGE_KEY = 'autogestor_pro_vehicles_v2';
const LEGACY_STORAGE_KEY = 'autogestor_pro_vehicles_v1';

export function loadVehicles(): Vehicle[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      // Migrate any custom vehicles created under v1 while ensuring sold seed records exist
      const legacyRaw = window.localStorage.getItem(LEGACY_STORAGE_KEY);
      if (legacyRaw) {
        const legacyParsed = JSON.parse(legacyRaw);
        if (Array.isArray(legacyParsed) && legacyParsed.length > 0) {
          const existingIds = new Set(legacyParsed.map((v: Vehicle) => v.id));
          const extraSoldSeeds = SEED_VEHICLES.filter(
            (seed) => seed.status === 'vendido' && !existingIds.has(seed.id)
          );
          const merged = [...legacyParsed, ...extraSoldSeeds] as Vehicle[];
          window.localStorage.setItem(STORAGE_KEY, JSON.stringify(merged));
          return merged;
        }
      }
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(SEED_VEHICLES));
      return structuredClone(SEED_VEHICLES);
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(SEED_VEHICLES));
      return structuredClone(SEED_VEHICLES);
    }
    return parsed as Vehicle[];
  } catch {
    return structuredClone(SEED_VEHICLES);
  }
}

export function saveVehicles(vehicles: Vehicle[]): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(vehicles));
  } catch {
    // Ignore storage quota issues safely
  }
}

export function resetSeedVehicles(): Vehicle[] {
  const cloned = structuredClone(SEED_VEHICLES);
  saveVehicles(cloned);
  return cloned;
}

export function readExistingLocalVehicles(): Vehicle[] {
  try {
    const raw =
      window.localStorage.getItem(STORAGE_KEY) ||
      window.localStorage.getItem(LEGACY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as Vehicle[]) : [];
  } catch {
    return [];
  }
}
