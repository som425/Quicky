import { useEffect, useState, useRef } from 'react';
import {
  LifeBuoy,
  Plus,
  Send,
  Paperclip,
  Download,
  CheckCircle2,
  MessageSquare,
  Clock,
  Mail,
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
} from '../../components/ui';
import {
  supportNotificationService,
  SupportTicketCategory,
  SupportTicketItem,
  SupportTicketStatus,
} from '../../services/supportNotification.service';
import { fileToBase64 } from '../../services/certificate.service';

const CATEGORIES: { value: SupportTicketCategory; label: string }[] = [
  { value: 'GENERAL', label: 'General Inquiry' },
  { value: 'REGISTRATION', label: 'Registration & Account' },
  { value: 'ENROLLMENT', label: 'Internship Enrollment' },
  { value: 'PAYMENT_BILLING', label: 'Payments, Coupons & Refunds' },
  { value: 'CLASSROOM_CONTENT', label: 'Classroom & Lectures' },
  { value: 'LIVE_CLASS', label: 'Live Classes & Zoom' },
  { value: 'ASSIGNMENT', label: 'Assignments & Submissions' },
  { value: 'CERTIFICATE', label: 'Certificates' },
  { value: 'TECHNICAL', label: 'Technical Issue' },
];

function statusBadge(status: SupportTicketStatus) {
  switch (status) {
    case 'OPEN':
      return <Badge variant="primary">Open</Badge>;
    case 'IN_PROGRESS':
      return <Badge variant="warning">In Progress</Badge>;
    case 'WAITING_FOR_STUDENT':
      return <Badge variant="warning">Waiting for Student</Badge>;
    case 'RESOLVED':
      return <Badge variant="success">Resolved</Badge>;
    case 'CLOSED':
      return <Badge variant="neutral">Closed</Badge>;
  }
}

export default function StudentSupport() {
  const [tickets, setTickets] = useState<SupportTicketItem[]>([]);
  const [selected, setSelected] = useState<SupportTicketItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [createOpen, setCreateOpen] = useState(false);

  // Create form
  const [category, setCategory] = useState<SupportTicketCategory>('GENERAL');
  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');
  const [attachment, setAttachment] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  // Reply form
  const [replyText, setReplyText] = useState('');
  const [replyFile, setReplyFile] = useState<File | null>(null);
  const [replying, setReplying] = useState(false);
  const replyFileRef = useRef<HTMLInputElement>(null);

  const loadTickets = async (selectId?: string) => {
    setLoading(true);
    try {
      const list = await supportNotificationService.getMyTickets();
      setTickets(list);
      if (selectId) {
        const found = list.find((t) => t.id === selectId);
        if (found) setSelected(found);
      } else if (selected) {
        const found = list.find((t) => t.id === selected.id);
        setSelected(found || null);
      }
    } catch {
      setTickets([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTickets();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSubmitting(true);
    try {
      let attachmentBase64: string | undefined;
      let attachmentName: string | undefined;
      if (attachment) {
        attachmentBase64 = await fileToBase64(attachment);
        attachmentName = attachment.name;
      }

      const created = await supportNotificationService.createTicket({
        category,
        subject: subject.trim(),
        description: description.trim(),
        attachmentName,
        attachmentBase64,
      });

      setCreateOpen(false);
      setSubject('');
      setDescription('');
      setAttachment(null);
      await loadTickets(created.id);
    } catch (err: any) {
      setFormError(err?.response?.data?.message || 'Failed to create support ticket.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected || !replyText.trim()) return;
    setReplying(true);
    try {
      let attachmentBase64: string | undefined;
      let attachmentName: string | undefined;
      if (replyFile) {
        attachmentBase64 = await fileToBase64(replyFile);
        attachmentName = replyFile.name;
      }
      await supportNotificationService.replyAsStudent(selected.id, {
        message: replyText.trim(),
        attachmentName,
        attachmentBase64,
      });
      setReplyText('');
      setReplyFile(null);
      await loadTickets(selected.id);
    } finally {
      setReplying(false);
    }
  };

  return (
    <div className="space-y-6 py-2 max-w-6xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 flex items-center gap-2">
            <LifeBuoy className="w-6 h-6 text-blue-600" />
            Student Support Tickets
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Submit structured support requests, attach screenshots or documents, and track official responses from platform administrators.
          </p>
        </div>

        <Button variant="primary" size="sm" onClick={() => setCreateOpen(true)}>
          <Plus className="w-4 h-4 mr-1.5" />
          New Support Ticket
        </Button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Ticket History List */}
        <Card className="lg:col-span-1 overflow-hidden">
          <CardHeader className="bg-slate-50 border-b border-slate-100 py-3">
            <CardTitle className="text-xs uppercase tracking-wider text-slate-600">
              My Ticket History ({tickets.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0 max-h-[560px] overflow-y-auto divide-y divide-slate-100">
            {loading ? (
              <div className="py-12 flex justify-center">
                <LoadingSpinner size="md" />
              </div>
            ) : tickets.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500">
                No support tickets yet. Click &quot;New Support Ticket&quot; if you need assistance.
              </div>
            ) : (
              tickets.map((t) => (
                <button
                  key={t.id}
                  onClick={() => setSelected(t)}
                  className={`w-full text-left p-4 transition-colors cursor-pointer ${
                    selected?.id === t.id ? 'bg-blue-50/70' : 'hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="font-mono text-[11px] font-semibold text-blue-700">
                      {t.ticketNumber || t.id.slice(0, 8)}
                    </span>
                    {statusBadge(t.status)}
                  </div>
                  <p className="text-xs font-semibold text-slate-900 line-clamp-1">{t.subject}</p>
                  <div className="flex items-center justify-between mt-1.5 text-[11px] text-slate-400">
                    <span>{t.category.replace(/_/g, ' ')}</span>
                    <span>{new Date(t.updatedAt).toLocaleDateString('en-IN')}</span>
                  </div>
                </button>
              ))
            )}
          </CardContent>
        </Card>

        {/* Ticket Thread View */}
        <Card className="lg:col-span-2 flex flex-col min-h-[560px]">
          {!selected ? (
            <div className="flex-1 flex items-center justify-center p-8">
              <EmptyState
                icon={<MessageSquare className="w-8 h-8" />}
                title="Select a ticket to view details"
                description="Choose a ticket from your history on the left or create a new support ticket."
              />
            </div>
          ) : (
            <>
              <CardHeader className="border-b border-slate-100 bg-slate-50/60 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold text-blue-700">
                      {selected.ticketNumber || selected.id}
                    </span>
                    <Badge variant="neutral">{selected.category.replace(/_/g, ' ')}</Badge>
                    {selected.course && <Badge variant="primary">{selected.course.title}</Badge>}
                  </div>
                  {statusBadge(selected.status)}
                </div>
                <CardTitle className="text-base">{selected.subject}</CardTitle>
                <div className="flex items-center gap-4 text-[11px] text-slate-500">
                  <span className="flex items-center gap-1">
                    <Clock className="w-3 h-3" />
                    Opened {new Date(selected.createdAt).toLocaleString('en-IN')}
                  </span>
                  <span className="flex items-center gap-1">
                    <Mail className="w-3 h-3" />
                    Updates sent in-app &amp; by email
                  </span>
                </div>
              </CardHeader>

              <div className="flex-1 p-5 space-y-4 overflow-y-auto max-h-[380px]">
                {/* Initial description */}
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                  <div className="flex items-center justify-between text-[11px] text-slate-500">
                    <span className="font-semibold text-slate-800">You (Initial Request)</span>
                    <span>{new Date(selected.createdAt).toLocaleString('en-IN')}</span>
                  </div>
                  <p className="text-xs text-slate-700 whitespace-pre-wrap leading-relaxed">
                    {selected.description}
                  </p>
                  {selected.hasAttachment && selected.attachmentDownloadUrl && (
                    <button
                      type="button"
                      onClick={() =>
                        supportNotificationService.downloadAttachment(
                          selected.attachmentDownloadUrl!,
                          selected.attachmentName || 'attachment'
                        )
                      }
                      className="inline-flex items-center gap-1.5 text-xs text-blue-600 hover:underline cursor-pointer pt-1"
                    >
                      <Download className="w-3.5 h-3.5" />
                      {selected.attachmentName} ({selected.attachmentSize})
                    </button>
                  )}
                </div>

                {/* Threaded replies */}
                {selected.messages.map((m) => (
                  <div
                    key={m.id}
                    className={`p-4 rounded-xl border space-y-2 ${
                      m.senderRole === 'ADMIN'
                        ? 'bg-blue-50/60 border-blue-200'
                        : 'bg-white border-slate-200'
                    }`}
                  >
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-semibold text-slate-900">
                        {m.senderRole === 'ADMIN' ? `${m.senderName} (Administrator)` : 'You'}
                      </span>
                      <span className="text-slate-400">
                        {new Date(m.createdAt).toLocaleString('en-IN')}
                      </span>
                    </div>
                    <p className="text-xs text-slate-700 whitespace-pre-wrap leading-relaxed">
                      {m.message}
                    </p>
                    {m.hasAttachment && m.attachmentDownloadUrl && (
                      <button
                        type="button"
                        onClick={() =>
                          supportNotificationService.downloadAttachment(
                            m.attachmentDownloadUrl!,
                            m.attachmentName || 'attachment'
                          )
                        }
                        className="inline-flex items-center gap-1.5 text-xs text-blue-600 hover:underline cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        {m.attachmentName} ({m.attachmentSize})
                      </button>
                    )}
                  </div>
                ))}
              </div>

              {/* Reply box */}
              <div className="p-4 border-t border-slate-100 bg-slate-50/50">
                {selected.status === 'CLOSED' ? (
                  <div className="text-xs text-slate-500 flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-slate-400" />
                    This ticket is closed. Open a new ticket if you need further assistance.
                  </div>
                ) : (
                  <form onSubmit={handleReply} className="space-y-2">
                    <textarea
                      rows={3}
                      required
                      className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-500"
                      placeholder="Write a reply to the administrator..."
                      value={replyText}
                      onChange={(e) => setReplyText(e.target.value)}
                    />
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <button
                          type="button"
                          onClick={() => replyFileRef.current?.click()}
                          className="inline-flex items-center gap-1.5 text-xs text-slate-600 hover:text-blue-600 cursor-pointer"
                        >
                          <Paperclip className="w-3.5 h-3.5" />
                          {replyFile ? replyFile.name : 'Attach file (optional)'}
                        </button>
                        <input
                          ref={replyFileRef}
                          type="file"
                          className="hidden"
                          onChange={(e) => setReplyFile(e.target.files?.[0] || null)}
                        />
                      </div>
                      <Button type="submit" variant="primary" size="sm" isLoading={replying}>
                        <Send className="w-3.5 h-3.5 mr-1.5" />
                        Send Reply
                      </Button>
                    </div>
                  </form>
                )}
              </div>
            </>
          )}
        </Card>
      </div>

      {/* Create Ticket Modal */}
      <Modal isOpen={createOpen} onClose={() => setCreateOpen(false)} title="Create Support Ticket" size="lg">
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Category</label>
            <select
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
              value={category}
              onChange={(e) => setCategory(e.target.value as SupportTicketCategory)}
            >
              {CATEGORIES.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>

          <Input
            label="Subject"
            required
            placeholder="Brief summary of your issue"
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
          />

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Issue Description</label>
            <textarea
              required
              rows={5}
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:border-blue-500"
              placeholder="Include steps to reproduce, payment reference ID, or any relevant details..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Attachment (Optional)</label>
            <div
              onClick={() => fileRef.current?.click()}
              className="border-2 border-dashed border-slate-300 rounded-lg p-4 text-center cursor-pointer hover:border-blue-400"
            >
              <Paperclip className="w-4 h-4 mx-auto text-slate-400 mb-1" />
              <p className="text-xs text-slate-600">
                {attachment
                  ? `${attachment.name} (${Math.max(1, Math.round(attachment.size / 1024))} KB)`
                  : 'Click to attach PDF, PNG, JPG, TXT, ZIP, or DOCX (max 8 MB)'}
              </p>
            </div>
            <input
              ref={fileRef}
              type="file"
              className="hidden"
              onChange={(e) => setAttachment(e.target.files?.[0] || null)}
            />
          </div>

          {formError && <p className="text-xs text-red-600">{formError}</p>}

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" size="sm" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="sm" isLoading={submitting}>
              Submit Ticket
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
