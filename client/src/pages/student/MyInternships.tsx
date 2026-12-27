import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { GraduationCap, ArrowRight, Clock, BookOpen, User, FileText } from 'lucide-react';
import {
  Card,
  CardHeader,
  CardTitle,
  CardContent,
  CardFooter,
  Badge,
  Button,
  LoadingSpinner,
  EmptyState,
} from '../../components/ui';
import { studentService } from '../../services/student.service';
import { OfferLetterModal } from '../../components/offerLetter/OfferLetterModal';
import { offerLetterService, OfferLetterRecord } from '../../services/offerLetterService';

export default function MyInternships() {
  const [enrollments, setEnrollments] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedOfferLetter, setSelectedOfferLetter] = useState<OfferLetterRecord | null>(null);
  const [offerModalOpen, setOfferModalOpen] = useState(false);
  const [loadingOfferId, setLoadingOfferId] = useState<string | null>(null);
  const [offerError, setOfferError] = useState<string | null>(null);

  const handleViewOfferLetter = async (courseId: string) => {
    setLoadingOfferId(courseId);
    setOfferError(null);
    try {
      const res = await offerLetterService.getForCourse(courseId);
      if (res?.offerLetter) {
        setSelectedOfferLetter(res.offerLetter);
        setOfferModalOpen(true);
      }
    } catch (err: any) {
      setOfferError(
        err?.response?.data?.message || 'Offer letter is not available for this enrollment yet.'
      );
    } finally {
      setLoadingOfferId(null);
    }
  };

  useEffect(() => {
    studentService
      .getMyInternships()
      .then((res) => setEnrollments(res))
      .catch(() => setEnrollments([]))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="py-24 flex justify-center">
        <LoadingSpinner size="lg" label="Loading enrolled internships..." />
      </div>
    );
  }

  return (
    <div className="space-y-6 py-2">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">My Enrolled Internships</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Access your cohort curriculum, lecture videos, and submission milestones.
          </p>
        </div>
        <Link to="/student/explore">
          <Button variant="outline" size="sm">
            Browse More Tracks
          </Button>
        </Link>
      </div>

      {offerError && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-700 flex items-center justify-between">
          <span>{offerError}</span>
          <button
            type="button"
            onClick={() => setOfferError(null)}
            className="text-rose-600 font-semibold hover:underline ml-3"
          >
            Dismiss
          </button>
        </div>
      )}

      {enrollments.length === 0 ? (
        <EmptyState
          title="No active internships found"
          description="You are not enrolled in any program yet. Browse our catalog to join the next cohort."
          actionLabel="Explore Programs"
          onAction={() => { window.location.href = '/student/explore'; }}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {enrollments.map((enr) => {
            const course = enr.course;
            return (
              <Card key={enr.id} hoverable className="flex flex-col h-full">
                {course?.thumbnail && (
                  <div className="h-40 w-full overflow-hidden bg-slate-100 border-b border-slate-100 relative">
                    <img src={course.thumbnail} alt={course.title} className="w-full h-full object-cover" />
                    <div className="absolute top-2.5 right-2.5">
                      <Badge variant="success" size="sm" className="bg-white/95 font-semibold">
                        ● {enr.status}
                      </Badge>
                    </div>
                  </div>
                )}
                <CardHeader>
                  <div className="flex items-center gap-2">
                    <GraduationCap className="w-4 h-4 text-blue-600" />
                    <CardTitle className="text-base">{course?.title || 'Internship'}</CardTitle>
                  </div>
                </CardHeader>
                <CardContent className="flex-1 space-y-3">
                  <p className="text-xs text-slate-500 line-clamp-2 leading-relaxed">
                    {course?.description}
                  </p>
                  <div className="flex items-center gap-4 text-xs text-slate-500 pt-2 border-t border-slate-100">
                    <span className="flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 text-slate-400" />
                      {course?.durationWeeks || 8} Weeks
                    </span>
                    <span className="flex items-center gap-1">
                      <BookOpen className="w-3.5 h-3.5 text-slate-400" />
                      {course?.modules?.length || 4} Modules
                    </span>
                  </div>

                  {course?.instructor?.name && (
                    <div className="flex items-center gap-2 text-xs text-slate-600">
                      <User className="w-3.5 h-3.5 text-slate-400" />
                      <span>Mentor: {course.instructor.name}</span>
                    </div>
                  )}
                </CardContent>
                <CardFooter className="pt-2 flex flex-wrap justify-between items-center gap-2">
                  <span className="text-xs font-semibold text-emerald-600">Enrolled & Verified</span>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={loadingOfferId === enr.courseId}
                      onClick={() => handleViewOfferLetter(enr.courseId)}
                    >
                      <FileText className="w-3.5 h-3.5 mr-1" />
                      {loadingOfferId === enr.courseId ? 'Loading...' : 'Offer Letter'}
                    </Button>
                    <Link to={`/classroom/${enr.courseId}`}>
                      <Button variant="primary" size="sm">
                        Open Classroom <ArrowRight className="w-3.5 h-3.5 ml-1" />
                      </Button>
                    </Link>
                  </div>
                </CardFooter>
              </Card>
            );
          })}
        </div>
      )}

      <OfferLetterModal
        isOpen={offerModalOpen}
        letter={selectedOfferLetter}
        isFirstTime={false}
        onClose={() => setOfferModalOpen(false)}
      />
    </div>
  );
}
