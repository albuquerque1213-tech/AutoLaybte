import { useEffect, useRef } from 'react';
import { ArrowRight, Search, X } from 'lucide-react';
import type { Vehicle } from '../types/vehicle';
import { calculateVehiclePricing, formatBRL, formatPlateDisplay } from '../utils/pricing';
import { MercosulPlate } from './MercosulPlate';

interface SpotlightSearchProps {
  query: string;
  onQueryChange: (value: string) => void;
  matches: Vehicle[];
  onSelectVehicle: (vehicle: Vehicle) => void;
}

export function SpotlightSearch({
  query,
  onQueryChange,
  matches,
  onSelectVehicle,
}: SpotlightSearchProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (
        event.key === '/' &&
        document.activeElement?.tagName !== 'INPUT' &&
        document.activeElement?.tagName !== 'TEXTAREA' &&
        document.activeElement?.tagName !== 'SELECT'
      ) {
        event.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const hasQuery = query.trim().length > 0;
  const topSuggestions = hasQuery ? matches.slice(0, 4) : [];

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (matches.length > 0) {
      onSelectVehicle(matches[0]);
    }
  };

  return (
    <section aria-label="Busca rápida por placa" className="mx-auto w-full max-w-2xl">
      <form onSubmit={handleSubmit} className="relative">
        <label htmlFor="spotlight-plate-search" className="sr-only">
          Buscar veículo por placa, marca ou modelo
        </label>

        <div className="relative flex items-center rounded-xl border border-slate-200 bg-white transition-colors focus-within:border-slate-900">
          <Search
            className="pointer-events-none absolute left-4 h-4 w-4 text-slate-400"
            aria-hidden="true"
          />
          <input
            ref={inputRef}
            id="spotlight-plate-search"
            type="text"
            value={query}
            onChange={(e) => onQueryChange(e.target.value)}
            placeholder="Placa, marca ou modelo..."
            autoComplete="off"
            className="w-full rounded-xl bg-transparent py-3 pr-24 pl-11 text-sm font-medium text-slate-900 placeholder:text-slate-400 focus:outline-none sm:text-base"
          />

          <div className="absolute right-2.5 flex items-center gap-1.5">
            {hasQuery ? (
              <>
                <button
                  type="button"
                  onClick={() => onQueryChange('')}
                  aria-label="Limpar busca"
                  className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-md text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
                {matches.length > 0 && (
                  <button
                    type="submit"
                    className="inline-flex cursor-pointer items-center gap-1 whitespace-nowrap rounded-md bg-slate-900 px-2.5 py-1 text-xs font-medium text-white transition-colors hover:bg-slate-800"
                  >
                    <span>Abrir</span>
                    <ArrowRight className="h-3 w-3" aria-hidden="true" />
                  </button>
                )}
              </>
            ) : (
              <kbd className="hidden rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono text-[11px] text-slate-400 sm:inline-block">
                /
              </kbd>
            )}
          </div>
        </div>

        {/* Instant Spotlight Match List */}
        {hasQuery && topSuggestions.length > 0 && (
          <div
            role="listbox"
            aria-label="Resultados instantâneos"
            className="mt-2 divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm"
          >
            {topSuggestions.map((car) => {
              const pricing = calculateVehiclePricing(car);
              return (
                <button
                  key={car.id}
                  type="button"
                  onClick={() => onSelectVehicle(car)}
                  className="flex w-full cursor-pointer items-center justify-between gap-4 px-4 py-2.5 text-left transition-colors hover:bg-slate-50 focus-visible:bg-slate-50 focus-visible:outline-none"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <MercosulPlate plate={car.plate} size="sm" />
                    <div className="min-w-0">
                      <p className="truncate font-display text-sm font-semibold text-slate-900">
                        {car.brand} {car.model}
                      </p>
                      <p className="truncate text-xs text-slate-500">
                        {car.yearFab}/{car.yearModel} · {car.color} · {formatPlateDisplay(car.plate)}
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-4 text-right">
                    <div>
                      <span className="block text-[11px] text-slate-400">Sugerido</span>
                      <span className="font-mono text-sm font-bold text-emerald-700 tabular-nums">
                        {formatBRL(pricing.suggestedPrice)}
                      </span>
                    </div>
                    <div className="hidden sm:block">
                      <span className="block text-[11px] text-slate-400">Mínimo</span>
                      <span className="font-mono text-sm font-semibold text-amber-700 tabular-nums">
                        {formatBRL(pricing.minPrice)}
                      </span>
                    </div>
                    {car.fipePrice && car.fipePrice > 0 && (
                      <div className="hidden md:block">
                        <span className="block text-[11px] text-slate-400">FIPE</span>
                        <span className="font-mono text-sm font-medium text-slate-600 tabular-nums">
                          {formatBRL(car.fipePrice)}
                        </span>
                      </div>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </form>
    </section>
  );
}
