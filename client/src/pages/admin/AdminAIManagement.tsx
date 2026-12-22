import { useEffect, useState, useRef } from 'react';
import {
  Bot,
  Plus,
  RefreshCw,
  Trash2,
  CheckCircle2,
  AlertTriangle,
  Clock,
  FileText,
  Upload,
  LifeBuoy,
  ShieldCheck,
  Power,
} from 'lucide-react';
import {
  Card,
  CardHeader,
  CardTitle,
  CardContent,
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
  aiService,
  KnowledgeScope,
  KnowledgeSourceRecord,
  KnowledgeSourceType,
  SupportTicketRecord,
} from '../../services/ai.service';
import { courseService } from '../../services/public.service';
import { fileToBase64 } from '../../services/certificate.service';

function processingBadge(status: KnowledgeSourceRecord['processingStatus']) {
  switch (status) {
    case 'INDEXED':
      return <Badge variant="success">Indexed</Badge>;
    case 'PROCESSING':
      return <Badge variant="primary">Processing</Badge>;
    case 'PENDING':
      return <Badge variant="warning">Pending</Badge>;
    case 'FAILED':
      return <Badge variant="danger">Failed</Badge>;
    default:
      return <Badge variant="neutral">{status}</Badge>;
  }
}

export default function AdminAIManagement() {
  const [activeTab, setActiveTab] = useState<'sources' | 'tickets'>('sources');
  const [geminiConfigured, setGeminiConfigured] = useState<boolean>(false);
  const [sources, setSources] = useState<KnowledgeSourceRecord[]>([]);
  const [tickets, setTickets] = useState<SupportTicketRecord[]>([]);
  const [courses, setCourses] = useState<{ id: string; title: string }[]>([]);
  const [scopeFilter, setScopeFilter] = useState<'' | KnowledgeScope>('');
  const [courseFilter, setCourseFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Add Source Modal
  const [addOpen, setAddOpen] = useState(false);
  const [scope, setScope] = useState<KnowledgeScope>('CLASSROOM');
  const [courseId, setCourseId] = useState('');
  const [title, setTitle] = useState('');
  const [sourceType, setSourceType] = useState<KnowledgeSourceType>('TEXT');
  const [content, setContent] = useState('');
  const [sourceUrl, setSourceUrl] = useState('');
  const [docFile, setDocFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [srcRes, ticketRes] = await Promise.all([
        aiService.adminListSources({
          scope: scopeFilter || undefined,
          courseId: courseFilter || undefined,
        }),
        aiService.adminListSupportTickets(),
      ]);
      setGeminiConfigured(srcRes.geminiConfigured);
      setSources(srcRes.sources);
      setTickets(ticketRes);
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Failed to load AI management data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    courseService
      .getCourses()
      .then((res) => {
        const list = Array.isArray(res) ? res : (res as any).data || [];
        setCourses(list.map((c: any) => ({ id: c.id, title: c.title })));
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    loadData();
  }, [scopeFilter, courseFilter]);

  const handleCreateSource = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (scope === 'CLASSROOM' && !courseId) {
      setFormError('Please select an internship for Classroom-scoped knowledge.');
      return;
    }
    if (sourceType === 'DOCUMENT' && !docFile) {
      setFormError('Please select a document (.txt, .md, .csv, or .pdf).');
      return;
    }
    if (sourceType !== 'DOCUMENT' && sourceType !== 'URL' && content.trim().length < 10) {
      setFormError('Please enter at least 10 characters of knowledge content.');
      return;
    }

    setSubmitting(true);
    try {
      let fileBase64: string | undefined;
      let fileName: string | undefined;
      let fileSize: string | undefined;

      if (sourceType === 'DOCUMENT' && docFile) {
        fileBase64 = await fileToBase64(docFile);
        fileName = docFile.name;
        fileSize = `${Math.max(1, Math.round(docFile.size / 1024))} KB`;
      }

      await aiService.adminCreateSource({
        scope,
        courseId: scope === 'CLASSROOM' ? courseId : undefined,
        title: title.trim(),
        sourceType,
        content: content.trim(),
        sourceUrl: sourceType === 'URL' ? sourceUrl.trim() : undefined,
        fileName,
        fileSize,
        fileBase64,
      });

      setAddOpen(false);
      setTitle('');
      setContent('');
      setSourceUrl('');
      setDocFile(null);
      await loadData();
    } catch (err: any) {
      setFormError(err?.response?.data?.message || err.message || 'Failed to add knowledge source.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleReprocess = async (id: string) => {
    await aiService.adminReprocessSource(id);
    await loadData();
  };

  const handleToggle = async (id: string) => {
    await aiService.adminToggleSource(id);
    await loadData();
  };

  const handleDelete = async (id: string) => {
    await aiService.adminDeleteSource(id);
    await loadData();
  };

  const handleTicketStatus = async (id: string, status: 'OPEN' | 'IN_PROGRESS' | 'RESOLVED') => {
    await aiService.adminUpdateSupportTicket(id, { status });
    await loadData();
  };

  const indexedCount = sources.filter((s) => s.processingStatus === 'INDEXED').length;
  const failedCount = sources.filter((s) => s.processingStatus === 'FAILED').length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <Bot className="w-6 h-6 text-purple-600" />
            Gemini AI &amp; Knowledge Management
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Manage isolated General Platform and Internship-specific knowledge sources, verify real document indexing status, and review escalated support tickets.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Badge variant={geminiConfigured ? 'success' : 'warning'}>
            <ShieldCheck className="w-3 h-3 mr-1 inline" />
            {geminiConfigured ? 'GEMINI_API_KEY Configured (Backend)' : 'GEMINI_API_KEY Not Configured (Fallback Active)'}
          </Badge>
          <Button variant="primary" size="sm" onClick={() => setAddOpen(true)}>
            <Plus className="w-4 h-4 mr-1.5" />
            Add Knowledge Source
          </Button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <FileText className="w-5 h-5 text-blue-600" />
            <div>
              <p className="text-xl font-bold text-slate-900">{sources.length}</p>
              <p className="text-xs text-slate-500">Total Sources</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <CheckCircle2 className="w-5 h-5 text-emerald-600" />
            <div>
              <p className="text-xl font-bold text-slate-900">{indexedCount}</p>
              <p className="text-xs text-slate-500">Verified Indexed</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <AlertTriangle className="w-5 h-5 text-red-600" />
            <div>
              <p className="text-xl font-bold text-slate-900">{failedCount}</p>
              <p className="text-xs text-slate-500">Failed Processing</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <LifeBuoy className="w-5 h-5 text-amber-600" />
            <div>
              <p className="text-xl font-bold text-slate-900">
                {tickets.filter((t) => t.status === 'OPEN').length}
              </p>
              <p className="text-xs text-slate-500">Open Support Tickets</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 border-b border-slate-200">
        <button
          onClick={() => setActiveTab('sources')}
          className={`px-4 py-2 text-xs font-semibold border-b-2 transition-colors cursor-pointer ${
            activeTab === 'sources'
              ? 'border-blue-600 text-blue-600'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          Knowledge Sources ({sources.length})
        </button>
        <button
          onClick={() => setActiveTab('tickets')}
          className={`px-4 py-2 text-xs font-semibold border-b-2 transition-colors cursor-pointer ${
            activeTab === 'tickets'
              ? 'border-blue-600 text-blue-600'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          AI Escalated Support Tickets ({tickets.length})
        </button>
      </div>

      {activeTab === 'sources' ? (
        <Card>
          <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <CardTitle className="text-sm">Indexed &amp; Pending Knowledge Sources</CardTitle>
            <div className="flex flex-wrap gap-2">
              <select
                className="text-xs border border-slate-300 rounded-lg px-2.5 py-1.5 bg-white"
                value={scopeFilter}
                onChange={(e) => setScopeFilter(e.target.value as any)}
              >
                <option value="">All Scopes</option>
                <option value="GENERAL">General Platform</option>
                <option value="CLASSROOM">Internship Classroom</option>
              </select>
              <select
                className="text-xs border border-slate-300 rounded-lg px-2.5 py-1.5 bg-white"
                value={courseFilter}
                onChange={(e) => setCourseFilter(e.target.value)}
              >
                <option value="">All Internships</option>
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))}
              </select>
            </div>
          </CardHeader>

          <CardContent className="p-0">
            {loading ? (
              <div className="py-12 flex justify-center">
                <LoadingSpinner size="lg" />
              </div>
            ) : error ? (
              <div className="p-6 text-center text-xs text-red-600">{error}</div>
            ) : sources.length === 0 ? (
              <EmptyState
                icon={<Bot className="w-8 h-8" />}
                title="No knowledge sources yet"
                description="Add General Platform FAQs or Internship-specific notes/documents to ground the Gemini assistants."
              />
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Title &amp; Type</TableHead>
                    <TableHead>Isolation Scope</TableHead>
                    <TableHead>Processing Status</TableHead>
                    <TableHead>Chunks</TableHead>
                    <TableHead>Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {sources.map((src) => (
                    <TableRow key={src.id}>
                      <TableCell>
                        <div className="space-y-0.5">
                          <p className="text-xs font-semibold text-slate-900">{src.title}</p>
                          <p className="text-[11px] text-slate-500">
                            {src.sourceType}
                            {src.fileName ? ` • ${src.fileName}` : ''}
                          </p>
                          {src.processingError && (
                            <p className="text-[11px] text-red-600 mt-1">{src.processingError}</p>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        {src.scope === 'GENERAL' ? (
                          <Badge variant="primary">General Platform</Badge>
                        ) : (
                          <span className="text-xs font-medium text-slate-700">
                            {src.course?.title || src.courseId}
                          </span>
                        )}
                      </TableCell>
                      <TableCell>
                        <div className="space-y-1">
                          {processingBadge(src.processingStatus)}
                          {src.processedAt && (
                            <p className="text-[10px] text-slate-400 flex items-center gap-1">
                              <Clock className="w-3 h-3" />
                              {new Date(src.processedAt).toLocaleString('en-IN')}
                            </p>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        <span className="text-xs font-mono text-slate-700">
                          {src.processingStatus === 'INDEXED' ? src.chunkCount : 0}
                        </span>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1.5">
                          <button
                            onClick={() => handleReprocess(src.id)}
                            title="Reprocess & re-index"
                            className="p-1.5 rounded hover:bg-slate-100 text-slate-600 cursor-pointer"
                          >
                            <RefreshCw className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleToggle(src.id)}
                            title={src.isActive ? 'Disable source' : 'Enable source'}
                            className={`p-1.5 rounded hover:bg-slate-100 cursor-pointer ${
                              src.isActive ? 'text-emerald-600' : 'text-slate-400'
                            }`}
                          >
                            <Power className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleDelete(src.id)}
                            title="Delete source"
                            className="p-1.5 rounded hover:bg-red-50 text-red-600 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Support Tickets (AI Escalations &amp; User Inquiries)</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            {tickets.length === 0 ? (
              <EmptyState
                icon={<LifeBuoy className="w-8 h-8" />}
                title="No support tickets"
                description="Tickets submitted from the General or Classroom AI assistants will appear here."
              />
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>User</TableHead>
                    <TableHead>Source &amp; Internship</TableHead>
                    <TableHead>Subject &amp; Description</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {tickets.map((t) => (
                    <TableRow key={t.id}>
                      <TableCell>
                        <p className="text-xs font-semibold text-slate-900">
                          {t.user?.name || t.guestName || 'Guest'}
                        </p>
                        <p className="text-[11px] text-slate-500">{t.user?.email || t.guestEmail}</p>
                      </TableCell>
                      <TableCell>
                        <Badge variant="neutral">{t.source}</Badge>
                        {t.course && <p className="text-[11px] text-slate-600 mt-1">{t.course.title}</p>}
                      </TableCell>
                      <TableCell>
                        <p className="text-xs font-semibold text-slate-900">{t.subject}</p>
                        <p className="text-xs text-slate-600 mt-0.5 max-w-md">{t.description}</p>
                      </TableCell>
                      <TableCell>
                        <select
                          className="text-xs border border-slate-300 rounded-lg px-2 py-1 bg-white"
                          value={t.status}
                          onChange={(e) => handleTicketStatus(t.id, e.target.value as any)}
                        >
                          <option value="OPEN">Open</option>
                          <option value="IN_PROGRESS">In Progress</option>
                          <option value="RESOLVED">Resolved</option>
                        </select>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      )}

      {/* Add Knowledge Source Modal */}
      <Modal isOpen={addOpen} onClose={() => setAddOpen(false)} title="Add & Index Knowledge Source" size="lg">
        <form onSubmit={handleCreateSource} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Isolation Scope</label>
              <select
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                value={scope}
                onChange={(e) => setScope(e.target.value as KnowledgeScope)}
              >
                <option value="CLASSROOM">Internship Classroom (Strictly Isolated)</option>
                <option value="GENERAL">General Platform Assistant</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Source Type</label>
              <select
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                value={sourceType}
                onChange={(e) => setSourceType(e.target.value as KnowledgeSourceType)}
              >
                <option value="TEXT">Text / Study Guide</option>
                <option value="FAQ">FAQ Q&amp;A</option>
                <option value="SYLLABUS_NOTE">Syllabus / Lecture Note</option>
                <option value="DOCUMENT">Upload Document (.txt, .md, .csv, .pdf)</option>
                <option value="URL">Web URL</option>
              </select>
            </div>
          </div>

          {scope === 'CLASSROOM' && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Target Internship</label>
              <select
                required
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                value={courseId}
                onChange={(e) => setCourseId(e.target.value)}
              >
                <option value="">Select Internship…</option>
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))}
              </select>
            </div>
          )}

          <Input
            label="Source Title"
            required
            placeholder="e.g. Module 2 Lecture Notes or Payment & Refund FAQ"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />

          {sourceType === 'DOCUMENT' ? (
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Document File</label>
              <div
                onClick={() => fileRef.current?.click()}
                className="border-2 border-dashed border-slate-300 rounded-lg p-5 text-center cursor-pointer hover:border-blue-400"
              >
                <Upload className="w-5 h-5 mx-auto text-slate-400 mb-1" />
                <p className="text-xs text-slate-600">
                  {docFile ? `${docFile.name} (${Math.round(docFile.size / 1024)} KB)` : 'Click to select .txt, .md, .csv, or text-based .pdf'}
                </p>
              </div>
              <input
                ref={fileRef}
                type="file"
                accept=".txt,.md,.csv,.pdf"
                className="hidden"
                onChange={(e) => setDocFile(e.target.files?.[0] || null)}
              />
            </div>
          ) : sourceType === 'URL' ? (
            <Input
              label="Source URL"
              type="url"
              required
              placeholder="https://example.com/docs/guide"
              value={sourceUrl}
              onChange={(e) => setSourceUrl(e.target.value)}
            />
          ) : (
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Knowledge Content</label>
              <textarea
                required
                rows={6}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:border-blue-500"
                placeholder="Paste syllabus notes, FAQs, or reference instructions..."
                value={content}
                onChange={(e) => setContent(e.target.value)}
              />
            </div>
          )}

          {formError && <p className="text-xs text-red-600">{formError}</p>}

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" size="sm" onClick={() => setAddOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="sm" isLoading={submitting}>
              Save &amp; Process
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
