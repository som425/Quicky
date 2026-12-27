import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { ApiResponse } from '../utils/apiResponse';
import { authenticate, authorize } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { paymentService } from '../services/payment.service';
import { ensureDbReady } from '../config/database';

const router = Router();

const getUser = (req: Request) => (req as any).user;

// =========================================================================
// 1. PUBLIC / AUTHENTICATED COUPON VERIFICATION
// =========================================================================
const verifyCouponSchema = z.object({
  code: z.string().min(1, 'Coupon code is required'),
  courseId: z.string().min(1, 'Course ID is required'),
  originalAmount: z.number().nonnegative('Amount must be non-negative'),
});

router.post('/verify-coupon', validate(verifyCouponSchema), async (req: Request, res: Response) => {
  try {
    const { code, courseId, originalAmount } = req.body;
    const result = await paymentService.verifyCoupon(code, courseId, originalAmount);
    return ApiResponse.success(res, result, result.message);
  } catch (error: any) {
    return ApiResponse.badRequest(res, error.message || 'Failed to verify coupon');
  }
});

// =========================================================================
// 2. WEBHOOK ENDPOINT (IDEMPOTENT & SIGNATURE VERIFIED)
// =========================================================================
router.post('/webhook', async (req: Request, res: Response) => {
  try {
    const signature = (req.headers['x-razorpay-signature'] as string) || '';
    const rawBody = (req as any).rawBody || JSON.stringify(req.body);

    const result = await paymentService.handleWebhook(rawBody, signature);
    return res.status(200).json(result);
  } catch (error: any) {
    console.error('Razorpay Webhook Error:', error.message);
    return res.status(400).json({ status: 'error', message: error.message });
  }
});

// =========================================================================
// 3. STUDENT ENROLLMENT & CHECKOUT (AUTHENTICATED)
// =========================================================================
const authMiddleware = (req: Request, res: Response, next: NextFunction) => {
  authenticate(req as any, res, next);
};

const createOrderSchema = z.object({
  courseId: z.string().min(1, 'Course ID is required'),
  batchId: z.string().optional(),
  couponCode: z.string().optional(),
  referralCode: z.string().optional(),
});

router.post('/create-order', authMiddleware, validate(createOrderSchema), async (req: Request, res: Response) => {
  try {
    const user = getUser(req);
    const { courseId, batchId, couponCode, referralCode } = req.body;
    const ipAddress =
      (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() ||
      req.socket.remoteAddress ||
      undefined;

    const result = await paymentService.createOrder({
      userId: user.id,
      courseId,
      batchId,
      couponCode,
      referralCode,
      ipAddress,
    });

    return ApiResponse.success(res, result, 'Razorpay order prepared successfully');
  } catch (error: any) {
    return ApiResponse.badRequest(res, error.message || 'Failed to initialize payment order');
  }
});

const enrollFreeSchema = z.object({
  courseId: z.string().min(1, 'Course ID is required'),
  batchId: z.string().optional(),
  couponCode: z.string().optional(),
  referralCode: z.string().optional(),
});

router.post('/enroll-free', authMiddleware, validate(enrollFreeSchema), async (req: Request, res: Response) => {
  try {
    const user = getUser(req);
    const { courseId, batchId, couponCode, referralCode } = req.body;
    const ipAddress =
      (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() ||
      req.socket.remoteAddress ||
      undefined;

    const result = await paymentService.enrollFree({
      userId: user.id,
      courseId,
      batchId,
      couponCode,
      referralCode,
      ipAddress,
    });

    return ApiResponse.success(res, result, 'Enrolled successfully with full scholarship waiver');
  } catch (error: any) {
    return ApiResponse.badRequest(res, error.message || 'Failed to complete free enrollment');
  }
});

router.post('/enroll-direct', authMiddleware, validate(enrollFreeSchema), async (req: Request, res: Response) => {
  try {
    const user = getUser(req);
    const { courseId, batchId, couponCode, referralCode } = req.body;
    const ipAddress =
      (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() ||
      req.socket.remoteAddress ||
      undefined;

    const result = await paymentService.enrollDirect({
      userId: user.id,
      courseId,
      batchId,
      couponCode,
      referralCode,
      ipAddress,
    });

    return ApiResponse.success(res, result, 'Enrollment successful!');
  } catch (error: any) {
    return ApiResponse.badRequest(res, error.message || 'Failed to complete enrollment');
  }
});

const verifyPaymentSchema = z.object({
  courseId: z.string().min(1, 'Course ID is required'),
  batchId: z.string().optional(),
  razorpayOrderId: z.string().min(1, 'Razorpay Order ID is required'),
  razorpayPaymentId: z.string().min(1, 'Razorpay Payment ID is required'),
  razorpaySignature: z.string().min(1, 'Razorpay Signature is required'),
});

router.post('/verify-payment', authMiddleware, validate(verifyPaymentSchema), async (req: Request, res: Response) => {
  try {
    const user = getUser(req);
    const { courseId, batchId, razorpayOrderId, razorpayPaymentId, razorpaySignature } = req.body;

    const result = await paymentService.verifyPayment({
      userId: user.id,
      courseId,
      batchId,
      razorpayOrderId,
      razorpayPaymentId,
      razorpaySignature,
    });

    return ApiResponse.success(res, result, 'Payment verified and enrollment activated successfully');
  } catch (error: any) {
    return ApiResponse.badRequest(res, error.message || 'Cryptographic payment verification failed');
  }
});

// Student's own payment history
router.get('/my-payments', authMiddleware, async (req: Request, res: Response) => {
  try {
    if (!(await ensureDbReady())) return ApiResponse.success(res, [], 'Payment history retrieved');
    const user = getUser(req);
    const payments = await paymentService.getStudentPayments(user.id);
    return ApiResponse.success(res, payments, 'Payment history retrieved');
  } catch (error: any) {
    return ApiResponse.error(res, error.message || 'Failed to retrieve payment history', 500);
  }
});

// Download / View Receipt
router.get('/receipt/:paymentId', authMiddleware, async (req: Request, res: Response) => {
  try {
    const user = getUser(req);
    const paymentId = req.params.paymentId as string;
    const receipt = await paymentService.getReceiptDetails(
      paymentId,
      user.role === 'ADMIN' ? undefined : user.id
    );
    return ApiResponse.success(res, receipt, 'Receipt retrieved');
  } catch (error: any) {
    return ApiResponse.badRequest(res, error.message || 'Failed to retrieve receipt');
  }
});

// =========================================================================
// 4. ADMIN PAYMENT MANAGEMENT (ADMIN ONLY)
// =========================================================================
const adminAuth = (req: Request, res: Response, next: NextFunction) => {
  authenticate(req as any, res, () => {
    authorize('ADMIN')(req as any, res, next);
  });
};

router.get('/admin/all', adminAuth, async (req: Request, res: Response) => {
  try {
    if (!(await ensureDbReady())) {
      return ApiResponse.success(
        res,
        {
          payments: [],
          total: 0,
          page: 1,
          limit: 20,
          stats: { grossRevenue: 0, totalRefunded: 0, netRevenue: 0, completedCount: 0, refundedCount: 0 },
        },
        'Payments retrieved'
      );
    }
    const { search, status, courseId, page, limit } = req.query;
    const result = await paymentService.getAllPayments({
      search: search as string,
      status: status as any,
      courseId: courseId as string,
      page: page ? Number(page) : undefined,
      limit: limit ? Number(limit) : undefined,
    });
    return ApiResponse.success(res, result, 'Transactions retrieved successfully');
  } catch (error: any) {
    return ApiResponse.error(res, error.message || 'Failed to query transactions', 500);
  }
});

const refundSchema = z.object({
  paymentId: z.string().min(1, 'Payment ID is required'),
  amount: z.number().positive('Refund amount must be positive').optional(),
  reason: z.string().min(3, 'A clear reason for the refund is required'),
});

router.post('/admin/refund', adminAuth, validate(refundSchema), async (req: Request, res: Response) => {
  try {
    const user = getUser(req);
    const { paymentId, amount, reason } = req.body;

    const result = await paymentService.processRefund({
      paymentId,
      amount,
      reason,
      adminUserId: user.id,
    });

    return ApiResponse.success(res, result, 'Refund processed successfully');
  } catch (error: any) {
    return ApiResponse.badRequest(res, error.message || 'Failed to process refund');
  }
});

export default router;
