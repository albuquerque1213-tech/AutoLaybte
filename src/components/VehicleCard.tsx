import { VEHICLE_STATUS_LABELS, type Vehicle } from '../types/vehicle';
import {
  calculateFipeDifferencePercent,
  calculateVehiclePricing,
  formatBRL,
  formatMileage,
} from '../utils/pricing';
import { MercosulPlate } from './MercosulPlate';
import { VehiclePhoto } from './VehiclePhoto';

interface VehicleCardProps {
  vehicle: Vehicle;
  canEdit?: boolean;
  onInspect: (vehicle: Vehicle) => void;
  onEditCosts: (vehicle: Vehicle) => void;
}

export function VehicleCard({
  vehicle,
  canEdit = true,
  onInspect,
  onEditCosts,
}: VehicleCardProps) {
  const pricing = calculateVehiclePricing(vehicle);
  const fipeDiff = calculateFipeDifferencePercent(pricing.suggestedPrice, vehicle.fipePrice);
  const statusTone =
    vehicle.status === 'disponivel'
      ? 'text-emerald-700'
      : vehicle.status === 'em_preparacao'
        ? 'text-amber-700'
        : 'text-slate-500';

  return (
    <article
      data-testid={`vehicle-card-${vehicle.plate}`}
      className="flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white transition-colors hover:border-slate-300"
    >
      <div className="relative aspect-[4/3] w-full overflow-hidden border-b border-slate-100 bg-slate-100">
        <VehiclePhoto
          imageUrl={vehicle.imageUrl}
          brand={vehicle.brand}
          model={vehicle.model}
          color={vehicle.color}
          className="h-full w-full"
        />
      </div>

      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <span className={`block text-[11px] font-medium ${statusTone}`}>
              {VEHICLE_STATUS_LABELS[vehicle.status]}
            </span>
            <h3 className="mt-0.5 line-clamp-2 font-display text-[15px] leading-snug font-bold text-slate-900">
              {vehicle.brand} {vehicle.model}
            </h3>
            <p className="mt-0.5 truncate text-xs text-slate-500 tabular-nums">
              {vehicle.yearFab}/{vehicle.yearModel} · {formatMileage(vehicle.mileage)} · {vehicle.color}
            </p>
          </div>
          <div className="shrink-0">
            <MercosulPlate plate={vehicle.plate} size="sm" />
          </div>
        </div>

        <div className="mt-auto pt-4">
          <div className="grid grid-cols-2 gap-3 border-t border-slate-100 pt-3">
            <div>
              <span className="block text-[11px] text-slate-400">Sugerido</span>
              <span className="font-mono text-base font-bold text-emerald-700 tabular-nums">
                {formatBRL(pricing.suggestedPrice)}
              </span>
            </div>
            <div>
              <span className="block text-[11px] text-slate-400">Mínimo</span>
              <span className="font-mono text-base font-semibold text-amber-700 tabular-nums">
                {formatBRL(pricing.minPrice)}
              </span>
            </div>
          </div>
          <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-slate-100/80 pt-2">
            <span className="text-[11px] text-slate-400">Tabela FIPE</span>
            <div className="flex items-baseline gap-1.5">
              {fipeDiff !== null && (
                <span
                  className={`font-mono text-[11px] font-medium tabular-nums ${
                    fipeDiff <= 0 ? 'text-emerald-700' : 'text-slate-500'
                  }`}
                >
                  {fipeDiff > 0 ? '+' : ''}
                  {fipeDiff.toFixed(1).replace('.', ',')}%
                </span>
              )}
              <span
                data-testid={`card-fipe-price-${vehicle.plate}`}
                className={`font-mono text-xs font-semibold tabular-nums ${
                  vehicle.fipePrice && vehicle.fipePrice > 0 ? 'text-slate-700' : 'text-slate-300'
                }`}
              >
                {vehicle.fipePrice && vehicle.fipePrice > 0 ? formatBRL(vehicle.fipePrice) : '—'}
              </span>
            </div>
          </div>
        </div>

        <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
          <button
            type="button"
            onClick={() => onInspect(vehicle)}
            className="inline-flex min-h-[44px] flex-1 cursor-pointer items-center justify-center rounded-lg bg-slate-900 px-3 py-2 text-xs font-medium text-white transition-colors hover:bg-slate-800 sm:min-h-0 sm:flex-initial sm:py-1.5"
          >
            Consultar Venda
          </button>
          {canEdit && (
            <button
              type="button"
              onClick={() => onEditCosts(vehicle)}
              aria-label={`Editar custos de ${vehicle.brand} ${vehicle.model}`}
              className="inline-flex min-h-[44px] cursor-pointer items-center justify-center rounded-lg px-3 py-2 text-xs font-medium text-slate-600 transition-colors hover:text-slate-900 sm:min-h-0 sm:px-2 sm:py-1.5 sm:text-slate-500"
            >
              Custos
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
