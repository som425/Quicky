/**
 * AdminCertificateManagement — Manual certificate management console.
 *
 * Admin workflow:
 *   1. Select internship (course).
 *   2. Search for an enrolled student.
 *   3. Upload their PDF certificate.
 *   4. Enter certificate number and issue date.
 *   5. Preview the PDF inline.
 *   6. Publish → student is emailed and can download.
 *   7. Reissue (replace) or revoke as needed.
 *
 * Rules:
 *   - One certificate per student per internship.
 *   - Certificate URLs are never exposed as raw paths.
 *   - Upload + publish records are stored with admin audit trail.
 *   - Students are notified by email on first publish only.
 */

import { useState, useEffect, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Award,
  Search,
  Upload,
  Eye,
  Download,
  CheckCircle2,
  XCircle,
  RefreshCw,
  AlertTriangle,
  User,
  Calendar,
  Hash,
  FileText,
  ChevronLeft,
  ChevronRight,
  X,
  Info,
} from 'lucide-react';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Badge,
  Button,
  Input,
  Modal,
  LoadingSpinner,
  EmptyState,
  Table,
  TableHeader,
  TableRow,
  TableHead,
  TableBody,
  TableCell,
} from '../../components/ui';
import {
  certificateAdminService,
  CertificateRecord,
  EligibleStudent,
  fileToBase64,
  fetchCertBlobUrl,
  downloadCertPdf,
} from '../../services/certificate.service';
import { courseService } from '../../services/public.service';
import { useAuth } from '../../contexts/AuthContext';

// ─── Status helpers ───────────────────────────────────────────────────────────

function statusBadge(status: string) {
  switch (status) {
    case 'PUBLISHED': return <Badge variant="success">Published</Badge>;
    case 'DRAFT':     return <Badge variant="warning">Draft</Badge>;
    case 'REVOKED':   return <Badge variant="danger">Revoked</Badge>;
    default:          return <Badge variant="neutral">{status}</Badge>;
  }
}

function fmtDate(d?: string | null) {
  if (!d) return '—';
  return new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

// ─── Upload modal ─────────────────────────────────────────────────────────────

interface UploadModalProps {
  courseId: string;
  existingCert?: CertificateRecord | null;
  onClose: () => void;
  onSuccess: (cert: CertificateRecord) => void;
}

function UploadModal({ courseId, existingCert, onClose, onSuccess }: UploadModalProps) {
  const [step, setStep] = useState<'student' | 'details' | 'preview' | 'done'>(
    existingCert ? 'details' : 'student'
  );
  const [studentSearch, setStudentSearch] = useState('');
  const [students, setStudents] = useState<EligibleStudent[]>([]);
  const [selectedStudent, setSelectedStudent] = useState<EligibleStudent | null>(
    existingCert
      ? { id: existingCert.userId, name: existingCert.user?.name, email: existingCert.user?.email ?? '' }
      : null
  );
  const [certNo, setCertNo] = useState(existingCert?.certificateNo ?? '');
  const [issueDate, setIssueDate] = useState(
    existingCert ? existingCert.issueDate.slice(0, 10) : new Date().toISOString().slice(0, 10)
  );
  const [recipientName, setRecipientName] = useState(existingCert?.recipientName ?? '');
  const [file, setFile] = useState<File | null>(null);
  const [previewObjectUrl, setPreviewObjectUrl] = useState<string | null>(null);
  const [uploadedCert, setUploadedCert] = useState<CertificateRecord | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Search eligible students
  useEffect(() => {
    if (step !== 'student') return;
    const timer = setTimeout(async () => {
      try {
        const list = await certificateAdminService.eligibleStudents(courseId, studentSearch || undefined);
        setStudents(list);
      } catch {
        setStudents([]);
      }
    }, 350);
    return () => clearTimeout(timer);
  }, [courseId, studentSearch, step]);

  // Build local PDF preview when file selected
  useEffect(() => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    setPreviewObjectUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    if (f.type !== 'application/pdf') {
      setError('Only PDF files are accepted for certificates.');
      return;
    }
    if (f.size > 10 * 1024 * 1024) {
      setError('PDF must be under 10 MB.');
      return;
    }
    setError(null);
    setFile(f);
  };

  const handleUpload = async () => {
    if (!selectedStudent) return;
    if (!file) { setError('Please select a PDF file.'); return; }
    if (!certNo.trim()) { setError('Certificate number is required.'); return; }
    if (!issueDate) { setError('Issue date is required.'); return; }
    if (!recipientName.trim()) { setError('Recipient name is required.'); return; }

    setLoading(true);
    setError(null);
    try {
      const fileBase64 = await fileToBase64(file);
      const cert = await certificateAdminService.upload({
        courseId,
        userId: selectedStudent.id,
        recipientName: recipientName.trim(),
        issueDate,
        certificateNo: certNo.trim() || undefined,
        fileBase64,
        originalFileName: file.name,
      });
      setUploadedCert(cert);
      setStep('preview');
    } catch (err: any) {
      setError(err.response?.data?.message ?? err.message ?? 'Upload failed.');
    } finally {
      setLoading(false);
    }
  };

  const handlePublish = async () => {
    if (!uploadedCert) return;
    setLoading(true);
    setError(null);
    try {
      const published = await certificateAdminService.publish(uploadedCert.id);
      onSuccess(published);
      setStep('done');
    } catch (err: any) {
      setError(err.response?.data?.message ?? err.message ?? 'Publish failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleSaveDraft = () => {
    if (uploadedCert) onSuccess(uploadedCert);
    onClose();
  };

  return (
    <Modal isOpen onClose={onClose} title={existingCert ? 'Reissue Certificate' : 'Issue Certificate'} size="lg">
      {/* Step indicator */}
      <div className="flex items-center gap-2 mb-6">
        {(['student', 'details', 'preview'] as const).map((s, i) => (
          <div key={s} className="flex items-center gap-2">
            <div className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold border
              ${step === s ? 'bg-blue-600 text-white border-blue-600' :
                ['done','preview'].includes(step) && i < 2 || step === 'preview' && i < 2 || step === 'details' && i === 0
                  ? 'bg-green-600 text-white border-green-600' : 'bg-slate-800 text-slate-400 border-slate-700'}`}>
              {i + 1}
            </div>
            <span className="text-xs text-slate-400 capitalize">{s === 'student' ? 'Student' : s === 'details' ? 'Details' : 'Preview'}</span>
            {i < 2 && <div className="w-6 h-px bg-slate-700" />}
          </div>
        ))}
      </div>

      {error && (
        <div className="flex items-center gap-2 bg-red-950/50 border border-red-800 rounded-lg px-4 py-3 mb-4 text-sm text-red-300">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          {error}
        </div>
      )}

      {/* Step 1: Select student */}
      {step === 'student' && !existingCert && (
        <div className="space-y-4">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <Input
              placeholder="Search student by name or email…"
              value={studentSearch}
              onChange={e => setStudentSearch(e.target.value)}
              className="pl-9"
            />
          </div>
          <div className="max-h-64 overflow-y-auto space-y-1 pr-1">
            {students.length === 0 ? (
              <p className="text-sm text-slate-500 text-center py-6">
                {studentSearch ? 'No matching enrolled students without a certificate.' : 'All enrolled students already have a certificate, or start typing to search.'}
              </p>
            ) : students.map(s => (
              <button
                key={s.id}
                onClick={() => { setSelectedStudent(s); setRecipientName(s.name ?? ''); setStep('details'); }}
                className="w-full flex items-center gap-3 px-4 py-3 rounded-lg bg-slate-800 hover:bg-slate-700 transition-colors text-left"
              >
                <div className="w-8 h-8 rounded-full bg-slate-700 flex items-center justify-center text-slate-300 text-sm font-semibold shrink-0">
                  {s.name?.[0]?.toUpperCase() ?? s.email[0].toUpperCase()}
                </div>
                <div>
                  <p className="text-sm font-medium text-slate-200">{s.name ?? '—'}</p>
                  <p className="text-xs text-slate-500">{s.email}</p>
                </div>
                <ChevronRight className="w-4 h-4 text-slate-500 ml-auto" />
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Step 2: Certificate details */}
      {step === 'details' && (
        <div className="space-y-4">
          {/* Selected student chip */}
          {selectedStudent && (
            <div className="flex items-center gap-3 bg-slate-800 rounded-lg px-4 py-3">
              <User className="w-4 h-4 text-blue-400" />
              <div>
                <p className="text-sm font-medium text-slate-200">{selectedStudent.name ?? '—'}</p>
                <p className="text-xs text-slate-500">{selectedStudent.email}</p>
              </div>
              {!existingCert && (
                <button onClick={() => setStep('student')} className="ml-auto text-slate-500 hover:text-slate-300">
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          )}

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="flex items-center gap-1.5 text-xs text-slate-400 mb-1">
                <User className="w-3.5 h-3.5" />
                Recipient Name
              </label>
              <Input
                placeholder="As it appears on certificate"
                value={recipientName}
                onChange={e => setRecipientName(e.target.value)}
              />
            </div>
            <div>
              <label className="flex items-center gap-1.5 text-xs text-slate-400 mb-1">
                <Hash className="w-3.5 h-3.5" />
                Certificate Number
              </label>
              <Input
                placeholder="Auto-generated if blank"
                value={certNo}
                onChange={e => setCertNo(e.target.value)}
              />
            </div>
          </div>

          <div>
            <label className="flex items-center gap-1.5 text-xs text-slate-400 mb-1">
              <Calendar className="w-3.5 h-3.5" />
              Issue Date
            </label>
            <Input
              type="date"
              value={issueDate}
              onChange={e => setIssueDate(e.target.value)}
            />
          </div>

          {/* PDF upload */}
          <div>
            <label className="block text-xs text-slate-400 mb-2">Certificate PDF</label>
            <div
              onClick={() => fileInputRef.current?.click()}
              className={`border-2 border-dashed rounded-xl p-6 text-center cursor-pointer transition-colors
                ${file ? 'border-green-700 bg-green-950/20' : 'border-slate-700 hover:border-slate-500 bg-slate-900'}`}
            >
              {file ? (
                <div className="flex items-center justify-center gap-3 text-green-400">
                  <FileText className="w-5 h-5" />
                  <div className="text-left">
                    <p className="text-sm font-medium">{file.name}</p>
                    <p className="text-xs text-green-600">{(file.size / 1024).toFixed(0)} KB</p>
                  </div>
                  <CheckCircle2 className="w-5 h-5 ml-2" />
                </div>
              ) : (
                <div className="text-slate-500">
                  <Upload className="w-6 h-6 mx-auto mb-2" />
                  <p className="text-sm">Click to select PDF</p>
                  <p className="text-xs mt-1">Max 10 MB · PDF only</p>
                </div>
              )}
            </div>
            <input ref={fileInputRef} type="file" accept="application/pdf" className="hidden" onChange={handleFileChange} />
          </div>

          <div className="flex gap-3 pt-2">
            <Button variant="ghost" onClick={onClose} disabled={loading}>Cancel</Button>
            <Button variant="primary" onClick={handleUpload} disabled={loading} className="ml-auto">
              {loading ? <><LoadingSpinner size="sm" className="mr-2" />Uploading…</> : 'Upload & Preview'}
            </Button>
          </div>
        </div>
      )}

      {/* Step 3: Preview */}
      {step === 'preview' && uploadedCert && (
        <div className="space-y-4">
          <div className="bg-slate-800 rounded-xl p-4 space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-slate-400">Certificate No.</span>
              <span className="font-mono text-blue-300">{uploadedCert.certificateNo}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Recipient</span>
              <span className="text-slate-200">{uploadedCert.recipientName}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Issue Date</span>
              <span className="text-slate-200">{fmtDate(uploadedCert.issueDate)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Status</span>
              {statusBadge(uploadedCert.status)}
            </div>
          </div>

          {/* Inline PDF preview */}
          {previewObjectUrl && (
            <div className="border border-slate-700 rounded-xl overflow-hidden" style={{ height: 320 }}>
              <iframe src={previewObjectUrl} className="w-full h-full" title="Certificate Preview" />
            </div>
          )}

          <div className="bg-blue-950/30 border border-blue-800 rounded-lg px-4 py-3 flex gap-2 text-xs text-blue-300">
            <Info className="w-4 h-4 shrink-0 mt-0.5" />
            <span>Publishing will notify the student by email and make the certificate available for download in their portal.</span>
          </div>

          <div className="flex gap-3 pt-2">
            <Button variant="ghost" onClick={handleSaveDraft} disabled={loading}>Save as Draft</Button>
            <Button variant="primary" onClick={handlePublish} disabled={loading} className="ml-auto">
              {loading ? <><LoadingSpinner size="sm" className="mr-2" />Publishing…</> : 'Publish & Notify Student'}
            </Button>
          </div>
        </div>
      )}

      {/* Done */}
      {step === 'done' && (
        <div className="text-center py-8">
          <CheckCircle2 className="w-12 h-12 text-green-400 mx-auto mb-4" />
          <h3 className="text-lg font-semibold text-slate-200 mb-2">Certificate Published</h3>
          <p className="text-sm text-slate-400 mb-6">The student has been notified by email and can now view and download their certificate.</p>
          <Button variant="primary" onClick={onClose}>Close</Button>
        </div>
      )}
    </Modal>
  );
}

// ─── Revoke modal ─────────────────────────────────────────────────────────────

function RevokeModal({ cert, onClose, onSuccess }: { cert: CertificateRecord; onClose: () => void; onSuccess: () => void }) {
  const [reason, setReason] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleRevoke = async () => {
    if (reason.trim().length < 5) { setError('Please provide a reason (at least 5 characters).'); return; }
    setLoading(true);
    setError(null);
    try {
      await certificateAdminService.revoke(cert.id, reason.trim());
      onSuccess();
      onClose();
    } catch (err: any) {
      setError(err.response?.data?.message ?? 'Revoke failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal isOpen onClose={onClose} title="Revoke Certificate" size="sm">
      <div className="space-y-4">
        <div className="bg-red-950/30 border border-red-800 rounded-lg px-4 py-3 flex gap-2 text-sm text-red-300">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>Revoking will immediately hide this certificate from the student's portal. The record is kept for audit.</span>
        </div>
        <div className="bg-slate-800 rounded-lg px-4 py-3 text-sm">
          <p className="text-slate-400">Student: <span className="text-slate-200">{cert.user?.name ?? cert.userId}</span></p>
          <p className="text-slate-400 mt-1">Cert No: <span className="font-mono text-blue-300">{cert.certificateNo}</span></p>
        </div>
        <div>
          <label className="block text-xs text-slate-400 mb-1">Reason for revocation</label>
          <textarea
            className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-200 placeholder-slate-500 focus:outline-none focus:border-blue-500 resize-none"
            rows={3}
            placeholder="Describe why this certificate is being revoked…"
            value={reason}
            onChange={e => setReason(e.target.value)}
          />
        </div>
        {error && <p className="text-xs text-red-400">{error}</p>}
        <div className="flex gap-3">
          <Button variant="ghost" onClick={onClose} disabled={loading}>Cancel</Button>
          <Button variant="danger" onClick={handleRevoke} disabled={loading} className="ml-auto">
            {loading ? <LoadingSpinner size="sm" className="mr-2" /> : <XCircle className="w-4 h-4 mr-2" />}
            Revoke Certificate
          </Button>
        </div>
      </div>
    </Modal>
  );
}

// ─── Main page ────────────────────────────────────────────────────────────────

export default function AdminCertificateManagement() {
  useAuth();
  const [searchParams] = useSearchParams();

  const [courses, setCourses] = useState<{ id: string; title: string }[]>([]);
  const [selectedCourseId, setSelectedCourseId] = useState(searchParams.get('courseId') || '');
  const [certs, setCerts] = useState<CertificateRecord[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Modals
  const [showUpload, setShowUpload] = useState(false);
  const [reissueCert, setReissueCert] = useState<CertificateRecord | null>(null);
  const [revokeCert, setRevokeCert] = useState<CertificateRecord | null>(null);
  const [previewCert, setPreviewCert] = useState<CertificateRecord | null>(null);
  const [previewBlobUrl, setPreviewBlobUrl] = useState<string | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);

  useEffect(() => {
    const cid = searchParams.get('courseId');
    if (cid) setSelectedCourseId(cid);
  }, [searchParams]);

  useEffect(() => {
    if (!previewCert) {
      setPreviewBlobUrl(null);
      return;
    }
    let active = true;
    let urlToRevoke: string | null = null;
    setPreviewLoading(true);
    fetchCertBlobUrl(previewCert.previewUrl)
      .then((url) => {
        if (!active) { URL.revokeObjectURL(url); return; }
        urlToRevoke = url;
        setPreviewBlobUrl(url);
      })
      .catch(() => { if (active) setPreviewBlobUrl(null); })
      .finally(() => { if (active) setPreviewLoading(false); });
    return () => {
      active = false;
      if (urlToRevoke) URL.revokeObjectURL(urlToRevoke);
    };
  }, [previewCert]);

  const LIMIT = 15;
  const totalPages = Math.ceil(total / LIMIT);

  // Load courses
  useEffect(() => {
    courseService.getCourses().then(data => {
      const list = Array.isArray(data) ? data : (data as any).data ?? [];
      setCourses(list.map((c: any) => ({ id: c.id, title: c.title })));
    }).catch(() => {});
  }, []);

  // Load certificates
  useEffect(() => {
    if (!selectedCourseId) { setCerts([]); setTotal(0); return; }
    setLoading(true);
    setError(null);
    certificateAdminService.list({
      courseId: selectedCourseId,
      search: search || undefined,
      status: statusFilter || undefined,
      page,
      limit: LIMIT,
    }).then(res => {
      setCerts(res.data);
      setTotal(res.pagination.total);
    }).catch(err => {
      setError(err.response?.data?.message ?? 'Failed to load certificates.');
    }).finally(() => setLoading(false));
  }, [selectedCourseId, search, statusFilter, page]);

  const handleCertSuccess = (cert: CertificateRecord) => {
    setCerts(prev => {
      const idx = prev.findIndex(c => c.id === cert.id);
      if (idx >= 0) { const copy = [...prev]; copy[idx] = cert; return copy; }
      return [cert, ...prev];
    });
    setTotal(t => t + 1);
  };

  const handlePublishInline = async (cert: CertificateRecord) => {
    try {
      const published = await certificateAdminService.publish(cert.id);
      handleCertSuccess(published);
    } catch (err: any) {
      setError(err.response?.data?.message ?? 'Publish failed.');
    }
  };

  return (
    <div className="space-y-6 py-2">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[var(--glass-border)]">
        <div>
          <h1 className="text-2xl font-bold text-[var(--glass-text-primary)] flex items-center gap-2">
            <Award className="w-6 h-6 text-amber-400" />
            Certificate Management
          </h1>
          <p className="text-sm text-[var(--glass-text-secondary)] mt-1">
            Manually issue, preview, and publish internship completion certificates.
          </p>
        </div>
        <Button
          variant="primary"
          onClick={() => setShowUpload(true)}
          disabled={!selectedCourseId}
        >
          <Award className="w-4 h-4 mr-2" />
          Issue Certificate
        </Button>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="p-4">
          <div className="flex flex-wrap gap-3">
            <select
              className="bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-200 focus:outline-none focus:border-blue-500 min-w-52"
              value={selectedCourseId}
              onChange={e => { setSelectedCourseId(e.target.value); setPage(1); }}
            >
              <option value="">Select Internship…</option>
              {courses.map(c => <option key={c.id} value={c.id}>{c.title}</option>)}
            </select>

            <div className="relative flex-1 min-w-48">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
              <input
                className="w-full bg-slate-800 border border-slate-700 rounded-lg pl-9 pr-4 py-2 text-sm text-slate-200 placeholder-slate-500 focus:outline-none focus:border-blue-500"
                placeholder="Search student name, email, or cert number…"
                value={search}
                onChange={e => { setSearch(e.target.value); setPage(1); }}
              />
            </div>

            <select
              className="bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-200 focus:outline-none focus:border-blue-500"
              value={statusFilter}
              onChange={e => { setStatusFilter(e.target.value); setPage(1); }}
            >
              <option value="">All Statuses</option>
              <option value="DRAFT">Draft</option>
              <option value="PUBLISHED">Published</option>
              <option value="REVOKED">Revoked</option>
            </select>

            <button
              onClick={() => { setSearch(''); setStatusFilter(''); setPage(1); }}
              className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-slate-200 transition-colors"
              title="Reset filters"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
          </div>
        </CardContent>
      </Card>

      {/* Table */}
      <Card>
        <CardHeader>
          <CardTitle className="text-sm font-semibold text-slate-300">
            {selectedCourseId ? `${total} certificate${total !== 1 ? 's' : ''}` : 'Select an internship to view certificates'}
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {!selectedCourseId ? (
            <EmptyState
              icon={<Award className="w-8 h-8" />}
              title="No internship selected"
              description="Choose an internship above to manage its certificates."
            />
          ) : loading ? (
            <div className="flex justify-center py-16"><LoadingSpinner size="lg" /></div>
          ) : error ? (
            <div className="p-6 text-center text-red-400 text-sm">{error}</div>
          ) : certs.length === 0 ? (
            <EmptyState
              icon={<Award className="w-8 h-8" />}
              title="No certificates yet"
              description="Click 'Issue Certificate' to upload and publish the first certificate for this internship."
            />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Student</TableHead>
                  <TableHead>Cert No.</TableHead>
                  <TableHead>Issue Date</TableHead>
                  <TableHead>Issued By</TableHead>
                  <TableHead>Reissued</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {certs.map(cert => (
                  <TableRow key={cert.id}>
                    <TableCell>
                      <div>
                        <p className="text-sm font-medium text-slate-200">{cert.user?.name ?? cert.recipientName}</p>
                        <p className="text-xs text-slate-500">{cert.user?.email}</p>
                      </div>
                    </TableCell>
                    <TableCell>
                      <span className="font-mono text-xs text-blue-300">{cert.certificateNo}</span>
                    </TableCell>
                    <TableCell>
                      <span className="text-xs text-slate-400">{fmtDate(cert.issueDate)}</span>
                    </TableCell>
                    <TableCell>
                      <span className="text-xs text-slate-400">{cert.issuedByName ?? '—'}</span>
                    </TableCell>
                    <TableCell>
                      <span className="text-xs text-slate-400">{cert.reissueCount > 0 ? `${cert.reissueCount}×` : '—'}</span>
                    </TableCell>
                    <TableCell>{statusBadge(cert.status)}</TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1">
                        {/* Preview */}
                        <button
                          onClick={() => setPreviewCert(cert)}
                          className="p-1.5 rounded hover:bg-slate-700 text-slate-400 hover:text-blue-400 transition-colors"
                          title="Preview certificate"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        {/* Publish if draft */}
                        {cert.status === 'DRAFT' && (
                          <button
                            onClick={() => handlePublishInline(cert)}
                            className="p-1.5 rounded hover:bg-slate-700 text-slate-400 hover:text-green-400 transition-colors"
                            title="Publish certificate"
                          >
                            <CheckCircle2 className="w-4 h-4" />
                          </button>
                        )}
                        {/* Reissue */}
                        <button
                          onClick={() => setReissueCert(cert)}
                          className="p-1.5 rounded hover:bg-slate-700 text-slate-400 hover:text-amber-400 transition-colors"
                          title="Reissue / replace certificate"
                        >
                          <RefreshCw className="w-4 h-4" />
                        </button>
                        {/* Revoke */}
                        {cert.status !== 'REVOKED' && (
                          <button
                            onClick={() => setRevokeCert(cert)}
                            className="p-1.5 rounded hover:bg-slate-700 text-slate-400 hover:text-red-400 transition-colors"
                            title="Revoke certificate"
                          >
                            <XCircle className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between px-6 py-4 border-t border-slate-800">
              <span className="text-xs text-slate-500">Page {page} of {totalPages}</span>
              <div className="flex gap-2">
                <Button variant="ghost" size="sm" onClick={() => setPage(p => p - 1)} disabled={page <= 1}>
                  <ChevronLeft className="w-4 h-4" />
                </Button>
                <Button variant="ghost" size="sm" onClick={() => setPage(p => p + 1)} disabled={page >= totalPages}>
                  <ChevronRight className="w-4 h-4" />
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Issue modal */}
      {showUpload && (
        <UploadModal
          courseId={selectedCourseId}
          onClose={() => setShowUpload(false)}
          onSuccess={cert => { handleCertSuccess(cert); setShowUpload(false); }}
        />
      )}

      {/* Reissue modal */}
      {reissueCert && (
        <UploadModal
          courseId={selectedCourseId}
          existingCert={reissueCert}
          onClose={() => setReissueCert(null)}
          onSuccess={cert => { handleCertSuccess(cert); setReissueCert(null); }}
        />
      )}

      {/* Revoke modal */}
      {revokeCert && (
        <RevokeModal
          cert={revokeCert}
          onClose={() => setRevokeCert(null)}
          onSuccess={() => {
            setCerts(prev => prev.map(c => c.id === revokeCert.id ? { ...c, status: 'REVOKED' } : c));
            setRevokeCert(null);
          }}
        />
      )}

      {/* Preview modal (uses secure backend stream URL) */}
      {previewCert && (
        <Modal isOpen onClose={() => setPreviewCert(null)} title={`Preview — ${previewCert.certificateNo}`} size="xl">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="text-sm text-slate-400">
                {previewCert.user?.name} · {fmtDate(previewCert.issueDate)}
              </div>
              <button
                onClick={() => downloadCertPdf(previewCert.downloadUrl, `Quicky-Certificate-${previewCert.certificateNo}.pdf`)}
                className="flex items-center gap-1 text-xs text-blue-400 hover:text-blue-300 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Download
              </button>
            </div>
            <div className="border border-slate-700 rounded-xl overflow-hidden flex items-center justify-center bg-slate-900" style={{ height: 500 }}>
              {previewLoading ? (
                <LoadingSpinner size="lg" />
              ) : previewBlobUrl ? (
                <iframe
                  src={previewBlobUrl}
                  className="w-full h-full"
                  title="Certificate Preview"
                />
              ) : (
                <p className="text-sm text-slate-400">Unable to load certificate preview.</p>
              )}
            </div>
            <p className="text-xs text-slate-500">
              This preview is served through a secure authenticated endpoint. The PDF is not publicly accessible.
            </p>
          </div>
        </Modal>
      )}
    </div>
  );
}
