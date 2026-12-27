import React from 'react';

export interface GlassInputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  helperText?: string;
}

export const GlassInput = React.forwardRef<HTMLInputElement, GlassInputProps>(
  ({ className = '', label, error, helperText, id, ...props }, ref) => {
    const inputId = id || props.name || undefined;
    return (
      <div className="w-full">
        {label && (
          <label
            htmlFor={inputId}
            className="block text-[13px] font-medium text-[var(--glass-text-secondary)] mb-1.5"
          >
            {label}
          </label>
        )}
        <input
          ref={ref}
          id={inputId}
          className={`glass-input w-full ${error ? 'border-[#EF4444]' : ''} ${className}`}
          {...props}
        />
        {error && <p className="mt-1 text-xs text-[#F87171]">{error}</p>}
        {!error && helperText && (
          <p className="mt-1 text-xs text-[var(--glass-text-muted)]">{helperText}</p>
        )}
      </div>
    );
  }
);
GlassInput.displayName = 'GlassInput';

export interface GlassTextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  error?: string;
}

export const GlassTextarea = React.forwardRef<HTMLTextAreaElement, GlassTextareaProps>(
  ({ className = '', label, error, id, ...props }, ref) => {
    const textareaId = id || props.name || undefined;
    return (
      <div className="w-full">
        {label && (
          <label
            htmlFor={textareaId}
            className="block text-[13px] font-medium text-[var(--glass-text-secondary)] mb-1.5"
          >
            {label}
          </label>
        )}
        <textarea
          ref={ref}
          id={textareaId}
          className={`glass-input w-full ${error ? 'border-[#EF4444]' : ''} ${className}`}
          {...props}
        />
        {error && <p className="mt-1 text-xs text-[#F87171]">{error}</p>}
      </div>
    );
  }
);
GlassTextarea.displayName = 'GlassTextarea';

export interface GlassSelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  error?: string;
}

export const GlassSelect = React.forwardRef<HTMLSelectElement, GlassSelectProps>(
  ({ className = '', label, error, id, children, ...props }, ref) => {
    const selectId = id || props.name || undefined;
    return (
      <div className="w-full">
        {label && (
          <label
            htmlFor={selectId}
            className="block text-[13px] font-medium text-[var(--glass-text-secondary)] mb-1.5"
          >
            {label}
          </label>
        )}
        <select
          ref={ref}
          id={selectId}
          className={`glass-input w-full ${error ? 'border-[#EF4444]' : ''} ${className}`}
          {...props}
        >
          {children}
        </select>
        {error && <p className="mt-1 text-xs text-[#F87171]">{error}</p>}
      </div>
    );
  }
);
GlassSelect.displayName = 'GlassSelect';
