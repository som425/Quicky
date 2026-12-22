import React from 'react';
import { NavLink } from 'react-router-dom';
import { LucideIcon } from 'lucide-react';

export interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  badge?: string;
}

export interface SidebarProps {
  items: NavItem[];
  title?: string;
  subtitle?: string;
  className?: string;
  footer?: React.ReactNode;
}

export const Sidebar = ({ items, title, subtitle, className = '', footer }: SidebarProps) => {
  return (
    <aside className={`w-64 bg-white border-r border-slate-200/80 flex flex-col shrink-0 h-full ${className}`}>
      {(title || subtitle) && (
        <div className="px-5 py-4 border-b border-slate-100">
          {title && <h2 className="text-xs font-semibold font-smallcaps text-slate-900">{title}</h2>}
          {subtitle && <p className="text-[11px] text-slate-500 mt-0.5 font-smallcaps">{subtitle}</p>}
        </div>
      )}

      <nav className="flex-1 px-3 py-3 space-y-0.5 overflow-y-auto">
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.href}
              to={item.href}
              end={item.href === '/student' || item.href === '/admin'}
              className={({ isActive }) =>
                `flex items-center justify-between px-3 py-2 text-xs font-medium rounded-lg transition-all duration-150 ${
                  isActive
                    ? 'bg-blue-50/90 text-blue-700 font-semibold ring-1 ring-blue-600/10'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`
              }
            >
              <div className="flex items-center gap-2.5 truncate">
                <Icon className="w-4 h-4 shrink-0 opacity-85" />
                <span className="truncate font-smallcaps">{item.label}</span>
              </div>
              {item.badge && (
                <span className="text-[10px] font-semibold font-smallcaps bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded-full">
                  {item.badge}
                </span>
              )}
            </NavLink>
          );
        })}
      </nav>

      {footer && <div className="p-3 border-t border-slate-100 bg-slate-50/50">{footer}</div>}
    </aside>
  );
};
