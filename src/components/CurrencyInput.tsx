import { useEffect, useState } from 'react';
import { formatBRLCompactInput, parseBRLInput } from '../utils/pricing';

interface CurrencyInputProps {
  id: string;
  value: number;
  onChange: (value: number) => void;
  placeholder?: string;
  'aria-label'?: string;
  className?: string;
  inputRef?: React.Ref<HTMLInputElement>;
}

export function CurrencyInput({
  id,
  value,
  onChange,
  placeholder = '0,00',
  'aria-label': ariaLabel,
  className = '',
  inputRef,
}: CurrencyInputProps) {
  const [text, setText] = useState<string>(() =>
    value > 0 ? formatBRLCompactInput(value) : ''
  );
  const [isFocused, setIsFocused] = useState(false);

  useEffect(() => {
    if (!isFocused) {
      setText(value > 0 ? formatBRLCompactInput(value) : '');
    }
  }, [value, isFocused]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value;
    setText(raw);
    const parsed = parseBRLInput(raw);
    onChange(parsed);
  };

  const handleBlur = () => {
    setIsFocused(false);
    const parsed = parseBRLInput(text);
    onChange(parsed);
    setText(parsed > 0 ? formatBRLCompactInput(parsed) : '');
  };

  return (
    <div className={`relative flex items-center ${className}`}>
      <span
        aria-hidden="true"
        className="pointer-events-none absolute left-3 font-mono text-xs font-semibold text-slate-500"
      >
        R$
      </span>
      <input
        ref={inputRef}
        id={id}
        type="text"
        inputMode="decimal"
        aria-label={ariaLabel}
        value={text}
        onFocus={() => setIsFocused(true)}
        onBlur={handleBlur}
        onChange={handleChange}
        placeholder={placeholder}
        className="w-full rounded-lg border border-slate-200 bg-white py-2 pr-3 pl-9 font-mono text-sm font-medium text-slate-900 tabular-nums placeholder:text-slate-300 focus:border-slate-900 focus:outline-none"
      />
    </div>
  );
}
