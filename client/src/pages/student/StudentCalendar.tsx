import { useEffect, useMemo, useState } from 'react';
import {
  Calendar as CalendarIcon,
  Clock,
  Video,
  ChevronLeft,
  ChevronRight,
  Filter,
  BookOpen,
  FileCode,
  Briefcase,
  Megaphone,
  RefreshCw,
} from 'lucide-react';
import {
  Card,
  CardHeader,
  CardTitle,
  CardContent,
  Badge,
  Button,
  Select,
  LoadingSpinner,
  EmptyState,
  ErrorMessage,
} from '../../components/ui';
import {
  studentService,
  StudentCalendarEvent,
} from '../../services/student.service';

type ViewMode = 'month' | 'week' | 'day';
type TimeBucket = 'upcoming' | 'past';

function startOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

function isSameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

function formatTimeIST(iso: string): string {
  return new Date(iso).toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Asia/Kolkata',
  });
}

function formatDateLabel(iso: string): string {
  return new Date(iso).toLocaleDateString('en-IN', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'Asia/Kolkata',
  });
}

function isValidMeetingLink(url: string | null): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export default function StudentCalendar() {
  const [events, setEvents] = useState<StudentCalendarEvent[]>([]);
  const [enrolledCourses, setEnrolledCourses] = useState<{ id: string; title: string; category: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [viewMode, setViewMode] = useState<ViewMode>('month');
  const [timeBucket, setTimeBucket] = useState<TimeBucket>('upcoming');
  const [anchorDate, setAnchorDate] = useState<Date>(() => startOfDay(new Date()));
  const [selectedDate, setSelectedDate] = useState<Date>(() => startOfDay(new Date()));
  const [selectedEvent, setSelectedEvent] = useState<StudentCalendarEvent | null>(null);

  const [courseFilter, setCourseFilter] = useState<string>('ALL');
  const [typeFilter, setTypeFilter] = useState<string>('ALL');

  const fetchCalendar = () => {
    setLoading(true);
    setError(null);
    studentService
      .getCalendar()
      .then((res) => {
        setEvents(res.events || []);
        setEnrolledCourses(res.enrolledCourses || []);
      })
      .catch((err) => {
        setError(err.response?.data?.message || 'Failed to load your personalized calendar.');
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchCalendar();
  }, []);

  const filteredEvents = useMemo(() => {
    return events.filter((ev) => {
      if (courseFilter !== 'ALL' && ev.courseId !== courseFilter) return false;
      if (typeFilter !== 'ALL' && ev.type !== typeFilter) return false;
      return true;
    });
  }, [events, courseFilter, typeFilter]);

  const nowMs = Date.now();

  const todaysEvents = useMemo(() => {
    const today = new Date();
    return filteredEvents.filter((ev) => isSameDay(new Date(ev.scheduledAt), today));
  }, [filteredEvents]);

  const bucketedEvents = useMemo(() => {
    return filteredEvents.filter((ev) => {
      const endMs = new Date(ev.endAt || ev.scheduledAt).getTime();
      if (timeBucket === 'upcoming') {
        return endMs >= nowMs && ev.status !== 'CANCELLED' && ev.status !== 'COMPLETED';
      }
      return endMs < nowMs || ev.status === 'CANCELLED' || ev.status === 'COMPLETED';
    });
  }, [filteredEvents, timeBucket, nowMs]);

  const selectedDayEvents = useMemo(() => {
    return filteredEvents.filter((ev) => isSameDay(new Date(ev.scheduledAt), selectedDate));
  }, [filteredEvents, selectedDate]);

  // Month grid days (Sunday-Saturday, 35 or 42 cells)
  const monthDays = useMemo(() => {
    const first = new Date(anchorDate.getFullYear(), anchorDate.getMonth(), 1);
    const startOffset = first.getDay();
    const gridStart = new Date(first);
    gridStart.setDate(first.getDate() - startOffset);

    const cells: Date[] = [];
    for (let i = 0; i < 42; i++) {
      const d = new Date(gridStart);
      d.setDate(gridStart.getDate() + i);
      cells.push(d);
    }
    return cells;
  }, [anchorDate]);

  // Week grid days (Sunday-Saturday around anchorDate)
  const weekDays = useMemo(() => {
    const start = new Date(anchorDate);
    start.setDate(anchorDate.getDate() - anchorDate.getDay());
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      return d;
    });
  }, [anchorDate]);

  const navigatePeriod = (dir: -1 | 1) => {
    const next = new Date(anchorDate);
    if (viewMode === 'month') {
      next.setMonth(next.getMonth() + dir);
    } else if (viewMode === 'week') {
      next.setDate(next.getDate() + dir * 7);
    } else {
      next.setDate(next.getDate() + dir);
      setSelectedDate(next);
    }
    setAnchorDate(next);
  };

  const jumpToToday = () => {
    const today = startOfDay(new Date());
    setAnchorDate(today);
    setSelectedDate(today);
  };

  const periodLabel = useMemo(() => {
    if (viewMode === 'month') {
      return anchorDate.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
    }
    if (viewMode === 'week') {
      const first = weekDays[0];
      const last = weekDays[6];
      return `${first.toLocaleDateString('en-IN', { month: 'short', day: 'numeric' })} – ${last.toLocaleDateString('en-IN', { month: 'short', day: 'numeric', year: 'numeric' })}`;
    }
    return anchorDate.toLocaleDateString('en-IN', {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
      year: 'numeric',
    });
  }, [viewMode, anchorDate, weekDays]);

  const getTypeBadge = (ev: StudentCalendarEvent) => {
    if (ev.status === 'CANCELLED') {
      return <Badge variant="danger" size="sm">Cancelled</Badge>;
    }
    switch (ev.type) {
      case 'LIVE_CLASS':
        return <Badge variant="primary" size="sm">Live Class</Badge>;
      case 'ASSIGNMENT_DEADLINE':
        return <Badge variant="warning" size="sm">Assignment Due</Badge>;
      case 'PROJECT_DEADLINE':
        return <Badge variant="success" size="sm">Project Deadline</Badge>;
      case 'ANNOUNCEMENT_EVENT':
        return <Badge variant="neutral" size="sm">Scheduled Notice</Badge>;
    }
  };

  const getTypeIcon = (type: StudentCalendarEvent['type']) => {
    switch (type) {
      case 'LIVE_CLASS':
        return <Video className="w-3.5 h-3.5 text-blue-600 shrink-0" />;
      case 'ASSIGNMENT_DEADLINE':
        return <FileCode className="w-3.5 h-3.5 text-amber-600 shrink-0" />;
      case 'PROJECT_DEADLINE':
        return <Briefcase className="w-3.5 h-3.5 text-emerald-600 shrink-0" />;
      case 'ANNOUNCEMENT_EVENT':
        return <Megaphone className="w-3.5 h-3.5 text-purple-600 shrink-0" />;
    }
  };

  const renderEventCard = (ev: StudentCalendarEvent) => {
    const endMs = new Date(ev.endAt || ev.scheduledAt).getTime();
    const canJoin =
      ev.type === 'LIVE_CLASS' &&
      ev.status !== 'CANCELLED' &&
      ev.status !== 'COMPLETED' &&
      endMs >= Date.now() &&
      isValidMeetingLink(ev.meetingUrl);

    return (
      <div
        key={ev.id}
        onClick={() => setSelectedEvent(ev)}
        className={`p-4 rounded-xl border text-xs space-y-2 transition-colors cursor-pointer ${
          selectedEvent?.id === ev.id
            ? 'bg-blue-50/60 border-blue-300'
            : 'bg-slate-50 border-slate-200 hover:border-slate-300'
        }`}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="space-y-0.5">
            <div className="flex items-center gap-1.5">
              {getTypeIcon(ev.type)}
              <span className="font-bold text-slate-900 text-sm">{ev.title}</span>
            </div>
            <p className="text-slate-500 flex items-center gap-1.5">
              <BookOpen className="w-3 h-3 text-slate-400" />
              <span>{ev.courseTitle}</span>
              {ev.batchName && <span className="text-slate-400">• {ev.batchName}</span>}
            </p>
          </div>
          {getTypeBadge(ev)}
        </div>

        {ev.description && (
          <p className="text-slate-600 leading-relaxed line-clamp-2">{ev.description}</p>
        )}

        <div className="flex flex-wrap items-center gap-4 text-slate-600 pt-1.5 border-t border-slate-200/70">
          <span className="flex items-center gap-1 font-semibold text-slate-800">
            <CalendarIcon className="w-3.5 h-3.5 text-slate-400" /> {formatDateLabel(ev.scheduledAt)}
          </span>
          <span className="flex items-center gap-1 text-slate-500">
            <Clock className="w-3.5 h-3.5 text-slate-400" />
            {formatTimeIST(ev.scheduledAt)} IST
            {ev.durationMin > 0 ? ` (${ev.durationMin} mins)` : ''}
          </span>
          {ev.submissionStatus && (
            <Badge variant={ev.submissionStatus === 'ACCEPTED' ? 'success' : 'neutral'} size="sm">
              {ev.submissionStatus.replace(/_/g, ' ')}
            </Badge>
          )}
        </div>

        {ev.type === 'LIVE_CLASS' && (
          <div className="pt-1 flex items-center justify-between gap-2">
            {ev.zoomPassword && (
              <span className="text-[11px] text-slate-500 font-mono">
                Passcode: {ev.zoomPassword}
              </span>
            )}
            {canJoin ? (
              <a
                href={ev.meetingUrl!}
                target="_blank"
                rel="noreferrer"
                onClick={(e) => e.stopPropagation()}
                className="ml-auto"
              >
                <Button variant="primary" size="sm">
                  <Video className="w-3.5 h-3.5 mr-1" /> Join Meeting
                </Button>
              </a>
            ) : (
              <Button variant="outline" size="sm" disabled className="ml-auto opacity-50 cursor-not-allowed">
                <Video className="w-3.5 h-3.5 mr-1" />
                {ev.status === 'CANCELLED' ? 'Cancelled' : 'Meeting Unavailable'}
              </Button>
            )}
          </div>
        )}
      </div>
    );
  };

  if (loading) {
    return (
      <div className="py-24 flex justify-center">
        <LoadingSpinner size="lg" label="Synchronizing your personalized schedule..." />
      </div>
    );
  }

  return (
    <div className="space-y-6 py-2">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Class Schedule & Calendar</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Automatically synchronized with your enrolled internships, live Zoom classes, deadlines, and scheduled announcements.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-lg bg-slate-100 p-0.5 text-xs">
            {(['month', 'week', 'day'] as ViewMode[]).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setViewMode(mode)}
                className={`px-2.5 py-1 rounded-md font-medium capitalize transition-colors cursor-pointer ${
                  viewMode === mode
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                {mode}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1">
            <Button variant="outline" size="sm" onClick={() => navigatePeriod(-1)}>
              <ChevronLeft className="w-3.5 h-3.5" />
            </Button>
            <Button variant="outline" size="sm" onClick={jumpToToday}>
              Today
            </Button>
            <Button variant="outline" size="sm" onClick={() => navigatePeriod(1)}>
              <ChevronRight className="w-3.5 h-3.5" />
            </Button>
          </div>

          <Button variant="ghost" size="sm" onClick={fetchCalendar} title="Refresh calendar">
            <RefreshCw className="w-3.5 h-3.5" />
          </Button>
        </div>
      </div>

      {error && <ErrorMessage message={error} onDismiss={() => setError(null)} />}

      {/* Filters Bar */}
      <div className="bg-white p-3.5 rounded-xl border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs font-semibold text-slate-700">
          <Filter className="w-3.5 h-3.5 text-blue-600" />
          <span>{periodLabel}</span>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
          <div className="w-full sm:w-56">
            <Select
              value={courseFilter}
              onChange={(e) => setCourseFilter(e.target.value)}
              options={[
                { value: 'ALL', label: 'All Enrolled Internships' },
                ...enrolledCourses.map((c) => ({ value: c.id, label: c.title })),
              ]}
            />
          </div>
          <div className="w-full sm:w-48">
            <Select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              options={[
                { value: 'ALL', label: 'All Event Types' },
                { value: 'LIVE_CLASS', label: 'Live Classes' },
                { value: 'ASSIGNMENT_DEADLINE', label: 'Assignment Deadlines' },
                { value: 'PROJECT_DEADLINE', label: 'Project Deadlines' },
                { value: 'ANNOUNCEMENT_EVENT', label: 'Scheduled Notices' },
              ]}
            />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main Calendar & Event List */}
        <div className="lg:col-span-2 space-y-6">
          {/* Month View */}
          {viewMode === 'month' && (
            <Card>
              <CardHeader>
                <div className="flex items-center gap-2">
                  <CalendarIcon className="w-4 h-4 text-blue-600" />
                  <CardTitle>{periodLabel}</CardTitle>
                </div>
                <span className="text-xs text-slate-500">Click any date to inspect events</span>
              </CardHeader>
              <CardContent className="p-4">
                <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-semibold text-slate-500 pb-2">
                  {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
                    <div key={d}>{d}</div>
                  ))}
                </div>
                <div className="grid grid-cols-7 gap-1">
                  {monthDays.map((day) => {
                    const inMonth = day.getMonth() === anchorDate.getMonth();
                    const isToday = isSameDay(day, new Date());
                    const isSelected = isSameDay(day, selectedDate);
                    const dayEvents = filteredEvents.filter((ev) =>
                      isSameDay(new Date(ev.scheduledAt), day)
                    );

                    return (
                      <button
                        key={day.toISOString()}
                        type="button"
                        onClick={() => setSelectedDate(day)}
                        className={`min-h-[68px] p-1.5 rounded-lg border text-left transition-colors cursor-pointer flex flex-col justify-between ${
                          isSelected
                            ? 'border-blue-500 bg-blue-50/70'
                            : isToday
                            ? 'border-blue-200 bg-slate-50'
                            : 'border-slate-100 hover:bg-slate-50'
                        } ${inMonth ? 'text-slate-800' : 'text-slate-300'}`}
                      >
                        <span
                          className={`text-[11px] font-semibold inline-flex items-center justify-center w-5 h-5 rounded-full ${
                            isToday ? 'bg-blue-600 text-white' : ''
                          }`}
                        >
                          {day.getDate()}
                        </span>

                        {dayEvents.length > 0 && (
                          <div className="space-y-0.5 mt-1">
                            {dayEvents.slice(0, 2).map((ev) => (
                              <div
                                key={ev.id}
                                className={`text-[10px] truncate px-1 py-0.5 rounded font-medium ${
                                  ev.status === 'CANCELLED'
                                    ? 'bg-rose-100 text-rose-700 line-through'
                                    : ev.type === 'LIVE_CLASS'
                                    ? 'bg-blue-100 text-blue-700'
                                    : ev.type === 'ASSIGNMENT_DEADLINE'
                                    ? 'bg-amber-100 text-amber-800'
                                    : ev.type === 'PROJECT_DEADLINE'
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : 'bg-purple-100 text-purple-800'
                                }`}
                              >
                                {ev.title}
                              </div>
                            ))}
                            {dayEvents.length > 2 && (
                              <div className="text-[10px] text-slate-400 px-1">
                                +{dayEvents.length - 2} more
                              </div>
                            )}
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Week View */}
          {viewMode === 'week' && (
            <Card>
              <CardHeader>
                <div className="flex items-center gap-2">
                  <CalendarIcon className="w-4 h-4 text-blue-600" />
                  <CardTitle>Weekly Schedule ({periodLabel})</CardTitle>
                </div>
              </CardHeader>
              <CardContent className="p-4 grid grid-cols-1 sm:grid-cols-7 gap-2">
                {weekDays.map((day) => {
                  const isToday = isSameDay(day, new Date());
                  const dayEvents = filteredEvents.filter((ev) =>
                    isSameDay(new Date(ev.scheduledAt), day)
                  );
                  return (
                    <div
                      key={day.toISOString()}
                      onClick={() => setSelectedDate(day)}
                      className={`p-2 rounded-lg border min-h-[120px] space-y-2 cursor-pointer ${
                        isSameDay(day, selectedDate)
                          ? 'border-blue-500 bg-blue-50/40'
                          : isToday
                          ? 'border-blue-200 bg-slate-50'
                          : 'border-slate-200'
                      }`}
                    >
                      <div className="text-[11px] font-semibold text-slate-700 border-b border-slate-100 pb-1">
                        {day.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric' })}
                      </div>
                      {dayEvents.length === 0 ? (
                        <p className="text-[10px] text-slate-400">No events</p>
                      ) : (
                        <div className="space-y-1">
                          {dayEvents.map((ev) => (
                            <div
                              key={ev.id}
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedEvent(ev);
                              }}
                              className="p-1.5 rounded bg-white border border-slate-200 text-[10px] space-y-0.5 hover:border-blue-300"
                            >
                              <div className="font-semibold text-slate-800 truncate">{ev.title}</div>
                              <div className="text-slate-500">{formatTimeIST(ev.scheduledAt)}</div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </CardContent>
            </Card>
          )}

          {/* Day View */}
          {viewMode === 'day' && (
            <Card>
              <CardHeader>
                <div className="flex items-center gap-2">
                  <CalendarIcon className="w-4 h-4 text-blue-600" />
                  <CardTitle>
                    Daily Schedule —{' '}
                    {selectedDate.toLocaleDateString('en-IN', {
                      weekday: 'long',
                      month: 'short',
                      day: 'numeric',
                    })}
                  </CardTitle>
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                {selectedDayEvents.length === 0 ? (
                  <EmptyState
                    title="No events on this day"
                    description="Select another day or check upcoming events below."
                  />
                ) : (
                  selectedDayEvents.map(renderEventCard)
                )}
              </CardContent>
            </Card>
          )}

          {/* Upcoming & Past Events List */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <CalendarIcon className="w-4 h-4 text-blue-600" />
                <CardTitle>
                  {timeBucket === 'upcoming' ? 'Upcoming Events' : 'Past & Completed Events'}
                </CardTitle>
              </div>
              <div className="flex rounded-lg bg-slate-100 p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => setTimeBucket('upcoming')}
                  className={`px-2.5 py-1 rounded-md font-medium cursor-pointer ${
                    timeBucket === 'upcoming'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-500 hover:text-slate-900'
                  }`}
                >
                  Upcoming
                </button>
                <button
                  type="button"
                  onClick={() => setTimeBucket('past')}
                  className={`px-2.5 py-1 rounded-md font-medium cursor-pointer ${
                    timeBucket === 'past'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-500 hover:text-slate-900'
                  }`}
                >
                  Past
                </button>
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              {bucketedEvents.length === 0 ? (
                <EmptyState
                  title={
                    enrolledCourses.length === 0
                      ? 'No enrolled internships yet'
                      : timeBucket === 'upcoming'
                      ? 'No upcoming events scheduled'
                      : 'No past events recorded'
                  }
                  description={
                    enrolledCourses.length === 0
                      ? 'Enroll in an internship program to see your live sessions and milestone deadlines here.'
                      : 'Events created or updated by your internship administrator appear here automatically.'
                  }
                />
              ) : (
                bucketedEvents.map(renderEventCard)
              )}
            </CardContent>
          </Card>
        </div>

        {/* Right Sidebar: Today's Schedule & Selected Day/Event Details */}
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-sm">Today&apos;s Schedule</CardTitle>
              <Badge variant="primary" size="sm">
                {todaysEvents.length} {todaysEvents.length === 1 ? 'Event' : 'Events'}
              </Badge>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {todaysEvents.length === 0 ? (
                <p className="text-xs text-slate-400 py-2">No sessions or deadlines scheduled for today.</p>
              ) : (
                todaysEvents.map((ev) => (
                  <div
                    key={ev.id}
                    onClick={() => setSelectedEvent(ev)}
                    className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 text-xs space-y-1 cursor-pointer hover:border-blue-300"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-slate-900 truncate">{ev.title}</span>
                      {getTypeBadge(ev)}
                    </div>
                    <div className="text-[11px] text-slate-500 flex items-center gap-1">
                      <Clock className="w-3 h-3" /> {formatTimeIST(ev.scheduledAt)} IST
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-sm">
                {selectedDate.toLocaleDateString('en-IN', {
                  month: 'short',
                  day: 'numeric',
                  year: 'numeric',
                })}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {selectedDayEvents.length === 0 ? (
                <p className="text-xs text-slate-400">No events on the selected date.</p>
              ) : (
                selectedDayEvents.map((ev) => (
                  <div key={ev.id} className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 text-xs space-y-1">
                    <div className="font-semibold text-slate-900">{ev.title}</div>
                    <div className="text-[11px] text-slate-500">{ev.courseTitle}</div>
                    <div className="text-[11px] text-slate-500">{formatTimeIST(ev.scheduledAt)} IST</div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          {selectedEvent && (
            <Card>
              <CardHeader>
                <CardTitle className="text-sm">Event Details</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-xs text-slate-600">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-slate-900 text-sm">{selectedEvent.title}</span>
                  {getTypeBadge(selectedEvent)}
                </div>
                <p className="text-slate-500">{selectedEvent.courseTitle}</p>
                {selectedEvent.description && (
                  <p className="text-slate-600 leading-relaxed">{selectedEvent.description}</p>
                )}
                <div className="pt-2 border-t border-slate-100 space-y-1 text-[11px]">
                  <div>Date: {formatDateLabel(selectedEvent.scheduledAt)}</div>
                  <div>Time: {formatTimeIST(selectedEvent.scheduledAt)} IST</div>
                  {selectedEvent.durationMin > 0 && (
                    <div>Duration: {selectedEvent.durationMin} minutes</div>
                  )}
                  <div>Host: {selectedEvent.instructorName}</div>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
