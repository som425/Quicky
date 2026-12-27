import { useState } from 'react';
import { Outlet, useNavigate } from 'react-router-dom';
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
import { TopNavbar } from '../components/ui/TopNavbar';
import { Sidebar, NavItem } from '../components/ui/Sidebar';
import { Dropdown } from '../components/ui/Dropdown';
import { useAuth } from '../contexts/AuthContext';

export const AdminDashboardLayout = () => {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  // All 19 Required Administrator Sidebar Sections
  const navItems: NavItem[] = [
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

  return (
    <div className="min-h-screen flex flex-col bg-slate-50/70 text-slate-900">
      <TopNavbar
        brandName="Quicky Admin"
        brandHref="/admin"
        onMenuToggle={() => setSidebarOpen((prev) => !prev)}
        userMenu={
          <Dropdown
            trigger={
              <button className="flex items-center gap-2 p-1 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer">
                <div className="w-7 h-7 rounded-full bg-red-100 text-red-700 font-semibold text-xs flex items-center justify-center">
                  <Shield className="w-3.5 h-3.5" />
                </div>
                <div className="text-left hidden sm:block">
                  <span className="text-xs font-semibold text-slate-800 block max-w-[120px] truncate">
                    {user?.name || 'Admin'}
                  </span>
                  <span className="text-[10px] text-red-600 font-semibold block -mt-0.5">Staff Administrator</span>
                </div>
                <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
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
          className={`fixed md:static inset-y-0 left-0 z-50 md:z-auto transition-transform md:translate-x-0 ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'
            }`}
        >
          <Sidebar
            title="Management Console"
            subtitle="Platform Administration"
            items={navItems}
            className="h-full pt-14 md:pt-0"
            footer={
              <div className="text-center text-[11px] text-slate-400 space-y-1">
                <p>Role: ADMIN • RBAC Active</p>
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
