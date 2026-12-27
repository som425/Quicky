import { Router, Request, Response } from 'express';
import prisma, { ensureDbReady } from '../config/database';
import { ApiResponse } from '../utils/apiResponse';

const router = Router();

// Short-lived public response cache (20s) to avoid repeated cross-region DB hits
const listCache = new Map<string, { data: any; expiresAt: number }>();
const detailCache = new Map<string, { data: any; expiresAt: number }>();
const CACHE_TTL_MS = 20_000;

export function invalidatePublicCourseCache() {
  listCache.clear();
  detailCache.clear();
}

// GET /api/courses
// Query parameters: category, search, featured
router.get('/', async (req: Request, res: Response) => {
  try {
    const cacheKey = JSON.stringify({
      category: req.query.category || '',
      search: req.query.search || '',
      featured: req.query.featured || '',
    });
    const hit = listCache.get(cacheKey);
    if (hit && hit.expiresAt > Date.now()) {
      return ApiResponse.success(res, hit.data);
    }

    if (!(await ensureDbReady())) {
      return ApiResponse.success(res, []);
    }

    const { category, search, featured } = req.query;

    const where: any = { isPublished: true };
    if (featured === 'true') where.isFeatured = true;
    if (category && category !== 'All') {
      where.category = { equals: String(category), mode: 'insensitive' };
    }
    if (search) {
      where.OR = [
        { title: { contains: String(search), mode: 'insensitive' } },
        { description: { contains: String(search), mode: 'insensitive' } },
      ];
    }

    const courses = await prisma.course.findMany({
      where,
      include: {
        instructor: { select: { name: true, avatar: true } },
        _count: { select: { modules: true, enrollments: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });

    listCache.set(cacheKey, { data: courses, expiresAt: Date.now() + CACHE_TTL_MS });
    return ApiResponse.success(res, courses);
  } catch {
    return ApiResponse.success(res, []);
  }
});

// GET /api/courses/:id
router.get('/:id', async (req: Request, res: Response) => {
  try {
    const id = req.params.id as string;
    const hit = detailCache.get(id);
    if (hit && hit.expiresAt > Date.now()) {
      return ApiResponse.success(res, hit.data);
    }

    if (!(await ensureDbReady())) {
      return ApiResponse.notFound(res, 'Internship not found');
    }

    const course = await prisma.course.findUnique({
      where: { id },
      include: {
        instructor: { select: { name: true, avatar: true } },
        batches: true,
        modules: {
          include: {
            lessons: {
              where: { isPublished: true },
              orderBy: { order: 'asc' },
              // Security: Never expose unlisted YouTube URLs, notes, or private resources on public pages
              select: { id: true, title: true, duration: true, order: true },
            },
          },
          orderBy: { order: 'asc' },
        },
      },
    });

    if (!course) {
      return ApiResponse.notFound(res, 'Internship not found');
    }

    detailCache.set(id, { data: course, expiresAt: Date.now() + CACHE_TTL_MS });
    return ApiResponse.success(res, course);
  } catch {
    return ApiResponse.notFound(res, 'Internship not found');
  }
});

export default router;
