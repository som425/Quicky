import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Users,
  GraduationCap,
  BookOpen,
  DollarSign,
  FileCheck2,
  LifeBuoy,
  ArrowRight,
} from 'lucide-react';
import {
  Card,
  CardContent,
  Badge,
  Button,
  Table,
  TableHeader,
  TableRow,
  TableHead,
  TableBody,
  TableCell,
  LoadingSpinner,
  ErrorMessage,
} from '../../components/ui';
import { adminService, AdminOverviewStats } from '../../services/admin.service';

export default function AdminOverview() {
  const [stats, setStats] = useState<AdminOverviewStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadOverview = () => {
    setLoading(true);
    setError(null);
    adminService
      .getOverview()
      .then((res) => setStats(res))
      .catch((err) => setError(err.response?.data?.message || 'Failed to load administration overview'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadOverview();
  }, []);

  if (loading) {
    return (
      <div className="py-24 flex justify-center">
        <LoadingSpinner size="lg" label="Loading administrative statistics..." />
      </div>
    );
  }

  if (error || !stats) {
    return (
      <div className="py-8 space-y-4">
        <ErrorMessage title="Admin Console Error" message={error || 'Unable to load statistics.'} />
        <Button variant="outline" size="sm" onClick={loadOverview}>
          Retry
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-8 py-2">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">Platform Administration</h1>
            <Badge variant="danger" size="sm">Staff Authority</Badge>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Real-time metrics calculated from backend database tables and active student cohorts.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link to="/admin/courses">
            <Button variant="primary" size="sm">
              <GraduationCap className="w-3.5 h-3.5 mr-1.5" /> Manage Internships
            </Button>
          </Link>
          <Link to="/admin/students">
            <Button variant="outline" size="sm">
              <Users className="w-3.5 h-3.5 mr-1.5" /> View Students
            </Button>
          </Link>
        </div>
      </div>

      {/* 6 Required Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div className="space-y-1">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Total Students
              </span>
              <p className="text-2xl font-bold text-slate-900">{stats.totalStudents}</p>
              <p className="text-[11px] text-slate-400">Registered learner accounts</p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
              <Users className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div className="space-y-1">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Total Enrollments
              </span>
              <p className="text-2xl font-bold text-slate-900">{stats.totalEnrollments}</p>
              <p className="text-[11px] text-slate-400">Active classroom seats</p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center">
              <BookOpen className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div className="space-y-1">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Active Internships
              </span>
              <p className="text-2xl font-bold text-slate-900">{stats.activeInternships}</p>
              <p className="text-[11px] text-slate-400">Published program tracks</p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <GraduationCap className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div className="space-y-1">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Platform Revenue
              </span>
              <p className="text-2xl font-bold text-slate-900">
                ₹{stats.revenue.toLocaleString('en-IN')}
              </p>
              <p className="text-[11px] text-slate-400">Processed via Razorpay</p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <DollarSign className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div className="space-y-1">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Pending Submissions
              </span>
              <p className="text-2xl font-bold text-amber-600">{stats.pendingSubmissions}</p>
              <p className="text-[11px] text-slate-400">Milestone PRs awaiting review</p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
              <FileCheck2 className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div className="space-y-1">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Open Support Tickets
              </span>
              <p className="text-2xl font-bold text-blue-600">{stats.openSupportTickets}</p>
              <p className="text-[11px] text-slate-400">Student queries in queue</p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center">
              <LifeBuoy className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Recent Student Directory Table */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-slate-900">Recently Enrolled Students</h2>
          <Link to="/admin/students" className="text-xs text-blue-600 hover:text-blue-700 font-semibold">
            View All Students <ArrowRight className="inline w-3 h-3" />
          </Link>
        </div>

        <Card>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Student Name</TableHead>
                <TableHead>College</TableHead>
                <TableHead>Enrolled Track</TableHead>
                <TableHead>Payment</TableHead>
                <TableHead>Progress</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {stats.recentStudents.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="text-center py-8 text-xs text-slate-500">
                    No students found yet. Registered students will appear here.
                  </TableCell>
                </TableRow>
              ) : (
                stats.recentStudents.map((s) => (
                  <TableRow key={s.id}>
                    <TableCell>
                      <div>
                        <span className="font-semibold text-slate-800 block">{s.name}</span>
                        <span className="text-[11px] text-slate-400 block">{s.email}</span>
                      </div>
                    </TableCell>
                    <TableCell className="text-xs text-slate-600">
                      {s.college || 'Not specified'}
                    </TableCell>
                    <TableCell className="text-xs font-medium text-slate-700">
                      {s.enrollments[0]?.courseTitle || 'No enrollment'}
                    </TableCell>
                    <TableCell>
                      <Badge variant={s.isVerified ? 'success' : 'neutral'} size="sm">
                        {s.isVerified ? 'Verified' : 'Unverified'}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <span className="text-xs font-medium text-slate-600">
                        {s.enrollments.length} {s.enrollments.length === 1 ? 'track' : 'tracks'}
                      </span>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </Card>
      </div>
    </div>
  );
}
