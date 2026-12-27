import { useState } from 'react';
import { Outlet, Link, NavLink, useLocation } from 'react-router-dom';
import { X, LayoutDashboard, LogOut } from 'lucide-react';
import { TopNavbar } from '../components/ui/TopNavbar';
import { Button } from '../components/ui/Button';
import { BrandLogo } from '../components/ui/BrandLogo';
import { useAuth } from '../contexts/AuthContext';

export const PublicLayout = () => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { user, isAuthenticated, logout } = useAuth();
  const { pathname } = useLocation();
  const isHome = pathname === '/';

  return (
    <div
      className={
        isHome
          ? 'min-h-screen flex flex-col bg-[#faf9f8] text-slate-900'
          : 'glass-scope app-background min-h-screen flex flex-col'
      }
    >
      <TopNavbar
        brandName="Quicky"
        brandHref="/"
        onMenuToggle={() => setMobileMenuOpen((prev) => !prev)}
        actions={
          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-1 rounded-full bg-white/90 dark:bg-[#191A22]/90 border border-slate-200/90 dark:border-[#30313B] px-2 py-1 shadow-xs backdrop-blur-md"
          >
            {[
              { to: '/', label: 'Home' },
              { to: '/courses', label: 'Explore Internships' },
              { to: '/about', label: 'About' },
              { to: '/faqs', label: 'FAQs' },
              { to: '/contact', label: 'Contact' },
            ].map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) =>
                  `px-3 py-1 rounded-full text-xs font-medium font-smallcaps whitespace-nowrap transition-colors ${
                    isActive
                      ? 'bg-blue-50 text-blue-700 dark:bg-blue-500/20 dark:text-blue-300 font-semibold'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100/80 dark:hover:bg-[#232530] hover:text-slate-900 dark:hover:text-white'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>
        }
        userMenu={
          isAuthenticated && user ? (
            <div className="flex items-center gap-2">
              <Link to={user.role === 'ADMIN' ? '/admin' : '/student'}>
                <Button variant="primary" size="sm">
                  <LayoutDashboard className="w-3.5 h-3.5 mr-1.5" />
                  Dashboard
                </Button>
              </Link>
              <Button variant="ghost" size="sm" onClick={logout}>
                <LogOut className="w-3.5 h-3.5 mr-1" />
                Sign out
              </Button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <Link to="/login">
                <Button variant="ghost" size="sm">
                  Sign in
                </Button>
              </Link>
              <Link to="/courses" className="hidden sm:inline-flex">
                <Button variant="primary" size="sm">
                  Apply Now
                </Button>
              </Link>
            </div>
          )
        }
      />

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div
          className={
            isHome
              ? 'md:hidden bg-white border-b border-slate-200 px-4 py-3 space-y-1 shadow-sm'
              : 'md:hidden glass-sidebar border-r-0 border-b border-[var(--glass-border)] px-4 py-3 space-y-1'
          }
        >
          <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-100">
            <span className="text-[11px] font-semibold font-smallcaps text-slate-400">Navigation</span>
            <button
              onClick={() => setMobileMenuOpen(false)}
              className="p-1 text-slate-400 hover:text-slate-700"
              aria-label="Close menu"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          {[
            { to: '/', label: 'Home' },
            { to: '/courses', label: 'Explore Internships' },
            { to: '/about', label: 'About' },
            { to: '/faqs', label: 'FAQs' },
            { to: '/contact', label: 'Contact' },
          ].map((item) => (
            <Link
              key={item.to}
              to={item.to}
              onClick={() => setMobileMenuOpen(false)}
              className="block px-3 py-2 rounded-lg text-xs font-medium font-smallcaps text-slate-700 hover:bg-slate-50 hover:text-slate-900"
            >
              {item.label}
            </Link>
          ))}
        </div>
      )}

      <main className="relative z-10 flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-10">
        <Outlet />
      </main>

      <footer className="relative z-10 bg-white/75 backdrop-blur-[2px] border-t border-slate-200 py-10 text-xs text-slate-500">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-8">
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-8">
            <div className="space-y-3 sm:col-span-1">
              <div className="flex items-center gap-2">
                <BrandLogo variant="light" size="sm" />
                <span className="font-bold text-sm text-slate-900">LMS</span>
              </div>
              <p className="text-slate-500 text-xs leading-relaxed">
                Production-grade internship platform bridging collegiate theory with real software engineering.
              </p>
            </div>

            <div>
              <p className="font-semibold font-smallcaps text-slate-800 text-[11px] mb-3">Programs</p>
              <ul className="space-y-2">
                <li><Link to="/courses?category=Engineering" className="hover:text-blue-600">Full-Stack Engineering</Link></li>
                <li><Link to="/courses?category=Artificial+Intelligence" className="hover:text-blue-600">AI & LLM Systems</Link></li>
                <li><Link to="/courses?category=Cloud+%26+DevOps" className="hover:text-blue-600">Cloud DevOps</Link></li>
                <li><Link to="/courses?category=Design+%26+Frontend" className="hover:text-blue-600">Frontend Systems</Link></li>
              </ul>
            </div>

            <div>
              <p className="font-semibold font-smallcaps text-slate-800 text-[11px] mb-3">Platform</p>
              <ul className="space-y-2">
                <li><Link to="/about" className="hover:text-blue-600">About Quicky</Link></li>
                <li><Link to="/courses" className="hover:text-blue-600">Explore Catalog</Link></li>
                <li><Link to="/faqs" className="hover:text-blue-600">Knowledge Base / FAQs</Link></li>
                <li><Link to="/contact" className="hover:text-blue-600">Contact Admissions</Link></li>
              </ul>
            </div>

            <div>
              <p className="font-semibold font-smallcaps text-slate-800 text-[11px] mb-3">Portals</p>
              <ul className="space-y-2">
                <li><Link to="/student" className="hover:text-blue-600">Learner Dashboard</Link></li>
                <li><Link to="/courses" className="hover:text-blue-600">Internships Catalog</Link></li>
                <li><Link to="/admin/login" className="hover:text-blue-600">Admin Console Login</Link></li>
              </ul>
            </div>
          </div>

          <div className="pt-6 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-3 text-slate-400">
            <p>© {new Date().getFullYear()} Quicky LMS. All rights reserved.</p>
            <div className="flex gap-4">
              <Link to="/about" className="hover:text-slate-600">Privacy Policy</Link>
              <Link to="/about" className="hover:text-slate-600">Terms of Service</Link>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
};
