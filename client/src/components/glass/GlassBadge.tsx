import React from 'react';

export interface GlassBadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: 'primary' | 'success' | 'warning' | 'danger' | 'neutral';
}

export const GlassBadge = ({
  className = '',
  variant = 'neutral',
  children,
  ...props
}: GlassBadgeProps) => {
  const variants = {
    primary: 'bg-[#2563EB]/15 text-[#60A5FA] border-[#2563EB]/30',
    success: 'bg-[#22C55E]/15 text-[#4ADE80] border-[#22C55E]/30',
    warning: 'bg-[#F59E0B]/15 text-[#FBBF24] border-[#F59E0B]/30',
    danger: 'bg-[#EF4444]/15 text-[#F87171] border-[#EF4444]/30',
    neutral:
      'bg-[var(--glass-bg)] text-[var(--glass-text-secondary)] border-[var(--glass-border)]',
  };

  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 text-[12px] font-medium rounded-full border ${variants[variant]} ${className}`}
      {...props}
    >
      {children}
    </span>
  );
};
