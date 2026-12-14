import { useState } from 'react';
import { CarFront } from 'lucide-react';

interface VehiclePhotoProps {
  imageUrl?: string;
  brand: string;
  model: string;
  color: string;
  className?: string;
}

export function VehiclePhoto({
  imageUrl,
  brand,
  model,
  color,
  className = '',
}: VehiclePhotoProps) {
  const [hasError, setHasError] = useState(false);

  if (!imageUrl || hasError) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-slate-100 via-slate-50 to-slate-200/80 px-4 text-center ${className}`}
      >
        <div className="mb-2 flex h-12 w-12 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-500">
          <CarFront className="h-6 w-6" aria-hidden="true" />
        </div>
        <span className="font-display text-sm font-semibold text-slate-700">
          {brand} {model}
        </span>
        <span className="mt-0.5 text-xs text-slate-500">{color || 'Sem foto cadastrada'}</span>
      </div>
    );
  }

  return (
    <img
      src={imageUrl}
      alt={`${brand} ${model} ${color}`}
      referrerPolicy="no-referrer"
      onError={() => setHasError(true)}
      className={`h-full w-full object-cover ${className}`}
    />
  );
}
