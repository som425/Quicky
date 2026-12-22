import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { LucideIcon, ArrowRight } from 'lucide-react';
import { Card, CardHeader, CardTitle, CardContent, Badge, Button, LoadingSpinner, EmptyState } from '../../components/ui';
import { adminService, AdminCourse, AdminOverviewStats } from '../../services/admin.service';

interface AdminGenericManagementProps {
  title: string;
  subtitle: string;
  icon: LucideIcon;
  mode: 'courses' | 'analytics';
}

export const AdminGenericManagement = ({
  title,
  subtitle,
  icon: Icon,
  mode,
}: AdminGenericManagementProps) => {
  const navigate = useNavigate();
  const [courses, setCourses] = useState<AdminCourse[]>([]);
  const [overview, setOverview] = useState<AdminOverviewStats | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    if (mode === 'analytics') {
      adminService
        .getOverview()
        .then(setOverview)
        .catch(() => setOverview(null))
        .finally(() => setLoading(false));
    } else {
      adminService
        .getCourses()
        .then(setCourses)
        .catch(() => setCourses([]))
        .finally(() => setLoading(false));
    }
  }, [mode]);

  return (
    <div className="space-y-6 py-2">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">{title}</h1>
          <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>
        </div>
        <Link to="/admin/courses">
          <Button variant="outline" size="sm">
            Manage Internships <ArrowRight className="w-3.5 h-3.5 ml-1.5" />
          </Button>
        </Link>
      </div>

      {loading ? (
        <div className="py-20 flex justify-center">
          <LoadingSpinner size="lg" label="Loading live database records..." />
        </div>
      ) : mode === 'analytics' ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <Card>
            <CardContent className="p-5">
              <p className="text-xs text-slate-500">Registered Students</p>
              <p className="text-2xl font-bold text-slate-900 tabular-nums mt-1">
                {overview?.totalStudents ?? 0}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-5">
              <p className="text-xs text-slate-500">Active Enrollments</p>
              <p className="text-2xl font-bold text-slate-900 tabular-nums mt-1">
                {overview?.totalEnrollments ?? 0}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-5">
              <p className="text-xs text-slate-500">Published Internships</p>
              <p className="text-2xl font-bold text-slate-900 tabular-nums mt-1">
                {overview?.activeInternships ?? 0}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-5">
              <p className="text-xs text-slate-500">Verified Tuition Revenue</p>
              <p className="text-2xl font-bold text-slate-900 tabular-nums mt-1">
                ₹{(overview?.revenue ?? 0).toLocaleString('en-IN')}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-5">
              <p className="text-xs text-slate-500">Pending Submissions</p>
              <p className="text-2xl font-bold text-slate-900 tabular-nums mt-1">
                {overview?.pendingSubmissions ?? 0}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-5">
              <p className="text-xs text-slate-500">Open Support Tickets</p>
              <p className="text-2xl font-bold text-slate-900 tabular-nums mt-1">
                {overview?.openSupportTickets ?? 0}
              </p>
            </CardContent>
          </Card>
        </div>
      ) : courses.length === 0 ? (
        <EmptyState
          icon={<Icon className="w-8 h-8" />}
          title="No internships created yet"
          description="Create an internship first to manage its classroom, announcements, lectures, live classes, assignments, materials, and projects."
          actionLabel="Create Internship"
          onAction={() => navigate('/admin/courses')}
        />
      ) : (
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Icon className="w-4 h-4 text-blue-600" />
              <CardTitle className="text-sm">Select an Internship Classroom</CardTitle>
            </div>
            <span className="text-xs text-slate-500 font-medium">{courses.length} Internships</span>
          </CardHeader>
          <CardContent className="p-0 divide-y divide-slate-100">
            {courses.map((c) => (
              <div key={c.id} className="p-4 flex items-center justify-between gap-4 text-xs hover:bg-slate-50/70">
                <div className="space-y-0.5 min-w-0">
                  <span className="font-semibold text-slate-900 text-sm block truncate">{c.title}</span>
                  <p className="text-slate-500">
                    {c.category} • {c.durationWeeks} Weeks • {(c as any)._count?.enrollments ?? 0} Enrolled
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Badge variant={c.isPublished ? 'success' : 'neutral'} size="sm">
                    {c.isPublished ? 'Published' : 'Draft'}
                  </Badge>
                  <Link to={`/admin/classroom/${c.id}`}>
                    <Button variant="primary" size="sm">
                      Open Console <ArrowRight className="w-3.5 h-3.5 ml-1" />
                    </Button>
                  </Link>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
};
