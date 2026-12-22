import { Router, Request, Response } from 'express';
import prisma from '../config/database';
import { ApiResponse } from '../utils/apiResponse';

const router = Router();

// GET /api/health
router.get('/', async (_req: Request, res: Response) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    ApiResponse.success(res, {
      status: 'healthy',
      timestamp: new Date().toISOString(),
      database: 'connected',
    });
  } catch (error) {
    ApiResponse.success(res, {
      status: 'degraded',
      timestamp: new Date().toISOString(),
      database: 'disconnected',
    });
  }
});

export default router;
