import { Request, Response } from 'express';
import { ApiResponse } from '../../utils/apiResponse';
import { offerLetterService } from './offerLetter.service';

const getUser = (req: Request) =>
  (req as any).user as { id: string; email: string; role: string };

export class OfferLetterController {
  async getMyLetters(req: Request, res: Response) {
    try {
      const user = getUser(req);
      const letters = await offerLetterService.getStudentOfferLetters(user.id);
      return ApiResponse.success(res, letters, 'Offer letters fetched');
    } catch (error: any) {
      return ApiResponse.error(res, error.message || 'Failed to fetch offer letters', error.statusCode || 500);
    }
  }

  async getForCourse(req: Request, res: Response) {
    try {
      const user = getUser(req);
      const courseId = String(req.params.courseId);
      const data = await offerLetterService.getOrIssueForStudentCourse(user.id, courseId);
      return ApiResponse.success(res, data, 'Offer letter ready');
    } catch (error: any) {
      const status = error.statusCode || 500;
      if (status === 403) return ApiResponse.forbidden(res, error.message);
      if (status === 404) return ApiResponse.notFound(res, error.message);
      return ApiResponse.error(res, error.message || 'Failed to load offer letter', status);
    }
  }

  async markSeen(req: Request, res: Response) {
    try {
      const user = getUser(req);
      const id = String(req.params.id);
      const updated = await offerLetterService.markPopupSeen(id, user.id);
      return ApiResponse.success(res, updated, 'Offer letter popup status updated');
    } catch (error: any) {
      const status = error.statusCode || 500;
      if (status === 403) return ApiResponse.forbidden(res, error.message);
      if (status === 404) return ApiResponse.notFound(res, error.message);
      return ApiResponse.error(res, error.message || 'Failed to update offer letter', status);
    }
  }

  async getById(req: Request, res: Response) {
    try {
      const user = getUser(req);
      const id = String(req.params.id);
      const letter = await offerLetterService.getById(id, user.id, user.role === 'ADMIN');
      return ApiResponse.success(res, letter, 'Offer letter fetched');
    } catch (error: any) {
      const status = error.statusCode || 500;
      if (status === 403) return ApiResponse.forbidden(res, error.message);
      if (status === 404) return ApiResponse.notFound(res, error.message);
      return ApiResponse.error(res, error.message || 'Failed to load offer letter', status);
    }
  }

  // ─── ADMIN ──────────────────────────────────────────────────────────────────

  async adminGetTemplate(_req: Request, res: Response) {
    try {
      const template = await offerLetterService.getOrCreateTemplate();
      return ApiResponse.success(res, template, 'Offer letter template fetched');
    } catch (error: any) {
      return ApiResponse.error(res, error.message || 'Failed to fetch template', 500);
    }
  }

  async adminUpdateTemplate(req: Request, res: Response) {
    try {
      const user = getUser(req);
      const updated = await offerLetterService.updateTemplate(user.id, req.body);
      return ApiResponse.success(res, updated, 'Offer letter template updated');
    } catch (error: any) {
      return ApiResponse.badRequest(res, error.message || 'Failed to update template');
    }
  }

  async adminListIssued(req: Request, res: Response) {
    try {
      const search = typeof req.query.search === 'string' ? req.query.search : undefined;
      const courseId = typeof req.query.courseId === 'string' ? req.query.courseId : undefined;
      const letters = await offerLetterService.listAdminOfferLetters({ search, courseId });
      return ApiResponse.success(res, letters, 'Issued offer letters fetched');
    } catch (error: any) {
      return ApiResponse.error(res, error.message || 'Failed to fetch issued offer letters', 500);
    }
  }
}

export const offerLetterController = new OfferLetterController();
