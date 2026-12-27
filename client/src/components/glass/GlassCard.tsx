import React from 'react';

export interface GlassCardProps extends React.HTMLAttributes<HTMLDivElement> {
  hoverable?: boolean;
}

export const GlassCard = ({
  className = '',
  hoverable = true,
  children,
  ...props
}: GlassCardProps) => (
  <div
    className={`glass-card overflow-hidden ${hoverable ? '' : 'hover:bg-[var(--glass-bg)] hover:border-[var(--glass-border)]'} ${className}`}
    {...props}
  >
    {children}
  </div>
);

export const GlassCardHeader = ({
  className = '',
  children,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) => (
  <div
    className={`px-5 py-4 border-b border-[var(--glass-border)] flex items-center justify-between gap-4 ${className}`}
    {...props}
  >
    {children}
  </div>
);

export const GlassCardContent = ({
  className = '',
  children,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) => (
  <div className={`p-5 ${className}`} {...props}>
    {children}
  </div>
);
