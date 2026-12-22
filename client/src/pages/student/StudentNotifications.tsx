import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bell,
  Check,
  CheckCheck,
  Mail,
  ExternalLink,
  Award,
  CreditCard,
  Megaphone,
  Video,
  Calendar,
  FileText,
  LifeBuoy,
  UserPlus,
  GraduationCap,
} from 'lucide-react';
import { Card, Badge, Button, LoadingSpinner, EmptyState } from '../../components/ui';
import {
  supportNotificationService,
  NotificationItem,
  NotificationType,
} from '../../services/supportNotification.service';

const TYPE_OPTIONS: { value: '' | NotificationType; label: string }[] = [
  { value: '', label: 'All Types' },
  { value: 'REGISTRATION', label: 'Registration' },
  { value: 'ENROLLMENT', label: 'Enrollment' },
  { value: 'PAYMENT', label: 'Payment' },
  { value: 'NEW_ANNOUNCEMENT', label: 'Announcement' },
  { value: 'NEW_LECTURE', label: 'New Lecture' },
  { value: 'UPCOMING_LIVE_CLASS', label: 'Live Class' },
  { value: 'ASSIGNMENT_DEADLINE', label: 'Assignment Deadline' },
  { value: 'SUBMISSION_CONFIRMATION', label: 'Submission Confirmation' },
  { value: 'EVALUATION', label: 'Evaluation' },
  { value: 'CERTIFICATE_PUBLICATION', label: 'Certificate Publication' },
  { value: 'TICKET_RESPONSE', label: 'Ticket Response' },
];

function typeIcon(type: NotificationType) {
  switch (type) {
    case 'REGISTRATION':
      return <UserPlus className="w-4 h-4 text-blue-600" />;
    case 'ENROLLMENT':
      return <GraduationCap className="w-4 h-4 text-emerald-600" />;
    case 'PAYMENT':
      return <CreditCard className="w-4 h-4 text-emerald-600" />;
    case 'NEW_ANNOUNCEMENT':
      return <Megaphone className="w-4 h-4 text-amber-600" />;
    case 'NEW_LECTURE':
      return <Video className="w-4 h-4 text-purple-600" />;
    case 'UPCOMING_LIVE_CLASS':
      return <Calendar className="w-4 h-4 text-blue-600" />;
    case 'ASSIGNMENT_DEADLINE':
    case 'SUBMISSION_CONFIRMATION':
    case 'EVALUATION':
      return <FileText className="w-4 h-4 text-indigo-600" />;
    case 'CERTIFICATE_PUBLICATION':
      return <Award className="w-4 h-4 text-amber-500" />;
    case 'TICKET_RESPONSE':
      return <LifeBuoy className="w-4 h-4 text-blue-600" />;
  }
}

export default function StudentNotifications() {
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [typeFilter, setTypeFilter] = useState<'' | NotificationType>('');
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [loading, setLoading] = useState(true);

  const fetchNotifs = async () => {
    setLoading(true);
    try {
      const res = await supportNotificationService.getMyNotifications({
        type: typeFilter || undefined,
        unreadOnly,
      });
      setNotifications(res.notifications);
      setUnreadCount(res.unreadCount);
    } catch {
      setNotifications([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchNotifs();
  }, [typeFilter, unreadOnly]);

  const handleMarkRead = async (id: string) => {
    await supportNotificationService.markNotificationRead(id);
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
    setUnreadCount((c) => Math.max(0, c - 1));
  };

  const handleMarkAllRead = async () => {
    await supportNotificationService.markAllNotificationsRead();
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    setUnreadCount(0);
  };

  return (
    <div className="space-y-6 py-2 max-w-4xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 flex items-center gap-2">
            <Bell className="w-6 h-6 text-blue-600" />
            Notifications &amp; Alerts
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            In-app and email notifications for registration, enrollment, payments, classroom updates, certificates, and support replies.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Badge variant={unreadCount > 0 ? 'warning' : 'neutral'} size="sm">
            {unreadCount} Unread
          </Badge>
          {unreadCount > 0 && (
            <Button variant="outline" size="sm" onClick={handleMarkAllRead}>
              <CheckCheck className="w-3.5 h-3.5 mr-1.5" />
              Mark All Read
            </Button>
          )}
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <select
          className="text-xs border border-slate-300 rounded-lg px-3 py-1.5 bg-white"
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value as any)}
        >
          {TYPE_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>

        <label className="flex items-center gap-1.5 text-xs text-slate-700 cursor-pointer">
          <input
            type="checkbox"
            checked={unreadOnly}
            onChange={(e) => setUnreadOnly(e.target.checked)}
          />
          Unread only
        </label>
      </div>

      {loading ? (
        <div className="py-20 flex justify-center">
          <LoadingSpinner size="lg" label="Loading notifications..." />
        </div>
      ) : notifications.length === 0 ? (
        <EmptyState
          icon={<Bell className="w-8 h-8" />}
          title="No notifications"
          description="You are up to date! Platform and classroom updates will appear here."
        />
      ) : (
        <Card className="divide-y divide-slate-100">
          {notifications.map((n) => (
            <div
              key={n.id}
              className={`p-4 flex items-start justify-between gap-4 transition-colors ${
                !n.isRead ? 'bg-blue-50/40' : 'bg-white'
              }`}
            >
              <div className="flex items-start gap-3">
                <div className="w-8 h-8 rounded-lg bg-slate-100 flex items-center justify-center shrink-0 mt-0.5">
                  {typeIcon(n.type)}
                </div>
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className={`text-xs ${!n.isRead ? 'font-bold text-slate-900' : 'font-medium text-slate-800'}`}>
                      {n.title}
                    </p>
                    <Badge variant="neutral">{n.type.replace(/_/g, ' ')}</Badge>
                    {n.emailSent && (
                      <span className="inline-flex items-center gap-1 text-[10px] text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded">
                        <Mail className="w-2.5 h-2.5" />
                        Emailed
                      </span>
                    )}
                    {!n.isRead && <span className="w-2 h-2 rounded-full bg-blue-600 inline-block" />}
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">{n.message}</p>
                  <div className="flex items-center gap-3 pt-0.5">
                    <span className="text-[10px] text-slate-400">
                      {new Date(n.createdAt).toLocaleString('en-IN', {
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                    {n.link && (
                      <Link
                        to={n.link}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-600 hover:underline"
                      >
                        View
                        <ExternalLink className="w-3 h-3" />
                      </Link>
                    )}
                  </div>
                </div>
              </div>

              {!n.isRead && (
                <Button variant="ghost" size="sm" onClick={() => handleMarkRead(n.id)}>
                  <Check className="w-3.5 h-3.5 mr-1" />
                  Mark Read
                </Button>
              )}
            </div>
          ))}
        </Card>
      )}
    </div>
  );
}
