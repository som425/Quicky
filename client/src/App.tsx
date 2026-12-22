import { Suspense, lazy } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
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
const StudentAIAssistant = lazy(() => import('./pages/student/StudentAIAssistant'));
const StudentNotifications = lazy(() => import('./pages/student/StudentNotifications'));
const StudentPayments = lazy(() => import('./pages/student/StudentPayments'));
const StudentSettings = lazy(() => import('./pages/student/StudentSettings'));
const StudentSupport = lazy(() => import('./pages/student/StudentSupport'));
const StudentCertificates = lazy(() => import('./pages/student/StudentCertificates'));

// Admin Console Pages
const AdminOverview = lazy(() => import('./pages/admin/AdminOverview'));
const InternshipManagement = lazy(() => import('./pages/admin/InternshipManagement'));
const StudentManagement = lazy(() => import('./pages/admin/StudentManagement'));
const AdminSettings = lazy(() => import('./pages/admin/AdminSettings'));
const AdminClassroomConsole = lazy(() => import('./pages/admin/AdminClassroomConsole'));
const AdminPaymentManagement = lazy(() => import('./pages/admin/AdminPaymentManagement'));
const AdminCertificateManagement = lazy(() => import('./pages/admin/AdminCertificateManagement'));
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

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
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
          <Route path="/assistant" element={<StudentAIAssistant />} />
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
            <Route path="ai-assistant" element={<StudentAIAssistant />} />
            <Route path="notifications" element={<StudentNotifications />} />
            <Route path="support" element={<StudentSupport />} />
            <Route path="payments" element={<StudentPayments />} />
            <Route path="certificates" element={<StudentCertificates />} />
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
