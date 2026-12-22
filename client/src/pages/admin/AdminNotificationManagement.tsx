import { useEffect, useState } from 'react';
import { Bell, Send, Mail, CheckCircle2, RefreshCw } from 'lucide-react';
import {
  Card,
  CardHeader,
  CardTitle,
  CardContent,
  Badge,
  Button,
  Input,
  LoadingSpinner,
  Table,
  TableHeader,
  TableRow,
  TableHead,
  TableBody,
  TableCell,
} from '../../components/ui';
import {
  supportNotificationService,
  NotificationItem,
  NotificationType,
} from '../../services/supportNotification.service';
import { courseService } from '../../services/public.service';

export default function AdminNotificationManagement() {
  const [history, setHistory] = useState<NotificationItem[]>([]);
  const [courses, setCourses] = useState<{ id: string; title: string }[]>([]);
  const [loading, setLoading] = useState(true);

  // Dispatch form
  const [target, setTarget] = useState<'COURSE' | 'ALL_STUDENTS'>('COURSE');
  const [courseId, setCourseId] = useState('');
  const [type, setType] = useState<NotificationType>('NEW_ANNOUNCEMENT');
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [eventKey, setEventKey] = useState('');
  const [sendEmail, setSendEmail] = useState(true);
  const [sending, setSending] = useState(false);
  const [resultMsg, setResultMsg] = useState<string | null>(null);

  const loadHistory = async () => {
    setLoading(true);
    try {
      const list = await supportNotificationService.adminGetNotificationHistory();
      setHistory(list);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadHistory();
    courseService
      .getCourses()
      .then((res) => {
        const list = Array.isArray(res) ? res : (res as any).data || [];
        setCourses(list.map((c: any) => ({ id: c.id, title: c.title })));
      })
      .catch(() => {});
  }, []);

  const handleDispatch = async (e: React.FormEvent) => {
    e.preventDefault();
    setSending(true);
    setResultMsg(null);
    try {
      const res = await supportNotificationService.adminDispatchNotification({
        target,
        courseId: target === 'COURSE' ? courseId : undefined,
        type,
        title: title.trim(),
        message: message.trim(),
        sendEmail,
        eventKey: eventKey.trim() || undefined,
      });
      setResultMsg(`Dispatched ${res.createdCount} new notification(s) across ${res.totalRecipients} recipient(s).`);
      setTitle('');
      setMessage('');
      setEventKey('');
      await loadHistory();
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <Bell className="w-6 h-6 text-blue-600" />
            Notifications Dispatch &amp; Log
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Send deduplicated in-app and email notifications to internship cohorts or all students.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={loadHistory}>
          <RefreshCw className="w-3.5 h-3.5 mr-1.5" />
          Refresh
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-sm">Dispatch Notification</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleDispatch} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Audience</label>
                <select
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                  value={target}
                  onChange={(e) => setTarget(e.target.value as any)}
                >
                  <option value="COURSE">Specific Internship Cohort</option>
                  <option value="ALL_STUDENTS">All Registered Students</option>
                </select>
              </div>

              {target === 'COURSE' && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Internship</label>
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

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Notification Type</label>
                <select
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                  value={type}
                  onChange={(e) => setType(e.target.value as NotificationType)}
                >
                  <option value="NEW_ANNOUNCEMENT">Announcement</option>
                  <option value="NEW_LECTURE">New Lecture</option>
                  <option value="UPCOMING_LIVE_CLASS">Upcoming Live Class</option>
                  <option value="ASSIGNMENT_DEADLINE">Assignment Deadline</option>
                  <option value="CERTIFICATE_PUBLICATION">Certificate Publication</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="Title"
                required
                placeholder="e.g. Assignment 2 Deadline Reminder"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
              <Input
                label="Idempotency Event Key (Optional)"
                placeholder="e.g. asg2-reminder-nov26 (prevents duplicates)"
                value={eventKey}
                onChange={(e) => setEventKey(e.target.value)}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Message</label>
              <textarea
                required
                rows={3}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:border-blue-500"
                placeholder="Write the notification message..."
                value={message}
                onChange={(e) => setMessage(e.target.value)}
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={sendEmail}
                  onChange={(e) => setSendEmail(e.target.checked)}
                />
                Also send email notification
              </label>

              <Button type="submit" variant="primary" size="sm" isLoading={sending}>
                <Send className="w-3.5 h-3.5 mr-1.5" />
                Dispatch Notification
              </Button>
            </div>

            {resultMsg && (
              <div className="flex items-center gap-2 text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2">
                <CheckCircle2 className="w-4 h-4" />
                {resultMsg}
              </div>
            )}
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-sm">Recent Notification Audit Log</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {loading ? (
            <div className="py-12 flex justify-center">
              <LoadingSpinner size="lg" />
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Recipient</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Title &amp; Message</TableHead>
                  <TableHead>Delivery</TableHead>
                  <TableHead>Time</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {history.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell>
                      <p className="text-xs font-medium text-slate-900">{item.user?.name || '—'}</p>
                      <p className="text-[11px] text-slate-500">{item.user?.email}</p>
                    </TableCell>
                    <TableCell>
                      <Badge variant="neutral">{item.type.replace(/_/g, ' ')}</Badge>
                    </TableCell>
                    <TableCell>
                      <p className="text-xs font-semibold text-slate-900">{item.title}</p>
                      <p className="text-xs text-slate-500 line-clamp-1">{item.message}</p>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1.5">
                        <Badge variant={item.isRead ? 'success' : 'warning'}>
                          {item.isRead ? 'Read' : 'Unread'}
                        </Badge>
                        {item.emailSent && (
                          <span className="inline-flex items-center gap-0.5 text-[10px] text-emerald-700">
                            <Mail className="w-3 h-3" />
                          </span>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      <span className="text-xs text-slate-400">
                        {new Date(item.createdAt).toLocaleString('en-IN')}
                      </span>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
