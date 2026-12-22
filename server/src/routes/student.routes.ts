import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import prisma, { ensureDbReady } from '../config/database';
import { ApiResponse } from '../utils/apiResponse';
import { authenticate, authorize, invalidateAuthCache } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { calculateStudentCourseProgress } from '../services/progress.service';
import { getStudentCalendarEvents } from '../services/calendar.service';

const router = Router();

// Protect all student routes with authentication + strict STUDENT role
router.use((req: Request, res: Response, next: NextFunction) => {
  authenticate(req as any, res, next);
});
router.use((req: Request, res: Response, next: NextFunction) => {
  authorize('STUDENT')(req as any, res, next);
});

const getUser = (req: Request) => (req as any).user;

// ==========================================
// 1. GET STUDENT DASHBOARD SUMMARY (REAL DB)
// ==========================================
router.get('/dashboard', async (req: Request, res: Response) => {
  try {
    const user = getUser(req);
    if (!user) return ApiResponse.unauthorized(res);
    const userId = user.id;

    if (!(await ensureDbReady())) return ApiResponse.success(res, []);

    const enrollments = await prisma.enrollment
      .findMany({
        where: { userId, status: { in: ['ACTIVE', 'COMPLETED'] } },
        include: {
          course: {
            include: {
              instructor: { select: { name: true } },
              modules: {
                include: {
                  lessons: { where: { isPublished: true }, orderBy: { order: 'asc' } },
                },
                orderBy: { order: 'asc' },
              },
            },
          },
        },
        orderBy: { createdAt: 'desc' },
      })
      .catch(() => []);

    const enrolledCourseIds = enrollments.map((e) => e.courseId);

    const [completedLessonsCount, liveClasses, assignments, announcements, recentProgress] =
      await Promise.all([
        prisma.progress.count({ where: { userId, completed: true } }).catch(() => 0),
        enrolledCourseIds.length > 0
          ? prisma.liveClass
              .findMany({
                where: {
                  courseId: { in: enrolledCourseIds },
                  status: { in: ['SCHEDULED', 'LIVE'] },
                  scheduledAt: { gt: new Date() },
                },
                include: { course: { include: { instructor: { select: { name: true } } } } },
                orderBy: { scheduledAt: 'asc' },
                take: 5,
              })
              .catch(() => [])
          : Promise.resolve([]),
        enrolledCourseIds.length > 0
          ? prisma.assignment
              .findMany({
                where: {
                  courseId: { in: enrolledCourseIds },
                  isPublished: true,
                },
                include: {
                  submissions: {
                    where: { userId },
                    orderBy: { submittedAt: 'desc' },
                    take: 1,
                  },
                },
                orderBy: { dueDate: 'asc' },
                take: 5,
              })
              .catch(() => [])
          : Promise.resolve([]),
        enrolledCourseIds.length > 0
          ? prisma.announcement
              .findMany({
                where: {
                  courseId: { in: enrolledCourseIds },
                  status: 'PUBLISHED',
                },
                orderBy: { publishDate: 'desc' },
                take: 5,
              })
              .catch(() => [])
          : Promise.resolve([]),
        prisma.progress
          .findMany({
            where: { userId },
            include: {
              lesson: {
                include: {
                  module: { include: { course: { select: { title: true } } } },
                },
              },
            },
            orderBy: { updatedAt: 'desc' },
            take: 5,
          })
          .catch(() => []),
      ]);

    let totalLessonsCount = 0;
    enrollments.forEach((e) => {
      e.course?.modules?.forEach((m: any) => {
        totalLessonsCount += m.lessons?.length || 0;
      });
    });

    const overallPercentage =
      totalLessonsCount > 0
        ? Math.min(100, Math.round((completedLessonsCount / totalLessonsCount) * 100))
        : 0;

    const upcomingLiveClasses = liveClasses.map((lc: any) => ({
      id: lc.id,
      title: lc.title,
      instructor: lc.course?.instructor?.name || 'Instructor',
      scheduledAt: lc.scheduledAt.toISOString(),
      durationMinutes: lc.durationMin,
      zoomLink: lc.meetingUrl,
    }));

    const pendingAssignments = assignments.map((a: any) => ({
      id: a.id,
      title: a.title,
      dueDate: a.dueDate.toISOString(),
      status: a.submissions?.[0]?.status || 'NOT_STARTED',
    }));

    const formattedAnnouncements = announcements.map((ann: any) => ({
      id: ann.id,
      title: ann.title,
      date: ann.publishDate.toISOString(),
      content: ann.description,
    }));

    const recentlyWatched = recentProgress.map((p: any) => ({
      lessonId: p.lessonId,
      title: p.lesson?.title || 'Lecture',
      courseTitle: p.lesson?.module?.course?.title || 'Internship',
      durationMinutes: p.lesson?.duration || 0,
      progressPercent: p.completed ? 100 : 0,
    }));

    return ApiResponse.success(res, {
      enrolledCount: enrollments.length,
      overallPercentage,
      completedLessonsCount,
      totalLessonsCount,
      enrollments,
      upcomingLiveClasses,
      pendingAssignments,
      announcements: formattedAnnouncements,
      recentlyWatched,
    });
  } catch (error) {
    return ApiResponse.error(res, 'Failed to fetch student dashboard summary', 500, error);
  }
});

// ==========================================
// 2. GET ENROLLED INTERNSHIPS (REAL DB)
// ==========================================
router.get('/internships', async (req: Request, res: Response) => {
  try {
    const user = getUser(req);
    if (!user) return ApiResponse.unauthorized(res);
    if (!(await ensureDbReady())) return ApiResponse.success(res, []);
    const userId = user.id;

    if (!(await ensureDbReady())) return ApiResponse.success(res, []);

    const enrollments = await prisma.enrollment
      .findMany({
        where: { userId },
        include: {
          course: {
            include: {
              instructor: { select: { name: true, avatar: true } },
              modules: {
                include: { lessons: { where: { isPublished: true }, orderBy: { order: 'asc' } } },
                orderBy: { order: 'asc' },
              },
            },
          },
        },
        orderBy: { createdAt: 'desc' },
      })
      .catch(() => []);

    return ApiResponse.success(res, enrollments);
  } catch (error) {
    return ApiResponse.error(res, 'Failed to fetch enrolled internships', 500, error);
  }
});

// ==========================================
// 2B. GET PERSONALIZED STUDENT CALENDAR (REAL DB)
// ==========================================
router.get('/calendar', async (req: Request, res: Response) => {
  try {
    const user = getUser(req);
    if (!user) return ApiResponse.unauthorized(res);

    const courseIdFilter = typeof req.query.courseId === 'string' && req.query.courseId !== 'ALL'
      ? req.query.courseId
      : undefined;
    const typeFilter = typeof req.query.type === 'string' ? req.query.type : undefined;

    const result = await getStudentCalendarEvents({
      studentUserId: user.id,
      courseIdFilter,
      typeFilter,
    });

    return ApiResponse.success(res, result);
  } catch (error) {
    return ApiResponse.error(res, 'Failed to fetch student calendar', 500, error);
  }
});

// ==========================================
// 3. ENROLL IN FREE INTERNSHIP (REAL DB)
// ==========================================
router.post('/enroll', async (req: Request, res: Response) => {
  try {
    const user = getUser(req);
    if (!user) return ApiResponse.unauthorized(res);
    const userId = user.id;

    if (!(await ensureDbReady())) {
      return ApiResponse.error(res, 'Database is currently unavailable. Please start PostgreSQL.', 503);
    }
    const { courseId } = req.body;

    if (!courseId) {
      return ApiResponse.badRequest(res, 'Course ID is required');
    }

    const course = await prisma.course.findUnique({ where: { id: courseId } });
    if (!course) {
      return ApiResponse.notFound(res, 'Internship not found');
    }

    // Security: Prevent free-enrollment bypass on paid internships
    if (!course.isFree && Number(course.price) > 0) {
      return ApiResponse.forbidden(
        res,
        'Paid internships require verified Razorpay payment. Please complete checkout first.'
      );
    }

    const existing = await prisma.enrollment.findUnique({
      where: { userId_courseId: { userId, courseId } },
    });

    if (existing) {
      return ApiResponse.badRequest(res, 'You are already enrolled in this internship track.');
    }

    const newEnroll = await prisma.enrollment.create({
      data: {
        userId,
        courseId,
        status: 'ACTIVE',
      },
      include: {
        course: true,
      },
    });

    return ApiResponse.created(res, newEnroll, 'Enrolled successfully!');
  } catch (error) {
    return ApiResponse.error(res, 'Enrollment failed', 500, error);
  }
});

// ==========================================
// 4. GET STUDENT PROGRESS & SYLLABUS (REAL DB)
// ==========================================
router.get('/progress', async (req: Request, res: Response) => {
  try {
    const user = getUser(req);
    if (!user) return ApiResponse.unauthorized(res);
    if (!(await ensureDbReady())) {
      return ApiResponse.success(res, {
        overallAveragePercentage: 0,
        internships: [],
        learningIntegrityNotice:
          'Progress measures holistic mastery across video lectures, verified live class attendance, graded homework, and capstone projects. Video completion alone does not prove learning competency.',
      });
    }
    const userId = user.id;

    if (!(await ensureDbReady())) return ApiResponse.success(res, []);

    const enrollments = await prisma.enrollment
      .findMany({
        where: { userId },
        include: {
          course: true,
          batch: { select: { id: true, name: true } },
        },
      })
      .catch(() => []);

    const courseProgress = await Promise.all(
      enrollments.map(async (enr) => {
        try {
          const breakdown = await calculateStudentCourseProgress(enr.courseId, userId);
          return {
            courseId: enr.courseId,
            courseTitle: enr.course?.title || breakdown.courseTitle,
            category: enr.course?.category || 'General',
            batchName: enr.batch?.name || null,
            totalLessons: breakdown.lectures.total,
            completedLessons: breakdown.lectures.completed,
            percentage: breakdown.overallPercentage,
            status: enr.status,
            breakdown,
          };
        } catch {
          return {
            courseId: enr.courseId,
            courseTitle: enr.course?.title || 'Internship Program',
            category: enr.course?.category || 'General',
            batchName: enr.batch?.name || null,
            totalLessons: 0,
            completedLessons: 0,
            percentage: 0,
            status: enr.status,
          };
        }
      })
    );

    const overallAveragePercentage =
      courseProgress.length > 0
        ? Math.round(
            courseProgress.reduce((acc, curr) => acc + (curr.percentage || 0), 0) / courseProgress.length
          )
        : 0;

    return ApiResponse.success(res, {
      overallAveragePercentage,
      internships: courseProgress,
      learningIntegrityNotice:
        'Progress measures holistic mastery across video lectures, verified live class attendance, graded homework, and capstone projects. Video completion alone does not prove learning competency.',
    });
  } catch (error) {
    return ApiResponse.error(res, 'Failed to fetch progress details', 500, error);
  }
});

// ==========================================
// 5. GET NOTIFICATIONS (REAL DB)
// ==========================================
router.get('/notifications', async (req: Request, res: Response) => {
  try {
    const user = getUser(req);
    if (!user) return ApiResponse.unauthorized(res);
    if (!(await ensureDbReady())) return ApiResponse.success(res, []);
    const list = await prisma.notification
      .findMany({
        where: { userId: user.id },
        orderBy: { createdAt: 'desc' },
        take: 100,
      })
      .catch(() => []);
    return ApiResponse.success(res, list);
  } catch (error) {
    return ApiResponse.error(res, 'Failed to fetch notifications', 500, error);
  }
});

router.patch('/notifications/:id/read', async (req: Request, res: Response) => {
  try {
    const user = getUser(req);
    if (!user) return ApiResponse.unauthorized(res);
    const id = req.params.id as string;
    await prisma.notification
      .updateMany({
        where: { id, userId: user.id },
        data: { isRead: true, readAt: new Date() },
      })
      .catch(() => {});
    return ApiResponse.success(res, { read: true });
  } catch (error) {
    return ApiResponse.error(res, 'Failed to update notification', 500, error);
  }
});

// ==========================================
// 6. GET PAYMENTS HISTORY (REAL DB)
// ==========================================
router.get('/payments', async (req: Request, res: Response) => {
  try {
    const user = getUser(req);
    if (!user) return ApiResponse.unauthorized(res);
    if (!(await ensureDbReady())) return ApiResponse.success(res, []);
    const payments = await prisma.payment
      .findMany({
        where: { userId: user.id },
        include: { course: { select: { title: true } } },
        orderBy: { createdAt: 'desc' },
      })
      .catch(() => []);
    return ApiResponse.success(res, payments);
  } catch (error) {
    return ApiResponse.error(res, 'Failed to fetch payments', 500, error);
  }
});

// ==========================================
// 7. GET & UPDATE PROFILE
// ==========================================
const updateProfileSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters').optional(),
  phone: z.string().optional(),
  college: z.string().optional(),
  branch: z.string().optional(),
  academicYear: z.string().optional(),
});

router.put('/profile', validate(updateProfileSchema), async (req: Request, res: Response) => {
  try {
    const user = getUser(req);
    if (!user) return ApiResponse.unauthorized(res);
    const { name, phone, college, branch, academicYear } = req.body;

    const updated = await prisma.user.update({
      where: { id: user.id },
      data: { name, phone, college, branch, academicYear },
    });

    invalidateAuthCache(user.id);

    return ApiResponse.success(
      res,
      {
        id: updated.id,
        email: updated.email,
        name: updated.name,
        phone: updated.phone,
        college: updated.college,
        branch: updated.branch,
        academicYear: updated.academicYear,
        avatar: updated.avatar,
        role: updated.role,
        isVerified: updated.isVerified,
      },
      'Profile updated successfully.'
    );
  } catch (error) {
    return ApiResponse.error(res, 'Failed to update profile', 500, error);
  }
});

export default router;
