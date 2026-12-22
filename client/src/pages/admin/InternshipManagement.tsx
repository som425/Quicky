import { useEffect, useState, FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Plus,
  Edit2,
  Trash2,
  Tv,
  Calendar,
  Layers,
  ArrowRight,
  Sparkles,
} from 'lucide-react';
import {
  Card,
  Badge,
  Button,
  Table,
  TableHeader,
  TableRow,
  TableHead,
  TableBody,
  TableCell,
  Modal,
  ConfirmDialog,
  Input,
  Select,
  LoadingSpinner,
  ErrorMessage,
} from '../../components/ui';
import { adminService, AdminCourse, CourseStatus } from '../../services/admin.service';

export default function InternshipManagement() {
  const navigate = useNavigate();
  const [courses, setCourses] = useState<AdminCourse[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Modal State for Create / Edit
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingCourse, setEditingCourse] = useState<AdminCourse | null>(null);
  const [modalLoading, setModalLoading] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Form Fields
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    category: 'Engineering',
    price: 4999,
    durationWeeks: 8,
    capacity: 100,
    startDate: '',
    endDate: '',
    regStartDate: '',
    regEndDate: '',
    eligibility: 'Basic programming knowledge and web fundamentals',
    outcomes: 'Production microservice deployment, cloud CI/CD, and capstone project',
    curriculum: 'Module 1: Foundations, Module 2: Core Engineering, Module 3: Security & Database, Module 4: Capstone',
    banner: 'https://images.unsplash.com/photo-1517694712202-14dd9538aa97?w=1400&auto=format&fit=crop&q=80',
    thumbnail: 'https://images.unsplash.com/photo-1517694712202-14dd9538aa97?w=800&auto=format&fit=crop&q=60',
    status: 'REGISTRATION_OPEN' as CourseStatus,
    isPublished: true,
  });

  // Archive Confirm Dialog
  const [archiveTargetId, setArchiveTargetId] = useState<string | null>(null);
  const [isArchiving, setIsArchiving] = useState(false);

  const fetchCourses = () => {
    setLoading(true);
    adminService
      .getCourses()
      .then((res) => setCourses(res))
      .catch((err) => setError(err.response?.data?.message || 'Failed to load courses'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchCourses();
  }, []);

  const handleOpenCreate = () => {
    setEditingCourse(null);
    setFormError(null);
    const now = new Date();
    const start = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
    const end = new Date(start.getTime() + 56 * 24 * 60 * 60 * 1000);

    setFormData({
      title: '',
      description: '',
      category: 'Engineering',
      price: 4999,
      durationWeeks: 8,
      capacity: 100,
      startDate: start.toISOString().split('T')[0],
      endDate: end.toISOString().split('T')[0],
      regStartDate: now.toISOString().split('T')[0],
      regEndDate: start.toISOString().split('T')[0],
      eligibility: 'Basic programming knowledge in JavaScript/Python and web fundamentals',
      outcomes: 'Production microservice deployment, cloud CI/CD, and capstone project',
      curriculum: 'Module 1: Architecture, Module 2: Relational DB, Module 3: Microservices, Module 4: Deployment',
      banner: 'https://images.unsplash.com/photo-1517694712202-14dd9538aa97?w=1400&auto=format&fit=crop&q=80',
      thumbnail: 'https://images.unsplash.com/photo-1517694712202-14dd9538aa97?w=800&auto=format&fit=crop&q=60',
      status: 'REGISTRATION_OPEN',
      isPublished: true,
    });
    setIsModalOpen(true);
  };

  const handleOpenEdit = (course: AdminCourse) => {
    setEditingCourse(course);
    setFormError(null);
    setFormData({
      title: course.title,
      description: course.description,
      category: course.category,
      price: course.price,
      durationWeeks: course.durationWeeks,
      capacity: course.capacity || 100,
      startDate: course.startDate ? course.startDate.split('T')[0] : '',
      endDate: course.endDate ? course.endDate.split('T')[0] : '',
      regStartDate: course.regStartDate ? course.regStartDate.split('T')[0] : '',
      regEndDate: course.regEndDate ? course.regEndDate.split('T')[0] : '',
      eligibility: course.eligibility || '',
      outcomes: course.outcomes || '',
      curriculum: course.curriculum || '',
      banner: course.banner || '',
      thumbnail: course.thumbnail || '',
      status: (course.status as CourseStatus) || (course.isPublished ? 'PUBLISHED' : 'DRAFT'),
      isPublished: course.isPublished,
    });
    setIsModalOpen(true);
  };

  const handleFormSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (formData.title.trim().length < 3) {
      setFormError('Internship title must be at least 3 characters.');
      return;
    }
    if (formData.description.trim().length < 10) {
      setFormError('Program description must be at least 10 characters.');
      return;
    }

    setModalLoading(true);
    try {
      const payload = {
        ...formData,
        title: formData.title.trim(),
        description: formData.description.trim(),
        price: Number(formData.price) || 0,
        durationWeeks: Math.max(1, Number(formData.durationWeeks) || 1),
        capacity: Math.max(1, Number(formData.capacity) || 1),
      };
      if (editingCourse) {
        await adminService.updateCourse(editingCourse.id, payload);
      } else {
        await adminService.createCourse(payload);
      }
      setIsModalOpen(false);
      fetchCourses();
    } catch (err: any) {
      setFormError(err.response?.data?.message || err.message || 'Failed to save internship track');
    } finally {
      setModalLoading(false);
    }
  };

  const handleArchiveConfirm = async () => {
    if (!archiveTargetId) return;
    setIsArchiving(true);
    try {
      await adminService.archiveCourse(archiveTargetId);
      setArchiveTargetId(null);
      fetchCourses();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to archive internship');
    } finally {
      setIsArchiving(false);
    }
  };

  const getStatusBadge = (status: CourseStatus | string) => {
    switch (status) {
      case 'REGISTRATION_OPEN':
        return <Badge variant="success">Registration Open</Badge>;
      case 'REGISTRATION_CLOSED':
        return <Badge variant="warning">Registration Closed</Badge>;
      case 'IN_PROGRESS':
        return <Badge variant="primary">In Progress</Badge>;
      case 'COMPLETED':
        return <Badge variant="neutral">Completed</Badge>;
      case 'PUBLISHED':
        return <Badge variant="success">Published</Badge>;
      case 'ARCHIVED':
        return <Badge variant="danger">Archived</Badge>;
      case 'DRAFT':
      default:
        return <Badge variant="neutral">Draft</Badge>;
    }
  };

  return (
    <div className="space-y-6">
      {/* Header with Title and Create Action */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight">
            Internship & Classroom Management
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Create multi-batch internship programs with auto-provisioned independent classrooms.
          </p>
        </div>
        <Button variant="primary" size="sm" onClick={handleOpenCreate} className="gap-2">
          <Plus className="w-4 h-4" />
          <span>New Internship Program</span>
        </Button>
      </div>

      {error && <ErrorMessage message={error} />}

      {/* Main Internship Program Table */}
      <Card className="overflow-hidden border-slate-200 shadow-xs">
        {loading ? (
          <div className="p-12 flex justify-center">
            <LoadingSpinner size="lg" />
          </div>
        ) : courses.length === 0 ? (
          <div className="p-12 text-center text-slate-500">
            <p className="font-medium text-slate-700">No internship programs created yet.</p>
            <p className="text-xs mt-1">Click the button above to launch your first cohort.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Internship Program</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead>Fee</TableHead>
                  <TableHead>Batches / Seats</TableHead>
                  <TableHead>Timeline</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {courses.map((course) => (
                  <TableRow key={course.id}>
                    <TableCell className="font-medium text-slate-900">
                      <div className="flex items-center gap-3">
                        <img
                          src={course.thumbnail || 'https://images.unsplash.com/photo-1517694712202-14dd9538aa97?w=100'}
                          alt=""
                          className="w-10 h-10 rounded-lg object-cover border border-slate-200 shrink-0"
                        />
                        <div>
                          <div className="font-semibold text-slate-900">{course.title}</div>
                          <div className="text-xs text-slate-500">
                            {course.durationWeeks} Weeks • ID: <span className="font-mono text-[10px]">{course.id}</span>
                          </div>
                        </div>
                      </div>
                    </TableCell>

                    <TableCell>
                      <span className="text-xs font-medium text-slate-700 bg-slate-100 px-2 py-0.5 rounded">
                        {course.category}
                      </span>
                    </TableCell>

                    <TableCell>
                      <div className="text-xs font-semibold text-slate-900">
                        {course.price === 0 ? 'Free' : `₹${course.price.toLocaleString('en-IN')}`}
                      </div>
                    </TableCell>

                    <TableCell>
                      <div className="text-xs text-slate-700">
                        <div className="flex items-center gap-1.5 font-medium">
                          <Layers className="w-3.5 h-3.5 text-blue-600" />
                          <span>{course.batches?.length || 1} Batch{(course.batches?.length || 1) > 1 ? 'es' : ''}</span>
                        </div>
                        <div className="text-[11px] text-slate-400">
                          Cap: {course.capacity || 100} students
                        </div>
                      </div>
                    </TableCell>

                    <TableCell>
                      <div className="text-xs text-slate-600 flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 text-slate-400" />
                        <span>
                          {course.startDate ? new Date(course.startDate).toLocaleDateString() : 'Rolling'}
                        </span>
                      </div>
                    </TableCell>

                    <TableCell>
                      {getStatusBadge(course.status || (course.isPublished ? 'PUBLISHED' : 'DRAFT'))}
                    </TableCell>

                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        {/* Manage Classroom Button */}
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => navigate(`/admin/classroom/${course.id}`)}
                          className="text-xs gap-1.5 border-blue-200 text-blue-700 hover:bg-blue-50 hover:border-blue-300"
                          title="Open Independent Classroom Console"
                        >
                          <Tv className="w-3.5 h-3.5" />
                          <span>Classroom</span>
                          <ArrowRight className="w-3 h-3 text-blue-400" />
                        </Button>

                        <button
                          onClick={() => handleOpenEdit(course)}
                          className="p-1.5 text-slate-400 hover:text-slate-700 rounded hover:bg-slate-100 transition-colors"
                          title="Edit details"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>

                        <button
                          onClick={() => setArchiveTargetId(course.id)}
                          className="p-1.5 text-slate-400 hover:text-rose-600 rounded hover:bg-slate-100 transition-colors"
                          title="Archive"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </Card>

      {/* CREATE / EDIT INTERNSHIP MODAL */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingCourse ? 'Edit Internship Program' : 'Create Multi-Batch Internship Program'}
        size="lg"
      >
        <form onSubmit={handleFormSubmit} className="space-y-4">
          {formError && <ErrorMessage message={formError} onDismiss={() => setFormError(null)} />}
          <Input
            label="Program Title"
            value={formData.title}
            onChange={(e) => setFormData({ ...formData, title: e.target.value })}
            placeholder="e.g. Distributed Cloud & DevOps Engineering Internship"
            required
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Select
              label="Track Category"
              value={formData.category}
              onChange={(e) => setFormData({ ...formData, category: e.target.value })}
              options={[
                { value: 'Engineering', label: 'Engineering' },
                { value: 'Artificial Intelligence', label: 'Artificial Intelligence' },
                { value: 'Data Science', label: 'Data Science' },
                { value: 'Cloud Architecture', label: 'Cloud Architecture' },
                { value: 'Cybersecurity', label: 'Cybersecurity' },
              ]}
            />

            <Select
              label="Lifecycle Status"
              value={formData.status}
              onChange={(e) => setFormData({ ...formData, status: e.target.value as CourseStatus })}
              options={[
                { value: 'DRAFT', label: 'Draft' },
                { value: 'PUBLISHED', label: 'Published' },
                { value: 'REGISTRATION_OPEN', label: 'Registration Open' },
                { value: 'REGISTRATION_CLOSED', label: 'Registration Closed' },
                { value: 'IN_PROGRESS', label: 'In Progress' },
                { value: 'COMPLETED', label: 'Completed' },
                { value: 'ARCHIVED', label: 'Archived' },
              ]}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Input
              label="Fee (INR ₹)"
              type="number"
              value={formData.price}
              onChange={(e) => setFormData({ ...formData, price: Number(e.target.value) })}
              required
            />
            <Input
              label="Duration (Weeks)"
              type="number"
              value={formData.durationWeeks}
              onChange={(e) => setFormData({ ...formData, durationWeeks: Number(e.target.value) })}
              required
            />
            <Input
              label="Enrollment Cap"
              type="number"
              value={formData.capacity}
              onChange={(e) => setFormData({ ...formData, capacity: Number(e.target.value) })}
              required
            />
          </div>

          {/* Timeline & Dates */}
          <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg space-y-3">
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Program & Registration Schedule
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Input
                label="Registration Opens"
                type="date"
                value={formData.regStartDate}
                onChange={(e) => setFormData({ ...formData, regStartDate: e.target.value })}
              />
              <Input
                label="Registration Deadline"
                type="date"
                value={formData.regEndDate}
                onChange={(e) => setFormData({ ...formData, regEndDate: e.target.value })}
              />
              <Input
                label="Cohort Start Date"
                type="date"
                value={formData.startDate}
                onChange={(e) => setFormData({ ...formData, startDate: e.target.value })}
              />
              <Input
                label="Cohort Completion Date"
                type="date"
                value={formData.endDate}
                onChange={(e) => setFormData({ ...formData, endDate: e.target.value })}
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Program Overview & Detailed Description
            </label>
            <textarea
              className="w-full text-xs rounded-lg border border-slate-300 p-2.5 focus:ring-1 focus:ring-blue-500 focus:outline-hidden"
              rows={3}
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              placeholder="Detailed description of what the intern will build and learn..."
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Eligibility Requirements"
              value={formData.eligibility}
              onChange={(e) => setFormData({ ...formData, eligibility: e.target.value })}
              placeholder="e.g. Basic JavaScript/Python, College 2nd-4th year"
            />
            <Input
              label="Key Learning Outcomes"
              value={formData.outcomes}
              onChange={(e) => setFormData({ ...formData, outcomes: e.target.value })}
              placeholder="e.g. Production microservices, Docker, CI/CD"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Thumbnail Image URL"
              value={formData.thumbnail}
              onChange={(e) => setFormData({ ...formData, thumbnail: e.target.value })}
              placeholder="https://..."
            />
            <Input
              label="Banner Image URL"
              value={formData.banner}
              onChange={(e) => setFormData({ ...formData, banner: e.target.value })}
              placeholder="https://..."
            />
          </div>

          {!editingCourse && (
            <div className="p-3 bg-blue-50 border border-blue-200 rounded-lg text-xs text-blue-800 flex items-start gap-2">
              <Sparkles className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
              <div>
                <span className="font-semibold">Automatic Independent Classroom Provisioning:</span> When this internship is saved, Quicky will automatically provision its independent classroom with dedicated Zoom integration, Google Drive documents, announcement channels, live class scheduler, and Gemini AI teaching assistant knowledge.
              </div>
            </div>
          )}

          <div className="flex justify-end gap-3 pt-3 border-t border-slate-100">
            <Button variant="outline" type="button" onClick={() => setIsModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" type="submit" disabled={modalLoading}>
              {modalLoading ? <LoadingSpinner size="sm" /> : editingCourse ? 'Save Changes' : 'Create & Provision Classroom'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* CONFIRM ARCHIVE DIALOG */}
      <ConfirmDialog
        isOpen={!!archiveTargetId}
        onClose={() => setArchiveTargetId(null)}
        onConfirm={handleArchiveConfirm}
        title="Archive Internship Track"
        description="Are you sure you want to archive this internship? Its associated classroom and live recordings will be locked from future registrations."
        confirmLabel="Archive Program"
        variant="danger"
        isLoading={isArchiving}
      />
    </div>
  );
}
