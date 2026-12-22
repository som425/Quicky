import { useEffect, useState, useRef } from 'react';
import {
  LifeBuoy,
  Search,
  Send,
  Paperclip,
  Download,
  RefreshCw,
  CheckCircle2,
  XCircle,
} from 'lucide-react';
import {
  Card,
  CardHeader,
  CardTitle,
  CardContent,
  Badge,
  Button,
  LoadingSpinner,
  EmptyState,
} from '../../components/ui';
import {
  supportNotificationService,
  SupportTicketItem,
  SupportTicketStatus,
  TicketPriority,
} from '../../services/supportNotification.service';
import { fileToBase64 } from '../../services/certificate.service';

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

function priorityBadge(p?: TicketPriority) {
  switch (p) {
    case 'URGENT':
      return <Badge variant="danger">Urgent</Badge>;
    case 'HIGH':
      return <Badge variant="warning">High</Badge>;
    case 'MEDIUM':
      return <Badge variant="primary">Medium</Badge>;
    case 'LOW':
    default:
      return <Badge variant="neutral">Low</Badge>;
  }
}

export default function AdminSupportManagement() {
  const [tickets, setTickets] = useState<SupportTicketItem[]>([]);
  const [selected, setSelected] = useState<SupportTicketItem | null>(null);
  const [loading, setLoading] = useState(true);

  // Filters
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('');

  // Reply form
  const [replyText, setReplyText] = useState('');
  const [replyStatus, setReplyStatus] = useState<SupportTicketStatus>('WAITING_FOR_STUDENT');
  const [replyFile, setReplyFile] = useState<File | null>(null);
  const [sending, setSending] = useState(false);
  const replyFileRef = useRef<HTMLInputElement>(null);

  const loadTickets = async (keepSelectedId?: string) => {
    setLoading(true);
    try {
      const list = await supportNotificationService.adminListTickets({
        search: search || undefined,
        status: statusFilter || undefined,
        category: categoryFilter || undefined,
        priority: priorityFilter || undefined,
      });
      setTickets(list);
      const targetId = keepSelectedId || selected?.id;
      if (targetId) {
        setSelected(list.find((t) => t.id === targetId) || null);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTickets();
  }, [statusFilter, categoryFilter, priorityFilter]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    loadTickets();
  };

  const handleUpdateMeta = async (patch: {
    status?: SupportTicketStatus;
    priority?: TicketPriority;
  }) => {
    if (!selected) return;
    await supportNotificationService.adminUpdateTicket(selected.id, patch);
    await loadTickets(selected.id);
  };

  const handleReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected || !replyText.trim()) return;
    setSending(true);
    try {
      let attachmentBase64: string | undefined;
      let attachmentName: string | undefined;
      if (replyFile) {
        attachmentBase64 = await fileToBase64(replyFile);
        attachmentName = replyFile.name;
      }
      await supportNotificationService.adminReplyTicket(selected.id, {
        message: replyText.trim(),
        nextStatus: replyStatus,
        attachmentName,
        attachmentBase64,
      });
      setReplyText('');
      setReplyFile(null);
      await loadTickets(selected.id);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <LifeBuoy className="w-6 h-6 text-blue-600" />
            Support Ticket Queue
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Review student support tickets, assign internal priorities, reply with attachments, and resolve or close tickets.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={() => loadTickets()}>
          <RefreshCw className="w-3.5 h-3.5 mr-1.5" />
          Refresh
        </Button>
      </div>

      {/* Filter Bar */}
      <Card>
        <CardContent className="p-4">
          <form onSubmit={handleSearch} className="flex flex-wrap gap-3">
            <div className="relative flex-1 min-w-48">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:border-blue-500"
                placeholder="Search ticket #, subject, student name or email..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>

            <select
              className="text-xs border border-slate-300 rounded-lg px-2.5 py-2 bg-white"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="">All Statuses</option>
              <option value="OPEN">Open</option>
              <option value="IN_PROGRESS">In Progress</option>
              <option value="WAITING_FOR_STUDENT">Waiting for Student</option>
              <option value="RESOLVED">Resolved</option>
              <option value="CLOSED">Closed</option>
            </select>

            <select
              className="text-xs border border-slate-300 rounded-lg px-2.5 py-2 bg-white"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
            >
              <option value="">All Categories</option>
              <option value="GENERAL">General</option>
              <option value="REGISTRATION">Registration</option>
              <option value="ENROLLMENT">Enrollment</option>
              <option value="PAYMENT_BILLING">Payment &amp; Billing</option>
              <option value="CLASSROOM_CONTENT">Classroom</option>
              <option value="LIVE_CLASS">Live Class</option>
              <option value="ASSIGNMENT">Assignment</option>
              <option value="CERTIFICATE">Certificate</option>
              <option value="TECHNICAL">Technical</option>
            </select>

            <select
              className="text-xs border border-slate-300 rounded-lg px-2.5 py-2 bg-white"
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value)}
            >
              <option value="">All Priorities</option>
              <option value="URGENT">Urgent</option>
              <option value="HIGH">High</option>
              <option value="MEDIUM">Medium</option>
              <option value="LOW">Low</option>
            </select>

            <Button type="submit" variant="primary" size="sm">
              Search
            </Button>
          </form>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Ticket List */}
        <Card className="lg:col-span-1 overflow-hidden">
          <CardHeader className="bg-slate-50 border-b border-slate-100 py-3">
            <CardTitle className="text-xs uppercase tracking-wider text-slate-600">
              Tickets ({tickets.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0 max-h-[600px] overflow-y-auto divide-y divide-slate-100">
            {loading ? (
              <div className="py-12 flex justify-center">
                <LoadingSpinner size="md" />
              </div>
            ) : tickets.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500">No tickets match your filters.</div>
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
                    <div className="flex items-center gap-1">
                      {priorityBadge(t.priority)}
                      {statusBadge(t.status)}
                    </div>
                  </div>
                  <p className="text-xs font-semibold text-slate-900 line-clamp-1">{t.subject}</p>
                  <p className="text-[11px] text-slate-500 mt-1">
                    {t.user?.name || t.guestName || 'Guest'} ({t.user?.email || t.guestEmail})
                  </p>
                </button>
              ))
            )}
          </CardContent>
        </Card>

        {/* Ticket Detail & Controls */}
        <Card className="lg:col-span-2 flex flex-col min-h-[600px]">
          {!selected ? (
            <div className="flex-1 flex items-center justify-center p-8">
              <EmptyState
                icon={<LifeBuoy className="w-8 h-8" />}
                title="Select a ticket"
                description="Open a student ticket from the left panel to review, prioritize, reply, or resolve."
              />
            </div>
          ) : (
            <>
              <CardHeader className="border-b border-slate-100 bg-slate-50/60 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold text-blue-700">
                      {selected.ticketNumber || selected.id}
                    </span>
                    <Badge variant="neutral">{selected.category.replace(/_/g, ' ')}</Badge>
                    {selected.course && <Badge variant="primary">{selected.course.title}</Badge>}
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleUpdateMeta({ status: 'RESOLVED' })}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5 mr-1 text-emerald-600" />
                      Resolve
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleUpdateMeta({ status: 'CLOSED' })}
                    >
                      <XCircle className="w-3.5 h-3.5 mr-1 text-slate-500" />
                      Close
                    </Button>
                  </div>
                </div>

                <div>
                  <CardTitle className="text-base">{selected.subject}</CardTitle>
                  <p className="text-xs text-slate-500 mt-0.5">
                    From: {selected.user?.name || selected.guestName || 'Guest'} (
                    {selected.user?.email || selected.guestEmail})
                  </p>
                </div>

                {/* Admin Status + Internal Priority controls */}
                <div className="flex flex-wrap items-center gap-4 pt-1 text-xs">
                  <div className="flex items-center gap-1.5">
                    <span className="text-slate-500 font-medium">Status:</span>
                    <select
                      className="border border-slate-300 rounded px-2 py-1 bg-white text-xs"
                      value={selected.status}
                      onChange={(e) => handleUpdateMeta({ status: e.target.value as SupportTicketStatus })}
                    >
                      <option value="OPEN">Open</option>
                      <option value="IN_PROGRESS">In Progress</option>
                      <option value="WAITING_FOR_STUDENT">Waiting for Student</option>
                      <option value="RESOLVED">Resolved</option>
                      <option value="CLOSED">Closed</option>
                    </select>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <span className="text-slate-500 font-medium">Internal Priority:</span>
                    <select
                      className="border border-slate-300 rounded px-2 py-1 bg-white text-xs"
                      value={selected.priority || 'MEDIUM'}
                      onChange={(e) => handleUpdateMeta({ priority: e.target.value as TicketPriority })}
                    >
                      <option value="LOW">Low</option>
                      <option value="MEDIUM">Medium</option>
                      <option value="HIGH">High</option>
                      <option value="URGENT">Urgent</option>
                    </select>
                  </div>
                </div>
              </CardHeader>

              <div className="flex-1 p-5 space-y-4 overflow-y-auto max-h-[370px]">
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                  <div className="flex justify-between text-[11px] text-slate-500">
                    <span className="font-semibold text-slate-800">
                      {selected.user?.name || selected.guestName || 'Student'}
                    </span>
                    <span>{new Date(selected.createdAt).toLocaleString('en-IN')}</span>
                  </div>
                  <p className="text-xs text-slate-700 whitespace-pre-wrap">{selected.description}</p>
                  {selected.hasAttachment && selected.attachmentDownloadUrl && (
                    <button
                      type="button"
                      onClick={() =>
                        supportNotificationService.downloadAttachment(
                          selected.attachmentDownloadUrl!,
                          selected.attachmentName || 'attachment'
                        )
                      }
                      className="inline-flex items-center gap-1.5 text-xs text-blue-600 hover:underline cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      {selected.attachmentName} ({selected.attachmentSize})
                    </button>
                  )}
                </div>

                {selected.messages.map((m) => (
                  <div
                    key={m.id}
                    className={`p-4 rounded-xl border space-y-2 ${
                      m.senderRole === 'ADMIN'
                        ? 'bg-blue-50/60 border-blue-200'
                        : 'bg-white border-slate-200'
                    }`}
                  >
                    <div className="flex justify-between text-[11px]">
                      <span className="font-semibold text-slate-900">
                        {m.senderName} ({m.senderRole})
                      </span>
                      <span className="text-slate-400">
                        {new Date(m.createdAt).toLocaleString('en-IN')}
                      </span>
                    </div>
                    <p className="text-xs text-slate-700 whitespace-pre-wrap">{m.message}</p>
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

              <form onSubmit={handleReply} className="p-4 border-t border-slate-100 bg-slate-50/60 space-y-2">
                <textarea
                  rows={3}
                  required
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-500"
                  placeholder="Write an official response (notifies student in-app & via email)..."
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                />
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => replyFileRef.current?.click()}
                      className="inline-flex items-center gap-1 text-xs text-slate-600 hover:text-blue-600 cursor-pointer"
                    >
                      <Paperclip className="w-3.5 h-3.5" />
                      {replyFile ? replyFile.name : 'Attach file'}
                    </button>
                    <input
                      ref={replyFileRef}
                      type="file"
                      className="hidden"
                      onChange={(e) => setReplyFile(e.target.files?.[0] || null)}
                    />
                    <select
                      className="text-xs border border-slate-300 rounded px-2 py-1 bg-white"
                      value={replyStatus}
                      onChange={(e) => setReplyStatus(e.target.value as SupportTicketStatus)}
                    >
                      <option value="WAITING_FOR_STUDENT">Set: Waiting for Student</option>
                      <option value="IN_PROGRESS">Set: In Progress</option>
                      <option value="RESOLVED">Set: Resolved</option>
                      <option value="CLOSED">Set: Closed</option>
                    </select>
                  </div>
                  <Button type="submit" variant="primary" size="sm" isLoading={sending}>
                    <Send className="w-3.5 h-3.5 mr-1.5" />
                    Send Reply
                  </Button>
                </div>
              </form>
            </>
          )}
        </Card>
      </div>
    </div>
  );
}
