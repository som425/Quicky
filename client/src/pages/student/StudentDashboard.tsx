import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  GraduationCap,
  Calendar,
  CheckCircle2,
  Clock,
  Video,
  ArrowRight,
  BookOpen,
  Bell,
  PlayCircle,
  FileCheck,
} from 'lucide-react';
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  CardFooter,
  Badge,
  Button,
  LoadingSpinner,
  ErrorMessage,
} from '../../components/ui';
import { useAuth } from '../../contexts/AuthContext';
import { studentService, DashboardSummary } from '../../services/student.service';

export default function StudentDashboard() {
  const { user } = useAuth();
  const [data, setData] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadDashboard = () => {
    setLoading(true);
    setError(null);
    studentService
      .getDashboardSummary()
      .then((res) => setData(res))
      .catch((err) => setError(err.response?.data?.message || 'Failed to load dashboard metrics'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  if (loading) {
    return (
      <div className="py-24 flex justify-center">
        <LoadingSpinner size="lg" label="Loading student workspace..." />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="py-8 space-y-4">
        <ErrorMessage title="Workspace Error" message={error || 'Unable to load workspace data.'} />
        <Button variant="outline" size="sm" onClick={loadDashboard}>
          Retry
        </Button>
      </div>
    );
  }

  const primaryEnrollment = data.enrollments[0];

  return (
    <div className="space-y-8 py-2">
      {/* 1. Welcome Message & Summary Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Welcome back, {user?.name || 'Student'}!
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            You're actively working on your internship milestones. Keep up the great pace.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link to="/student/explore">
            <Button variant="outline" size="sm">
              Explore Programs
            </Button>
          </Link>
          {primaryEnrollment && (
            <Link to={`/classroom/${primaryEnrollment.courseId}`}>
              <Button variant="primary" size="sm">
                Open Classroom <ArrowRight className="w-3.5 h-3.5 ml-1" />
              </Button>
            </Link>
          )}
        </div>
      </div>

      {/* 2. Top Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div className="space-y-1">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Enrolled Internships
              </span>
              <p className="text-2xl font-bold text-slate-900">{data.enrolledCount}</p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
              <GraduationCap className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div className="space-y-1">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Overall Progress
              </span>
              <p className="text-2xl font-bold text-slate-900">{data.overallPercentage}%</p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <CheckCircle2 className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div className="space-y-1">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Completed Lessons
              </span>
              <p className="text-2xl font-bold text-slate-900">
                {data.completedLessonsCount} / {data.totalLessonsCount}
              </p>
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
                Pending Tasks
              </span>
              <p className="text-2xl font-bold text-slate-900">{data.pendingAssignments.length}</p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
              <Clock className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* 3. Main Split View: Active Tracks & Upcoming Live Classes */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Active Enrolled Track Progress */}
        <div className="lg:col-span-2 space-y-6">
          <Card>
            <CardHeader>
              <div>
                <CardTitle>Current Internship Progress</CardTitle>
                <CardDescription>
                  {primaryEnrollment ? primaryEnrollment.course?.title : 'Enrolled Program'}
                </CardDescription>
              </div>
              <Badge variant="success" size="sm">Active Cohort</Badge>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-1.5">
                <div className="flex justify-between text-xs text-slate-600 font-medium">
                  <span>Milestone Completion</span>
                  <span>{data.overallPercentage}% Completed</span>
                </div>
                <div className="w-full bg-slate-100 rounded-full h-2.5 overflow-hidden">
                  <div
                    className="bg-blue-600 h-2.5 rounded-full transition-all duration-500"
                    style={{ width: `${data.overallPercentage}%` }}
                  />
                </div>
              </div>

              {/* Recently Watched */}
              <div className="pt-3 border-t border-slate-100 space-y-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 block">
                  Recently Watched Lectures
                </span>
                <div className="space-y-2">
                  {data.recentlyWatched.map((rw, idx) => (
                    <div
                      key={idx}
                      className="p-3 bg-slate-50 rounded-lg flex items-center justify-between text-xs hover:bg-slate-100/70 transition-colors"
                    >
                      <div className="flex items-center gap-2.5">
                        <PlayCircle className="w-4 h-4 text-blue-600 shrink-0" />
                        <div>
                          <p className="font-semibold text-slate-800">{rw.title}</p>
                          <p className="text-[11px] text-slate-400">{rw.courseTitle} • {rw.durationMinutes}m</p>
                        </div>
                      </div>
                      <Badge variant={rw.progressPercent === 100 ? 'success' : 'primary'} size="sm">
                        {rw.progressPercent === 100 ? 'Completed' : `${rw.progressPercent}%`}
                      </Badge>
                    </div>
                  ))}
                </div>
              </div>
            </CardContent>
            {primaryEnrollment && (
              <CardFooter className="flex justify-end">
                <Link to={`/classroom/${primaryEnrollment.courseId}`}>
                  <Button variant="primary" size="sm">
                    Resume Classroom Lecture <ArrowRight className="w-3.5 h-3.5 ml-1" />
                  </Button>
                </Link>
              </CardFooter>
            )}
          </Card>

          {/* Pending Milestone Assignments */}
          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
                <FileCheck className="w-4 h-4 text-amber-500" />
                <CardTitle>Pending Assignments & Code Submissions</CardTitle>
              </div>
              <Badge variant="warning" size="sm">{data.pendingAssignments.length} Due Soon</Badge>
            </CardHeader>
            <CardContent className="p-0 divide-y divide-slate-100">
              {data.pendingAssignments.map((asg) => (
                <div key={asg.id} className="p-4 flex items-center justify-between text-xs">
                  <div className="space-y-0.5">
                    <p className="font-semibold text-slate-800">{asg.title}</p>
                    <p className="text-slate-400">
                      Due: {new Date(asg.dueDate).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}
                    </p>
                  </div>
                  <Badge variant={asg.status === 'IN_PROGRESS' ? 'warning' : 'neutral'} size="sm">
                    {asg.status.replace('_', ' ')}
                  </Badge>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>

        {/* Right Column: Upcoming Live Classes & Announcements */}
        <div className="space-y-6">
          {/* Upcoming Live Classes (Zoom) */}
          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
                <Video className="w-4 h-4 text-blue-600" />
                <CardTitle>Upcoming Live Syncs</CardTitle>
              </div>
              <Badge variant="primary" size="sm">Zoom</Badge>
            </CardHeader>
            <CardContent className="space-y-3">
              {(() => {
                const nowMs = Date.now();
                const validUpcoming = data.upcomingLiveClasses.filter((cls) => {
                  const ts = new Date(cls.scheduledAt).getTime();
                  return Number.isFinite(ts) && ts > nowMs;
                });

                if (validUpcoming.length === 0) {
                  return (
                    <p className="text-xs text-slate-400 text-center py-4">
                      No upcoming live sessions scheduled.
                    </p>
                  );
                }

                return validUpcoming.map((cls) => {
                  let hasValidLink = false;
                  try {
                    const parsed = new URL(cls.zoomLink);
                    hasValidLink = parsed.protocol === 'https:' || parsed.protocol === 'http:';
                  } catch {
                    hasValidLink = false;
                  }
                  const isFuture = new Date(cls.scheduledAt).getTime() > Date.now();
                  const canJoin = isFuture && hasValidLink;

                  return (
                    <div key={cls.id} className="p-3 bg-slate-50 border border-slate-200 rounded-lg space-y-2 text-xs">
                      <div className="flex items-start justify-between gap-2">
                        <p className="font-semibold text-slate-900">{cls.title}</p>
                      </div>
                      <div className="space-y-1 text-slate-500 text-[11px]">
                        <p className="flex items-center gap-1">
                          <Calendar className="w-3.5 h-3.5 text-slate-400" />
                          {new Date(cls.scheduledAt).toLocaleString(undefined, {
                            month: 'short',
                            day: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </p>
                        <p>Mentor: {cls.instructor} ({cls.durationMinutes} mins)</p>
                      </div>
                      {canJoin ? (
                        <a href={cls.zoomLink} target="_blank" rel="noreferrer" className="block w-full pt-1">
                          <Button variant="outline" size="sm" className="w-full text-blue-600 border-blue-200 hover:bg-blue-50">
                            <Video className="w-3.5 h-3.5 mr-1" /> Join Zoom Classroom
                          </Button>
                        </a>
                      ) : (
                        <div className="block w-full pt-1">
                          <Button variant="outline" size="sm" disabled className="w-full opacity-50 cursor-not-allowed">
                            <Video className="w-3.5 h-3.5 mr-1" /> Join Zoom Classroom
                          </Button>
                        </div>
                      )}
                    </div>
                  );
                });
              })()}
            </CardContent>
          </Card>

          {/* Announcements */}
          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
                <Bell className="w-4 h-4 text-purple-600" />
                <CardTitle>Announcements</CardTitle>
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              {data.announcements.map((ann) => (
                <div key={ann.id} className="p-3 bg-slate-50 rounded-lg text-xs space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-slate-800">{ann.title}</span>
                    <span className="text-[10px] text-slate-400">
                      {new Date(ann.date).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                    </span>
                  </div>
                  <p className="text-slate-500 text-[11px] leading-relaxed">{ann.content}</p>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
