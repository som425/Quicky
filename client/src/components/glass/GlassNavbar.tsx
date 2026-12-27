import React from 'react';
import { Menu, Sun, Moon, Bell } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useTheme } from '../../contexts/ThemeContext';

export interface GlassNavbarProps {
  pageTitle?: string;
  breadcrumb?: string;
  onMenuToggle?: () => void;
  notificationsHref?: string;
  actions?: React.ReactNode;
  userMenu?: React.ReactNode;
  className?: string;
}

export const GlassNavbar = ({
  pageTitle,
  breadcrumb,
  onMenuToggle,
  notificationsHref,
  actions,
  userMenu,
  className = '',
}: GlassNavbarProps) => {
  const { theme, toggleTheme } = useTheme();

  return (
    <header
      className={`glass-navbar sticky top-0 h-16 px-4 sm:px-6 flex items-center justify-between gap-4 z-30 shrink-0 ${className}`}
    >
      <div className="flex items-center gap-3 min-w-0">
        {onMenuToggle && (
          <button
            type="button"
            onClick={onMenuToggle}
            aria-label="Toggle sidebar"
            className="md:hidden p-2 rounded-[10px] border border-[var(--glass-border)] bg-[var(--glass-bg)] text-[var(--glass-text-secondary)] hover:text-[var(--glass-text-primary)] hover:bg-[var(--glass-bg-hover)] transition-colors cursor-pointer"
          >
            <Menu className="w-4 h-4" />
          </button>
        )}
        <div className="min-w-0">
          {breadcrumb && (
            <p className="text-[11px] font-medium uppercase tracking-wider text-[var(--glass-text-muted)] truncate leading-none mb-1">
              {breadcrumb}
            </p>
          )}
          {pageTitle && (
            <p className="text-[15px] font-semibold text-[var(--glass-text-primary)] truncate leading-none">
              {pageTitle}
            </p>
          )}
        </div>
      </div>

      {actions && <div className="hidden lg:flex items-center gap-2">{actions}</div>}

      <div className="flex items-center gap-2.5 shrink-0">
        {notificationsHref && (
          <Link
            to={notificationsHref}
            aria-label="Notifications"
            title="Notifications"
            className="p-2 rounded-[10px] border border-[var(--glass-border)] bg-[var(--glass-bg)] text-[var(--glass-text-secondary)] hover:text-[var(--glass-text-primary)] hover:bg-[var(--glass-bg-hover)] transition-colors"
          >
            <Bell className="w-4 h-4" />
          </Link>
        )}

        <button
          type="button"
          onClick={toggleTheme}
          aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          className="p-2 rounded-[10px] border border-[var(--glass-border)] bg-[var(--glass-bg)] text-[var(--glass-text-secondary)] hover:text-[var(--glass-text-primary)] hover:bg-[var(--glass-bg-hover)] transition-colors cursor-pointer"
        >
          {theme === 'dark' ? (
            <Sun className="w-4 h-4 text-amber-400" />
          ) : (
            <Moon className="w-4 h-4" />
          )}
        </button>

        {userMenu && <div className="flex items-center">{userMenu}</div>}
      </div>
    </header>
  );
};
