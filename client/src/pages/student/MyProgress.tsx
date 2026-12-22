import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { LineChart, CheckCircle2, Clock, ArrowRight } from 'lucide-react';
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  Badge,
  Button,
  LoadingSpinner,
  EmptyState,
  ErrorMessage,
} from '../../components/ui';
import { studentService, CourseProgress } from '../../services/student.service';

export default function MyProgress() {
  const [progressList, setProgressList] = useState<CourseProgress[]>([]);
  const [overallAverage, setOverallAverage] = useState<number>(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadProgress = () => {
    setLoading(true);
    setError(null);
    studentService
      .getMyProgress()
      .then((res) => {
        const list = Array.isArray(res?.internships) ? res.internships : [];
        setProgressList(list);
        setOverallAverage(res?.overallAveragePercentage ?? 0);
      })
      .catch((err) => {
        setError(err?.response?.data?.message || 'Failed to load your progress records.');
        setProgressList([]);
        setOverallAverage(0);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadProgress();
  }, []);

  if (loading) {
    return (
      <div className="py-24 flex justify-center">
        <LoadingSpinner size="lg" label="Calculating curriculum progress..." />
      </div>
    );
  }

  const totalLessons = progressList.reduce((acc, curr) => acc + (curr.totalLessons || 0), 0);
  const completedLessons = progressList.reduce((acc, curr) => acc + (curr.completedLessons || 0), 0);

  return (
    <div className="space-y-6 py-2">
      <div className="pb-4 border-b border-slate-200">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Academic & Milestone Progress</h1>
        <p className="text-xs text-slate-500 mt-0.5">
          Detailed metrics across each enrolled internship module and milestone review.
        </p>
      </div>

      {error && (
        <div className="space-y-3">
          <ErrorMessage message={error} onDismiss={() => setError(null)} />
          <Button variant="outline" size="sm" onClick={loadProgress}>
            Retry
          </Button>
        </div>
      )}

      {/* Aggregate Overview Card */}
      <Card>
        <CardContent className="p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Overall Program Completion
              </span>
              <p className="text-3xl font-extrabold text-slate-900">{overallAverage}%</p>
              <p className="text-xs text-slate-500">
                {completedLessons} of {totalLessons} curriculum lessons verified complete
              </p>
            </div>
            <div className="w-16 h-16 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center font-bold text-lg">
              <LineChart className="w-8 h-8" />
            </div>
          </div>
          <div className="w-full bg-slate-100 rounded-full h-3 mt-4 overflow-hidden">
            <div
              className="bg-blue-600 h-3 rounded-full transition-all duration-500"
              style={{ width: `${overallAverage}%` }}
            />
          </div>
        </CardContent>
      </Card>

      {/* Breakdown Per Internship */}
      <div className="space-y-4">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-700">
          Track-by-Track Breakdown
        </h2>

        {progressList.length === 0 ? (
          <EmptyState
            title="No progress records"
            description="Enroll in an internship track and begin completing lectures, assignments, and projects to see your progress."
          />
        ) : (
          <div className="grid grid-cols-1 gap-4">
            {progressList.map((cp) => {
              const bd = cp.breakdown;
              const pct = cp.percentage ?? 0;
              const assignmentsDone = bd?.assignments.submitted ?? 0;
              const assignmentsTotal = bd?.assignments.total ?? 0;
              const projectsDone = bd?.projects.submitted ?? 0;
              const projectsTotal = bd?.projects.total ?? 0;
              const pendingCount =
                Math.max(0, (cp.totalLessons || 0) - (cp.completedLessons || 0)) +
                Math.max(0, assignmentsTotal - assignmentsDone) +
                Math.max(0, projectsTotal - projectsDone);

              return (
                <Card key={cp.courseId}>
                  <CardHeader>
                    <div>
                      <CardTitle className="text-base">{cp.courseTitle}</CardTitle>
                      <CardDescription>
                        {cp.category} Track{cp.batchName ? ` • ${cp.batchName}` : ''}
                      </CardDescription>
                    </div>
                    <Badge variant={pct >= 100 ? 'success' : 'primary'} size="sm">
                      {pct}% Completed
                    </Badge>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <div className="flex justify-between text-xs text-slate-600 font-medium">
                      <span>Lesson Checklist</span>
                      <span>
                        {cp.completedLessons} / {cp.totalLessons} Lessons Done
                      </span>
                    </div>
                    <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden">
                      <div
                        className="bg-emerald-500 h-2 rounded-full transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 text-xs text-slate-600">
                      <div className="p-2.5 bg-slate-50 rounded-lg flex items-center gap-2">
                        <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                        <span>
                          Lectures: {cp.completedLessons}/{cp.totalLessons} Done
                        </span>
                      </div>
                      <div className="p-2.5 bg-slate-50 rounded-lg flex items-center gap-2">
                        <CheckCircle2 className="w-4 h-4 text-blue-500 shrink-0" />
                        <span>
                          Assignments: {assignmentsDone}/{assignmentsTotal} Submitted
                        </span>
                      </div>
                      <div className="p-2.5 bg-slate-50 rounded-lg flex items-center gap-2">
                        <Clock className="w-4 h-4 text-amber-500 shrink-0" />
                        <span>
                          Projects: {projectsDone}/{projectsTotal} • {pendingCount} Pending
                        </span>
                      </div>
                    </div>

                    <div className="pt-1 flex justify-end">
                      <Link to={`/classroom/${cp.courseId}`}>
                        <Button variant="outline" size="sm">
                          Open Classroom <ArrowRight className="w-3.5 h-3.5 ml-1" />
                        </Button>
                      </Link>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
