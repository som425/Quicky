export interface BrandLogoProps {
  variant?: 'light' | 'dark';
  size?: 'sm' | 'md' | 'lg' | 'nav';
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<BrandLogoProps['size']>, string> = {
  sm: 'h-7',
  md: 'h-10',
  lg: 'h-14',
  nav: 'h-11 sm:h-13',
};

export const BrandLogo = ({
  variant = 'light',
  size = 'md',
  className = '',
}: BrandLogoProps) => {
  const modeClasses =
    variant === 'dark'
      ? 'invert mix-blend-screen'
      : 'mix-blend-multiply dark:invert dark:mix-blend-screen';

  return (
    <span className={`inline-flex items-center shrink-0 ${className}`}>
      <img
        src="/quicky-logo.jpg"
        alt="Quicky"
        className={`${SIZE_CLASSES[size]} w-auto object-contain select-none shrink-0 ${modeClasses}`}
      />
    </span>
  );
};
