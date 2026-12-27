import React from 'react';

export interface GlassButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost';
  size?: 'sm' | 'md' | 'lg';
  isLoading?: boolean;
}

export const GlassButton = React.forwardRef<HTMLButtonElement, GlassButtonProps>(
  (
    {
      className = '',
      variant = 'primary',
      size = 'md',
      isLoading = false,
      disabled,
      children,
      ...props
    },
    ref
  ) => {
    const variants = {
      primary: 'btn-primary',
      secondary: 'btn-secondary',
      danger:
        'bg-[#EF4444]/90 hover:bg-[#EF4444] text-white border border-white/10 rounded-[10px] font-semibold transition-all duration-200',
      ghost:
        'bg-transparent hover:bg-[var(--glass-bg-hover)] text-[var(--glass-text-secondary)] hover:text-[var(--glass-text-primary)] rounded-[10px] font-medium transition-colors',
    };

    const sizes = {
      sm: '!px-3.5 !py-2 !text-[13px]',
      md: '!px-[18px] !py-[11px] !text-[14px]',
      lg: '!px-6 !py-3 !text-[15px]',
    };

    return (
      <button
        ref={ref}
        disabled={disabled || isLoading}
        className={`inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap disabled:opacity-50 disabled:cursor-not-allowed ${variants[variant]} ${sizes[size]} ${className}`}
        {...props}
      >
        {isLoading && (
          <svg className="animate-spin h-3.5 w-3.5 text-current" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
          </svg>
        )}
        {children}
      </button>
    );
  }
);
GlassButton.displayName = 'GlassButton';
