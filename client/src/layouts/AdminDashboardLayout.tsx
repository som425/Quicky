import { useState } from 'react';
import { Outlet, useNavigate, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  GraduationCap,
  Users,
  Tv,
  Megaphone,
  Video,
  Radio,
  FileCode,
  FileCheck2,
  FolderOpen,
  Briefcase,
  Award,
  FileText,
  CreditCard,
  Gift,
  Bot,
  LifeBuoy,
  Bell,
  BarChart3,
  Boxes,
  Settings,
  LogOut,
  Shield,
  ChevronDown,
} from 'lucide-react';
import {
  GlassNavbar,
  GlassSidebar,
  GlassDropdown,
  GlassNavItem,
} from '../components/glass';
import { useAuth } from '../contexts/AuthContext';

const ADMIN_PAGE_TITLES: Record<string, string> = {
  '/admin': 'Overview',
  '/admin/courses': 'Internship Management',
  '/admin/students': 'Student Management',
  '/admin/classroom': 'Classroom Management',
  '/admin/announcements': 'Announcements',
  '/admin/lectures': 'Lectures',
  '/admin/live-classes': 'Live Classes',
  '/admin/assignments': 'Assignments',
  '/admin/submissions': 'Submissions',
  '/admin/materials': 'Study Materials',
  '/admin/projects': 'Projects',
  '/admin/certificates': 'Certificates',
  '/admin/offer-letters': 'Offer Letters',
  '/admin/payments': 'Payments',
  '/admin/referrals': 'Referrals',
  '/admin/ai-management': 'AI Management',
  '/admin/support': 'Support Tickets',
  '/admin/notifications': 'Notifications',
  '/admin/analytics': 'Analytics',
  '/admin/integrations': 'Integrations',
  '/admin/settings': 'Settings',
};

export const AdminDashboardLayout = () => {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();

  const navItems: GlassNavItem[] = [
    { label: 'Overview', href: '/admin', icon: LayoutDashboard },
    { label: 'Internship Management', href: '/admin/courses', icon: GraduationCap },
    { label: 'Student Management', href: '/admin/students', icon: Users },
    { label: 'Classroom Management', href: '/admin/classroom', icon: Tv },
    { label: 'Announcements', href: '/admin/announcements', icon: Megaphone },
    { label: 'Lectures', href: '/admin/lectures', icon: Video },
    { label: 'Live Classes', href: '/admin/live-classes', icon: Radio },
    { label: 'Assignments', href: '/admin/assignments', icon: FileCode },
    { label: 'Submissions', href: '/admin/submissions', icon: FileCheck2 },
    { label: 'Study Materials', href: '/admin/materials', icon: FolderOpen },
    { label: 'Projects', href: '/admin/projects', icon: Briefcase },
    { label: 'Certificates', href: '/admin/certificates', icon: Award },
    { label: 'Offer Letters', href: '/admin/offer-letters', icon: FileText },
    { label: 'Payments', href: '/admin/payments', icon: CreditCard },
    { label: 'Referrals', href: '/admin/referrals', icon: Gift },
    { label: 'AI Management', href: '/admin/ai-management', icon: Bot },
    { label: 'Support Tickets', href: '/admin/support', icon: LifeBuoy },
    { label: 'Notifications', href: '/admin/notifications', icon: Bell },
    { label: 'Analytics', href: '/admin/analytics', icon: BarChart3 },
    { label: 'Integrations', href: '/admin/integrations', icon: Boxes },
    { label: 'Settings', href: '/admin/settings', icon: Settings },
  ];

  const pageTitle = pathname.startsWith('/admin/classroom/')
    ? 'Classroom Console'
    : ADMIN_PAGE_TITLES[pathname] || 'Admin Console';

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
          brandHref="/admin"
          brandBadge="Admin"
          title="Management Console"
          subtitle="Platform Administration"
          items={navItems}
          onNavigate={() => setSidebarOpen(false)}
          footer={
            <div className="flex items-center gap-2.5 p-2 rounded-[12px] bg-[var(--glass-bg)] border border-[var(--glass-border)]">
              <div className="w-8 h-8 rounded-full bg-[#EF4444]/15 border border-[#EF4444]/30 text-[#F87171] font-semibold text-xs flex items-center justify-center shrink-0">
                <Shield className="w-4 h-4" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-[12.5px] font-semibold text-[var(--glass-text-primary)] truncate">
                  {user?.name || 'Admin'}
                </p>
                <p className="text-[11px] text-[var(--glass-text-muted)] truncate">
                  Staff Administrator
                </p>
              </div>
            </div>
          }
        />
      </div>

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0 min-h-screen">
        <GlassNavbar
          breadcrumb="Admin Console"
          pageTitle={pageTitle}
          onMenuToggle={() => setSidebarOpen((prev) => !prev)}
          notificationsHref="/admin/notifications"
          userMenu={
            <GlassDropdown
              trigger={
                <button
                  type="button"
                  className="flex items-center gap-2 px-2 py-1.5 rounded-[10px] border border-[var(--glass-border)] bg-[var(--glass-bg)] hover:bg-[var(--glass-bg-hover)] transition-colors cursor-pointer"
                >
                  <div className="w-7 h-7 rounded-full bg-[#EF4444]/15 text-[#F87171] font-semibold text-xs flex items-center justify-center shrink-0">
                    <Shield className="w-3.5 h-3.5" />
                  </div>
                  <div className="text-left hidden sm:block min-w-0">
                    <span className="text-xs font-semibold text-[var(--glass-text-primary)] block max-w-[120px] truncate">
                      {user?.name || 'Admin'}
                    </span>
                    <span className="text-[10px] text-[#F87171] font-semibold block -mt-0.5">
                      Administrator
                    </span>
                  </div>
                  <ChevronDown className="w-3.5 h-3.5 text-[var(--glass-text-muted)]" />
                </button>
              }
              items={[
                {
                  label: 'System Settings',
                  icon: <Settings className="w-3.5 h-3.5" />,
                  onClick: () => navigate('/admin/settings'),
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
          <div className="max-w-7xl mx-auto">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
};
