import React from 'react';

export interface GlassTabItem<T extends string = string> {
  id: T;
  label: string;
  icon?: React.ReactNode;
  badge?: string | number;
}

export interface GlassTabsProps<T extends string = string> {
  tabs: GlassTabItem<T>[];
  activeTab: T;
  onChange: (id: T) => void;
  className?: string;
}

export function GlassTabs<T extends string = string>({
  tabs,
  activeTab,
  onChange,
  className = '',
}: GlassTabsProps<T>) {
  return (
    <div className={`glass-tabs overflow-x-auto max-w-full ${className}`} role="tablist">
      {tabs.map((tab) => {
        const isActive = tab.id === activeTab;
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onChange(tab.id)}
            className={`glass-tab inline-flex items-center gap-1.5 whitespace-nowrap ${isActive ? 'active' : ''}`}
          >
            {tab.icon}
            <span>{tab.label}</span>
            {tab.badge !== undefined && (
              <span className="text-[11px] px-1.5 py-0.5 rounded-full bg-[var(--glass-bg-hover)] text-[var(--glass-text-secondary)]">
                {tab.badge}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
