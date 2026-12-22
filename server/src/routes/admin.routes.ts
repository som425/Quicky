import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import prisma, { ensureDbReady } from '../config/database';
import { ApiResponse } from '../utils/apiResponse';
import { authenticate, authorize } from '../middleware/auth';
import { validate } from '../middleware/validate';

const router = Router();

// Protect ALL admin routes: Must be authenticated AND have ADMIN role
router.use((req: Request, res: Response, next: NextFunction) => {
  authenticate(req as any, res, () => {
    authorize('ADMIN')(req as any, res, next);
  });
});

const getUser = (req: Request) => (req as any).user;

// ==========================================
// 1. GET ADMIN OVERVIEW STATISTICS (REAL DB)
// ==========================================
router.get('/overview', async (_req: Request, res: Response) => {
  try {
    if (!(await ensureDbReady())) {
      return ApiResponse.success(res, {
        totalStudents: 0,
        totalEnrollments: 0,
        activeInternships: 0,
        revenue: 0,
        pendingSubmissions: 0,
        openSupportTickets: 0,
        recentStudents: [],
      });
    }

    const [
      totalStudents,
      totalEnrollments,
      activeInternships,
      revenueAgg,
      pendingSubmissions,
      openSupportTickets,
      recentUsers,
    ] = await Promise.all([
      prisma.user.count({ where: { role: 'STUDENT' } }),
      prisma.enrollment.count(),
      prisma.course.count({ where: { isPublished: true } }),
      prisma.payment.aggregate({
        where: { status: 'COMPLETED' },
        _sum: { amount: true },
      }),
      prisma.submission.count({
        where: { status: { in: ['SUBMITTED', 'UNDER_REVIEW'] } },
      }),
      prisma.supportTicket.count({
        where: { status: { in: ['OPEN', 'IN_PROGRESS'] } },
      }),
      prisma.user.findMany({
        where: { role: 'STUDENT' },
        orderBy: { createdAt: 'desc' },
        take: 5,
        select: {
          id: true,
          name: true,
          email: true,
          college: true,
          isVerified: true,
          createdAt: true,
          enrollments: {
            select: {
              id: true,
              status: true,
              course: { select: { title: true } },
            },
          },
        },
      }),
    ]);

    const revenue = Number(revenueAgg._sum.amount || 0);
    const recentStudents = recentUsers.map((u) => ({
      id: u.id,
      name: u.name || u.email,
      email: u.email,
      college: u.college || '—',
      isVerified: u.isVerified,
      createdAt: u.createdAt,
      enrollments: u.enrollments.map((e) => ({
        id: e.id,
        courseTitle: e.course.title,
        status: e.status,
      })),
    }));

    return ApiResponse.success(res, {
      totalStudents,
      totalEnrollments,
      activeInternships,
      revenue,
      pendingSubmissions,
      openSupportTickets,
      recentStudents,
    });
  } catch {
    return ApiResponse.success(res, {
      totalStudents: 0,
      totalEnrollments: 0,
      activeInternships: 0,
      revenue: 0,
      pendingSubmissions: 0,
      openSupportTickets: 0,
      recentStudents: [],
    });
  }
});

// ==========================================
// 2. STUDENT MANAGEMENT (REAL DB)
// ==========================================
router.get('/students', async (req: Request, res: Response) => {
  try {
    if (!(await ensureDbReady())) {
      return ApiResponse.success(res, []);
    }

    const { search, college, page = '1', limit = '50' } = req.query;
    const take = Math.min(100, Math.max(1, parseInt(String(limit), 10) || 50));
    const skip = (Math.max(1, parseInt(String(page), 10) || 1) - 1) * take;

    const where: any = { role: 'STUDENT' };
    if (college && college !== 'All') {
      where.college = String(college);
    }
    if (search) {
      const q = String(search);
      where.OR = [
        { name: { contains: q, mode: 'insensitive' } },
        { email: { contains: q, mode: 'insensitive' } },
        { college: { contains: q, mode: 'insensitive' } },
      ];
    }

    const users = await prisma.user.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip,
      take,
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        college: true,
        branch: true,
        academicYear: true,
        role: true,
        isVerified: true,
        createdAt: true,
        enrollments: {
          select: {
            id: true,
            status: true,
            createdAt: true,
            course: { select: { title: true } },
          },
        },
        payments: {
          orderBy: { createdAt: 'desc' },
          take: 10,
          select: { id: true, amount: true, status: true, createdAt: true },
        },
      },
    });

    const formatted = users.map((u) => ({
      id: u.id,
      name: u.name || u.email,
      email: u.email,
      phone: u.phone,
      college: u.college,
      branch: u.branch,
      academicYear: u.academicYear,
      role: u.role,
      isVerified: u.isVerified,
      createdAt: u.createdAt,
      enrollments: u.enrollments.map((e) => ({
        id: e.id,
        courseTitle: e.course.title,
        status: e.status,
        enrolledAt: e.createdAt,
      })),
      payments: u.payments.map((p) => ({
        id: p.id,
        amount: p.amount,
        status: p.status,
        date: p.createdAt,
      })),
    }));

    return ApiResponse.success(res, formatted);
  } catch {
    return ApiResponse.success(res, []);
  }
});

router.get('/students/:id', async (req: Request, res: Response) => {
  try {
    const id = req.params.id as string;
    const u = await prisma.user.findUnique({
      where: { id },
      include: {
        enrollments: { include: { course: { select: { title: true } } } },
        payments: { select: { id: true, amount: true, status: true, createdAt: true } },
      },
    });
    if (!u || u.role !== 'STUDENT') return ApiResponse.notFound(res, 'Student record not found');

    return ApiResponse.success(res, {
      id: u.id,
      name: u.name || u.email,
      email: u.email,
      phone: u.phone,
      college: u.college,
      branch: u.branch,
      academicYear: u.academicYear,
      role: u.role,
      isVerified: u.isVerified,
      createdAt: u.createdAt,
      enrollments: u.enrollments.map((e) => ({
        id: e.id,
        courseTitle: e.course.title,
        status: e.status,
        enrolledAt: e.createdAt,
      })),
      payments: u.payments.map((p) => ({
        id: p.id,
        amount: p.amount,
        status: p.status,
        date: p.createdAt,
      })),
    });
  } catch (error) {
    return ApiResponse.error(res, 'Failed to fetch student details', 500, error);
  }
});

// ==========================================
// 3. INTERNSHIP MANAGEMENT (CRUD - REAL DB)
// ==========================================
const createCourseSchema = z.object({
  title: z.string().min(3, 'Title must be at least 3 characters'),
  description: z.string().min(10, 'Description must be at least 10 characters'),
  category: z.string().min(2, 'Category is required'),
  price: z.number().min(0, 'Price must be non-negative'),
  durationWeeks: z.number().min(1, 'Duration must be at least 1 week'),
  eligibility: z.string().optional(),
  outcomes: z.string().optional(),
  curriculum: z.string().optional(),
  banner: z.string().optional(),
  thumbnail: z.string().optional(),
  capacity: z.number().min(1).optional().default(100),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  regStartDate: z.string().optional(),
  regEndDate: z.string().optional(),
  status: z
    .enum([
      'DRAFT',
      'PUBLISHED',
      'REGISTRATION_OPEN',
      'REGISTRATION_CLOSED',
      'IN_PROGRESS',
      'COMPLETED',
      'ARCHIVED',
    ])
    .optional()
    .default('DRAFT'),
  isPublished: z.boolean().default(false),
});

router.get('/courses', async (_req: Request, res: Response) => {
  try {
    if (!(await ensureDbReady())) {
      return ApiResponse.success(res, []);
    }

    const courses = await prisma.course.findMany({
      include: {
        instructor: { select: { name: true } },
        batches: true,
        classroom: true,
        _count: { select: { enrollments: true, modules: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
    return ApiResponse.success(res, courses);
  } catch {
    return ApiResponse.success(res, []);
  }
});

router.post('/courses', validate(createCourseSchema), async (req: Request, res: Response) => {
  try {
    const user = getUser(req);
    const body = req.body;

    // Ensure instructorId references a valid User record in PostgreSQL
    let instructor = await prisma.user.findUnique({ where: { id: user.id } });
    if (!instructor && user.email) {
      instructor = await prisma.user.findUnique({ where: { email: user.email } });
    }
    if (!instructor && user.email) {
      instructor = await prisma.user.create({
        data: {
          email: user.email,
          name: user.name || 'System Administrator',
          role: 'ADMIN',
          provider: 'EMAIL',
          isVerified: true,
        },
      });
    }
    if (!instructor) {
      return ApiResponse.badRequest(res, 'Authenticated administrator account not found in database.');
    }

    const startDate = body.startDate ? new Date(body.startDate) : null;
    const endDate = body.endDate ? new Date(body.endDate) : null;
    const regStartDate = body.regStartDate ? new Date(body.regStartDate) : null;
    const regEndDate = body.regEndDate ? new Date(body.regEndDate) : null;
    const isPublished =
      Boolean(body.isPublished) || body.status === 'REGISTRATION_OPEN' || body.status === 'PUBLISHED';

    const created = await prisma.course.create({
      data: {
        title: body.title,
        description: body.description,
        category: body.category,
        price: body.price,
        isFree: body.price === 0,
        durationWeeks: body.durationWeeks,
        capacity: body.capacity || 100,
        startDate,
        endDate,
        regStartDate,
        regEndDate,
        eligibility: body.eligibility || null,
        outcomes: body.outcomes || null,
        curriculum: body.curriculum || null,
        banner: body.banner || null,
        thumbnail: body.thumbnail || null,
        status: body.status || (isPublished ? 'REGISTRATION_OPEN' : 'DRAFT'),
        isPublished,
        instructorId: instructor.id,
        classroom: {
          create: {
            defaultTab: 'lectures',
          },
        },
        aiConfig: {
          create: {
            systemPrompt: `You are the Classroom AI Assistant for ${body.title}. Answer strictly using this internship's authorized materials.`,
            modelName: 'gemini-1.5-flash',
          },
        },
      },
      include: {
        classroom: true,
        batches: true,
      },
    });

    return ApiResponse.created(res, created, 'Internship and classroom created successfully.');
  } catch (error: any) {
    return ApiResponse.error(
      res,
      error?.message?.includes('Can\'t reach database server')
        ? 'PostgreSQL database is not running on localhost:5432. Start PostgreSQL and run prisma db push.'
        : error?.message || 'Failed to create internship in database',
      500,
      error
    );
  }
});

router.put('/courses/:id', validate(createCourseSchema), async (req: Request, res: Response) => {
  try {
    const id = req.params.id as string;
    const body = req.body;

    const updated = await prisma.course.update({
      where: { id },
      data: {
        ...body,
        isFree: body.price === 0,
        startDate: body.startDate ? new Date(body.startDate) : undefined,
        endDate: body.endDate ? new Date(body.endDate) : undefined,
        regStartDate: body.regStartDate ? new Date(body.regStartDate) : undefined,
        regEndDate: body.regEndDate ? new Date(body.regEndDate) : undefined,
      },
    });
    return ApiResponse.success(res, updated, 'Internship updated successfully.');
  } catch (error) {
    return ApiResponse.error(res, 'Failed to update internship', 500, error);
  }
});

router.patch('/courses/:id/publish', async (req: Request, res: Response) => {
  try {
    const id = req.params.id as string;
    const { isPublished } = req.body;

    const updated = await prisma.course.update({
      where: { id },
      data: { isPublished: Boolean(isPublished) },
    });
    return ApiResponse.success(res, updated, `Internship ${isPublished ? 'published' : 'unpublished'}.`);
  } catch (error) {
    return ApiResponse.error(res, 'Failed to toggle publish status', 500, error);
  }
});

router.delete('/courses/:id', async (req: Request, res: Response) => {
  try {
    const id = req.params.id as string;
    await prisma.course.delete({ where: { id } });
    return ApiResponse.success(res, null, 'Internship deleted successfully.');
  } catch (error) {
    return ApiResponse.error(res, 'Failed to delete internship', 500, error);
  }
});

export default router;
