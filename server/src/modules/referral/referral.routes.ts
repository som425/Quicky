import { Router, Request, Response, NextFunction } from 'express';
import rateLimit from 'express-rate-limit';
import { authenticate, authorize } from '../../middleware/auth';
import { validate } from '../../middleware/validate';
import { env } from '../../config/env';
import { referralController } from './referral.controller';
import {
  adminFlagAttributionSchema,
  adminUpdateCampaignSchema,
  adminUpdateMilestoneSchema,
  adminUpdateRewardSchema,
  adminUpdateTransactionSchema,
  applyAttributionSchema,
  validateCodeSchema,
} from './referral.validation';

const router = Router();

const authMiddleware = (req: Request, res: Response, next: NextFunction) =>
  authenticate(req as any, res, next);

const adminOnly = (req: Request, res: Response, next: NextFunction) =>
  authorize('ADMIN')(req as any, res, next);

const validateRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: env.nodeEnv === 'development' ? 300 : 40,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many referral validation attempts. Please wait a few minutes.' },
});

// Student Referral Endpoints
router.get('/dashboard', authMiddleware, (req, res) => referralController.getDashboard(req, res));
router.get('/my-code', authMiddleware, (req, res) => referralController.getMyCode(req, res));
router.get('/my-attribution', authMiddleware, (req, res) => referralController.getMyAttribution(req, res));
router.get('/leaderboard', authMiddleware, (req, res) => referralController.getLeaderboard(req, res));

router.post(
  '/validate',
  authMiddleware,
  validateRateLimiter,
  validate(validateCodeSchema),
  (req, res) => referralController.validateCode(req, res)
);

router.post(
  '/attribute',
  authMiddleware,
  validateRateLimiter,
  validate(applyAttributionSchema),
  (req, res) => referralController.applyAttribution(req, res)
);

// Admin Referral Management Endpoints
router.get('/admin/overview', authMiddleware, adminOnly, (req, res) =>
  referralController.adminOverview(req, res)
);
router.patch(
  '/admin/transactions/:id',
  authMiddleware,
  adminOnly,
  validate(adminUpdateTransactionSchema),
  (req, res) => referralController.adminUpdateTransaction(req, res)
);
router.patch(
  '/admin/attributions/:id/flag',
  authMiddleware,
  adminOnly,
  validate(adminFlagAttributionSchema),
  (req, res) => referralController.adminFlagAttribution(req, res)
);
router.patch(
  '/admin/rewards/:id',
  authMiddleware,
  adminOnly,
  validate(adminUpdateRewardSchema),
  (req, res) => referralController.adminUpdateReward(req, res)
);
router.post(
  '/admin/milestones',
  authMiddleware,
  adminOnly,
  validate(adminUpdateMilestoneSchema),
  (req, res) => referralController.adminUpsertMilestone(req, res)
);
router.patch(
  '/admin/milestones/:id',
  authMiddleware,
  adminOnly,
  validate(adminUpdateMilestoneSchema),
  (req, res) => referralController.adminUpsertMilestone(req, res)
);
router.patch(
  '/admin/campaign',
  authMiddleware,
  adminOnly,
  validate(adminUpdateCampaignSchema),
  (req, res) => referralController.adminUpdateCampaign(req, res)
);

export default router;
