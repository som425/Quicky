import prisma, { ensureDbReady } from '../config/database';

export type CalendarEntityType = 'LIVE_CLASS' | 'ASSIGNMENT' | 'PROJECT' | 'ANNOUNCEMENT';
export type VisibilityScope = 'COURSE' | 'BATCH' | 'STUDENTS';

export interface EventVisibilityRule {
  scope: VisibilityScope;
  batchId?: string | null;
  studentIds?: string[];
  scheduledAt?: string | null;
}

export interface StudentCalendarEvent {
  id: string;
  sourceId: string;
  entityType: CalendarEntityType;
  type: 'LIVE_CLASS' | 'ASSIGNMENT_DEADLINE' | 'PROJECT_DEADLINE' | 'ANNOUNCEMENT_EVENT';
  title: string;
  description: string;
  scheduledAt: string;
  endAt: string;
  durationMin: number;
  courseId: string;
  courseTitle: string;
  courseCategory: string;
  batchId: string | null;
  batchName: string | null;
  instructorName: string;
  status: string;
  meetingUrl: string | null;
  zoomMeetingId: string | null;
  zoomPassword: string | null;
  submissionStatus: string | null;
  maxMarks: number | null;
  visibilityScope: VisibilityScope;
  updatedAt: string;
}

const VISIBILITY_GROUP = 'CALENDAR_VISIBILITY';

function visibilityKey(entityType: CalendarEntityType, sourceId: string): string {
  return `event_visibility:${entityType}:${sourceId}`;
}

export async function setEventVisibilityRule(
  entityType: CalendarEntityType,
  sourceId: string,
  rule: EventVisibilityRule
): Promise<void> {
  const key = visibilityKey(entityType, sourceId);
  const cleanRule: EventVisibilityRule = {
    scope: rule.scope || 'COURSE',
    batchId: rule.batchId || null,
    studentIds: Array.isArray(rule.studentIds) ? Array.from(new Set(rule.studentIds.filter(Boolean))) : [],
    scheduledAt: rule.scheduledAt || null,
  };

  try {
    await prisma.integrationConfig.upsert({
      where: { provider: key },
      update: { accountLabel: JSON.stringify(cleanRule), isEnabled: true },
      create: { provider: key, accountLabel: JSON.stringify(cleanRule), isEnabled: true },
    });
  } catch (err: any) {
    console.warn(`[CalendarVisibility Warning] Failed to save rule ${key}: ${err?.message}`);
  }
}

export async function deleteEventVisibilityRule(
  entityType: CalendarEntityType,
  sourceId: string
): Promise<void> {
  try {
    await prisma.integrationConfig.deleteMany({
      where: { provider: visibilityKey(entityType, sourceId) },
    });
  } catch {
    // Non-critical cleanup
  }
}

export async function getAllVisibilityRulesMap(): Promise<Map<string, EventVisibilityRule>> {
  const map = new Map<string, EventVisibilityRule>();
  try {
    const rows = await prisma.integrationConfig.findMany({
      where: { provider: { startsWith: 'event_visibility:' } },
    });
    for (const row of rows) {
      if (!row.accountLabel) continue;
      try {
        map.set(row.provider, JSON.parse(row.accountLabel));
      } catch {}
    }
  } catch {}
  return map;
}

export function isVisibleToStudent(params: {
  entityType: CalendarEntityType;
  sourceId: string;
  studentUserId: string;
  studentBatchId: string | null;
  nativeBatchId?: string | null;
  rulesMap: Map<string, EventVisibilityRule>;
}): { visible: boolean; scope: VisibilityScope; rule?: EventVisibilityRule } {
  const { entityType, sourceId, studentUserId, studentBatchId, nativeBatchId, rulesMap } = params;
  const rule = rulesMap.get(visibilityKey(entityType, sourceId));

  if (rule) {
    if (rule.scope === 'STUDENTS') {
      const allowed = Array.isArray(rule.studentIds) && rule.studentIds.includes(studentUserId);
      return { visible: allowed, scope: 'STUDENTS', rule };
    }
    if (rule.scope === 'BATCH') {
      const targetBatch = rule.batchId || nativeBatchId;
      if (!targetBatch) return { visible: true, scope: 'COURSE', rule };
      return { visible: studentBatchId === targetBatch, scope: 'BATCH', rule };
    }
    return { visible: true, scope: 'COURSE', rule };
  }

  // Fallback to native batchId on LiveClass if no explicit rule exists
  if (nativeBatchId) {
    return { visible: studentBatchId === nativeBatchId, scope: 'BATCH' };
  }

  return { visible: true, scope: 'COURSE' };
}

/**
 * Extracts an explicit scheduled date+time from an announcement's title/description
 * only when BOTH a specific calendar date and a specific time are present.
 * Ordinary announcements without a scheduled date and time return null.
 */
export function extractScheduledDateTimeFromText(text: string): Date | null {
  if (!text) return null;

  // Pattern 1: ISO-like date with time, e.g. "2026-12-25 18:30" or "2026-12-25T18:30" or "2026-12-25 at 6:30 PM"
  const isoMatch = text.match(
    /\b(20\d{2}-\d{2}-\d{2})(?:[T\s]+(?:at\s+)?)(\d{1,2}:\d{2}(?:\s*[AP]M)?)\b/i
  );
  if (isoMatch) {
    const parsed = new Date(`${isoMatch[1]} ${isoMatch[2]}`);
    if (!Number.isNaN(parsed.getTime())) return parsed;
  }

  // Pattern 2: DD/MM/YYYY or DD-MM-YYYY with time, e.g. "25/12/2026 at 6:00 PM"
  const dmyMatch = text.match(
    /\b(\d{1,2})[\/\-](\d{1,2})[\/\-](20\d{2})\s+(?:at\s+)?(\d{1,2}(?::\d{2})?\s*(?:AM|PM))\b/i
  );
  if (dmyMatch) {
    const day = Number(dmyMatch[1]);
    const month = Number(dmyMatch[2]);
    const year = Number(dmyMatch[3]);
    const timeStr = dmyMatch[4];
    const isoDate = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    const parsed = new Date(`${isoDate} ${timeStr}`);
    if (!Number.isNaN(parsed.getTime())) return parsed;
  }

  // Pattern 3: Month name + day (+ optional year) + explicit time, e.g. "Dec 25, 2026 at 6:30 PM" or "December 25 at 10 AM"
  const monthMatch = text.match(
    /\b(Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+(\d{1,2})(?:st|nd|rd|th)?(?:,?\s+(20\d{2}))?\s+(?:at\s+|@\s*)?(\d{1,2}(?::\d{2})?\s*(?:AM|PM))\b/i
  );
  if (monthMatch) {
    const monthName = monthMatch[1];
    const day = monthMatch[2];
    const year = monthMatch[3] || String(new Date().getFullYear());
    const timeStr = monthMatch[4];
    const parsed = new Date(`${monthName} ${day}, ${year} ${timeStr}`);
    if (!Number.isNaN(parsed.getTime())) return parsed;
  }

  return null;
}

function isValidHttpUrl(url?: string | null): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url.trim());
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export async function getStudentCalendarEvents(params: {
  studentUserId: string;
  courseIdFilter?: string;
  typeFilter?: string;
}): Promise<{
  events: StudentCalendarEvent[];
  enrolledCourses: { id: string; title: string; category: string }[];
}> {
  const { studentUserId, courseIdFilter, typeFilter } = params;

  if (!(await ensureDbReady())) {
    return { events: [], enrolledCourses: [] };
  }

  const enrollments = await prisma.enrollment.findMany({
    where: {
      userId: studentUserId,
      status: { in: ['ACTIVE', 'COMPLETED'] },
    },
    include: {
      course: {
        select: {
          id: true,
          title: true,
          category: true,
          instructor: { select: { name: true } },
        },
      },
      batch: {
        select: { id: true, name: true },
      },
    },
  });

  const enrolledCourses = enrollments.map((e) => ({
    id: e.course.id,
    title: e.course.title,
    category: e.course.category,
  }));

  const targetEnrollments = courseIdFilter
    ? enrollments.filter((e) => e.courseId === courseIdFilter)
    : enrollments;

  const targetCourseIds = targetEnrollments.map((e) => e.courseId);
  if (targetCourseIds.length === 0) {
    return { events: [], enrolledCourses };
  }

  const enrollmentByCourse = new Map(targetEnrollments.map((e) => [e.courseId, e]));

  const [rulesMap, liveClasses, assignments, projects, announcements] = await Promise.all([
    getAllVisibilityRulesMap(),
    prisma.liveClass.findMany({
      where: { courseId: { in: targetCourseIds } },
      orderBy: { scheduledAt: 'asc' },
    }),
    prisma.assignment.findMany({
      where: { courseId: { in: targetCourseIds }, isPublished: true },
      include: {
        submissions: {
          where: { userId: studentUserId },
          orderBy: { submittedAt: 'desc' },
          take: 1,
        },
      },
      orderBy: { dueDate: 'asc' },
    }),
    prisma.project.findMany({
      where: {
        courseId: { in: targetCourseIds },
        status: 'PUBLISHED',
        deadline: { not: null },
      },
      include: {
        submissions: {
          where: { userId: studentUserId },
          orderBy: { submittedAt: 'desc' },
          take: 1,
        },
      },
      orderBy: { deadline: 'asc' },
    }),
    prisma.announcement.findMany({
      where: {
        courseId: { in: targetCourseIds },
        status: 'PUBLISHED',
      },
      orderBy: { publishDate: 'desc' },
    }),
  ]);

  const events: StudentCalendarEvent[] = [];

  // 1. Live Classes & Meetings
  for (const lc of liveClasses) {
    const enr = enrollmentByCourse.get(lc.courseId);
    if (!enr) continue;
    const vis = isVisibleToStudent({
      entityType: 'LIVE_CLASS',
      sourceId: lc.id,
      studentUserId,
      studentBatchId: enr.batchId,
      nativeBatchId: lc.batchId,
      rulesMap,
    });
    if (!vis.visible) continue;

    const start = new Date(lc.scheduledAt);
    const durationMin = lc.durationMin || 60;
    const end = new Date(start.getTime() + durationMin * 60_000);
    const validMeeting =
      lc.status !== 'CANCELLED' &&
      lc.status !== 'COMPLETED' &&
      isValidHttpUrl(lc.meetingUrl);

    events.push({
      id: `live:${lc.id}`,
      sourceId: lc.id,
      entityType: 'LIVE_CLASS',
      type: 'LIVE_CLASS',
      title: lc.title,
      description: lc.description || '',
      scheduledAt: start.toISOString(),
      endAt: end.toISOString(),
      durationMin,
      courseId: lc.courseId,
      courseTitle: enr.course.title,
      courseCategory: enr.course.category,
      batchId: lc.batchId || enr.batchId || null,
      batchName: enr.batch?.name || null,
      instructorName: enr.course.instructor?.name || 'Instructor',
      status: lc.status,
      meetingUrl: validMeeting ? lc.meetingUrl.trim() : null,
      zoomMeetingId: lc.zoomMeetingId || null,
      zoomPassword: lc.zoomPassword || null,
      submissionStatus: null,
      maxMarks: null,
      visibilityScope: vis.scope,
      updatedAt: lc.updatedAt.toISOString(),
    });
  }

  // 2. Assignment Deadlines
  for (const asg of assignments) {
    const enr = enrollmentByCourse.get(asg.courseId);
    if (!enr) continue;
    const vis = isVisibleToStudent({
      entityType: 'ASSIGNMENT',
      sourceId: asg.id,
      studentUserId,
      studentBatchId: enr.batchId,
      rulesMap,
    });
    if (!vis.visible) continue;

    const due = new Date(asg.dueDate);
    events.push({
      id: `assignment:${asg.id}`,
      sourceId: asg.id,
      entityType: 'ASSIGNMENT',
      type: 'ASSIGNMENT_DEADLINE',
      title: asg.title,
      description: asg.description,
      scheduledAt: due.toISOString(),
      endAt: due.toISOString(),
      durationMin: 0,
      courseId: asg.courseId,
      courseTitle: enr.course.title,
      courseCategory: enr.course.category,
      batchId: enr.batchId || null,
      batchName: enr.batch?.name || null,
      instructorName: enr.course.instructor?.name || 'Instructor',
      status: asg.submissions?.[0]?.status || 'NOT_STARTED',
      meetingUrl: null,
      zoomMeetingId: null,
      zoomPassword: null,
      submissionStatus: asg.submissions?.[0]?.status || 'NOT_STARTED',
      maxMarks: asg.maxMarks,
      visibilityScope: vis.scope,
      updatedAt: asg.updatedAt.toISOString(),
    });
  }

  // 3. Project Deadlines
  for (const proj of projects) {
    if (!proj.deadline) continue;
    const enr = enrollmentByCourse.get(proj.courseId);
    if (!enr) continue;
    const vis = isVisibleToStudent({
      entityType: 'PROJECT',
      sourceId: proj.id,
      studentUserId,
      studentBatchId: enr.batchId,
      rulesMap,
    });
    if (!vis.visible) continue;

    const due = new Date(proj.deadline);
    events.push({
      id: `project:${proj.id}`,
      sourceId: proj.id,
      entityType: 'PROJECT',
      type: 'PROJECT_DEADLINE',
      title: proj.title,
      description: proj.description,
      scheduledAt: due.toISOString(),
      endAt: due.toISOString(),
      durationMin: 0,
      courseId: proj.courseId,
      courseTitle: enr.course.title,
      courseCategory: enr.course.category,
      batchId: enr.batchId || null,
      batchName: enr.batch?.name || null,
      instructorName: enr.course.instructor?.name || 'Instructor',
      status: proj.submissions?.[0]?.status || 'NOT_STARTED',
      meetingUrl: null,
      zoomMeetingId: null,
      zoomPassword: null,
      submissionStatus: proj.submissions?.[0]?.status || 'NOT_STARTED',
      maxMarks: proj.maxMarks,
      visibilityScope: vis.scope,
      updatedAt: proj.updatedAt.toISOString(),
    });
  }

  // 4. Announcements containing explicit scheduled event dates & times
  for (const ann of announcements) {
    const enr = enrollmentByCourse.get(ann.courseId);
    if (!enr) continue;
    const vis = isVisibleToStudent({
      entityType: 'ANNOUNCEMENT',
      sourceId: ann.id,
      studentUserId,
      studentBatchId: enr.batchId,
      rulesMap,
    });
    if (!vis.visible) continue;

    let scheduledDate: Date | null = null;
    if (vis.rule?.scheduledAt) {
      const explicit = new Date(vis.rule.scheduledAt);
      if (!Number.isNaN(explicit.getTime())) scheduledDate = explicit;
    }
    if (!scheduledDate) {
      scheduledDate = extractScheduledDateTimeFromText(`${ann.title} ${ann.description}`);
    }
    // Ordinary announcements without a scheduled date & time stay announcements, not calendar events
    if (!scheduledDate) continue;

    events.push({
      id: `announcement:${ann.id}`,
      sourceId: ann.id,
      entityType: 'ANNOUNCEMENT',
      type: 'ANNOUNCEMENT_EVENT',
      title: ann.title,
      description: ann.description,
      scheduledAt: scheduledDate.toISOString(),
      endAt: scheduledDate.toISOString(),
      durationMin: 0,
      courseId: ann.courseId,
      courseTitle: enr.course.title,
      courseCategory: enr.course.category,
      batchId: enr.batchId || null,
      batchName: enr.batch?.name || null,
      instructorName: ann.authorName || 'Internship Director',
      status: ann.status,
      meetingUrl: null,
      zoomMeetingId: null,
      zoomPassword: null,
      submissionStatus: null,
      maxMarks: null,
      visibilityScope: vis.scope,
      updatedAt: ann.updatedAt.toISOString(),
    });
  }

  const filteredEvents = typeFilter && typeFilter !== 'ALL'
    ? events.filter((e) => e.type === typeFilter)
    : events;

  filteredEvents.sort((a, b) => new Date(a.scheduledAt).getTime() - new Date(b.scheduledAt).getTime());

  return { events: filteredEvents, enrolledCourses };
}
