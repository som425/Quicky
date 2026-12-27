import { Suspense, lazy, useEffect } from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { AuthProvider } from './contexts/AuthContext';
import { ThemeProvider } from './contexts/ThemeContext';
import { LoadingSpinner } from './components/ui';

// Route Guards
import { ProtectedRoute } from './components/ProtectedRoute';

// Layouts (keep eager for instant shell render)
import { PublicLayout } from './layouts/PublicLayout';
import { StudentDashboardLayout } from './layouts/StudentDashboardLayout';
import { AdminDashboardLayout } from './layouts/AdminDashboardLayout';
const ClassroomLayout = lazy(() =>
  import('./layouts/ClassroomLayout').then((m) => ({ default: m.ClassroomLayout }))
);

// Public Pages (lazy-loaded per route for fast initial load)
const Home = lazy(() => import('./pages/Home'));
const About = lazy(() => import('./pages/public/About'));
const ExploreInternships = lazy(() => import('./pages/public/ExploreInternships'));
const InternshipDetails = lazy(() => import('./pages/public/InternshipDetails'));
const Contact = lazy(() => import('./pages/public/Contact'));
const FAQs = lazy(() => import('./pages/public/FAQs'));

// Auth Pages
const Login = lazy(() => import('./pages/auth/Login'));
const Register = lazy(() => import('./pages/auth/Register'));
const VerifyOtp = lazy(() => import('./pages/auth/VerifyOtp'));
const ForgotPassword = lazy(() => import('./pages/auth/ForgotPassword'));
const AuthCallback = lazy(() => import('./pages/AuthCallback'));

// Student Portal Pages
const StudentDashboard = lazy(() => import('./pages/student/StudentDashboard'));
const MyInternships = lazy(() => import('./pages/student/MyInternships'));
const MyProgress = lazy(() => import('./pages/student/MyProgress'));
const StudentCalendar = lazy(() => import('./pages/student/StudentCalendar'));
const StudentNotifications = lazy(() => import('./pages/student/StudentNotifications'));
const StudentPayments = lazy(() => import('./pages/student/StudentPayments'));
const StudentSettings = lazy(() => import('./pages/student/StudentSettings'));
const StudentSupport = lazy(() => import('./pages/student/StudentSupport'));
const StudentCertificates = lazy(() => import('./pages/student/StudentCertificates'));
const ReferralPage = lazy(() => import('./pages/student/ReferralPage'));

// Admin Console Pages
const AdminOverview = lazy(() => import('./pages/admin/AdminOverview'));
const InternshipManagement = lazy(() => import('./pages/admin/InternshipManagement'));
const StudentManagement = lazy(() => import('./pages/admin/StudentManagement'));
const AdminSettings = lazy(() => import('./pages/admin/AdminSettings'));
const AdminClassroomConsole = lazy(() => import('./pages/admin/AdminClassroomConsole'));
const AdminPaymentManagement = lazy(() => import('./pages/admin/AdminPaymentManagement'));
const AdminReferralManagement = lazy(() => import('./pages/admin/AdminReferralManagement'));
const AdminCertificateManagement = lazy(() => import('./pages/admin/AdminCertificateManagement'));
const AdminOfferLetterManagement = lazy(() => import('./pages/admin/AdminOfferLetterManagement'));
const AdminAIManagement = lazy(() => import('./pages/admin/AdminAIManagement'));
const AdminSupportManagement = lazy(() => import('./pages/admin/AdminSupportManagement'));
const AdminNotificationManagement = lazy(() => import('./pages/admin/AdminNotificationManagement'));
const AdminIntegrations = lazy(() => import('./pages/admin/AdminIntegrations'));
const AdminGenericManagement = lazy(() =>
  import('./pages/admin/AdminGenericManagement').then((m) => ({ default: m.AdminGenericManagement }))
);

const RouteFallback = () => (
  <div className="min-h-[40vh] flex items-center justify-center">
    <LoadingSpinner size="md" label="Loading view..." />
  </div>
);

import {
  Tv,
  Megaphone,
  Video,
  Radio,
  FileCode,
  FileCheck2,
  FolderOpen,
  Briefcase,
  BarChart3,
  PlayCircle,
} from 'lucide-react';
import { Button } from './components/ui';

const ClassroomPlaceholder = () => (
  <div className="flex-1 flex flex-col justify-center items-center text-center p-8">
    <div className="w-16 h-16 rounded-full bg-slate-900 flex items-center justify-center text-blue-400 mb-4 border border-slate-800">
      <PlayCircle className="w-8 h-8" />
    </div>
    <h2 className="text-lg font-semibold text-slate-100">Classroom Stream & Resources</h2>
    <p className="text-xs text-slate-400 max-w-md mt-1 mb-6">
      Select a module from the right index to load unlisted YouTube video lectures and Drive documents.
    </p>
    <Button variant="primary" size="sm">
      Open First Lecture
    </Button>
  </div>
);

const ROUTE_SEO_META: Record<string, { title: string; description: string; noindex?: boolean }> = {
  '/': {
    title: 'Quicky LMS — Engineering Internships & Learning Workspace',
    description:
      'Accelerate your tech career with hands-on engineering internships, live mentor classes, real projects, and structured cohort learning on Quicky.',
  },
  '/courses': {
    title: 'Explore Internships | Quicky LMS',
    description:
      'Browse active engineering internships and cohorts in Web Development, AI, Web3, and Cybersecurity on Quicky.',
  },
  '/about': {
    title: 'About Quicky | Hands-On Engineering Internships',
    description:
      'Learn how Quicky bridges academic learning and industry engineering through structured internships, projects, and mentor-led cohorts.',
  },
  '/faqs': {
    title: 'FAQs | Quicky LMS',
    description:
      'Find answers to common questions about Quicky internships, enrollment, live classes, assignments, and certificates.',
  },
  '/contact': {
    title: 'Contact Us | Quicky LMS',
    description:
      'Get in touch with the Quicky admissions and support team for program inquiries, cohort timelines, and partnerships.',
  },
  '/login': {
    title: 'Sign In | Quicky LMS',
    description: 'Sign in to your Quicky student account.',
    noindex: true,
  },
  '/admin/login': {
    title: 'Admin Console Login | Quicky LMS',
    description: 'Sign in to the Quicky Admin Console.',
    noindex: true,
  },
  '/register': {
    title: 'Create Account | Quicky LMS',
    description: 'Create a Quicky student account to enroll in engineering internships.',
    noindex: true,
  },
  '/verify-otp': {
    title: 'Verify Email | Quicky LMS',
    description: 'Verify your email address for Quicky.',
    noindex: true,
  },
  '/forgot-password': {
    title: 'Reset Password | Quicky LMS',
    description: 'Reset your Quicky account password.',
    noindex: true,
  },
};

function RouteSEO() {
  const { pathname } = useLocation();

  useEffect(() => {
    const isPrivate =
      pathname.startsWith('/student') ||
      pathname.startsWith('/admin') ||
      pathname.startsWith('/classroom') ||
      pathname.startsWith('/auth');

    const exact = ROUTE_SEO_META[pathname];
    const title =
      exact?.title ||
      (pathname.startsWith('/admin')
        ? 'Admin Dashboard | Quicky LMS'
        : pathname.startsWith('/student')
          ? 'Student Dashboard | Quicky LMS'
          : pathname.startsWith('/classroom')
            ? 'Internship Classroom | Quicky LMS'
            : 'Quicky LMS — Engineering Internships & Learning Workspace');

    const description =
      exact?.description ||
      'Quicky is an engineering internship and learning workspace with hands-on cohorts, live sessions, assignments, and projects.';

    const robots = exact?.noindex || isPrivate ? 'noindex, nofollow' : 'index, follow';

    document.title = title;

    const setMeta = (attr: 'name' | 'property', key: string, content: string) => {
      let el = document.querySelector(`meta[${attr}="${key}"]`);
      if (!el) {
        el = document.createElement('meta');
        el.setAttribute(attr, key);
        document.head.appendChild(el);
      }
      el.setAttribute('content', content);
    };

    setMeta('name', 'description', description);
    setMeta(
      'name',
      'keywords',
      'Quicky, Quicky LMS, quick internship, quickly internship, internship, internship near me, internship in sati, sati, web dev internship, android dev internship, ai, ai internship, nptl, interpe, engineering internships, tech internships'
    );
    setMeta('name', 'robots', robots);
    setMeta('property', 'og:title', title);
    setMeta('property', 'og:description', description);
    setMeta('name', 'twitter:title', title);
    setMeta('name', 'twitter:description', description);

    const canonicalUrl = `${window.location.origin}${pathname}`;
    let canonical = document.querySelector('link[rel="canonical"]');
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.setAttribute('rel', 'canonical');
      document.head.appendChild(canonical);
    }
    canonical.setAttribute('href', canonicalUrl);
    setMeta('property', 'og:url', canonicalUrl);
  }, [pathname]);

  return null;
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <RouteSEO />
        <Suspense fallback={<RouteFallback />}>
        <Routes>
        {/* Public Website Routes */}
        <Route element={<PublicLayout />}>
          <Route path="/" element={<Home />} />
          <Route path="/about" element={<About />} />
          <Route path="/courses" element={<ExploreInternships />} />
          <Route path="/courses/:id" element={<InternshipDetails />} />
          <Route path="/explore" element={<Navigate to="/courses" replace />} />
          <Route path="/internships" element={<Navigate to="/courses" replace />} />
          <Route path="/contact" element={<Contact />} />
          <Route path="/faqs" element={<FAQs />} />
          <Route path="/login" element={<Login />} />
          <Route path="/admin/login" element={<Login isAdminPortal />} />
          <Route path="/register" element={<Register />} />
          <Route path="/verify-otp" element={<VerifyOtp />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
        </Route>

        {/* OAuth Callback */}
        <Route path="/auth/callback" element={<AuthCallback />} />

        {/* Protected Student Portal: Strictly STUDENT role */}
        <Route element={<ProtectedRoute allowedRoles={['STUDENT']} />}>
          <Route path="/student" element={<StudentDashboardLayout />}>
            <Route index element={<StudentDashboard />} />
            <Route path="internships" element={<MyInternships />} />
            <Route path="explore" element={<ExploreInternships />} />
            <Route path="progress" element={<MyProgress />} />
            <Route path="calendar" element={<StudentCalendar />} />
            <Route path="notifications" element={<StudentNotifications />} />
            <Route path="support" element={<StudentSupport />} />
            <Route path="payments" element={<StudentPayments />} />
            <Route path="certificates" element={<StudentCertificates />} />
            <Route path="referrals" element={<ReferralPage />} />
            <Route path="settings" element={<StudentSettings />} />
          </Route>
        </Route>

        {/* Protected Classroom View */}
        <Route element={<ProtectedRoute allowedRoles={['STUDENT', 'ADMIN']} />}>
          <Route path="/classroom/:courseId" element={<ClassroomLayout />}>
            <Route index element={<ClassroomPlaceholder />} />
          </Route>
        </Route>

        {/* Protected Admin Console: Strictly ADMIN role */}
        <Route element={<ProtectedRoute allowedRoles={['ADMIN']} />}>
          <Route path="/admin" element={<AdminDashboardLayout />}>
            <Route index element={<AdminOverview />} />
            <Route path="courses" element={<InternshipManagement />} />
            <Route path="referrals" element={<AdminReferralManagement />} />
            <Route path="classroom/:courseId" element={<AdminClassroomConsole />} />
            <Route path="students" element={<StudentManagement />} />
            <Route
              path="classroom"
              element={
                <AdminGenericManagement
                  title="Classroom Management"
                  subtitle="Select an internship to manage its classroom modules, live sessions, and resources."
                  icon={Tv}
                  mode="courses"
                />
              }
            />
            <Route
              path="announcements"
              element={
                <AdminGenericManagement
                  title="Announcements"
                  subtitle="Select an internship classroom to create, pin, schedule, or publish announcements."
                  icon={Megaphone}
                  mode="courses"
                />
              }
            />
            <Route
              path="lectures"
              element={
                <AdminGenericManagement
                  title="Lectures Library"
                  subtitle="Select an internship classroom to manage modules and YouTube Unlisted lectures."
                  icon={Video}
                  mode="courses"
                />
              }
            />
            <Route
              path="live-classes"
              element={
                <AdminGenericManagement
                  title="Live Classes (Zoom & Calendar)"
                  subtitle="Select an internship classroom to schedule Zoom sessions and review attendance."
                  icon={Radio}
                  mode="courses"
                />
              }
            />
            <Route
              path="assignments"
              element={
                <AdminGenericManagement
                  title="Assignments"
                  subtitle="Select an internship classroom to create and publish assignments."
                  icon={FileCode}
                  mode="courses"
                />
              }
            />
            <Route
              path="submissions"
              element={
                <AdminGenericManagement
                  title="Student Submissions"
                  subtitle="Select an internship classroom to review and evaluate student submissions."
                  icon={FileCheck2}
                  mode="courses"
                />
              }
            />
            <Route
              path="materials"
              element={
                <AdminGenericManagement
                  title="Study Materials (Google Drive)"
                  subtitle="Select an internship classroom to manage Google Drive study resources."
                  icon={FolderOpen}
                  mode="courses"
                />
              }
            />
            <Route
              path="projects"
              element={
                <AdminGenericManagement
                  title="Capstone Projects"
                  subtitle="Select an internship classroom to manage projects and evaluate submissions."
                  icon={Briefcase}
                  mode="courses"
                />
              }
            />
            <Route
              path="certificates"
              element={<AdminCertificateManagement />}
            />
            <Route
              path="offer-letters"
              element={<AdminOfferLetterManagement />}
            />
            <Route
              path="payments"
              element={<AdminPaymentManagement />}
            />
            <Route
              path="ai-management"
              element={<AdminAIManagement />}
            />
            <Route
              path="support"
              element={<AdminSupportManagement />}
            />
            <Route
              path="notifications"
              element={<AdminNotificationManagement />}
            />
            <Route
              path="analytics"
              element={
                <AdminGenericManagement
                  title="Platform Analytics"
                  subtitle="Live database metrics across students, enrollments, revenue, and submissions."
                  icon={BarChart3}
                  mode="analytics"
                />
              }
            />
            <Route
              path="integrations"
              element={<AdminIntegrations />}
            />
            <Route path="settings" element={<AdminSettings />} />
          </Route>
        </Route>

        {/* Fallback */}
        <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </AuthProvider>
    </ThemeProvider>
  );
}
