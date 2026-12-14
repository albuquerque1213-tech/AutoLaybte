import { formatPlateDisplay, isMercosulPlate } from '../utils/pricing';

interface MercosulPlateProps {
  plate: string;
  size?: 'sm' | 'md' | 'lg';
}

export function MercosulPlate({ plate, size = 'md' }: MercosulPlateProps) {
  const formatted = formatPlateDisplay(plate) || '---';
  const mercosul = isMercosulPlate(plate);

  const sizeStyles = {
    sm: {
      wrapper: 'w-[104px] rounded-[5px]',
      band: 'px-1.5 py-[2px] text-[7px]',
      code: 'py-0.5 text-[13px] tracking-[0.08em]',
    },
    md: {
      wrapper: 'w-[126px] rounded-md',
      band: 'px-2 py-[2px] text-[8px]',
      code: 'py-1 text-sm tracking-[0.1em]',
    },
    lg: {
      wrapper: 'w-[164px] rounded-lg',
      band: 'px-2.5 py-[3px] text-[9px]',
      code: 'py-1.5 text-lg tracking-[0.12em]',
    },
  }[size];

  return (
    <div
      className={`inline-flex flex-col overflow-hidden border border-slate-900/80 bg-white shadow-xs select-none ${sizeStyles.wrapper}`}
      aria-label={`Placa ${formatted}`}
    >
      <div
        className={`flex items-center justify-between font-semibold tracking-wider uppercase ${
          mercosul ? 'bg-[#003399] text-white' : 'bg-slate-200 text-slate-700'
        } ${sizeStyles.band}`}
      >
        <span>BR</span>
        <span>{mercosul ? 'BRASIL' : 'PADRÃO BR'}</span>
      </div>
      <div
        className={`text-center font-mono font-bold text-slate-950 uppercase tabular-nums ${sizeStyles.code}`}
      >
        {formatted}
      </div>
    </div>
  );
}
