import React from 'react';
import { NavLink, Link } from 'react-router-dom';
import { LucideIcon } from 'lucide-react';
import { BrandLogo } from '../ui/BrandLogo';

export interface GlassNavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  badge?: string;
}

export interface GlassSidebarProps {
  items: GlassNavItem[];
  brandHref?: string;
  brandBadge?: string;
  title?: string;
  subtitle?: string;
  className?: string;
  footer?: React.ReactNode;
  onNavigate?: () => void;
}

export const GlassSidebar = ({
  items,
  brandHref = '/',
  brandBadge,
  title,
  subtitle,
  className = '',
  footer,
  onNavigate,
}: GlassSidebarProps) => {
  return (
    <aside className={`glass-sidebar w-64 flex flex-col shrink-0 h-full ${className}`}>
      <div className="px-5 h-16 border-b border-[var(--glass-border)] flex items-center gap-2.5 shrink-0">
        <Link to={brandHref} className="flex items-center gap-2.5 shrink-0" onClick={onNavigate}>
          <BrandLogo variant="light" size="sm" />
          {brandBadge && (
            <span className="text-[11px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full bg-[#2563EB]/15 text-[#60A5FA] border border-[#2563EB]/25">
              {brandBadge}
            </span>
          )}
        </Link>
      </div>

      {(title || subtitle) && (
        <div className="px-5 pt-4 pb-2 shrink-0">
          {title && (
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--glass-text-muted)]">
              {title}
            </p>
          )}
          {subtitle && (
            <p className="text-[12px] text-[var(--glass-text-secondary)] mt-0.5">{subtitle}</p>
          )}
        </div>
      )}

      <nav className="flex-1 px-3 py-2 space-y-1 overflow-y-auto">
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.href}
              to={item.href}
              end={item.href === '/student' || item.href === '/admin'}
              onClick={onNavigate}
              className={({ isActive }) => `sidebar-item ${isActive ? 'active' : ''}`}
            >
              <div className="flex items-center gap-2.5 truncate">
                <Icon className="w-[18px] h-[18px] shrink-0" />
                <span className="truncate">{item.label}</span>
              </div>
              {item.badge && (
                <span className="text-[10px] font-semibold bg-[#2563EB]/15 text-[#60A5FA] px-1.5 py-0.5 rounded-full">
                  {item.badge}
                </span>
              )}
            </NavLink>
          );
        })}
      </nav>

      {footer && (
        <div className="p-3.5 border-t border-[var(--glass-border)] shrink-0">{footer}</div>
      )}
    </aside>
  );
};
