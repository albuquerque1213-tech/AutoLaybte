interface BrandMarkProps {
  className?: string;
}

interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export function BrandMark({ className = 'h-7 w-7' }: BrandMarkProps) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={`shrink-0 ${className}`}
    >
      <rect width="32" height="32" rx="8" fill="#0F172A" />
      <rect
        x="0.75"
        y="0.75"
        width="30.5"
        height="30.5"
        rx="7.25"
        stroke="#FFFFFF"
        strokeOpacity="0.12"
        strokeWidth="1.5"
      />
      <path d="M16 7L25 23.5H20.8L16 14.2L11.2 23.5H7L16 7Z" fill="#FFFFFF" />
      <path d="M13.9 19.2H18.1L19.1 21.6H12.9L13.9 19.2Z" fill="#3B82F6" />
    </svg>
  );
}

const SIZE_STYLES: Record<'sm' | 'md' | 'lg', { mark: string; text: string }> = {
  sm: { mark: 'h-7 w-7', text: 'text-base' },
  md: { mark: 'h-8 w-8', text: 'text-lg' },
  lg: { mark: 'h-9 w-9', text: 'text-xl' },
};

export function BrandLogo({ size = 'md', className = '' }: BrandLogoProps) {
  const styles = SIZE_STYLES[size];
  return (
    <span
      className={`inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 ${className}`}
    >
      <BrandMark className={styles.mark} />
      <span
        className={`font-display font-bold tracking-tight text-slate-900 ${styles.text}`}
      >
        AutoLaByte
      </span>
    </span>
  );
}
