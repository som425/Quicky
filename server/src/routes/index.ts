import { Router } from 'express';
import authRoutes from './auth.routes';
import healthRoutes from './health.routes';
import courseRoutes from './course.routes';
import contactRoutes from './contact.routes';
import studentRoutes from './student.routes';
import adminRoutes from './admin.routes';
import classroomRoutes from './classroom.routes';
import paymentRoutes from './payment.routes';
import certificateRoutes from './certificate.routes';
import aiRoutes from './ai.routes';
import supportRoutes from './support.routes';
import notificationRoutes from './notification.routes';
import platformRoutes from './platform.routes';
import referralRoutes from '../modules/referral/referral.routes';
import offerLetterRoutes from '../modules/offerLetter/offerLetter.routes';

const router = Router();

router.use('/health', healthRoutes);
router.use('/auth', authRoutes);
router.use('/courses', courseRoutes);
router.use('/contact', contactRoutes);
router.use('/student', studentRoutes);
router.use('/admin', adminRoutes);
router.use('/classroom', classroomRoutes);
router.use('/payments', paymentRoutes);
router.use('/certificates', certificateRoutes);
router.use('/ai', aiRoutes);
router.use('/support', supportRoutes);
router.use('/notifications', notificationRoutes);
router.use('/platform', platformRoutes);
router.use('/referrals', referralRoutes);
router.use('/offer-letters', offerLetterRoutes);

export default router;
