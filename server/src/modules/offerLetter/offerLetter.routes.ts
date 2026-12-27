import { Router, Request, Response, NextFunction } from 'express';
import { authenticate, authorize } from '../../middleware/auth';
import { validate } from '../../middleware/validate';
import { offerLetterController } from './offerLetter.controller';
import { updateOfferLetterTemplateSchema } from './offerLetter.validation';

const router = Router();

const authMiddleware = (req: Request, res: Response, next: NextFunction) =>
  authenticate(req as any, res, next);

const adminOnly = (req: Request, res: Response, next: NextFunction) =>
  authorize('ADMIN')(req as any, res, next);

// Student endpoints (strictly scoped to authenticated user)
router.get('/my', authMiddleware, (req, res) => offerLetterController.getMyLetters(req, res));
router.get('/course/:courseId', authMiddleware, (req, res) =>
  offerLetterController.getForCourse(req, res)
);
router.post('/:id/mark-seen', authMiddleware, (req, res) =>
  offerLetterController.markSeen(req, res)
);

// Admin endpoints (must be registered before /:id)
router.get('/admin/template', authMiddleware, adminOnly, (req, res) =>
  offerLetterController.adminGetTemplate(req, res)
);
router.put(
  '/admin/template',
  authMiddleware,
  adminOnly,
  validate(updateOfferLetterTemplateSchema),
  (req, res) => offerLetterController.adminUpdateTemplate(req, res)
);
router.get('/admin/issued', authMiddleware, adminOnly, (req, res) =>
  offerLetterController.adminListIssued(req, res)
);

// Shared authenticated detail endpoint (checks owner or ADMIN)
router.get('/:id', authMiddleware, (req, res) => offerLetterController.getById(req, res));

export default router;
