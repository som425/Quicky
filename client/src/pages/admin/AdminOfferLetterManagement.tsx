import { useEffect, useMemo, useState } from 'react';
import {
  FileText,
  Search,
  Eye,
  Download,
  Save,
  Upload,
  CheckCircle2,
  AlertTriangle,
  Settings,
  List,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Badge,
  Button,
  Input,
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
  offerLetterService,
  OfferLetterRecord,
  OfferLetterTemplate,
} from '../../services/offerLetterService';
import { adminService, AdminCourse } from '../../services/admin.service';
import { OfferLetterModal } from '../../components/offerLetter/OfferLetterModal';
import { OfferLetterDocument } from '../../components/offerLetter/OfferLetterDocument';
import { downloadOfferLetterPdf } from '../../utils/offerLetterPdf';

const MAX_IMAGE_BYTES = 1.5 * 1024 * 1024; // 1.5 MB raw -> ~2 MB base64 (under 2.5 MB backend limit)
const ALLOWED_IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp'];

function readImageAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
      reject(new Error('Please select a PNG, JPEG, or WEBP image file.'));
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      reject(new Error('Image size must be 1.5 MB or smaller.'));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.readAsDataURL(file);
  });
}

function fmtDate(iso?: string | null) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export default function AdminOfferLetterManagement() {
  const [activeTab, setActiveTab] = useState<'issued' | 'template'>('issued');

  // Issued letters state
  const [letters, setLetters] = useState<OfferLetterRecord[]>([]);
  const [courses, setCourses] = useState<AdminCourse[]>([]);
  const [loadingIssued, setLoadingIssued] = useState(true);
  const [search, setSearch] = useState('');
  const [courseFilter, setCourseFilter] = useState('ALL');
  const [issuedError, setIssuedError] = useState<string | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  // Preview modal state
  const [previewLetter, setPreviewLetter] = useState<OfferLetterRecord | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);

  // Template state
  const [template, setTemplate] = useState<OfferLetterTemplate | null>(null);
  const [loadingTemplate, setLoadingTemplate] = useState(true);
  const [savingTemplate, setSavingTemplate] = useState(false);
  const [templateStatus, setTemplateStatus] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [showLivePreview, setShowLivePreview] = useState(false);

  const loadIssued = async (opts?: { search?: string; courseId?: string }) => {
    setLoadingIssued(true);
    setIssuedError(null);
    try {
      const data = await offerLetterService.adminListIssued({
        search: (opts?.search ?? search).trim() || undefined,
        courseId: (opts?.courseId ?? courseFilter) !== 'ALL' ? (opts?.courseId ?? courseFilter) : undefined,
      });
      setLetters(data);
    } catch (err: any) {
      setIssuedError(err?.response?.data?.message || 'Failed to load issued offer letters.');
    } finally {
      setLoadingIssued(false);
    }
  };

  const loadTemplate = async () => {
    setLoadingTemplate(true);
    try {
      const tpl = await offerLetterService.adminGetTemplate();
      setTemplate(tpl);
    } catch (err: any) {
      setTemplateStatus({
        type: 'error',
        text: err?.response?.data?.message || 'Failed to load offer letter template.',
      });
    } finally {
      setLoadingTemplate(false);
    }
  };

  useEffect(() => {
    loadIssued();
    loadTemplate();
    adminService
      .getCourses()
      .then((list) => setCourses(list || []))
      .catch(() => {});
  }, []);

  const handleFilterSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    loadIssued({ search, courseId: courseFilter });
  };

  const handleCourseFilterChange = (nextCourseId: string) => {
    setCourseFilter(nextCourseId);
    loadIssued({ search, courseId: nextCourseId });
  };

  const handleDownloadLetter = async (letter: OfferLetterRecord) => {
    setDownloadingId(letter.id);
    try {
      await downloadOfferLetterPdf(letter);
    } catch {
      alert('Unable to generate PDF automatically. Open Preview and use Print → Save as PDF.');
    } finally {
      setDownloadingId(null);
    }
  };

  const updateField = <K extends keyof OfferLetterTemplate>(
    key: K,
    value: OfferLetterTemplate[K]
  ) => {
    setTemplate((prev) => (prev ? { ...prev, [key]: value } : prev));
    if (templateStatus) setTemplateStatus(null);
  };

  const handleImageUpload = async (
    field: 'logoUrl' | 'signatorySignatureUrl',
    file?: File | null
  ) => {
    if (!file) return;
    setTemplateStatus(null);
    try {
      const dataUrl = await readImageAsDataUrl(file);
      updateField(field, dataUrl);
    } catch (err: any) {
      setTemplateStatus({
        type: 'error',
        text: err?.message || 'Failed to load image.',
      });
    }
  };

  const handleSaveTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!template) return;
    setSavingTemplate(true);
    setTemplateStatus(null);
    try {
      const updated = await offerLetterService.adminUpdateTemplate({
        organizationName: template.organizationName,
        organizationTagline: template.organizationTagline ?? null,
        logoUrl: template.logoUrl ?? null,
        contactEmail: template.contactEmail ?? null,
        contactPhone: template.contactPhone ?? null,
        websiteUrl: template.websiteUrl ?? null,
        address: template.address ?? null,
        internshipMode: template.internshipMode,
        programOverview: template.programOverview,
        responsibilities: template.responsibilities,
        classroomMentorshipText: template.classroomMentorshipText,
        termsAndConditions: template.termsAndConditions,
        signatoryName: template.signatoryName ?? null,
        signatoryTitle: template.signatoryTitle ?? null,
        signatorySignatureUrl: template.signatorySignatureUrl ?? null,
      });
      setTemplate(updated);
      setTemplateStatus({
        type: 'success',
        text: 'Template saved. New offer letters will use these settings while previously issued letters stay preserved.',
      });
    } catch (err: any) {
      setTemplateStatus({
        type: 'error',
        text:
          err?.response?.data?.message ||
          err?.response?.data?.errors?.[0]?.message ||
          'Failed to save template. Please check required fields.',
      });
    } finally {
      setSavingTemplate(false);
    }
  };

  // Explicit placeholder preview (no fake student names, dates, or company data)
  const previewRecord = useMemo<OfferLetterRecord | null>(() => {
    if (!template) return null;
    const sampleCourse = courses[0];
    return {
      id: 'template-preview',
      offerLetterId: 'QKY-OL-PREVIEW',
      enrollmentId: 'preview-enrollment',
      userId: 'preview-user',
      courseId: sampleCourse?.id || 'preview-course',
      issueDate: new Date().toISOString(),
      studentName: '[Student Full Name]',
      studentEmail: '[student@email.com]',
      programTitle: sampleCourse?.title || '[Internship Program Title]',
      domain: sampleCourse?.category || '[Technology Domain]',
      durationWeeks: sampleCourse?.durationWeeks || 8,
      startDate: sampleCourse?.startDate || null,
      endDate: sampleCourse?.endDate || null,
      batchName: null,
      internshipMode: template.internshipMode,
      enrollmentStatus: 'ACTIVE',
      paymentStatus: 'CONFIRMED',
      organizationName: template.organizationName,
      organizationTagline: template.organizationTagline,
      logoUrl: template.logoUrl,
      contactEmail: template.contactEmail,
      contactPhone: template.contactPhone,
      websiteUrl: template.websiteUrl,
      address: template.address,
      programOverview: template.programOverview,
      learningObjectives: sampleCourse?.outcomes || null,
      responsibilities: template.responsibilities,
      classroomMentorshipText: template.classroomMentorshipText,
      termsAndConditions: template.termsAndConditions,
      signatoryName: template.signatoryName,
      signatoryTitle: template.signatoryTitle,
      signatorySignatureUrl: template.signatorySignatureUrl,
    };
  }, [template, courses]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200">
        <div>
          <div className="flex items-center gap-2">
            <FileText className="w-5 h-5 text-blue-600" />
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
              Offer Letters
            </h1>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Configure the official internship offer letter template and review or download issued letters.
          </p>
        </div>

        <div className="flex items-center gap-2 bg-slate-100 p-1 rounded-lg border border-slate-200 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setActiveTab('issued')}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${
              activeTab === 'issued'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <List className="w-3.5 h-3.5" />
            <span>Issued Letters ({letters.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('template')}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${
              activeTab === 'template'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Settings className="w-3.5 h-3.5" />
            <span>Template Settings</span>
          </button>
        </div>
      </div>

      {/* ISSUED LETTERS TAB */}
      {activeTab === 'issued' && (
        <div className="space-y-4">
          <Card>
            <CardContent className="p-4">
              <form
                onSubmit={handleFilterSubmit}
                className="flex flex-col md:flex-row gap-3 items-stretch md:items-center"
              >
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search by Offer ID, student name, email, or internship..."
                    className="w-full h-9 pl-9 pr-3 text-xs rounded-lg border border-slate-300 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <select
                  value={courseFilter}
                  onChange={(e) => handleCourseFilterChange(e.target.value)}
                  className="h-9 px-3 text-xs rounded-lg border border-slate-300 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500 md:w-64"
                >
                  <option value="ALL">All Internships</option>
                  {courses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.title}
                    </option>
                  ))}
                </select>

                <div className="flex items-center gap-2">
                  <Button type="submit" variant="primary" size="sm">
                    Filter
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setSearch('');
                      setCourseFilter('ALL');
                      loadIssued({ search: '', courseId: 'ALL' });
                    }}
                  >
                    <RefreshCw className="w-3.5 h-3.5 mr-1" />
                    Reset
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>

          {issuedError && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{issuedError}</span>
            </div>
          )}

          <Card>
            <CardContent className="p-0">
              {loadingIssued ? (
                <div className="py-16 flex justify-center">
                  <LoadingSpinner size="md" label="Loading issued offer letters..." />
                </div>
              ) : letters.length === 0 ? (
                <div className="p-8">
                  <EmptyState
                    title="No offer letters issued yet"
                    description="Offer letters are automatically generated when an eligible student enrolls or enters their internship classroom for the first time."
                  />
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Offer Letter ID</TableHead>
                        <TableHead>Student</TableHead>
                        <TableHead>Internship Program</TableHead>
                        <TableHead>Issue Date</TableHead>
                        <TableHead>Payment</TableHead>
                        <TableHead>Popup Status</TableHead>
                        <TableHead className="text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {letters.map((item) => (
                        <TableRow key={item.id}>
                          <TableCell className="font-mono text-xs font-semibold text-slate-800 whitespace-nowrap">
                            {item.offerLetterId}
                          </TableCell>
                          <TableCell>
                            <p className="text-xs font-semibold text-slate-900">
                              {item.studentName}
                            </p>
                            <p className="text-[11px] text-slate-500">{item.studentEmail}</p>
                          </TableCell>
                          <TableCell>
                            <p className="text-xs font-medium text-slate-800 max-w-xs truncate">
                              {item.programTitle}
                            </p>
                            <p className="text-[11px] text-slate-500">
                              {item.domain} · {item.durationWeeks} Weeks
                            </p>
                          </TableCell>
                          <TableCell className="text-xs text-slate-600 whitespace-nowrap">
                            {fmtDate(item.issueDate)}
                          </TableCell>
                          <TableCell>
                            <Badge
                              variant={item.paymentStatus === 'CONFIRMED' ? 'success' : 'neutral'}
                              size="sm"
                            >
                              {item.paymentStatus === 'CONFIRMED' ? 'Confirmed' : 'Free'}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            <Badge
                              variant={item.popupDismissedAt ? 'success' : 'warning'}
                              size="sm"
                            >
                              {item.popupDismissedAt ? 'Viewed' : 'Pending Popup'}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1.5">
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => {
                                  setPreviewLetter(item);
                                  setPreviewOpen(true);
                                }}
                              >
                                <Eye className="w-3.5 h-3.5 mr-1" />
                                View
                              </Button>
                              <Button
                                variant="primary"
                                size="sm"
                                disabled={downloadingId === item.id}
                                onClick={() => handleDownloadLetter(item)}
                              >
                                <Download className="w-3.5 h-3.5 mr-1" />
                                {downloadingId === item.id ? 'PDF...' : 'PDF'}
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* TEMPLATE SETTINGS TAB */}
      {activeTab === 'template' && (
        <div className="space-y-4">
          {loadingTemplate ? (
            <div className="py-16 flex justify-center">
              <LoadingSpinner size="md" label="Loading offer letter template..." />
            </div>
          ) : template ? (
            <>
              <div className="rounded-lg border border-blue-200 bg-blue-50 px-4 py-3 text-xs text-blue-900 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <span>
                  Template changes apply only to newly issued offer letters. Previously issued letters retain their exact original snapshot.
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setShowLivePreview((prev) => !prev)}
                  className="bg-white shrink-0"
                >
                  <Eye className="w-3.5 h-3.5 mr-1" />
                  {showLivePreview ? 'Hide Preview' : 'Show Live Preview'}
                </Button>
              </div>

              {templateStatus && (
                <div
                  className={`rounded-lg border px-4 py-3 text-xs flex items-center gap-2 ${
                    templateStatus.type === 'success'
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                      : 'border-rose-200 bg-rose-50 text-rose-700'
                  }`}
                >
                  {templateStatus.type === 'success' ? (
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                  )}
                  <span>{templateStatus.text}</span>
                </div>
              )}

              <form onSubmit={handleSaveTemplate} className="space-y-5">
                {/* Organization Branding */}
                <Card>
                  <CardHeader>
                    <CardTitle className="text-sm">Organization Branding & Contact</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <Input
                        label="Organization Name *"
                        required
                        value={template.organizationName}
                        onChange={(e) => updateField('organizationName', e.target.value)}
                      />
                      <Input
                        label="Tagline (optional)"
                        value={template.organizationTagline || ''}
                        onChange={(e) => updateField('organizationTagline', e.target.value)}
                      />
                      <Input
                        label="Contact Email (optional)"
                        type="email"
                        value={template.contactEmail || ''}
                        onChange={(e) => updateField('contactEmail', e.target.value)}
                        placeholder="support@yourdomain.com"
                      />
                      <Input
                        label="Contact Phone (optional)"
                        value={template.contactPhone || ''}
                        onChange={(e) => updateField('contactPhone', e.target.value)}
                      />
                      <Input
                        label="Website URL (optional)"
                        value={template.websiteUrl || ''}
                        onChange={(e) => updateField('websiteUrl', e.target.value)}
                        placeholder="https://quicky-com.vercel.app"
                      />
                      <Input
                        label="Internship Mode *"
                        required
                        value={template.internshipMode}
                        onChange={(e) => updateField('internshipMode', e.target.value)}
                        placeholder="Online / Remote"
                      />
                    </div>

                    <Input
                      label="Organization Address (optional)"
                      value={template.address || ''}
                      onChange={(e) => updateField('address', e.target.value)}
                    />

                    {/* Logo Upload */}
                    <div className="pt-2 border-t border-slate-100 space-y-2">
                      <label className="text-xs font-semibold text-slate-700 block">
                        Organization Logo (URL or upload PNG/JPEG/WEBP, max 1.5 MB)
                      </label>
                      <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center">
                        <input
                          type="text"
                          value={template.logoUrl || ''}
                          onChange={(e) => updateField('logoUrl', e.target.value)}
                          placeholder="/quicky-logo.jpg or https://..."
                          className="flex-1 w-full h-9 px-3 text-xs rounded-lg border border-slate-300 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                        />
                        <label className="inline-flex items-center gap-1.5 px-3 h-9 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer shrink-0">
                          <Upload className="w-3.5 h-3.5" />
                          <span>Upload Logo</span>
                          <input
                            type="file"
                            accept="image/png,image/jpeg,image/webp"
                            className="hidden"
                            onChange={(e) => {
                              handleImageUpload('logoUrl', e.target.files?.[0]);
                              e.target.value = '';
                            }}
                          />
                        </label>
                        {template.logoUrl && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => updateField('logoUrl', '')}
                            title="Clear logo"
                          >
                            <Trash2 className="w-3.5 h-3.5 text-rose-500" />
                          </Button>
                        )}
                      </div>
                      {template.logoUrl && (
                        <div className="p-2 inline-block rounded border border-slate-200 bg-slate-50">
                          <img
                            src={template.logoUrl}
                            alt="Logo preview"
                            className="h-10 w-auto object-contain"
                          />
                        </div>
                      )}
                    </div>
                  </CardContent>
                </Card>

                {/* Letter Body Content */}
                <Card>
                  <CardHeader>
                    <CardTitle className="text-sm">Offer Letter Content & Terms</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div>
                      <label className="text-xs font-semibold text-slate-700 block mb-1">
                        Program Overview *
                      </label>
                      <textarea
                        required
                        rows={3}
                        value={template.programOverview}
                        onChange={(e) => updateField('programOverview', e.target.value)}
                        className="w-full p-3 text-xs rounded-lg border border-slate-300 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                    </div>

                    <div>
                      <label className="text-xs font-semibold text-slate-700 block mb-1">
                        Responsibilities &amp; Learning Expectations * (one bullet per line)
                      </label>
                      <textarea
                        required
                        rows={5}
                        value={template.responsibilities}
                        onChange={(e) => updateField('responsibilities', e.target.value)}
                        className="w-full p-3 text-xs rounded-lg border border-slate-300 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                    </div>

                    <div>
                      <label className="text-xs font-semibold text-slate-700 block mb-1">
                        Classroom Access &amp; Mentorship Details *
                      </label>
                      <textarea
                        required
                        rows={3}
                        value={template.classroomMentorshipText}
                        onChange={(e) => updateField('classroomMentorshipText', e.target.value)}
                        className="w-full p-3 text-xs rounded-lg border border-slate-300 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                    </div>

                    <div>
                      <label className="text-xs font-semibold text-slate-700 block mb-1">
                        Terms &amp; Conditions * (one clause per line)
                      </label>
                      <textarea
                        required
                        rows={6}
                        value={template.termsAndConditions}
                        onChange={(e) => updateField('termsAndConditions', e.target.value)}
                        className="w-full p-3 text-xs rounded-lg border border-slate-300 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                    </div>
                  </CardContent>
                </Card>

                {/* Authorized Signatory */}
                <Card>
                  <CardHeader>
                    <CardTitle className="text-sm">Authorized Signatory</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <Input
                        label="Signatory Name (optional)"
                        value={template.signatoryName || ''}
                        onChange={(e) => updateField('signatoryName', e.target.value)}
                        placeholder="e.g. Program Director"
                      />
                      <Input
                        label="Signatory Designation / Title (optional)"
                        value={template.signatoryTitle || ''}
                        onChange={(e) => updateField('signatoryTitle', e.target.value)}
                        placeholder="e.g. Head of Internships"
                      />
                    </div>

                    <div className="space-y-2">
                      <label className="text-xs font-semibold text-slate-700 block">
                        Signature Image (optional URL or PNG/JPEG/WEBP upload, max 1.5 MB)
                      </label>
                      <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center">
                        <input
                          type="text"
                          value={template.signatorySignatureUrl || ''}
                          onChange={(e) => updateField('signatorySignatureUrl', e.target.value)}
                          placeholder="https://... or upload an image"
                          className="flex-1 w-full h-9 px-3 text-xs rounded-lg border border-slate-300 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                        />
                        <label className="inline-flex items-center gap-1.5 px-3 h-9 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer shrink-0">
                          <Upload className="w-3.5 h-3.5" />
                          <span>Upload Signature</span>
                          <input
                            type="file"
                            accept="image/png,image/jpeg,image/webp"
                            className="hidden"
                            onChange={(e) => {
                              handleImageUpload('signatorySignatureUrl', e.target.files?.[0]);
                              e.target.value = '';
                            }}
                          />
                        </label>
                        {template.signatorySignatureUrl && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => updateField('signatorySignatureUrl', '')}
                            title="Clear signature"
                          >
                            <Trash2 className="w-3.5 h-3.5 text-rose-500" />
                          </Button>
                        )}
                      </div>
                      {template.signatorySignatureUrl && (
                        <div className="p-2 inline-block rounded border border-slate-200 bg-slate-50">
                          <img
                            src={template.signatorySignatureUrl}
                            alt="Signature preview"
                            className="h-12 w-auto object-contain"
                          />
                        </div>
                      )}
                    </div>
                  </CardContent>
                </Card>

                <div className="flex justify-end">
                  <Button type="submit" variant="primary" disabled={savingTemplate}>
                    <Save className="w-4 h-4 mr-1.5" />
                    {savingTemplate ? 'Saving Template...' : 'Save Template Settings'}
                  </Button>
                </div>
              </form>

              {showLivePreview && previewRecord && (
                <div className="space-y-2 pt-2">
                  <p className="text-xs font-semibold text-slate-600">
                    Template Preview (uses bracketed placeholders — no fake student records)
                  </p>
                  <div className="max-w-4xl mx-auto">
                    <OfferLetterDocument letter={previewRecord} />
                  </div>
                </div>
              )}
            </>
          ) : null}
        </div>
      )}

      <OfferLetterModal
        isOpen={previewOpen}
        letter={previewLetter}
        isFirstTime={false}
        onClose={() => setPreviewOpen(false)}
      />
    </div>
  );
}
