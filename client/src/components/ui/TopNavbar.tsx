import React from 'react';
import { Link } from 'react-router-dom';
import { Menu, Sun, Moon } from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import { useTheme } from '../../contexts/ThemeContext';

export interface TopNavbarProps {
  brandName?: string;
  brandHref?: string;
  onMenuToggle?: () => void;
  actions?: React.ReactNode;
  userMenu?: React.ReactNode;
  className?: string;
}

export const TopNavbar = ({
  brandName = 'Quicky',
  brandHref = '/',
  onMenuToggle,
  actions,
  userMenu,
  className = '',
}: TopNavbarProps) => {
  const { theme, toggleTheme } = useTheme();

  return (
    <header
      className={`sticky top-0 h-14 bg-white/95 backdrop-blur-md border-b border-slate-200/80 px-4 sm:px-6 flex items-center justify-between gap-4 z-30 shrink-0 ${className}`}
    >
      <div className="flex items-center gap-3 shrink-0">
        {onMenuToggle && (
          <button
            onClick={onMenuToggle}
            className="md:hidden text-slate-500 hover:text-slate-800 p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 cursor-pointer transition-colors"
            aria-label="Toggle navigation"
          >
            <Menu className="w-4 h-4" />
          </button>
        )}
        <Link to={brandHref} className="flex items-center gap-2.5 group shrink-0">
          <BrandLogo variant="light" size="nav" />
          {brandName && brandName !== 'Quicky' && (
            <span className="text-xs font-semibold font-smallcaps text-slate-600">
              {brandName.replace(/^Quicky\s*/i, '')}
            </span>
          )}
        </Link>
      </div>

      {actions && (
        <div className="hidden md:flex flex-1 items-center justify-center min-w-0">
          {actions}
        </div>
      )}

      <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
        <button
          type="button"
          onClick={toggleTheme}
          aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          className="p-2 rounded-lg border border-slate-200 dark:border-[#30313B] bg-white dark:bg-[#191A22] text-slate-600 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#232530] transition-colors cursor-pointer"
        >
          {theme === 'dark' ? (
            <Sun className="w-4 h-4 text-amber-400" />
          ) : (
            <Moon className="w-4 h-4 text-slate-700" />
          )}
        </button>
        {userMenu && <div className="flex items-center">{userMenu}</div>}
      </div>
    </header>
  );
};
