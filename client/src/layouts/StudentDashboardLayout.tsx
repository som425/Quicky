import { useState } from 'react';
import { Outlet, useNavigate, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  GraduationCap,
  Compass,
  LineChart,
  Calendar,
  Gift,
  Bell,
  HelpCircle,
  CreditCard,
  Award,
  Settings,
  LogOut,
  User,
  ChevronDown,
} from 'lucide-react';
import {
  GlassNavbar,
  GlassSidebar,
  GlassDropdown,
  GlassNavItem,
} from '../components/glass';
import { useAuth } from '../contexts/AuthContext';

const PAGE_TITLES: Record<string, string> = {
  '/student': 'Dashboard Overview',
  '/student/internships': 'My Internships',
  '/student/explore': 'Explore Programs',
  '/student/progress': 'My Progress',
  '/student/calendar': 'Calendar',
  '/student/referrals': 'Refer & Earn',
  '/student/notifications': 'Notifications',
  '/student/support': 'Support Center',
  '/student/payments': 'Payments',
  '/student/certificates': 'Certificates',
  '/student/settings': 'Profile & Settings',
};

export const StudentDashboardLayout = () => {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();

  const navItems: GlassNavItem[] = [
    { label: 'Dashboard', href: '/student', icon: LayoutDashboard },
    { label: 'My Internships', href: '/student/internships', icon: GraduationCap },
    { label: 'Explore Programs', href: '/student/explore', icon: Compass },
    { label: 'My Progress', href: '/student/progress', icon: LineChart },
    { label: 'Calendar', href: '/student/calendar', icon: Calendar },
    { label: 'Refer & Earn', href: '/student/referrals', icon: Gift },
    { label: 'Notifications', href: '/student/notifications', icon: Bell },
    { label: 'Support Center', href: '/student/support', icon: HelpCircle },
    { label: 'Payments', href: '/student/payments', icon: CreditCard },
    { label: 'Certificates', href: '/student/certificates', icon: Award },
    { label: 'Settings', href: '/student/settings', icon: Settings },
  ];

  const pageTitle = PAGE_TITLES[pathname] || 'Student Workspace';

  return (
    <div className="glass-scope app-background min-h-screen flex overflow-x-hidden">
      {/* Mobile backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/55 backdrop-blur-xs md:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Glass Sidebar */}
      <div
        className={`fixed md:sticky md:top-0 inset-y-0 left-0 z-50 md:z-30 h-screen transition-transform duration-200 md:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <GlassSidebar
          brandHref="/student"
          brandBadge="Student"
          title="Student Portal"
          subtitle="Learner Workspace"
          items={navItems}
          onNavigate={() => setSidebarOpen(false)}
          footer={
            <div className="flex items-center gap-2.5 p-2 rounded-[12px] bg-[var(--glass-bg)] border border-[var(--glass-border)]">
              <div className="w-8 h-8 rounded-full bg-[#2563EB]/20 border border-[#2563EB]/30 text-[#60A5FA] font-semibold text-xs flex items-center justify-center shrink-0">
                {user?.name ? user.name[0].toUpperCase() : <User className="w-4 h-4" />}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-[12.5px] font-semibold text-[var(--glass-text-primary)] truncate">
                  {user?.name || 'Student'}
                </p>
                <p className="text-[11px] text-[var(--glass-text-muted)] truncate">
                  {user?.email || 'Verified Learner'}
                </p>
              </div>
            </div>
          }
        />
      </div>

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0 min-h-screen">
        <GlassNavbar
          breadcrumb="Student Portal"
          pageTitle={pageTitle}
          onMenuToggle={() => setSidebarOpen((prev) => !prev)}
          notificationsHref="/student/notifications"
          userMenu={
            <GlassDropdown
              trigger={
                <button
                  type="button"
                  className="flex items-center gap-2 px-2 py-1.5 rounded-[10px] border border-[var(--glass-border)] bg-[var(--glass-bg)] hover:bg-[var(--glass-bg-hover)] transition-colors cursor-pointer"
                >
                  <div className="w-7 h-7 rounded-full bg-[#2563EB]/20 text-[#60A5FA] font-semibold text-xs flex items-center justify-center shrink-0">
                    {user?.name ? user.name[0].toUpperCase() : <User className="w-3.5 h-3.5" />}
                  </div>
                  <div className="text-left hidden sm:block min-w-0">
                    <span className="text-xs font-semibold text-[var(--glass-text-primary)] block max-w-[120px] truncate">
                      {user?.name || 'Student'}
                    </span>
                    <span className="text-[10px] text-[var(--glass-text-muted)] block -mt-0.5">
                      Learner
                    </span>
                  </div>
                  <ChevronDown className="w-3.5 h-3.5 text-[var(--glass-text-muted)]" />
                </button>
              }
              items={[
                {
                  label: 'Profile & Settings',
                  icon: <Settings className="w-3.5 h-3.5" />,
                  onClick: () => navigate('/student/settings'),
                },
                {
                  label: 'Support Center',
                  icon: <HelpCircle className="w-3.5 h-3.5" />,
                  onClick: () => navigate('/student/support'),
                },
                {
                  label: 'Sign out',
                  icon: <LogOut className="w-3.5 h-3.5" />,
                  danger: true,
                  onClick: logout,
                },
              ]}
            />
          }
        />

        <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8">
          <div className="max-w-6xl mx-auto">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
};
