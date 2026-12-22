import { useEffect, useState, FormEvent } from 'react';
import { Search, Eye } from 'lucide-react';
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
  Input,
  Select,
  Modal,
  LoadingSpinner,
} from '../../components/ui';
import { adminService, AdminStudent } from '../../services/admin.service';

export default function StudentManagement() {
  const [students, setStudents] = useState<AdminStudent[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [collegeFilter, setCollegeFilter] = useState('All');

  const [selectedStudent, setSelectedStudent] = useState<AdminStudent | null>(null);

  const fetchStudents = async () => {
    setLoading(true);
    try {
      const data = await adminService.getStudents({
        search: searchTerm.trim() ? searchTerm.trim() : undefined,
        college: collegeFilter !== 'All' ? collegeFilter : undefined,
      });
      setStudents(data);
    } catch {
      setStudents([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStudents();
  }, [collegeFilter]);

  const handleSearch = (e: FormEvent) => {
    e.preventDefault();
    fetchStudents();
  };

  const distinctColleges = Array.from(
    new Set(students.map((s) => s.college).filter((c): c is string => Boolean(c && c.trim())))
  );
  const collegeOptions = [
    { value: 'All', label: 'All Colleges & Universities' },
    ...distinctColleges.map((c) => ({ value: c, label: c })),
  ];

  if (loading) {
    return (
      <div className="py-24 flex justify-center">
        <LoadingSpinner size="lg" label="Querying student directory..." />
      </div>
    );
  }

  return (
    <div className="space-y-6 py-2">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Student Directory & Records</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Inspect verified student profiles, track enrollments, review Razorpay tuition status, and monitor completion rates.
          </p>
        </div>
        <div className="text-xs font-semibold bg-slate-100 text-slate-700 px-3 py-1.5 rounded-lg shrink-0">
          {students.length} Learners Registered
        </div>
      </div>

      {/* Search and Filters */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex flex-col sm:flex-row items-center gap-3">
        <form onSubmit={handleSearch} className="flex-1 w-full flex items-center gap-2">
          <Input
            placeholder="Search by student name, email, or college..."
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
            options={collegeOptions}
            value={collegeFilter}
            onChange={(e) => setCollegeFilter(e.target.value)}
          />
        </div>
      </div>

      {/* Students Table */}
      <Card>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Student</TableHead>
              <TableHead>College / Major</TableHead>
              <TableHead>Year</TableHead>
              <TableHead>Enrolled Track</TableHead>
              <TableHead>Payment</TableHead>
              <TableHead>Progress</TableHead>
              <TableHead className="text-right">Profile</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {students.map((s) => (
              <TableRow key={s.id}>
                <TableCell>
                  <div className="flex items-center gap-2.5">
                    <div className="w-7 h-7 rounded-full bg-blue-100 text-blue-700 font-bold text-xs flex items-center justify-center shrink-0">
                      {s.name[0]}
                    </div>
                    <div>
                      <span className="font-semibold text-slate-900 block">{s.name}</span>
                      <span className="text-[11px] text-slate-400 block">{s.email}</span>
                    </div>
                  </div>
                </TableCell>
                <TableCell className="text-xs text-slate-600">
                  <span className="block font-medium text-slate-800">{s.college || '—'}</span>
                  <span className="text-[11px] text-slate-400">{s.branch || '—'}</span>
                </TableCell>
                <TableCell className="text-xs text-slate-600">
                  {s.academicYear || '3rd Year'}
                </TableCell>
                <TableCell className="text-xs font-semibold text-slate-800">
                  {s.enrollments[0]?.courseTitle || 'No active track'}
                </TableCell>
                <TableCell>
                  <Badge variant={s.payments[0]?.status === 'COMPLETED' ? 'success' : 'warning'} size="sm">
                    {s.payments[0]?.status || 'PENDING'}
                  </Badge>
                </TableCell>
                <TableCell>
                  <div className="flex items-center gap-2">
                    <div className="w-16 bg-slate-100 rounded-full h-1.5 overflow-hidden">
                      <div
                        className="bg-blue-600 h-1.5 rounded-full"
                        style={{ width: `${s.progressPercent}%` }}
                      />
                    </div>
                    <span className="text-xs font-semibold text-slate-700">{s.progressPercent}%</span>
                  </div>
                </TableCell>
                <TableCell className="text-right">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setSelectedStudent(s)}
                    className="text-xs text-blue-600 hover:text-blue-700"
                  >
                    <Eye className="w-3.5 h-3.5 mr-1" /> View Details
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>

      {/* Student Details Inspection Modal */}
      {selectedStudent && (
        <Modal
          isOpen={!!selectedStudent}
          onClose={() => setSelectedStudent(null)}
          title={`Student Profile: ${selectedStudent.name}`}
          description={`Registered on ${new Date(selectedStudent.createdAt).toLocaleDateString()}`}
          size="lg"
        >
          <div className="space-y-5 text-xs">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 p-4 bg-slate-50 rounded-xl border border-slate-200">
              <div>
                <span className="text-slate-400 block font-medium">Email</span>
                <span className="font-semibold text-slate-800">{selectedStudent.email}</span>
              </div>
              <div>
                <span className="text-slate-400 block font-medium">Phone</span>
                <span className="font-semibold text-slate-800">{selectedStudent.phone || 'N/A'}</span>
              </div>
              <div>
                <span className="text-slate-400 block font-medium">Account Status</span>
                <Badge variant={selectedStudent.isVerified ? 'success' : 'warning'} size="sm">
                  {selectedStudent.isVerified ? 'Email Verified' : 'Unverified'}
                </Badge>
              </div>
              <div>
                <span className="text-slate-400 block font-medium">Institution</span>
                <span className="font-semibold text-slate-800">{selectedStudent.college || 'N/A'}</span>
              </div>
              <div>
                <span className="text-slate-400 block font-medium">Branch</span>
                <span className="font-semibold text-slate-800">{selectedStudent.branch || 'N/A'}</span>
              </div>
              <div>
                <span className="text-slate-400 block font-medium">Academic Year</span>
                <span className="font-semibold text-slate-800">{selectedStudent.academicYear || 'N/A'}</span>
              </div>
            </div>

            <div className="space-y-2">
              <h4 className="font-bold text-slate-800">Enrolled Internship Programs</h4>
              {selectedStudent.enrollments.map((e) => (
                <div key={e.id} className="p-3 bg-white border border-slate-200 rounded-lg flex items-center justify-between">
                  <div>
                    <span className="font-bold text-slate-800 block">{e.courseTitle}</span>
                    <span className="text-slate-400 text-[11px]">
                      Enrolled: {new Date(e.enrolledAt).toLocaleDateString()}
                    </span>
                  </div>
                  <Badge variant="primary" size="sm">{e.status}</Badge>
                </div>
              ))}
            </div>

            <div className="space-y-2">
              <h4 className="font-bold text-slate-800">Tuition Payment Status</h4>
              {selectedStudent.payments.map((p) => (
                <div key={p.id} className="p-3 bg-white border border-slate-200 rounded-lg flex items-center justify-between">
                  <div>
                    <span className="font-bold text-slate-900 block">₹{p.amount.toLocaleString('en-IN')}</span>
                    <span className="text-slate-400 text-[11px]">
                      Date: {new Date(p.date).toLocaleDateString()}
                    </span>
                  </div>
                  <Badge variant={p.status === 'COMPLETED' ? 'success' : 'warning'} size="sm">
                    {p.status}
                  </Badge>
                </div>
              ))}
            </div>

            <div className="flex justify-end pt-3 border-t border-slate-100">
              <Button variant="primary" size="sm" onClick={() => setSelectedStudent(null)}>
                Close
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
