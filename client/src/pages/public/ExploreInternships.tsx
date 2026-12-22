import { useEffect, useState, FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Search, Clock, Calendar, ArrowRight, User } from 'lucide-react';
import {
  Card,
  CardHeader,
  CardTitle,
  CardContent,
  CardFooter,
  Badge,
  Button,
  Input,
  Select,
  LoadingSpinner,
  EmptyState,
} from '../../components/ui';
import { courseService, Course } from '../../services/public.service';
import { studentService } from '../../services/student.service';
import { useAuth } from '../../contexts/AuthContext';

export default function ExploreInternships() {
  const [searchParams] = useSearchParams();
  const initialCategory = searchParams.get('category') || 'All';
  const initialSearch = searchParams.get('q') || '';
  const { isAuthenticated, user } = useAuth();

  const [courses, setCourses] = useState<Course[]>([]);
  const [enrolledCourseIds, setEnrolledCourseIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState(initialSearch);
  const [selectedCategory, setSelectedCategory] = useState(initialCategory);

  const categories = [
    { value: 'All', label: 'All Categories' },
    { value: 'Engineering', label: 'Software Engineering' },
    { value: 'Artificial Intelligence', label: 'Artificial Intelligence' },
    { value: 'Cloud & DevOps', label: 'Cloud & DevOps' },
    { value: 'Design & Frontend', label: 'Design & Frontend' },
  ];

  const fetchCourses = async () => {
    setLoading(true);
    try {
      const data = await courseService.getCourses({
        category: selectedCategory !== 'All' ? selectedCategory : undefined,
        search: searchTerm.trim() ? searchTerm.trim() : undefined,
      });
      setCourses(data);
    } catch {
      setCourses([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCourses();
  }, [selectedCategory]);

  useEffect(() => {
    if (!isAuthenticated || user?.role !== 'STUDENT') {
      setEnrolledCourseIds(new Set());
      return;
    }
    studentService
      .getMyInternships()
      .then((internships) => {
        const activeIds = new Set(
          internships
            .filter((item) => item.status === 'ACTIVE')
            .map((item) => item.course?.id || item.id)
        );
        setEnrolledCourseIds(activeIds);
      })
      .catch(() => {});
  }, [isAuthenticated, user?.role]);

  const handleSearchSubmit = (e: FormEvent) => {
    e.preventDefault();
    fetchCourses();
  };

  return (
    <div className="space-y-8 py-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-200">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            Explore Internship Programs
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Choose an industry track, learn hands-on, and complete real client-grade milestone projects.
          </p>
        </div>
        <div className="text-xs text-slate-500 font-medium bg-slate-100 px-3 py-1.5 rounded-lg shrink-0">
          {courses.length} {courses.length === 1 ? 'Program' : 'Programs'} Available
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex flex-col sm:flex-row items-center gap-3">
        <form onSubmit={handleSearchSubmit} className="flex-1 w-full flex items-center gap-2">
          <Input
            placeholder="Search by track name, technologies, or keywords..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full"
          />
          <Button type="submit" variant="secondary" size="md">
            <Search className="w-4 h-4" />
          </Button>
        </form>

        <div className="w-full sm:w-64">
          <Select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            options={categories}
          />
        </div>
      </div>

      {/* Courses Grid */}
      {loading ? (
        <div className="py-20 flex justify-center">
          <LoadingSpinner size="lg" label="Loading available internship tracks..." />
        </div>
      ) : courses.length === 0 ? (
        <EmptyState
          title="No internships found"
          description="Try modifying your keyword query or select another category filter."
          actionLabel="Reset Filters"
          onAction={() => {
            setSelectedCategory('All');
            setSearchTerm('');
            fetchCourses();
          }}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {courses.map((course) => (
            <Card key={course.id} hoverable className="flex flex-col h-full">
              {course.thumbnail && (
                <div className="h-44 w-full overflow-hidden bg-slate-100 relative border-b border-slate-100">
                  <img
                    src={course.thumbnail}
                    alt={course.title}
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute top-3 right-3">
                    <Badge variant="secondary" size="sm" className="bg-white/90 backdrop-blur-xs font-semibold">
                      {course.category}
                    </Badge>
                  </div>
                </div>
              )}

              <CardHeader className="pb-2">
                <CardTitle className="line-clamp-1">{course.title}</CardTitle>
              </CardHeader>

              <CardContent className="flex-1 space-y-4">
                <p className="text-xs text-slate-500 line-clamp-2 leading-relaxed">
                  {course.description}
                </p>

                <div className="grid grid-cols-2 gap-2 text-xs text-slate-600 pt-2 border-t border-slate-100">
                  <div className="flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-slate-400" />
                    <span>{course.durationWeeks} Weeks</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-slate-400" />
                    <span>
                      {course.startDate
                        ? new Date(course.startDate).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
                        : 'Rolling'}
                    </span>
                  </div>
                </div>

                {course.instructor?.name && (
                  <div className="flex items-center gap-2 pt-2 border-t border-slate-100">
                    <div className="w-6 h-6 rounded-full bg-slate-100 overflow-hidden flex items-center justify-center text-slate-500 text-[10px]">
                      {course.instructor.avatar ? (
                        <img src={course.instructor.avatar} alt={course.instructor.name} className="w-full h-full object-cover" />
                      ) : (
                        <User className="w-3 h-3" />
                      )}
                    </div>
                    <span className="text-xs text-slate-600 font-medium">{course.instructor.name}</span>
                  </div>
                )}
              </CardContent>

              <CardFooter className="flex items-center justify-between pt-3">
                <div>
                  <span className="text-xs text-slate-400 block">Tuition</span>
                  <span className="text-base font-bold text-slate-900">
                    {course.isFree ? 'Free' : `₹${course.price.toLocaleString('en-IN')}`}
                  </span>
                </div>
                {enrolledCourseIds.has(course.id) ? (
                  <div className="flex items-center gap-2">
                    <Badge variant="success" size="sm">Enrolled</Badge>
                    <Link to={`/classroom/${course.id}`}>
                      <Button variant="primary" size="sm">
                        Classroom <ArrowRight className="w-3.5 h-3.5 ml-1" />
                      </Button>
                    </Link>
                  </div>
                ) : (
                  <Link to={`/courses/${course.id}`}>
                    <Button variant="primary" size="sm">
                      {isAuthenticated && user?.role === 'STUDENT' ? 'View & Enroll' : 'View Details'}{' '}
                      <ArrowRight className="w-3.5 h-3.5 ml-1" />
                    </Button>
                  </Link>
                )}
              </CardFooter>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
