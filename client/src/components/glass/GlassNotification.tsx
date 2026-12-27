import React from 'react';
import { CheckCircle2, AlertTriangle, Info, XCircle, X } from 'lucide-react';

export interface GlassNotificationProps {
  variant?: 'info' | 'success' | 'warning' | 'danger';
  title?: string;
  message: string;
  onDismiss?: () => void;
  action?: React.ReactNode;
  className?: string;
}

export const GlassNotification = ({
  variant = 'info',
  title,
  message,
  onDismiss,
  action,
  className = '',
}: GlassNotificationProps) => {
  const styles = {
    info: { icon: Info, accent: 'text-[#60A5FA]', border: 'border-[#2563EB]/30' },
    success: { icon: CheckCircle2, accent: 'text-[#4ADE80]', border: 'border-[#22C55E]/30' },
    warning: { icon: AlertTriangle, accent: 'text-[#FBBF24]', border: 'border-[#F59E0B]/30' },
    danger: { icon: XCircle, accent: 'text-[#F87171]', border: 'border-[#EF4444]/30' },
  };
  const { icon: Icon, accent, border } = styles[variant];

  return (
    <div
      className={`glass-notification p-4 flex items-start gap-3 border ${border} ${className}`}
      role="status"
    >
      <Icon className={`w-4 h-4 mt-0.5 shrink-0 ${accent}`} />
      <div className="flex-1 min-w-0 space-y-0.5">
        {title && (
          <p className="text-[13.5px] font-semibold text-[var(--glass-text-primary)]">{title}</p>
        )}
        <p className="text-[13px] text-[var(--glass-text-secondary)] leading-relaxed">{message}</p>
        {action && <div className="pt-2">{action}</div>}
      </div>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss notification"
          className="text-[var(--glass-text-muted)] hover:text-[var(--glass-text-primary)] p-1 rounded-lg transition-colors cursor-pointer shrink-0"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      )}
    </div>
  );
};
