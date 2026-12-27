import { Request, Response } from 'express';
import { ApiResponse } from '../../utils/apiResponse';
import { referralService } from './referral.service';

const getUser = (req: Request) =>
  (req as any).user as { id: string; email: string; role: string; name?: string | null };

export class ReferralController {
  async getDashboard(req: Request, res: Response) {
    try {
      const user = getUser(req);
      const data = await referralService.getStudentDashboard(user.id);
      return ApiResponse.success(res, data, 'Referral dashboard fetched');
    } catch (error: any) {
      return ApiResponse.error(res, error.message || 'Failed to fetch referral dashboard', 500);
    }
  }

  async getMyCode(req: Request, res: Response) {
    try {
      const user = getUser(req);
      const code = await referralService.ensureStudentReferralActivated(user.id);
      return ApiResponse.success(res, code, 'Referral code fetched');
    } catch (error: any) {
      return ApiResponse.error(res, error.message || 'Failed to fetch referral code', 500);
    }
  }

  async getMyAttribution(req: Request, res: Response) {
    try {
      const user = getUser(req);
      const data = await referralService.getMyUnusedAttribution(user.id);
      return ApiResponse.success(res, data, 'Referral attribution fetched');
    } catch (error: any) {
      return ApiResponse.error(res, error.message || 'Failed to fetch attribution', 500);
    }
  }

  async validateCode(req: Request, res: Response) {
    try {
      const user = (req as any).user as { id?: string } | undefined;
      const { code, courseId } = req.body;
      const result = await referralService.validateReferralCode(code, user?.id, courseId);
      return ApiResponse.success(res, result, result.message);
    } catch (error: any) {
      return ApiResponse.badRequest(res, error.message || 'Failed to validate referral code');
    }
  }

  async applyAttribution(req: Request, res: Response) {
    try {
      const user = getUser(req);
      const { code, courseId } = req.body;
      const ipAddress =
        (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() ||
        req.socket.remoteAddress ||
        undefined;
      const attribution = await referralService.lockAttribution({
        referredUserId: user.id,
        rawCode: code,
        ipAddress,
        courseId,
      });
      return ApiResponse.success(res, attribution, 'Referral attribution saved');
    } catch (error: any) {
      return ApiResponse.badRequest(res, error.message || 'Failed to apply referral code');
    }
  }

  async getLeaderboard(req: Request, res: Response) {
    try {
      const user = getUser(req);
      const period = req.query.period === 'monthly' ? 'monthly' : 'all';
      const data = await referralService.getLeaderboard(period, user.id);
      return ApiResponse.success(res, data, 'Leaderboard fetched');
    } catch (error: any) {
      return ApiResponse.error(res, error.message || 'Failed to fetch leaderboard', 500);
    }
  }

  // ─── ADMIN ──────────────────────────────────────────────────────────────────

  async adminOverview(req: Request, res: Response) {
    try {
      const search = typeof req.query.search === 'string' ? req.query.search : undefined;
      const data = await referralService.getAdminOverview(search);
      return ApiResponse.success(res, data, 'Admin referral overview fetched');
    } catch (error: any) {
      return ApiResponse.error(res, error.message || 'Failed to fetch referral overview', 500);
    }
  }

  async adminUpdateTransaction(req: Request, res: Response) {
    try {
      const id = String(req.params.id);
      const { status, reason } = req.body;
      const updated = await referralService.adminUpdateTransaction(id, status, reason);
      return ApiResponse.success(res, updated, 'Referral transaction updated');
    } catch (error: any) {
      return ApiResponse.badRequest(res, error.message || 'Failed to update transaction');
    }
  }

  async adminFlagAttribution(req: Request, res: Response) {
    try {
      const id = String(req.params.id);
      const { isSuspicious, suspiciousReason } = req.body;
      const updated = await referralService.adminFlagAttribution(id, isSuspicious, suspiciousReason);
      return ApiResponse.success(res, updated, 'Attribution flag updated');
    } catch (error: any) {
      return ApiResponse.badRequest(res, error.message || 'Failed to flag attribution');
    }
  }

  async adminUpdateReward(req: Request, res: Response) {
    try {
      const user = getUser(req);
      const id = String(req.params.id);
      const updated = await referralService.adminUpdateReward(id, user.id, req.body);
      return ApiResponse.success(res, updated, 'Reward status updated');
    } catch (error: any) {
      return ApiResponse.badRequest(res, error.message || 'Failed to update reward');
    }
  }

  async adminUpsertMilestone(req: Request, res: Response) {
    try {
      const id = req.params.id ? String(req.params.id) : null;
      const updated = await referralService.adminUpsertMilestone(id, req.body);
      return ApiResponse.success(res, updated, 'Milestone saved');
    } catch (error: any) {
      return ApiResponse.badRequest(res, error.message || 'Failed to save milestone');
    }
  }

  async adminUpdateCampaign(req: Request, res: Response) {
    try {
      const user = getUser(req);
      const updated = await referralService.adminUpdateCampaign(user.id, req.body);
      return ApiResponse.success(res, updated, 'Campaign settings updated');
    } catch (error: any) {
      return ApiResponse.badRequest(res, error.message || 'Failed to update campaign');
    }
  }
}

export const referralController = new ReferralController();
