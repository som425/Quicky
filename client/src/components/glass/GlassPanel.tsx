import React from 'react';

export interface GlassPanelProps extends React.HTMLAttributes<HTMLDivElement> {}

export const GlassPanel = ({ className = '', children, ...props }: GlassPanelProps) => (
  <div className={`glass-panel p-5 ${className}`} {...props}>
    {children}
  </div>
);
