import { AlertCircle, XCircle } from 'lucide-react';

export interface ErrorMessageProps {
  title?: string;
  message: string;
  variant?: 'inline' | 'banner';
  onDismiss?: () => void;
  className?: string;
}

export const ErrorMessage = ({
  title,
  message,
  variant = 'inline',
  onDismiss,
  className = '',
}: ErrorMessageProps) => {
  if (variant === 'inline') {
    return (
      <div className={`flex items-start gap-2 p-3 text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg ${className}`}>
        <AlertCircle className="w-4 h-4 shrink-0 text-red-500 mt-0.5" />
        <div className="flex-1">
          {title && <p className="font-semibold text-red-800 mb-0.5">{title}</p>}
          <p>{message}</p>
        </div>
        {onDismiss && (
          <button
            onClick={onDismiss}
            className="text-red-400 hover:text-red-600 transition-colors cursor-pointer"
            aria-label="Dismiss error"
          >
            <XCircle className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    );
  }

  return (
    <div className={`p-4 bg-red-50 border-l-4 border-red-500 text-slate-800 rounded-r-lg ${className}`}>
      <div className="flex items-center gap-2">
        <AlertCircle className="w-5 h-5 text-red-600 shrink-0" />
        <h4 className="text-sm font-semibold text-red-900">{title || 'An error occurred'}</h4>
      </div>
      <p className="mt-1 text-xs text-red-700 ml-7">{message}</p>
    </div>
  );
};
