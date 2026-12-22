import { useState } from 'react';
import { Outlet, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  GraduationCap,
  Compass,
  LineChart,
  Calendar,
  Bot,
  Bell,
  HelpCircle,
  CreditCard,
  Award,
  Settings,
  LogOut,
  User,
  ChevronDown,
} from 'lucide-react';
import { TopNavbar } from '../components/ui/TopNavbar';
import { Sidebar, NavItem } from '../components/ui/Sidebar';
import { Dropdown } from '../components/ui/Dropdown';
import { useAuth } from '../contexts/AuthContext';

export const StudentDashboardLayout = () => {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  // 10 Requested functional student sidebar navigation items
  const navItems: NavItem[] = [
    { label: 'Dashboard', href: '/student', icon: LayoutDashboard },
    { label: 'My Internships', href: '/student/internships', icon: GraduationCap },
    { label: 'Explore Programs', href: '/student/explore', icon: Compass },
    { label: 'My Progress', href: '/student/progress', icon: LineChart },
    { label: 'Calendar', href: '/student/calendar', icon: Calendar },
    { label: 'AI Assistant', href: '/student/ai-assistant', icon: Bot, badge: 'Gemini' },
    { label: 'Notifications', href: '/student/notifications', icon: Bell },
    { label: 'Support Center', href: '/student/support', icon: HelpCircle },
    { label: 'Payments', href: '/student/payments', icon: CreditCard },
    { label: 'Certificates', href: '/student/certificates', icon: Award },
    { label: 'Settings', href: '/student/settings', icon: Settings },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-slate-50/70 text-slate-900">
      <TopNavbar
        brandName="Quicky Student"
        brandHref="/student"
        onMenuToggle={() => setSidebarOpen((prev) => !prev)}
        userMenu={
          <Dropdown
            trigger={
              <button className="flex items-center gap-2 p-1 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer">
                <div className="w-7 h-7 rounded-full bg-blue-100 text-blue-700 font-semibold text-xs flex items-center justify-center">
                  {user?.name ? user.name[0].toUpperCase() : <User className="w-3.5 h-3.5" />}
                </div>
                <div className="text-left hidden sm:block">
                  <span className="text-xs font-semibold text-slate-800 block max-w-[120px] truncate">
                    {user?.name || 'Student'}
                  </span>
                  <span className="text-[10px] text-slate-400 block -mt-0.5">Learner</span>
                </div>
                <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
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

      <div className="flex-1 flex overflow-hidden">
        {/* Mobile backdrop */}
        {sidebarOpen && (
          <div
            className="fixed inset-0 z-40 bg-slate-900/40 md:hidden"
            onClick={() => setSidebarOpen(false)}
          />
        )}

        {/* Sidebar container */}
        <div
          className={`fixed md:static inset-y-0 left-0 z-50 md:z-auto transition-transform md:translate-x-0 ${
            sidebarOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          <Sidebar
            title="Student Portal"
            subtitle="Learner Workspace"
            items={navItems}
            className="h-full pt-14 md:pt-0"
            footer={
              <div className="text-center text-[11px] text-slate-400 space-y-1">
                <p>Quicky v1.0.0 • Verified Cohort</p>
              </div>
            }
          />
        </div>

        <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8">
          <div className="max-w-6xl mx-auto">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
};
