import React from 'react';

export interface GlassTooltipProps {
  content: string;
  children: React.ReactNode;
  className?: string;
}

export const GlassTooltip = ({ content, children, className = '' }: GlassTooltipProps) => (
  <span className={`relative group inline-flex items-center ${className}`}>
    {children}
    <span
      role="tooltip"
      className="glass-tooltip pointer-events-none absolute bottom-full left-1/2 -translate-x-1/2 mb-2 whitespace-nowrap opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity duration-150 z-50"
    >
      {content}
    </span>
  </span>
);
