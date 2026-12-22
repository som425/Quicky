import { Router, Request, Response, NextFunction } from 'express';
import prisma from '../config/database';
import { ApiResponse } from '../utils/apiResponse';
import { authenticate, authorize } from '../middleware/auth';
import { integrationService } from '../services/integration.service';
import { calculateStudentCourseProgress } from '../services/progress.service';
import { notifyEnrolledCourseStudents, notifyUser } from '../services/notification.service';
import {
  setEventVisibilityRule,
  deleteEventVisibilityRule,
  getAllVisibilityRulesMap,
  isVisibleToStudent,
  extractScheduledDateTimeFromText,
} from '../services/calendar.service';

const router = Router();

const requireAuth = (req: Request, res: Response, next: NextFunction) => {
  authenticate(req as any, res, next);
};

const requireAdmin = (req: Request, res: Response, next: NextFunction) => {
  authorize('ADMIN')(req as any, res, next);
};

/**
 * Verifies that the authenticated user is either ADMIN or actively enrolled
 * in `:courseId` before allowing access to private classroom data or submissions.
 */
const requireEnrolledOrAdmin = async (req: Request, res: Response, next: NextFunction) => {
  const user = (req as any).user as { id: string; role: string } | undefined;
  if (!user) return ApiResponse.unauthorized(res);
  if (user.role === 'ADMIN') return next();

  const courseId = req.params.courseId as string;
  if (!courseId) return ApiResponse.badRequest(res, 'Course ID is required');

  try {
    const enrollment = await prisma.enrollment.findUnique({
      where: { userId_courseId: { userId: user.id, courseId } },
    });
    if (!enrollment || enrollment.status === 'DROPPED') {
      return ApiResponse.forbidden(res, 'You must be enrolled in this internship to access its classroom.');
    }
    return next();
  } catch {
    return ApiResponse.forbidden(res, 'Unable to verify classroom enrollment.');
  }
};

// Empty in-memory store (no pre-seeded demo/sample classroom data)
export const CLASSROOM_DATA_STORE: Record<string, any> = {};

export const getOrCreateClassroomData = (courseId: string, courseTitle?: string) => {
  if (!CLASSROOM_DATA_STORE[courseId]) {
    CLASSROOM_DATA_STORE[courseId] = {
      classroom: {
        id: `classroom-${courseId}`,
        courseId,
        zoomMeetingUrl: null,
        zoomPassword: null,
        googleDriveUrl: null,
        telegramUrl: null,
        githubOrgUrl: null,
        defaultTab: 'lectures',
        isActive: true,
      },
      batches: [],
      announcements: [],
      liveClasses: [],
      assignments: [],
      resources: [],
      projects: [],
      certificates: [],
      aiConfig: {
        courseId,
        systemPrompt: `You are the Classroom AI Assistant for ${courseTitle || 'this internship'}. Answer strictly using authorized internship materials.`,
        knowledgeBase: '',
        modelName: 'gemini-1.5-flash',
        temperature: 0.35,
        isActive: true,
      },
    };
  }
  return CLASSROOM_DATA_STORE[courseId];
};


// ==========================================
// GET CLASSROOM DATA FOR A SPECIFIC INTERNSHIP
// ==========================================
router.get('/:courseId', requireAuth, requireEnrolledOrAdmin, async (req: Request, res: Response) => {
  try {
    const courseId = req.params.courseId as string;

    const reqUser = (req as any).user as { id: string; role: string };
    const isAdmin = reqUser?.role === 'ADMIN';

    // Find course in Prisma
    let course: any = null;
    try {
      course = await prisma.course.findUnique({
        where: { id: courseId },
        include: {
          classroom: true,
          batches: true,
          modules: {
            include: { lessons: { orderBy: { order: 'asc' } } },
            orderBy: { order: 'asc' },
          },
          announcements: {
            include: {
              reads: {
                where: { userId: reqUser.id },
                select: { userId: true },
              },
            },
            orderBy: { createdAt: 'desc' },
          },
          liveClasses: { orderBy: { scheduledAt: 'asc' } },
          assignments: { orderBy: { dueDate: 'asc' } },
          resources: true,
          projects: {
            include: {
              submissions: isAdmin
                ? { include: { user: { select: { id: true, name: true, email: true } } } }
                : { where: { userId: reqUser.id } },
            },
            orderBy: { createdAt: 'desc' },
          },
          completionCriteria: true,
          aiConfig: true,
        },
      });
    } catch { }

    if (!course) {
      return ApiResponse.notFound(res, 'Internship not found');
    }

    // Merge with in-memory classroom store for independent collections
    const memData = getOrCreateClassroomData(courseId, course.title);

    const rawModules = course.modules || [];
    const filteredModules = isAdmin
      ? rawModules
      : rawModules.map((m: any) => ({
          ...m,
          lessons: (m.lessons || []).filter((l: any) => l.isPublished !== false),
        }));

    const rawAnnouncements =
      course.announcements && course.announcements.length > 0
        ? course.announcements.map((a: any) => ({
            ...a,
            readUserIds: (a.reads || []).map((r: any) => r.userId),
          }))
        : memData.announcements;
    const filteredAnnouncementsBase = isAdmin
      ? rawAnnouncements
      : rawAnnouncements.filter((a: any) => a.status === 'PUBLISHED');

    const rawAssignments =
      course.assignments && course.assignments.length > 0 ? course.assignments : memData.assignments;
    const filteredAssignmentsBase = isAdmin
      ? rawAssignments
      : rawAssignments.filter((a: any) => a.isPublished !== false);

    const rawResources =
      course.resources && course.resources.length > 0 ? course.resources : memData.resources;
    const filteredResources = isAdmin
      ? rawResources
      : rawResources.filter((r: any) => r.isPublished !== false);

    const rawProjects =
      course.projects && course.projects.length > 0 ? course.projects : memData.projects;
    const filteredProjectsBase = isAdmin
      ? rawProjects
      : rawProjects
          .filter((p: any) => p.status === 'PUBLISHED')
          .map((p: any) => ({
            ...p,
            // Student must NEVER see other students' project submissions
            submissions: (p.submissions || []).filter((s: any) => s.userId === reqUser.id),
          }));

    const rawLiveClasses =
      course.liveClasses && course.liveClasses.length > 0 ? course.liveClasses : memData.liveClasses;

    let filteredAnnouncements = filteredAnnouncementsBase;
    let filteredAssignments = filteredAssignmentsBase;
    let filteredProjects = filteredProjectsBase;
    let filteredLiveClasses = rawLiveClasses;

    if (!isAdmin) {
      const [rulesMap, studentEnrollment] = await Promise.all([
        getAllVisibilityRulesMap(),
        prisma.enrollment.findUnique({
          where: { userId_courseId: { userId: reqUser.id, courseId } },
          select: { batchId: true },
        }),
      ]);
      const studentBatchId = studentEnrollment?.batchId || null;

      filteredAnnouncements = filteredAnnouncementsBase.filter((a: any) =>
        isVisibleToStudent({
          entityType: 'ANNOUNCEMENT',
          sourceId: a.id,
          studentUserId: reqUser.id,
          studentBatchId,
          rulesMap,
        }).visible
      );
      filteredAssignments = filteredAssignmentsBase.filter((a: any) =>
        isVisibleToStudent({
          entityType: 'ASSIGNMENT',
          sourceId: a.id,
          studentUserId: reqUser.id,
          studentBatchId,
          rulesMap,
        }).visible
      );
      filteredProjects = filteredProjectsBase.filter((p: any) =>
        isVisibleToStudent({
          entityType: 'PROJECT',
          sourceId: p.id,
          studentUserId: reqUser.id,
          studentBatchId,
          rulesMap,
        }).visible
      );
      filteredLiveClasses = rawLiveClasses.filter((lc: any) =>
        isVisibleToStudent({
          entityType: 'LIVE_CLASS',
          sourceId: lc.id,
          studentUserId: reqUser.id,
          studentBatchId,
          nativeBatchId: lc.batchId,
          rulesMap,
        }).visible
      );
    }

    const classroomPayload = {
      course,
      classroom: course.classroom || memData.classroom,
      batches: course.batches && course.batches.length > 0 ? course.batches : memData.batches,
      modules: filteredModules,
      announcements: filteredAnnouncements,
      liveClasses: filteredLiveClasses,
      assignments: filteredAssignments,
      resources: filteredResources,
      projects: filteredProjects,
      completionCriteria: course.completionCriteria || {
        minLecturePercent: 80,
        minAssignmentPass: 70,
        minAttendancePercent: 60,
        requireProjectPass: true,
        weightLecture: 20,
        weightAssignment: 35,
        weightAttendance: 15,
        weightProject: 30,
      },
      certificates: memData.certificates || [],
      aiConfig: course.aiConfig || memData.aiConfig,
    };

    return ApiResponse.success(res, classroomPayload);
  } catch (error) {
    return ApiResponse.error(res, 'Failed to fetch classroom data', 500, error);
  }
});

// ==========================================
// LIST ENROLLED STUDENTS FOR TARGETED VISIBILITY (Admin)
// ==========================================
router.get('/:courseId/enrolled-students', requireAuth, requireAdmin, async (req: Request, res: Response) => {
  try {
    const courseId = req.params.courseId as string;
    const enrollments = await prisma.enrollment.findMany({
      where: { courseId, status: { in: ['ACTIVE', 'COMPLETED'] } },
      include: {
        user: { select: { id: true, name: true, email: true } },
        batch: { select: { id: true, name: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    const students = enrollments.map((e) => ({
      id: e.user.id,
      name: e.user.name || e.user.email,
      email: e.user.email,
      batchId: e.batchId,
      batchName: e.batch?.name || null,
    }));

    return ApiResponse.success(res, students);
  } catch (error) {
    return ApiResponse.error(res, 'Failed to fetch enrolled students', 500, error);
  }
});

// ==========================================
// UPDATE CLASSROOM SETTINGS (Admin/Instructor)
// ==========================================
router.put('/:courseId/settings', requireAuth, requireAdmin, async (req: Request, res: Response) => {
  try {
    const courseId = req.params.courseId as string;
    const { zoomMeetingUrl, zoomPassword, googleDriveUrl, telegramUrl, githubOrgUrl, defaultTab } = req.body;

    const data = getOrCreateClassroomData(courseId);
    data.classroom = {
      ...data.classroom,
      zoomMeetingUrl,
      zoomPassword,
      googleDriveUrl,
      telegramUrl,
      githubOrgUrl,
      defaultTab: defaultTab || 'lectures',
      updatedAt: new Date().toISOString(),
    };

    try {
      await prisma.classroom.upsert({
        where: { courseId },
        update: data.classroom,
        create: { ...data.classroom, courseId },
      });
    } catch { }

    return ApiResponse.success(res, data.classroom, 'Classroom settings updated successfully.');
  } catch (error) {
    return ApiResponse.error(res, 'Failed to update classroom settings', 500, error);
  }
});

// ==========================================
// BATCH MANAGEMENT FOR AN INTERNSHIP
// ==========================================
router.post('/:courseId/batches', requireAuth, requireAdmin, async (req: Request, res: Response) => {
  try {
    const courseId = req.params.courseId as string;
    const { name, code, startDate, endDate, capacity, status } = req.body;

    if (!name || !code || !startDate || !endDate) {
      return ApiResponse.badRequest(res, 'Name, batch code, start date and end date are required');
    }

    const newBatch = {
      id: `batch-${Date.now()}`,
      courseId,
      name,
      code,
      startDate: new Date(startDate).toISOString(),
      endDate: new Date(endDate).toISOString(),
      capacity: Number(capacity) || 50,
      status: status || 'REGISTRATION_OPEN',
      enrolledCount: 0,
      createdAt: new Date().toISOString(),
    };

    const data = getOrCreateClassroomData(courseId);
    data.batches.push(newBatch);

    try {
      await prisma.batch.create({
        data: {
          name,
          code,
          startDate: new Date(startDate),
          endDate: new Date(endDate),
          capacity: Number(capacity) || 50,
          status: status || 'REGISTRATION_OPEN',
          courseId,
        },
      });
    } catch { }

    return ApiResponse.created(res, newBatch, 'Batch created successfully.');
  } catch (error) {
    return ApiResponse.error(res, 'Failed to create batch', 500, error);
  }
});

// ==========================================
// ANNOUNCEMENT MANAGEMENT FOR AN INTERNSHIP
// ==========================================
// Admin: Create announcement (Supports optional multi-internship publishing)
router.post('/:courseId/announcements', requireAuth, requireAdmin, async (req: Request, res: Response) => {
  try {
    const courseId = req.params.courseId as string;
    const {
      title,
      description,
      content,
      category,
      attachments,
      isPinned,
      status,
      publishDate,
      priority,
      authorName,
      targetCourseIds, // Optional multi-internship publishing
    } = req.body;

    const bodyDescription = description || content;
    if (!title || !bodyDescription) {
      return ApiResponse.badRequest(res, 'Title and description are required');
    }

    const coursesToPublish = Array.isArray(targetCourseIds) && targetCourseIds.length > 0
      ? targetCourseIds
      : [courseId];

    const createdList: any[] = [];

    for (const cId of coursesToPublish) {
      const newAnn = {
        id: `ann-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
        courseId: cId,
        title,
        description: bodyDescription,
        category: category || 'GENERAL',
        attachments: typeof attachments === 'string' ? attachments : attachments ? JSON.stringify(attachments) : null,
        isPinned: Boolean(isPinned),
        status: status || 'PUBLISHED',
        publishDate: publishDate ? new Date(publishDate).toISOString() : new Date().toISOString(),
        priority: priority || 'NORMAL',
        authorName: authorName || 'Instructor',
        readUserIds: [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      const data = getOrCreateClassroomData(cId);
      data.announcements.unshift(newAnn);

      try {
        await prisma.announcement.create({
          data: {
            id: newAnn.id,
            title: newAnn.title,
            description: newAnn.description,
            category: newAnn.category as any,
            attachments: newAnn.attachments,
            isPinned: newAnn.isPinned,
            status: newAnn.status as any,
            publishDate: new Date(newAnn.publishDate),
            priority: newAnn.priority,
            authorName: newAnn.authorName,
            courseId: cId,
          },
        });
      } catch { }

      const {
        eventDateTime,
        visibilityScope,
        batchId,
        targetStudentIds,
      } = req.body;

      const resolvedScope = visibilityScope || (batchId ? 'BATCH' : 'COURSE');
      const parsedEventDate = eventDateTime
        ? new Date(eventDateTime)
        : extractScheduledDateTimeFromText(`${newAnn.title} ${newAnn.description}`);

      if (resolvedScope !== 'COURSE' || parsedEventDate) {
        await setEventVisibilityRule('ANNOUNCEMENT', newAnn.id, {
          scope: resolvedScope,
          batchId: batchId || null,
          studentIds: Array.isArray(targetStudentIds) ? targetStudentIds : [],
          scheduledAt: parsedEventDate && !Number.isNaN(parsedEventDate.getTime())
            ? parsedEventDate.toISOString()
            : null,
        });
      }

      createdList.push(newAnn);

      if (newAnn.status === 'PUBLISHED') {
        await notifyEnrolledCourseStudents({
          courseId: cId,
          type: 'NEW_ANNOUNCEMENT',
          title: `Announcement: ${newAnn.title}`,
          message: newAnn.description.slice(0, 180),
          link: `/classroom/${cId}`,
          dedupePrefix: `announcement:${newAnn.id}`,
          scope: resolvedScope,
          batchId: batchId || null,
          studentIds: Array.isArray(targetStudentIds) ? targetStudentIds : [],
        });
      }
    }

    return ApiResponse.created(
      res,
      createdList.length === 1 ? createdList[0] : createdList,
      `Announcement posted to ${createdList.length} internship program(s).`
    );
  } catch (error) {
    return ApiResponse.error(res, 'Failed to post announcement', 500, error);
  }
});

// Admin: Edit announcement
router.put('/:courseId/announcements/:annId', requireAuth, requireAdmin, async (req: Request, res: Response) => {
  try {
    const { courseId, annId } = req.params;
    const {
      title,
      description,
      content,
      category,
      attachments,
      isPinned,
      status,
      publishDate,
      priority,
      authorName,
    } = req.body;

    const data = getOrCreateClassroomData(courseId as string);
    let ann = data.announcements.find((a: any) => a.id === annId);
    if (!ann) {
      try {
        const dbAnn = await prisma.announcement.findUnique({ where: { id: annId as string } });
        if (dbAnn) {
          ann = { ...dbAnn, publishDate: dbAnn.publishDate.toISOString() };
          data.announcements.push(ann);
        }
      } catch {}
    }
    if (!ann) return ApiResponse.notFound(res, 'Announcement not found');

    if (title) ann.title = title;
    if (description || content) ann.description = description || content;
    if (category) ann.category = category;
    if (attachments !== undefined) {
      ann.attachments = typeof attachments === 'string' ? attachments : attachments ? JSON.stringify(attachments) : null;
    }
    if (isPinned !== undefined) ann.isPinned = Boolean(isPinned);
    if (status) ann.status = status;
    if (publishDate) ann.publishDate = new Date(publishDate).toISOString();
    if (priority) ann.priority = priority;
    if (authorName) ann.authorName = authorName;
    ann.updatedAt = new Date().toISOString();

    try {
      await prisma.announcement.update({
        where: { id: annId as string },
        data: {
          title: ann.title,
          description: ann.description,
          category: ann.category,
          attachments: ann.attachments,
          isPinned: ann.isPinned,
          status: ann.status,
          publishDate: new Date(ann.publishDate),
          priority: ann.priority,
          authorName: ann.authorName,
        },
      });
    } catch { }

    return ApiResponse.success(res, ann, 'Announcement updated successfully.');
  } catch (error) {
    return ApiResponse.error(res, 'Failed to update announcement', 500, error);
  }
});

// Admin: Delete announcement
router.delete('/:courseId/announcements/:annId', requireAuth, requireAdmin, async (req: Request, res: Response) => {
  try {
    const courseId = req.params.courseId as string;
    const annId = req.params.annId as string;
    const data = getOrCreateClassroomData(courseId);
    data.announcements = data.announcements.filter((a: any) => a.id !== annId);

    try {
      await prisma.announcement.delete({ where: { id: annId } });
    } catch { }
    await deleteEventVisibilityRule('ANNOUNCEMENT', annId);

    return ApiResponse.success(res, null, 'Announcement deleted successfully.');
  } catch (error) {
    return ApiResponse.error(res, 'Failed to delete announcement', 500, error);
  }
});

// Student: Mark announcement as read
router.post('/:courseId/announcements/:annId/read', requireAuth, requireEnrolledOrAdmin, async (req: Request, res: Response) => {
  try {
    const { courseId, annId } = req.params;
    const userId = (req as any).user.id;

    const data = getOrCreateClassroomData(courseId as string);
    const ann = data.announcements.find((a: any) => a.id === annId);
    if (ann) {
      if (!ann.readUserIds) ann.readUserIds = [];
      if (!ann.readUserIds.includes(userId)) ann.readUserIds.push(userId);
    }

    try {
      if (userId && userId !== 'guest') {
        await prisma.announcementRead.upsert({
          where: {
            announcementId_userId: {
              announcementId: annId as string,
              userId,
            },
          },
          update: { readAt: new Date() },
          create: {
            announcementId: annId as string,
            userId,
          },
        });
      }
    } catch { }

    return ApiResponse.success(res, { read: true, announcementId: annId });
  } catch (error) {
    return ApiResponse.error(res, 'Failed to mark announcement as read', 500, error);
  }
});

// ==========================================
// LIVE CLASS, ZOOM & GOOGLE CALENDAR MANAGEMENT
// ==========================================

// Integration Status: Check Zoom and Google Calendar configuration health
router.get('/integrations/status', requireAuth, requireAdmin, async (_req: Request, res: Response) => {
  const zoomConfigured = integrationService.isZoomConfigured();
  const gcalConfigured = integrationService.isGoogleCalendarConfigured();

  return ApiResponse.success(res, {
    zoom: {
      configured: zoomConfigured,
      message: zoomConfigured
        ? 'Zoom API connected and authorized.'
        : 'Zoom API credentials not configured in environment (using automated fallback link generator).',
    },
    googleCalendar: {
      configured: gcalConfigured,
      message: gcalConfigured
        ? 'Google Calendar API connected and authorized.'
        : 'Google Calendar API not configured in environment (using standard Google Calendar web template sync).',
    },
    timezone: 'Asia/Kolkata',
  });
});

// Webhook: Direct Zoom meeting/participant webhook listener
router.post('/webhooks/zoom', async (req: Request, res: Response) => {
  try {
    const payload = req.body;

    // Zoom URL validation challenge check
    if (payload.event === 'endpoint.url_validation') {
      const plainToken = payload.payload?.plainToken;
      return res.status(200).json({
        plainToken,
        encryptedToken: plainToken, // Or HMAC-SHA256 hash when secret token provided
      });
    }

    const participants = integrationService.parseZoomWebhookPayload(payload);
    const meetingId = payload.payload?.object?.id?.toString();

    if (meetingId && participants.length > 0) {
      // Find matching live class by zoomMeetingId
      const live = await prisma.liveClass.findFirst({
        where: { zoomMeetingId: meetingId },
      });

      if (live) {
        for (const p of participants) {
          let studentUser: any = null;
          try {
            studentUser = await prisma.user.findUnique({ where: { email: p.email } });
          } catch {}

          const userId = studentUser ? studentUser.id : `user-${p.email}`;
          const isVerified = p.durationMin >= 15; // Minimum 15 min rule

          try {
            await prisma.liveAttendance.upsert({
              where: {
                liveClassId_userId: {
                  liveClassId: live.id,
                  userId,
                },
              },
              update: {
                durationMin: p.durationMin,
                verified: isVerified,
                zoomUserEmail: p.email,
                leaveTime: p.leaveTime ? new Date(p.leaveTime) : new Date(),
              },
              create: {
                liveClassId: live.id,
                userId,
                durationMin: p.durationMin,
                verified: isVerified,
                zoomUserEmail: p.email,
                joinTime: p.joinTime ? new Date(p.joinTime) : new Date(),
              },
            });
          } catch {}
        }
      }
    }

    return res.status(200).json({ success: true, processed: participants.length });
  } catch (error) {
    console.error('Zoom webhook error:', error);
    return res.status(200).json({ success: false, error: 'Webhook processing error' });
  }
});

// Helper: Extract or format Zoom Meeting ID and Direct Join URL
export const parseZoomMeeting = (urlOrId?: string, pass?: string) => {
  if (!urlOrId) return { meetingId: null, meetingUrl: 'https://zoom.us' };
  const trimmed = urlOrId.trim();
  const idMatch = trimmed.match(/(?:zoom\.us\/j\/|zoom\.us\/my\/)?(\d{9,11})/);
  const meetingId = idMatch ? idMatch[1] : null;
  const meetingUrl = trimmed.startsWith('http')
    ? trimmed
    : `https://zoom.us/j/${meetingId || trimmed}${pass ? `?pwd=${encodeURIComponent(pass)}` : ''}`;
  return { meetingId, meetingUrl };
};

// Helper: Generate Google Calendar Event export URL (for student one-click calendar sync)
export const generateGoogleCalendarLink = (live: {
  title: string;
  description?: string;
  scheduledAt: string | Date;
  durationMin: number;
  meetingUrl: string;
}) => {
  const start = new Date(live.scheduledAt);
  const end = new Date(start.getTime() + (live.durationMin || 60) * 60 * 1000);
  const formatCalTime = (d: Date) => d.toISOString().replace(/-|:|\.\d\d\d/g, '');
  const dates = `${formatCalTime(start)}/${formatCalTime(end)}`;
  const details = `${live.description || 'Live Class via Zoom'}\n\nJoin Zoom Meeting:\n${live.meetingUrl}`;
  return `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(
    live.title
  )}&dates=${dates}&details=${encodeURIComponent(details)}&location=${encodeURIComponent(
    live.meetingUrl
  )}&ctz=Asia/Kolkata`;
};

// Admin: Schedule Live Class with Manual Zoom Link & Targeted Visibility
router.post('/:courseId/live-classes', requireAuth, requireAdmin, async (req: Request, res: Response) => {
  try {
    const courseId = req.params.courseId as string;
    const {
      title,
      description,
      scheduledAt,
      durationMin,
      meetingUrl,
      zoomMeetingId,
      zoomPassword,
      recordingUrl,
      recordingPass,
      batchId,
      status,
      visibilityScope,
      targetStudentIds,
    } = req.body;

    if (!title || !scheduledAt) {
      return ApiResponse.badRequest(res, 'Title and scheduled time are required');
    }

    const startIso = new Date(scheduledAt).toISOString();
    const duration = Number(durationMin) || 60;
    const parsed = parseZoomMeeting(meetingUrl || zoomMeetingId || '', zoomPassword);
    const resolvedMeetingUrl = parsed.meetingUrl || (meetingUrl ? String(meetingUrl).trim() : '');
    const resolvedZoomId = parsed.meetingId || zoomMeetingId || null;
    const resolvedScope = visibilityScope || (batchId ? 'BATCH' : 'COURSE');

    const liveId = `live-${Date.now()}`;

    const newLive: any = {
      id: liveId,
      courseId,
      batchId: batchId || null,
      title,
      description: description || '',
      scheduledAt: startIso,
      durationMin: duration,
      meetingUrl: resolvedMeetingUrl,
      zoomMeetingId: resolvedZoomId,
      zoomPassword: zoomPassword || null,
      recordingUrl: recordingUrl || null,
      recordingPass: recordingPass || null,
      calendarEventId: null,
      calendarHtmlLink: null,
      timezone: 'Asia/Kolkata',
      status: status || 'SCHEDULED',
      visibilityScope: resolvedScope,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    const data = getOrCreateClassroomData(courseId);
    if (!data.liveClasses) data.liveClasses = [];
    data.liveClasses.push(newLive);

    try {
      await prisma.liveClass.create({
        data: {
          id: newLive.id,
          title: newLive.title,
          description: newLive.description,
          scheduledAt: new Date(newLive.scheduledAt),
          durationMin: newLive.durationMin,
          meetingUrl: newLive.meetingUrl,
          zoomMeetingId: newLive.zoomMeetingId,
          zoomPassword: newLive.zoomPassword,
          recordingUrl: newLive.recordingUrl,
          recordingPass: newLive.recordingPass,
          calendarEventId: null,
          calendarHtmlLink: null,
          timezone: newLive.timezone,
          status: newLive.status,
          batchId: newLive.batchId,
          courseId,
        },
      });
    } catch {}

    await setEventVisibilityRule('LIVE_CLASS', newLive.id, {
      scope: resolvedScope,
      batchId: batchId || null,
      studentIds: Array.isArray(targetStudentIds) ? targetStudentIds : [],
    });

    await notifyEnrolledCourseStudents({
      courseId,
      type: 'UPCOMING_LIVE_CLASS',
      title: `Upcoming Live Class: ${newLive.title}`,
      message: `Scheduled for ${new Date(newLive.scheduledAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })} IST (${newLive.durationMin} mins).`,
      link: '/student/calendar',
      dedupePrefix: `live_class:${newLive.id}:created`,
      scope: resolvedScope,
      batchId: batchId || null,
      studentIds: Array.isArray(targetStudentIds) ? targetStudentIds : [],
    });

    return ApiResponse.created(
      res,
      newLive,
      'Live class scheduled and synchronized with student calendars.'
    );
  } catch (error) {
    return ApiResponse.error(res, 'Failed to schedule live class', 500, error);
  }
});

// Admin: Update Live Class, Reschedule, Add Recordings, or Cancel
router.put('/:courseId/live-classes/:liveId', requireAuth, requireAdmin, async (req: Request, res: Response) => {
  try {
    const { courseId, liveId } = req.params;
    const {
      title,
      description,
      scheduledAt,
      durationMin,
      meetingUrl,
      zoomMeetingId,
      zoomPassword,
      recordingUrl,
      recordingPass,
      status,
      batchId,
      visibilityScope,
      targetStudentIds,
    } = req.body;

    const data = getOrCreateClassroomData(courseId as string);
    let live = data.liveClasses?.find((l: any) => l.id === liveId);
    if (!live) {
      try {
        const dbLive = await prisma.liveClass.findUnique({ where: { id: liveId as string } });
        if (dbLive) {
          live = { ...dbLive, scheduledAt: dbLive.scheduledAt.toISOString() };
          if (!data.liveClasses) data.liveClasses = [];
          data.liveClasses.push(live);
        }
      } catch {}
    }
    if (!live) return ApiResponse.notFound(res, 'Live class not found');

    const prevScheduledAt = live.scheduledAt;
    const prevStatus = live.status;

    if (title) live.title = title;
    if (description !== undefined) live.description = description;
    if (scheduledAt) live.scheduledAt = new Date(scheduledAt).toISOString();
    if (durationMin !== undefined) live.durationMin = Number(durationMin);
    if (meetingUrl !== undefined || zoomMeetingId !== undefined) {
      const parsed = parseZoomMeeting(meetingUrl || zoomMeetingId || '', zoomPassword || live.zoomPassword);
      live.meetingUrl = parsed.meetingUrl || (meetingUrl ? String(meetingUrl).trim() : live.meetingUrl);
      live.zoomMeetingId = parsed.meetingId || zoomMeetingId || live.zoomMeetingId;
    }
    if (zoomPassword !== undefined) live.zoomPassword = zoomPassword;
    if (recordingUrl !== undefined) live.recordingUrl = recordingUrl;
    if (recordingPass !== undefined) live.recordingPass = recordingPass;
    if (status) live.status = status;
    if (batchId !== undefined) live.batchId = batchId || null;
    live.updatedAt = new Date().toISOString();

    try {
      await prisma.liveClass.update({
        where: { id: liveId as string },
        data: {
          title: live.title,
          description: live.description,
          scheduledAt: new Date(live.scheduledAt),
          durationMin: live.durationMin,
          meetingUrl: live.meetingUrl,
          zoomMeetingId: live.zoomMeetingId,
          zoomPassword: live.zoomPassword,
          recordingUrl: live.recordingUrl,
          recordingPass: live.recordingPass,
          status: live.status,
          batchId: live.batchId,
        },
      });
    } catch {}

    const resolvedScope = visibilityScope || (live.batchId ? 'BATCH' : 'COURSE');
    if (visibilityScope !== undefined || batchId !== undefined || targetStudentIds !== undefined) {
      await setEventVisibilityRule('LIVE_CLASS', liveId as string, {
        scope: resolvedScope,
        batchId: live.batchId || null,
        studentIds: Array.isArray(targetStudentIds) ? targetStudentIds : [],
      });
    }

    const isCancelled = live.status === 'CANCELLED' && prevStatus !== 'CANCELLED';
    const isRescheduled = scheduledAt && new Date(prevScheduledAt).getTime() !== new Date(live.scheduledAt).getTime();

    if (isCancelled || isRescheduled || title || meetingUrl) {
      await notifyEnrolledCourseStudents({
        courseId: courseId as string,
        type: 'UPCOMING_LIVE_CLASS',
        title: isCancelled
          ? `Live Class Cancelled: ${live.title}`
          : isRescheduled
          ? `Live Class Rescheduled: ${live.title}`
          : `Live Class Updated: ${live.title}`,
        message: isCancelled
          ? `The live session "${live.title}" has been cancelled.`
          : `Updated schedule: ${new Date(live.scheduledAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })} IST (${live.durationMin} mins).`,
        link: '/student/calendar',
        dedupePrefix: `live_class:${liveId}:update:${Date.now()}`,
        scope: resolvedScope,
        batchId: live.batchId || null,
        studentIds: Array.isArray(targetStudentIds) ? targetStudentIds : [],
      });
    }

    return ApiResponse.success(res, live, 'Live class session updated.');
  } catch (error) {
    return ApiResponse.error(res, 'Failed to update live class', 500, error);
  }
});

// Admin: Delete or Cancel Live Class
router.delete('/:courseId/live-classes/:liveId', requireAuth, requireAdmin, async (req: Request, res: Response) => {
  try {
    const { courseId, liveId } = req.params;
    const data = getOrCreateClassroomData(courseId as string);
    let existingTitle = data.liveClasses?.find((l: any) => l.id === liveId)?.title;
    let existingBatchId = data.liveClasses?.find((l: any) => l.id === liveId)?.batchId;

    if (!existingTitle) {
      try {
        const dbLive = await prisma.liveClass.findUnique({ where: { id: liveId as string } });
        existingTitle = dbLive?.title;
        existingBatchId = dbLive?.batchId;
      } catch {}
    }

    if (data.liveClasses) {
      data.liveClasses = data.liveClasses.filter((l: any) => l.id !== liveId);
    }

    try {
      await prisma.liveClass.delete({ where: { id: liveId as string } });
    } catch {}

    const rulesMap = await getAllVisibilityRulesMap();
    const rule = rulesMap.get(`event_visibility:LIVE_CLASS:${liveId}`);
    await deleteEventVisibilityRule('LIVE_CLASS', liveId as string);

    if (existingTitle) {
      await notifyEnrolledCourseStudents({
        courseId: courseId as string,
        type: 'UPCOMING_LIVE_CLASS',
        title: `Live Class Cancelled: ${existingTitle}`,
        message: `The live session "${existingTitle}" has been removed from the schedule.`,
        link: '/student/calendar',
        dedupePrefix: `live_class:${liveId}:deleted:${Date.now()}`,
        scope: rule?.scope || (existingBatchId ? 'BATCH' : 'COURSE'),
        batchId: rule?.batchId || existingBatchId || null,
        studentIds: rule?.studentIds || [],
      });
    }

    return ApiResponse.success(res, null, 'Live session cancelled and removed.');
  } catch (error) {
    return ApiResponse.error(res, 'Failed to cancel live session', 500, error);
  }
});

// Admin / Webhook: Zoom Attendance Ingestion & Meeting Reports
// (Attendance verified from actual meeting reports, not just button clicks)
router.post('/:courseId/live-classes/:liveId/attendance-report', requireAuth, requireAdmin, async (req: Request, res: Response) => {
  try {
    const { liveId } = req.params;
    const { participants } = req.body; // Array of { email, durationMin, joinTime, leaveTime }

    if (!Array.isArray(participants)) {
      return ApiResponse.badRequest(res, 'Participants array is required');
    }

    const reportResults: any[] = [];

    for (const p of participants) {
      // Find student by email
      let studentUser: any = null;
      try {
        studentUser = await prisma.user.findUnique({ where: { email: p.email } });
      } catch {}

      const userId = studentUser ? studentUser.id : p.userId || `user-${p.email}`;
      const attendedMinutes = Number(p.durationMin) || 0;
      const isVerified = attendedMinutes >= 15; // Minimum 15 minutes required for verified attendance

      try {
        const record = await prisma.liveAttendance.upsert({
          where: {
            liveClassId_userId: {
              liveClassId: liveId as string,
              userId,
            },
          },
          update: {
            durationMin: attendedMinutes,
            verified: isVerified,
            zoomUserEmail: p.email,
            leaveTime: p.leaveTime ? new Date(p.leaveTime) : new Date(),
          },
          create: {
            liveClassId: liveId as string,
            userId,
            durationMin: attendedMinutes,
            verified: isVerified,
            zoomUserEmail: p.email,
            joinTime: p.joinTime ? new Date(p.joinTime) : new Date(),
          },
        });
        reportResults.push(record);
      } catch {
        reportResults.push({
          liveClassId: liveId,
          userId,
          email: p.email,
          durationMin: attendedMinutes,
          verified: isVerified,
        });
      }
    }

    return ApiResponse.success(
      res,
      { verifiedCount: reportResults.filter((r) => r.verified).length, report: reportResults },
      'Zoom attendance report ingested and verified.'
    );
  } catch (error) {
    return ApiResponse.error(res, 'Failed to ingest Zoom attendance report', 500, error);
  }
});

// Admin: Get Attendance Report for a Live Session
router.get('/:courseId/live-classes/:liveId/report', requireAuth, requireAdmin, async (req: Request, res: Response) => {
  try {
    const { liveId } = req.params;
    try {
      const records = await prisma.liveAttendance.findMany({
        where: { liveClassId: liveId as string },
        include: { user: { select: { name: true, email: true, college: true } } },
      });
      return ApiResponse.success(res, records);
    } catch {
      return ApiResponse.success(res, []);
    }
  } catch (error) {
    return ApiResponse.error(res, 'Failed to fetch attendance report', 500, error);
  }
});

// ==========================================
// ASSIGNMENT & SUBMISSION MANAGEMENT
// ==========================================

// Helper: Secure file validation for submissions (allowed extensions and size)
export const validateSubmissionFile = (fileName: string, mimeType?: string, sizeBytes?: number) => {
  const allowedExtensions = ['.pdf', '.zip', '.tar.gz', '.docx', '.pptx', '.ipynb', '.py', '.js', '.ts', '.java', '.cpp', '.png', '.jpg'];
  const ext = fileName.slice(((fileName.lastIndexOf('.') - 1) >>> 0) + 2).toLowerCase();
  if (!allowedExtensions.includes(`.${ext}`)) {
    return { valid: false, message: `Disallowed file format .${ext}. Permitted formats: ${allowedExtensions.join(', ')}` };
  }
  // Max file size: 25MB
  if (sizeBytes && sizeBytes > 25 * 1024 * 1024) {
    return { valid: false, message: 'File size exceeds maximum permitted limit of 25MB' };
  }
  return { valid: true };
};

// Admin: Create Assignment for an Internship
router.post('/:courseId/assignments', requireAuth, requireAdmin, async (req: Request, res: Response) => {
  try {
    const courseId = req.params.courseId as string;
    const {
      title,
      description,
      dueDate,
      maxMarks,
      moduleId,
      attachments,
      allowedFormats,
      resubmissionPolicy,
      maxAttempts,
      isPublished,
    } = req.body;

    if (!title || !description || !dueDate) {
      return ApiResponse.badRequest(res, 'Title, description, and due date are required');
    }

    const newAssignment: any = {
      id: `asg-${Date.now()}`,
      courseId,
      moduleId: moduleId || null,
      title,
      description,
      attachments: attachments ? (typeof attachments === 'string' ? attachments : JSON.stringify(attachments)) : null,
      dueDate: new Date(dueDate).toISOString(),
      maxMarks: Number(maxMarks) || 100,
      allowedFormats: allowedFormats || 'GITHUB_LINK,FILE_UPLOAD,TEXT_ENTRY',
      resubmissionPolicy: resubmissionPolicy || 'ALLOWED_AFTER_REVIEW',
      maxAttempts: Number(maxAttempts) || 3,
      isPublished: isPublished !== undefined ? Boolean(isPublished) : true,
      submissionsCount: 0,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    const data = getOrCreateClassroomData(courseId);
    if (!data.assignments) data.assignments = [];
    data.assignments.push(newAssignment);

    try {
      await prisma.assignment.create({
        data: {
          id: newAssignment.id,
          title: newAssignment.title,
          description: newAssignment.description,
          attachments: newAssignment.attachments,
          dueDate: new Date(newAssignment.dueDate),
          maxMarks: newAssignment.maxMarks,
          allowedFormats: newAssignment.allowedFormats,
          resubmissionPolicy: newAssignment.resubmissionPolicy,
          maxAttempts: newAssignment.maxAttempts,
          isPublished: newAssignment.isPublished,
          moduleId: newAssignment.moduleId,
          courseId,
        },
      });
    } catch { }

    if (newAssignment.isPublished) {
      const { visibilityScope, batchId, targetStudentIds } = req.body;
      const resolvedScope = visibilityScope || (batchId ? 'BATCH' : 'COURSE');
      if (resolvedScope !== 'COURSE') {
        await setEventVisibilityRule('ASSIGNMENT', newAssignment.id, {
          scope: resolvedScope,
          batchId: batchId || null,
          studentIds: Array.isArray(targetStudentIds) ? targetStudentIds : [],
        });
      }
      await notifyEnrolledCourseStudents({
        courseId,
        type: 'ASSIGNMENT_DEADLINE',
        title: `New Assignment: ${newAssignment.title}`,
        message: `Due on ${new Date(newAssignment.dueDate).toLocaleDateString('en-IN')} (${newAssignment.maxMarks} marks).`,
        link: '/student/calendar',
        dedupePrefix: `assignment:${newAssignment.id}`,
        scope: resolvedScope,
        batchId: batchId || null,
        studentIds: Array.isArray(targetStudentIds) ? targetStudentIds : [],
      });
    }

    return ApiResponse.created(res, newAssignment, 'Assignment created and published successfully.');
  } catch (error) {
    return ApiResponse.error(res, 'Failed to create assignment', 500, error);
  }
});

// Admin: Edit Assignment
router.put('/:courseId/assignments/:asgId', requireAuth, requireAdmin, async (req: Request, res: Response) => {
  try {
    const { courseId, asgId } = req.params;
    const {
      title,
      description,
      dueDate,
      maxMarks,
      moduleId,
      attachments,
      allowedFormats,
      resubmissionPolicy,
      maxAttempts,
      isPublished,
    } = req.body;

    const data = getOrCreateClassroomData(courseId as string);
    let asg = data.assignments?.find((a: any) => a.id === asgId);
    if (!asg) {
      try {
        const dbAsg = await prisma.assignment.findUnique({ where: { id: asgId as string } });
        if (dbAsg) {
          asg = { ...dbAsg, dueDate: dbAsg.dueDate.toISOString() };
          if (!data.assignments) data.assignments = [];
          data.assignments.push(asg);
        }
      } catch {}
    }
    if (!asg) return ApiResponse.notFound(res, 'Assignment not found');

    const prevDueDate = asg.dueDate;

    if (title) asg.title = title;
    if (description) asg.description = description;
    if (dueDate) asg.dueDate = new Date(dueDate).toISOString();
    if (maxMarks !== undefined) asg.maxMarks = Number(maxMarks);
    if (moduleId !== undefined) asg.moduleId = moduleId;
    if (attachments !== undefined) {
      asg.attachments = typeof attachments === 'string' ? attachments : attachments ? JSON.stringify(attachments) : null;
    }
    if (allowedFormats) asg.allowedFormats = allowedFormats;
    if (resubmissionPolicy) asg.resubmissionPolicy = resubmissionPolicy;
    if (maxAttempts !== undefined) asg.maxAttempts = Number(maxAttempts);
    if (isPublished !== undefined) asg.isPublished = Boolean(isPublished);
    asg.updatedAt = new Date().toISOString();

    try {
      await prisma.assignment.update({
        where: { id: asgId as string },
        data: {
          title: asg.title,
          description: asg.description,
          dueDate: new Date(asg.dueDate),
          maxMarks: asg.maxMarks,
          moduleId: asg.moduleId,
          attachments: asg.attachments,
          allowedFormats: asg.allowedFormats,
          resubmissionPolicy: asg.resubmissionPolicy,
          maxAttempts: asg.maxAttempts,
          isPublished: asg.isPublished,
        },
      });
    } catch {}

    const { visibilityScope, batchId, targetStudentIds } = req.body;
    if (visibilityScope !== undefined || batchId !== undefined || targetStudentIds !== undefined) {
      await setEventVisibilityRule('ASSIGNMENT', asgId as string, {
        scope: visibilityScope || (batchId ? 'BATCH' : 'COURSE'),
        batchId: batchId || null,
        studentIds: Array.isArray(targetStudentIds) ? targetStudentIds : [],
      });
    }

    if (dueDate && new Date(prevDueDate).getTime() !== new Date(asg.dueDate).getTime()) {
      await notifyEnrolledCourseStudents({
        courseId: courseId as string,
        type: 'ASSIGNMENT_DEADLINE',
        title: `Assignment Deadline Updated: ${asg.title}`,
        message: `New due date: ${new Date(asg.dueDate).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })} IST.`,
        link: '/student/calendar',
        dedupePrefix: `assignment:${asgId}:deadline:${Date.now()}`,
        scope: visibilityScope || (batchId ? 'BATCH' : 'COURSE'),
        batchId: batchId || null,
        studentIds: Array.isArray(targetStudentIds) ? targetStudentIds : [],
      });
    }

    return ApiResponse.success(res, asg, 'Assignment updated successfully.');
  } catch (error) {
    return ApiResponse.error(res, 'Failed to update assignment', 500, error);
  }
});

// Admin: Delete Assignment
router.delete('/:courseId/assignments/:asgId', requireAuth, requireAdmin, async (req: Request, res: Response) => {
  try {
    const { courseId, asgId } = req.params;
    const data = getOrCreateClassroomData(courseId as string);
    if (data.assignments) {
      data.assignments = data.assignments.filter((a: any) => a.id !== asgId);
    }

    try {
      await prisma.assignment.delete({ where: { id: asgId as string } });
    } catch {}
    await deleteEventVisibilityRule('ASSIGNMENT', asgId as string);

    return ApiResponse.success(res, null, 'Assignment deleted.');
  } catch (error) {
    return ApiResponse.error(res, 'Failed to delete assignment', 500, error);
  }
});

// Student & Admin: Get All Submissions for an Assignment
router.get('/:courseId/assignments/:asgId/submissions', requireAuth, requireEnrolledOrAdmin, async (req: Request, res: Response) => {
  try {
    const { asgId } = req.params;
    const userId = (req as any).user.id;
    const userRole = (req as any).user.role;

    // If student, strictly restrict to authenticated student identity (no query param spoofing)
    const whereClause: any = { assignmentId: asgId as string };
    if (userRole !== 'ADMIN') {
      whereClause.userId = userId;
    }

    try {
      const submissions = await prisma.submission.findMany({
        where: whereClause,
        include: {
          user: {
            select: { id: true, name: true, email: true, college: true, avatar: true },
          },
        },
        orderBy: { submittedAt: 'desc' },
      });
      return ApiResponse.success(res, submissions);
    } catch {
      return ApiResponse.success(res, []);
    }
  } catch (error) {
    return ApiResponse.error(res, 'Failed to fetch assignment submissions', 500, error);
  }
});

// Student: Submit or Resubmit Assignment
router.post('/:courseId/assignments/:asgId/submit', requireAuth, requireEnrolledOrAdmin, async (req: Request, res: Response) => {
  try {
    const { courseId, asgId } = req.params;
    const userId = (req as any).user.id;
    const {
      githubUrl,
      liveUrl,
      textEntry,
      fileUrl,
      fileName,
      fileSize,
      notes,
    } = req.body;

    if (!userId) {
      return ApiResponse.badRequest(res, 'Authentication required to submit assignments');
    }

    // Verify assignment existence and resubmission policy
    let assignment: any = null;
    try {
      assignment = await prisma.assignment.findUnique({
        where: { id: asgId as string },
        include: { submissions: { where: { userId } } },
      });
    } catch {}

    const data = getOrCreateClassroomData(courseId as string);
    if (!assignment) {
      assignment = data.assignments?.find((a: any) => a.id === asgId) || {
        id: asgId,
        title: 'Project Assignment',
        dueDate: new Date(Date.now() + 7 * 86400000).toISOString(),
        resubmissionPolicy: 'ALLOWED_AFTER_REVIEW',
        maxAttempts: 3,
        submissions: [],
      };
    }

    // Check past submissions by this student
    const priorSubmissions = assignment.submissions || [];
    const attemptCount = priorSubmissions.length;

    // Resubmission policy check
    if (attemptCount > 0) {
      if (assignment.resubmissionPolicy === 'NOT_ALLOWED') {
        return ApiResponse.badRequest(res, 'Resubmissions are not permitted for this assignment.');
      }
      if (assignment.resubmissionPolicy === 'ALLOWED_UNTIL_DEADLINE') {
        if (new Date() > new Date(assignment.dueDate)) {
          return ApiResponse.badRequest(res, 'Resubmissions are closed as the deadline has elapsed.');
        }
      }
      if (attemptCount >= (assignment.maxAttempts || 3)) {
        return ApiResponse.badRequest(res, `Maximum attempt limit (${assignment.maxAttempts || 3}) reached.`);
      }
    }

    // Validate uploaded file if present
    if (fileName) {
      const fileValidation = validateSubmissionFile(fileName);
      if (!fileValidation.valid) {
        return ApiResponse.badRequest(res, fileValidation.message);
      }
    }

    // Determine initial status: SUBMITTED or LATE if past due date
    const isLate = new Date() > new Date(assignment.dueDate);
    const initialStatus = isLate ? 'LATE' : 'SUBMITTED';

    const newSub: any = {
      id: `sub-${Date.now()}`,
      assignmentId: asgId,
      userId,
      attemptNumber: attemptCount + 1,
      githubUrl: githubUrl || null,
      liveUrl: liveUrl || null,
      textEntry: textEntry || null,
      fileUrl: fileUrl || null,
      fileName: fileName || null,
      fileSize: fileSize || null,
      notes: notes || null,
      score: null,
      feedback: null,
      status: initialStatus,
      submittedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    try {
      const created = await prisma.submission.create({
        data: {
          id: newSub.id,
          assignmentId: asgId as string,
          userId,
          attemptNumber: newSub.attemptNumber,
          githubUrl: newSub.githubUrl,
          liveUrl: newSub.liveUrl,
          textEntry: newSub.textEntry,
          fileUrl: newSub.fileUrl,
          fileName: newSub.fileName,
          fileSize: newSub.fileSize,
          notes: newSub.notes,
          status: newSub.status as any,
          submittedAt: new Date(newSub.submittedAt),
        },
      });
      await notifyUser({
        userId,
        type: 'SUBMISSION_CONFIRMATION',
        title: `Submission Received (Attempt #${newSub.attemptNumber})`,
        message: `Your submission for assignment ${asgId} was received.`,
        link: `/classroom/${courseId}`,
        dedupeKey: `submission:${created.id}:confirmed`,
      });
      return ApiResponse.created(res, created, `Assignment submitted successfully! (Attempt #${newSub.attemptNumber})`);
    } catch {
      return ApiResponse.created(res, newSub, `Assignment submitted successfully! (Attempt #${newSub.attemptNumber})`);
    }
  } catch (error) {
    return ApiResponse.error(res, 'Failed to submit assignment', 500, error);
  }
});

// Admin: Grade & Evaluate Submission (Accept, Reject, Request Revision, Add Marks & Feedback)
router.put('/:courseId/submissions/:submissionId/grade', requireAuth, requireAdmin, async (req: Request, res: Response) => {
  try {
    const { submissionId } = req.params;
    const {
      score,
      feedback,
      status, // ACCEPTED, REJECTED, NEEDS_REVISION, UNDER_REVIEW
    } = req.body;

    const reviewerName = (req as any).user?.fullName || (req as any).user?.name || 'Senior Technical Evaluator';

    const validStatuses = ['SUBMITTED', 'UNDER_REVIEW', 'ACCEPTED', 'NEEDS_REVISION', 'REJECTED', 'LATE'];
    if (status && !validStatuses.includes(status)) {
      return ApiResponse.badRequest(res, `Invalid status. Must be one of: ${validStatuses.join(', ')}`);
    }

    try {
      const updated = await prisma.submission.update({
        where: { id: submissionId as string },
        data: {
          score: score !== undefined ? Number(score) : undefined,
          feedback: feedback !== undefined ? feedback : undefined,
          status: status ? (status as any) : undefined,
          evaluatedBy: reviewerName,
          gradedAt: new Date(),
        },
        include: {
          user: { select: { name: true, email: true } },
          assignment: { select: { title: true, maxMarks: true, courseId: true } },
        },
      });

      await notifyUser({
        userId: updated.userId,
        type: 'EVALUATION',
        title: `Submission Evaluated: ${updated.assignment.title}`,
        message: `Status: ${updated.status}${updated.score !== null ? ` • Score: ${updated.score}/${updated.assignment.maxMarks}` : ''}`,
        link: `/classroom/${updated.assignment.courseId}`,
        dedupeKey: `evaluation:${updated.id}:${updated.status}:${updated.score ?? 'na'}`,
      });

      return ApiResponse.success(res, updated, 'Submission evaluation recorded.');
    } catch {
      return ApiResponse.success(
        res,
        {
          id: submissionId,
          score: Number(score),
          feedback,
          status,
          evaluatedBy: reviewerName,
          gradedAt: new Date().toISOString(),
        },
        'Submission evaluation recorded.'
      );
    }
  } catch (error) {
    return ApiResponse.error(res, 'Failed to grade submission', 500, error);
  }
});

// ==========================================
// STUDY MATERIALS & GOOGLE DRIVE INTEGRATION
// ==========================================

// Helper to extract Google Drive file or folder ID
export const extractDriveFileId = (urlOrId?: string): string => {
  if (!urlOrId) return `drive-${Date.now()}`;
  const trimmed = urlOrId.trim();
  // Match /file/d/ID or id=ID or /folders/ID
  const match = trimmed.match(/(?:\/d\/|id=|\/folders\/)([a-zA-Z0-9_-]{25,})/);
  if (match) return match[1];
  // If alphanumeric and at least 25 characters, likely raw Drive ID
  if (/^[a-zA-Z0-9_-]{25,}$/.test(trimmed)) return trimmed;
  return `drive-${Date.now()}`;
};

// Admin: Add or Register Google Drive Study Material
router.post('/:courseId/resources', requireAuth, requireAdmin, async (req: Request, res: Response) => {
  try {
    const courseId = req.params.courseId as string;
    const {
      title,
      description,
      category,
      fileUrl,
      downloadUrl,
      driveFileId,
      mimeType,
      fileSize,
      isPublished,
      moduleId,
    } = req.body;

    if (!title || !fileUrl) {
      return ApiResponse.badRequest(res, 'Title and file / drive URL are required');
    }

    const resolvedDriveId = driveFileId || extractDriveFileId(fileUrl);
    const standardViewUrl = fileUrl.includes('drive.google.com')
      ? fileUrl
      : `https://drive.google.com/file/d/${resolvedDriveId}/view`;
    const standardDownloadUrl = downloadUrl || `https://drive.google.com/uc?export=download&id=${resolvedDriveId}`;

    const data = getOrCreateClassroomData(courseId);
    if (!data.resources) data.resources = [];

    // Deduplication check: Do not upload or register the same Drive file repeatedly
    const existing = data.resources.find((r: any) => r.driveFileId === resolvedDriveId);
    if (existing) {
      return ApiResponse.success(res, existing, 'Existing resource reference reused (avoided duplicate upload).');
    }

    const newResource = {
      id: `res-${Date.now()}`,
      courseId,
      title,
      description: description || '',
      category: category || 'PDF',
      fileUrl: standardViewUrl,
      downloadUrl: standardDownloadUrl,
      driveFileId: resolvedDriveId,
      mimeType: mimeType || 'application/pdf',
      fileSize: fileSize || '2.5 MB',
      isPublished: isPublished !== undefined ? Boolean(isPublished) : true,
      moduleId: moduleId || null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    data.resources.push(newResource);

    try {
      await prisma.resource.create({
        data: {
          id: newResource.id,
          title: newResource.title,
          description: newResource.description,
          category: newResource.category as any,
          fileUrl: newResource.fileUrl,
          downloadUrl: newResource.downloadUrl,
          driveFileId: newResource.driveFileId,
          mimeType: newResource.mimeType,
          fileSize: newResource.fileSize,
          isPublished: newResource.isPublished,
          moduleId: newResource.moduleId,
          courseId,
        },
      });
    } catch {}

    return ApiResponse.created(res, newResource, 'Study material registered successfully.');
  } catch (error) {
    return ApiResponse.error(res, 'Failed to add study material', 500, error);
  }
});

// Admin: Update Study Material
router.put('/:courseId/resources/:resourceId', requireAuth, requireAdmin, async (req: Request, res: Response) => {
  try {
    const { courseId, resourceId } = req.params;
    const {
      title,
      description,
      category,
      fileUrl,
      downloadUrl,
      isPublished,
      moduleId,
    } = req.body;

    const data = getOrCreateClassroomData(courseId as string);
    const resItem = data.resources?.find((r: any) => r.id === resourceId);
    if (!resItem) return ApiResponse.notFound(res, 'Study material not found');

    if (title) resItem.title = title;
    if (description !== undefined) resItem.description = description;
    if (category) resItem.category = category;
    if (fileUrl) {
      resItem.fileUrl = fileUrl;
      resItem.driveFileId = extractDriveFileId(fileUrl);
    }
    if (downloadUrl) resItem.downloadUrl = downloadUrl;
    if (isPublished !== undefined) resItem.isPublished = Boolean(isPublished);
    if (moduleId !== undefined) resItem.moduleId = moduleId;
    resItem.updatedAt = new Date().toISOString();

    try {
      await prisma.resource.update({
        where: { id: resourceId as string },
        data: {
          title: resItem.title,
          description: resItem.description,
          category: resItem.category as any,
          fileUrl: resItem.fileUrl,
          downloadUrl: resItem.downloadUrl,
          isPublished: resItem.isPublished,
          moduleId: resItem.moduleId,
        },
      });
    } catch {}

    return ApiResponse.success(res, resItem, 'Study material updated.');
  } catch (error) {
    return ApiResponse.error(res, 'Failed to update study material', 500, error);
  }
});

// Admin: Delete Study Material
router.delete('/:courseId/resources/:resourceId', requireAuth, requireAdmin, async (req: Request, res: Response) => {
  try {
    const { courseId, resourceId } = req.params;
    const data = getOrCreateClassroomData(courseId as string);
    if (data.resources) {
      data.resources = data.resources.filter((r: any) => r.id !== resourceId);
    }

    try {
      await prisma.resource.delete({ where: { id: resourceId as string } });
    } catch {}

    return ApiResponse.success(res, null, 'Study material removed.');
  } catch (error) {
    return ApiResponse.error(res, 'Failed to delete study material', 500, error);
  }
});

// Student / Admin: Get Filtered Study Materials
router.get('/:courseId/resources', requireAuth, requireEnrolledOrAdmin, async (req: Request, res: Response) => {
  try {
    const { courseId } = req.params;
    const { category, moduleId } = req.query;

    const data = getOrCreateClassroomData(courseId as string);
    let list = [...(data.resources || [])];

    // Filter by published status for students
    const userRole = (req as any).user?.role;
    if (userRole === 'STUDENT') {
      list = list.filter((r: any) => r.isPublished);
    }

    if (category && category !== 'ALL') {
      list = list.filter((r: any) => r.category === category);
    }

    if (moduleId && moduleId !== 'ALL') {
      list = list.filter((r: any) => r.moduleId === moduleId);
    }

    return ApiResponse.success(res, list);
  } catch (error) {
    return ApiResponse.error(res, 'Failed to fetch study materials', 500, error);
  }
});

// ==========================================
// MODULES & LESSONS (YouTube Unlisted Recorded Lectures)
// ==========================================

// Helper to extract YouTube video ID from various URL formats
export const extractYouTubeId = (urlOrId?: string): string => {
  if (!urlOrId) return 'dQw4w9WgXcQ';
  const trimmed = urlOrId.trim();
  // If it's already an 11-char ID
  if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) return trimmed;
  // Match youtube.com/watch?v=ID or youtu.be/ID or youtube.com/embed/ID
  const match = trimmed.match(/(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|watch\?v=|watch\?.+&v=))([\w-]{11})/);
  return match ? match[1] : trimmed;
};

// Admin: Create Curriculum Module / Week
router.post('/:courseId/modules', requireAuth, requireAdmin, async (req: Request, res: Response) => {
  try {
    const courseId = req.params.courseId as string;
    const { title, description, order } = req.body;

    if (!title) {
      return ApiResponse.badRequest(res, 'Module title is required');
    }

    const newModule = {
      id: `mod-${Date.now()}`,
      title,
      description: description || '',
      order: Number(order) || 1,
      courseId,
      lessons: [],
      createdAt: new Date().toISOString(),
    };

    const data = getOrCreateClassroomData(courseId);
    if (!data.modules) data.modules = [];
    data.modules.push(newModule);

    try {
      await prisma.module.create({
        data: {
          id: newModule.id,
          title,
          description: description || '',
          order: Number(order) || 1,
          courseId,
        },
      });
    } catch {}

    return ApiResponse.created(res, newModule, 'Curriculum module added.');
  } catch (error) {
    return ApiResponse.error(res, 'Failed to create module', 500, error);
  }
});

// Admin: Create Recorded Lecture (YouTube Unlisted)
router.post('/:courseId/modules/:moduleId/lessons', requireAuth, requireAdmin, async (req: Request, res: Response) => {
  try {
    const courseId = req.params.courseId as string;
    const moduleId = req.params.moduleId as string;
    const {
      title,
      description,
      youtubeId,
      videoUrl,
      thumbnail,
      documentUrl,
      notes,
      resources,
      duration,
      order,
      isPublished,
      batchId,
    } = req.body;

    if (!title) {
      return ApiResponse.badRequest(res, 'Lesson title is required');
    }

    const finalYouTubeId = extractYouTubeId(youtubeId || videoUrl);
    const finalVideoUrl = `https://www.youtube-nocookie.com/embed/${finalYouTubeId}`;
    const autoThumbnail = thumbnail || `https://img.youtube.com/vi/${finalYouTubeId}/hqdefault.jpg`;

    const newLesson = {
      id: `les-${Date.now()}`,
      moduleId,
      title,
      description: description || '',
      youtubeId: finalYouTubeId,
      videoUrl: finalVideoUrl,
      thumbnail: autoThumbnail,
      documentUrl: documentUrl || null,
      notes: notes || null,
      resources: typeof resources === 'string' ? resources : resources ? JSON.stringify(resources) : null,
      duration: Number(duration) || 30,
      order: Number(order) || 1,
      isPublished: isPublished !== undefined ? Boolean(isPublished) : true,
      batchId: batchId || null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    const data = getOrCreateClassroomData(courseId);
    if (data.modules) {
      const targetMod = data.modules.find((m: any) => m.id === moduleId);
      if (targetMod) {
        if (!targetMod.lessons) targetMod.lessons = [];
        targetMod.lessons.push(newLesson);
      }
    }

    try {
      await prisma.lesson.create({
        data: {
          id: newLesson.id,
          title,
          description: newLesson.description,
          youtubeId: newLesson.youtubeId,
          videoUrl: newLesson.videoUrl,
          thumbnail: newLesson.thumbnail,
          documentUrl: newLesson.documentUrl,
          notes: newLesson.notes,
          resources: newLesson.resources,
          duration: newLesson.duration,
          order: newLesson.order,
          isPublished: newLesson.isPublished,
          batchId: newLesson.batchId,
          moduleId,
        },
      });
    } catch {}

    if (newLesson.isPublished) {
      await notifyEnrolledCourseStudents({
        courseId,
        type: 'NEW_LECTURE',
        title: `New Lecture Uploaded: ${title}`,
        message: `A new recorded lecture "${title}" has been published to your classroom.`,
        link: `/classroom/${courseId}`,
        dedupePrefix: `lecture:${newLesson.id}`,
      });
    }

    return ApiResponse.created(res, newLesson, 'Recorded lecture added successfully.');
  } catch (error) {
    return ApiResponse.error(res, 'Failed to create lesson', 500, error);
  }
});

// Admin: Update Recorded Lecture
router.put('/:courseId/modules/:moduleId/lessons/:lessonId', requireAuth, requireAdmin, async (req: Request, res: Response) => {
  try {
    const courseId = req.params.courseId as string;
    const moduleId = req.params.moduleId as string;
    const lessonId = req.params.lessonId as string;
    const {
      title,
      description,
      youtubeId,
      videoUrl,
      thumbnail,
      documentUrl,
      notes,
      resources,
      duration,
      order,
      isPublished,
      batchId,
    } = req.body;

    const data = getOrCreateClassroomData(courseId);
    const targetMod = data.modules?.find((m: any) => m.id === moduleId);
    const lesson = targetMod?.lessons?.find((l: any) => l.id === lessonId);
    if (!lesson) return ApiResponse.notFound(res, 'Lecture not found');

    if (title) lesson.title = title;
    if (description !== undefined) lesson.description = description;
    if (youtubeId || videoUrl) {
      lesson.youtubeId = extractYouTubeId(youtubeId || videoUrl);
      lesson.videoUrl = `https://www.youtube-nocookie.com/embed/${lesson.youtubeId}`;
      if (!thumbnail) lesson.thumbnail = `https://img.youtube.com/vi/${lesson.youtubeId}/hqdefault.jpg`;
    }
    if (thumbnail) lesson.thumbnail = thumbnail;
    if (documentUrl !== undefined) lesson.documentUrl = documentUrl;
    if (notes !== undefined) lesson.notes = notes;
    if (resources !== undefined) {
      lesson.resources = typeof resources === 'string' ? resources : resources ? JSON.stringify(resources) : null;
    }
    if (duration !== undefined) lesson.duration = Number(duration);
    if (order !== undefined) lesson.order = Number(order);
    if (isPublished !== undefined) lesson.isPublished = Boolean(isPublished);
    if (batchId !== undefined) lesson.batchId = batchId;
    lesson.updatedAt = new Date().toISOString();

    try {
      await prisma.lesson.update({
        where: { id: lessonId },
        data: {
          title: lesson.title,
          description: lesson.description,
          youtubeId: lesson.youtubeId,
          videoUrl: lesson.videoUrl,
          thumbnail: lesson.thumbnail,
          documentUrl: lesson.documentUrl,
          notes: lesson.notes,
          resources: lesson.resources,
          duration: lesson.duration,
          order: lesson.order,
          isPublished: lesson.isPublished,
          batchId: lesson.batchId,
        },
      });
    } catch {}

    return ApiResponse.success(res, lesson, 'Recorded lecture updated successfully.');
  } catch (error) {
    return ApiResponse.error(res, 'Failed to update lesson', 500, error);
  }
});

// Admin: Delete Recorded Lecture
router.delete('/:courseId/modules/:moduleId/lessons/:lessonId', requireAuth, requireAdmin, async (req: Request, res: Response) => {
  try {
    const courseId = req.params.courseId as string;
    const moduleId = req.params.moduleId as string;
    const lessonId = req.params.lessonId as string;

    const data = getOrCreateClassroomData(courseId);
    const targetMod = data.modules?.find((m: any) => m.id === moduleId);
    if (targetMod && targetMod.lessons) {
      targetMod.lessons = targetMod.lessons.filter((l: any) => l.id !== lessonId);
    }

    try {
      await prisma.lesson.delete({ where: { id: lessonId } });
    } catch {}

    return ApiResponse.success(res, null, 'Recorded lecture deleted.');
  } catch (error) {
    return ApiResponse.error(res, 'Failed to delete lesson', 500, error);
  }
});

// Student: Mark Lecture Complete / Save Progress
router.post('/:courseId/lessons/:lessonId/progress', requireAuth, requireEnrolledOrAdmin, async (req: Request, res: Response) => {
  try {
    const lessonId = req.params.lessonId as string;
    const userId = (req as any).user.id;
    const { completed } = req.body;
    const isCompleted = completed !== undefined ? Boolean(completed) : true;

    try {
      if (userId && userId !== 'guest') {
        const savedProgress = await prisma.progress.upsert({
          where: {
            userId_lessonId: {
              userId,
              lessonId,
            },
          },
          update: {
            completed: isCompleted,
            completedAt: isCompleted ? new Date() : null,
          },
          create: {
            userId,
            lessonId,
            completed: isCompleted,
            completedAt: isCompleted ? new Date() : null,
          },
        });
        return ApiResponse.success(res, savedProgress, 'Lecture progress saved.');
      }
    } catch {}

    return ApiResponse.success(res, { lessonId, userId, completed: isCompleted }, 'Lecture progress saved.');
  } catch (error) {
    return ApiResponse.error(res, 'Failed to save lecture progress', 500, error);
  }
});

// Student: Get Completed Lesson IDs for a course
router.get('/:courseId/progress', requireAuth, requireEnrolledOrAdmin, async (req: Request, res: Response) => {
  try {
    const authUser = (req as any).user as { id: string; role: string };
    const userId = authUser.role === 'ADMIN' && req.query.userId ? (req.query.userId as string) : authUser.id;
    if (!userId) {
      return ApiResponse.success(res, { completedLessonIds: [] });
    }

    try {
      const progressRecords = await prisma.progress.findMany({
        where: {
          userId,
          completed: true,
        },
        select: { lessonId: true },
      });
      const completedLessonIds = progressRecords.map((p) => p.lessonId);
      return ApiResponse.success(res, { completedLessonIds });
    } catch {
      return ApiResponse.success(res, { completedLessonIds: [] });
    }
  } catch (error) {
    return ApiResponse.error(res, 'Failed to fetch student progress', 500, error);
  }
});

// ==========================================
// REAL ACTIVITY PROGRESS & COMPLETION CRITERIA
// ==========================================

// Student / Admin: Get Comprehensive Multi-Factor Real Activity Progress
router.get('/:courseId/progress/overview', requireAuth, requireEnrolledOrAdmin, async (req: Request, res: Response) => {
  try {
    const courseId = req.params.courseId as string;
    const authUser = (req as any).user as { id: string; role: string };
    const userId = authUser.role === 'ADMIN' && req.query.userId ? (req.query.userId as string) : authUser.id;
    
    const progress = await calculateStudentCourseProgress(courseId, userId);
    return ApiResponse.success(res, progress);
  } catch (error) {
    return ApiResponse.error(res, 'Failed to compute internship progress breakdown', 500, error);
  }
});

// Admin: Configure Completion Criteria for an Internship
router.put('/:courseId/completion-criteria', requireAuth, requireAdmin, async (req: Request, res: Response) => {
  try {
    const courseId = req.params.courseId as string;
    const {
      minLecturePercent,
      minAssignmentPass,
      minAttendancePercent,
      requireProjectPass,
      weightLecture,
      weightAssignment,
      weightAttendance,
      weightProject,
    } = req.body;

    const payload = {
      courseId,
      minLecturePercent: minLecturePercent !== undefined ? Number(minLecturePercent) : 80,
      minAssignmentPass: minAssignmentPass !== undefined ? Number(minAssignmentPass) : 70,
      minAttendancePercent: minAttendancePercent !== undefined ? Number(minAttendancePercent) : 60,
      requireProjectPass: requireProjectPass !== undefined ? Boolean(requireProjectPass) : true,
      weightLecture: weightLecture !== undefined ? Number(weightLecture) : 20,
      weightAssignment: weightAssignment !== undefined ? Number(weightAssignment) : 35,
      weightAttendance: weightAttendance !== undefined ? Number(weightAttendance) : 15,
      weightProject: weightProject !== undefined ? Number(weightProject) : 30,
    };

    try {
      const updated = await prisma.completionCriteria.upsert({
        where: { courseId },
        update: payload,
        create: payload,
      });
      return ApiResponse.success(res, updated, 'Completion requirements updated.');
    } catch {
      return ApiResponse.success(res, payload, 'Completion requirements saved.');
    }
  } catch (error) {
    return ApiResponse.error(res, 'Failed to save completion requirements', 500, error);
  }
});

// ==========================================
// INTERNSHIP PROJECTS & SUBMISSION MANAGEMENT
// ==========================================

// Admin: Create Project for an Internship
router.post('/:courseId/projects', requireAuth, requireAdmin, async (req: Request, res: Response) => {
  try {
    const courseId = req.params.courseId as string;
    const {
      title,
      description,
      requirements,
      instructions,
      milestones,
      deadline,
      maxMarks,
      resources,
      status,
    } = req.body;

    if (!title || !description) {
      return ApiResponse.badRequest(res, 'Project title and description are required');
    }

    const newProject: any = {
      id: `proj-${Date.now()}`,
      courseId,
      title,
      description,
      requirements: requirements || null,
      instructions: instructions || null,
      milestones: milestones ? (typeof milestones === 'string' ? milestones : JSON.stringify(milestones)) : null,
      deadline: deadline ? new Date(deadline).toISOString() : null,
      maxMarks: Number(maxMarks) || 100,
      resources: resources ? (typeof resources === 'string' ? resources : JSON.stringify(resources)) : null,
      status: status || 'PUBLISHED',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    const data = getOrCreateClassroomData(courseId);
    if (!data.projects) data.projects = [];
    data.projects.push(newProject);

    try {
      await prisma.project.create({
        data: {
          id: newProject.id,
          title: newProject.title,
          description: newProject.description,
          requirements: newProject.requirements,
          instructions: newProject.instructions,
          milestones: newProject.milestones,
          deadline: newProject.deadline ? new Date(newProject.deadline) : null,
          maxMarks: newProject.maxMarks,
          resources: newProject.resources,
          status: newProject.status,
          courseId,
        },
      });
    } catch {}

    const { visibilityScope, batchId, targetStudentIds } = req.body;
    const resolvedScope = visibilityScope || (batchId ? 'BATCH' : 'COURSE');
    if (resolvedScope !== 'COURSE') {
      await setEventVisibilityRule('PROJECT', newProject.id, {
        scope: resolvedScope,
        batchId: batchId || null,
        studentIds: Array.isArray(targetStudentIds) ? targetStudentIds : [],
      });
    }

    if (newProject.status === 'PUBLISHED' && newProject.deadline) {
      await notifyEnrolledCourseStudents({
        courseId,
        type: 'ASSIGNMENT_DEADLINE',
        title: `Project Deadline Scheduled: ${newProject.title}`,
        message: `Project due on ${new Date(newProject.deadline).toLocaleDateString('en-IN')}.`,
        link: '/student/calendar',
        dedupePrefix: `project:${newProject.id}`,
        scope: resolvedScope,
        batchId: batchId || null,
        studentIds: Array.isArray(targetStudentIds) ? targetStudentIds : [],
      });
    }

    return ApiResponse.created(res, newProject, 'Project created and published successfully.');
  } catch (error) {
    return ApiResponse.error(res, 'Failed to create project', 500, error);
  }
});

// Admin: Update Project
router.put('/:courseId/projects/:projectId', requireAuth, requireAdmin, async (req: Request, res: Response) => {
  try {
    const { courseId, projectId } = req.params;
    const {
      title,
      description,
      requirements,
      instructions,
      milestones,
      deadline,
      maxMarks,
      resources,
      status,
    } = req.body;

    const data = getOrCreateClassroomData(courseId as string);
    let proj = data.projects?.find((p: any) => p.id === projectId);
    if (!proj) {
      try {
        const dbProj = await prisma.project.findUnique({ where: { id: projectId as string } });
        if (dbProj) {
          proj = { ...dbProj, deadline: dbProj.deadline ? dbProj.deadline.toISOString() : null };
          if (!data.projects) data.projects = [];
          data.projects.push(proj);
        }
      } catch {}
    }
    if (!proj) return ApiResponse.notFound(res, 'Project not found');

    const prevDeadline = proj.deadline;

    if (title) proj.title = title;
    if (description) proj.description = description;
    if (requirements !== undefined) proj.requirements = requirements;
    if (instructions !== undefined) proj.instructions = instructions;
    if (milestones !== undefined) {
      proj.milestones = typeof milestones === 'string' ? milestones : JSON.stringify(milestones);
    }
    if (deadline !== undefined) proj.deadline = deadline ? new Date(deadline).toISOString() : null;
    if (maxMarks !== undefined) proj.maxMarks = Number(maxMarks);
    if (resources !== undefined) {
      proj.resources = typeof resources === 'string' ? resources : JSON.stringify(resources);
    }
    if (status) proj.status = status;
    proj.updatedAt = new Date().toISOString();

    try {
      await prisma.project.update({
        where: { id: projectId as string },
        data: {
          title: proj.title,
          description: proj.description,
          requirements: proj.requirements,
          instructions: proj.instructions,
          milestones: proj.milestones,
          deadline: proj.deadline ? new Date(proj.deadline) : null,
          maxMarks: proj.maxMarks,
          resources: proj.resources,
          status: proj.status,
        },
      });
    } catch {}

    const { visibilityScope, batchId, targetStudentIds } = req.body;
    if (visibilityScope !== undefined || batchId !== undefined || targetStudentIds !== undefined) {
      await setEventVisibilityRule('PROJECT', projectId as string, {
        scope: visibilityScope || (batchId ? 'BATCH' : 'COURSE'),
        batchId: batchId || null,
        studentIds: Array.isArray(targetStudentIds) ? targetStudentIds : [],
      });
    }

    if (deadline !== undefined && prevDeadline !== proj.deadline) {
      await notifyEnrolledCourseStudents({
        courseId: courseId as string,
        type: 'ASSIGNMENT_DEADLINE',
        title: `Project Deadline Updated: ${proj.title}`,
        message: proj.deadline
          ? `New project deadline: ${new Date(proj.deadline).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })} IST.`
          : `Project deadline has been removed.`,
        link: '/student/calendar',
        dedupePrefix: `project:${projectId}:deadline:${Date.now()}`,
        scope: visibilityScope || (batchId ? 'BATCH' : 'COURSE'),
        batchId: batchId || null,
        studentIds: Array.isArray(targetStudentIds) ? targetStudentIds : [],
      });
    }

    return ApiResponse.success(res, proj, 'Project updated successfully.');
  } catch (error) {
    return ApiResponse.error(res, 'Failed to update project', 500, error);
  }
});

// Admin: Delete Project
router.delete('/:courseId/projects/:projectId', requireAuth, requireAdmin, async (req: Request, res: Response) => {
  try {
    const { courseId, projectId } = req.params;
    const data = getOrCreateClassroomData(courseId as string);
    if (data.projects) {
      data.projects = data.projects.filter((p: any) => p.id !== projectId);
    }

    try {
      await prisma.project.delete({ where: { id: projectId as string } });
    } catch {}
    await deleteEventVisibilityRule('PROJECT', projectId as string);

    return ApiResponse.success(res, null, 'Project deleted.');
  } catch (error) {
    return ApiResponse.error(res, 'Failed to delete project', 500, error);
  }
});

// Student & Admin: Get Submissions for a Project
router.get('/:courseId/projects/:projectId/submissions', requireAuth, requireEnrolledOrAdmin, async (req: Request, res: Response) => {
  try {
    const { projectId } = req.params;
    const userId = (req as any).user.id;
    const userRole = (req as any).user.role;

    const whereClause: any = { projectId: projectId as string };
    if (userRole !== 'ADMIN') {
      whereClause.userId = userId;
    }

    try {
      const submissions = await prisma.projectSubmission.findMany({
        where: whereClause,
        include: {
          user: {
            select: { id: true, name: true, email: true, college: true, avatar: true },
          },
        },
        orderBy: { submittedAt: 'desc' },
      });
      return ApiResponse.success(res, submissions);
    } catch {
      return ApiResponse.success(res, []);
    }
  } catch (error) {
    return ApiResponse.error(res, 'Failed to fetch project submissions', 500, error);
  }
});

// Student: Submit Capstone Project
router.post('/:courseId/projects/:projectId/submit', requireAuth, requireEnrolledOrAdmin, async (req: Request, res: Response) => {
  try {
    const { projectId } = req.params;
    const userId = (req as any).user.id;
    const { githubUrl, demoUrl, reportFileUrl, reportFileName, notes } = req.body;

    if (!userId) {
      return ApiResponse.badRequest(res, 'Authentication required to submit project');
    }

    if (!githubUrl && !demoUrl && !reportFileUrl) {
      return ApiResponse.badRequest(res, 'At least one submission element (GitHub, Demo URL, or Report file) is required.');
    }

    const payload: any = {
      projectId: projectId as string,
      userId,
      githubUrl: githubUrl || null,
      demoUrl: demoUrl || null,
      reportFileUrl: reportFileUrl || null,
      reportFileName: reportFileName || null,
      notes: notes || null,
      status: 'SUBMITTED',
      submittedAt: new Date(),
    };

    try {
      const sub = await prisma.projectSubmission.upsert({
        where: {
          projectId_userId: {
            projectId: projectId as string,
            userId,
          },
        },
        update: payload,
        create: payload,
      });
      return ApiResponse.created(res, sub, 'Project submitted for evaluation.');
    } catch {
      return ApiResponse.created(res, { id: `psub-${Date.now()}`, ...payload }, 'Project submitted for evaluation.');
    }
  } catch (error) {
    return ApiResponse.error(res, 'Failed to submit project', 500, error);
  }
});

// Admin: Grade & Evaluate Project Submission
router.put('/:courseId/projects/:projectId/submissions/:subId/grade', requireAuth, requireAdmin, async (req: Request, res: Response) => {
  try {
    const { subId } = req.params;
    const { score, feedback, status } = req.body;

    try {
      const updated = await prisma.projectSubmission.update({
        where: { id: subId as string },
        data: {
          score: score !== undefined ? Number(score) : undefined,
          feedback: feedback !== undefined ? feedback : undefined,
          status: status ? (status as any) : undefined,
          evaluatedAt: new Date(),
        },
      });
      return ApiResponse.success(res, updated, 'Project evaluation saved.');
    } catch {
      return ApiResponse.success(res, { id: subId, score, feedback, status }, 'Project evaluation saved.');
    }
  } catch (error) {
    return ApiResponse.error(res, 'Failed to grade project submission', 500, error);
  }
});

// ==========================================
// AI CONFIGURATION FOR AN INTERNSHIP
// ==========================================
router.put('/:courseId/ai-config', requireAuth, requireAdmin, async (req: Request, res: Response) => {
  try {
    const courseId = req.params.courseId as string;
    const { systemPrompt, knowledgeBase, modelName, temperature, isActive } = req.body;

    const data = getOrCreateClassroomData(courseId);
    data.aiConfig = {
      courseId,
      systemPrompt: systemPrompt || data.aiConfig?.systemPrompt,
      knowledgeBase: knowledgeBase || data.aiConfig?.knowledgeBase,
      modelName: modelName || 'gemini-1.5-pro',
      temperature: Number(temperature) || 0.4,
      isActive: isActive !== undefined ? Boolean(isActive) : true,
      updatedAt: new Date().toISOString(),
    };

    try {
      await prisma.aIConfig.upsert({
        where: { courseId },
        update: data.aiConfig,
        create: { ...data.aiConfig, courseId },
      });
    } catch { }

    return ApiResponse.success(res, data.aiConfig, 'AI Assistant configuration updated.');
  } catch (error) {
    return ApiResponse.error(res, 'Failed to update AI config', 500, error);
  }
});

export default router;
