import crypto from 'crypto';
import prisma from '../config/database';
import { env } from '../config/env';
import { PaymentStatus, EnrollmentStatus } from '@prisma/client';
import { notifyUser } from './notification.service';
import { referralService } from '../modules/referral/referral.service';
import { offerLetterService } from '../modules/offerLetter/offerLetter.service';

export interface RazorpayOrderResult {
  isFree: boolean;
  orderId?: string;
  amount: number;
  originalAmount: number;
  discountAmount: number;
  currency: string;
  keyId: string;
  receiptNumber: string;
  courseTitle: string;
  couponApplied?: string;
  referralApplied?: string;
  referralDiscountPercent?: number;
  discountSource?: 'COUPON' | 'REFERRAL';
}

export interface CouponVerificationResult {
  isValid: boolean;
  code?: string;
  discountType?: 'PERCENTAGE' | 'FLAT';
  discountValue?: number;
  discountAmount: number;
  finalAmount: number;
  message: string;
}

// Built-in fallback promotional coupons for instant testing & platform promotions
const DEFAULT_PLATFORM_COUPONS = [
  {
    code: 'TECHX100',
    description: '100% Full Scholarship Fee Waiver',
    discountType: 'PERCENTAGE',
    discountValue: 100,
    maxDiscount: 100000,
    minCourseFee: 0,
    isActive: true,
  },
  {
    code: 'EARLYBIRD50',
    description: '50% Early Bird Cohort Scholarship',
    discountType: 'PERCENTAGE',
    discountValue: 50,
    maxDiscount: 5000,
    minCourseFee: 500,
    isActive: true,
  },
  {
    code: 'WELCOME500',
    description: 'Flat ₹500 Student Starter Discount',
    discountType: 'FLAT',
    discountValue: 500,
    maxDiscount: 500,
    minCourseFee: 999,
    isActive: true,
  },
];

export const paymentService = {
  /**
   * Check if live Razorpay credentials are configured
   */
  isRazorpayConfigured(): boolean {
    return Boolean(
      env.razorpay.keyId &&
      env.razorpay.keySecret &&
      env.razorpay.keyId !== 'your_razorpay_key_id' &&
      env.razorpay.keySecret !== 'your_razorpay_key_secret'
    );
  },

  /**
   * Validate a coupon code for a given course and fee
   */
  async verifyCoupon(code: string, courseId: string, originalAmount: number): Promise<CouponVerificationResult> {
    const trimmed = (code || '').trim().toUpperCase();
    if (!trimmed) {
      return {
        isValid: false,
        discountAmount: 0,
        finalAmount: originalAmount,
        message: 'Please provide a coupon code.',
      };
    }

    // 1. Check in database first
    let coupon = await prisma.coupon.findUnique({
      where: { code: trimmed },
    }).catch(() => null);

    // 2. Fallback to default platform coupons if not in DB
    if (!coupon) {
      const defaultCoupon = DEFAULT_PLATFORM_COUPONS.find((c) => c.code === trimmed);
      if (defaultCoupon) {
        coupon = defaultCoupon as any;
      }
    }

    if (!coupon) {
      return {
        isValid: false,
        discountAmount: 0,
        finalAmount: originalAmount,
        message: `Coupon code '${trimmed}' is invalid or expired.`,
      };
    }

    if (!coupon.isActive) {
      return {
        isValid: false,
        discountAmount: 0,
        finalAmount: originalAmount,
        message: `Coupon '${trimmed}' is no longer active.`,
      };
    }

    if (coupon.validUntil && new Date(coupon.validUntil) < new Date()) {
      return {
        isValid: false,
        discountAmount: 0,
        finalAmount: originalAmount,
        message: `Coupon '${trimmed}' has expired.`,
      };
    }

    if (coupon.maxUses && coupon.usedCount >= coupon.maxUses) {
      return {
        isValid: false,
        discountAmount: 0,
        finalAmount: originalAmount,
        message: `Coupon '${trimmed}' usage limit has been reached.`,
      };
    }

    if (coupon.courseId && coupon.courseId !== courseId) {
      return {
        isValid: false,
        discountAmount: 0,
        finalAmount: originalAmount,
        message: `Coupon '${trimmed}' is not valid for this specific internship track.`,
      };
    }

    if (coupon.minCourseFee && originalAmount < coupon.minCourseFee) {
      return {
        isValid: false,
        discountAmount: 0,
        finalAmount: originalAmount,
        message: `Minimum internship fee of ₹${coupon.minCourseFee} required to apply this coupon.`,
      };
    }

    let discountAmount = 0;
    if (coupon.discountType === 'PERCENTAGE') {
      discountAmount = (originalAmount * coupon.discountValue) / 100;
      if (coupon.maxDiscount && discountAmount > coupon.maxDiscount) {
        discountAmount = coupon.maxDiscount;
      }
    } else {
      // FLAT discount
      discountAmount = Math.min(coupon.discountValue, originalAmount);
    }

    discountAmount = Math.round(discountAmount * 100) / 100;
    const finalAmount = Math.max(0, Math.round((originalAmount - discountAmount) * 100) / 100);

    return {
      isValid: true,
      code: coupon.code,
      discountType: coupon.discountType as any,
      discountValue: coupon.discountValue,
      discountAmount,
      finalAmount,
      message: `Coupon applied! You saved ₹${discountAmount.toLocaleString('en-IN')}`,
    };
  },

  /**
   * Create Razorpay Order or detect Free Enrollment
   */
  async createOrder(params: {
    userId: string;
    courseId: string;
    batchId?: string;
    couponCode?: string;
    referralCode?: string;
    ipAddress?: string;
  }): Promise<RazorpayOrderResult> {
    const { userId, courseId, batchId, couponCode, referralCode, ipAddress } = params;

    const cleanCoupon = couponCode?.trim() || undefined;
    const cleanReferral = referralCode?.trim() || undefined;

    if (cleanCoupon && cleanReferral) {
      throw new Error(
        'Referral discounts cannot be combined with promotional coupons. Please apply only one code per order.'
      );
    }

    // Check course existence
    const course = await prisma.course.findUnique({
      where: { id: courseId },
      include: {
        batches: true,
      },
    });

    if (!course) {
      throw new Error('Internship program not found.');
    }

    // Check if user is already enrolled
    const existingEnrollment = await prisma.enrollment.findUnique({
      where: {
        userId_courseId: {
          userId,
          courseId,
        },
      },
    });

    if (existingEnrollment && existingEnrollment.status === 'ACTIVE') {
      throw new Error('You are already actively enrolled in this internship track.');
    }

    const originalAmount = course.isFree ? 0 : Number(course.price);
    let finalAmount = originalAmount;
    let discountAmount = 0;
    let appliedCoupon: string | undefined = undefined;
    let appliedReferral: string | undefined = undefined;
    let referralDiscountPercent: number | undefined = undefined;
    let discountSource: 'COUPON' | 'REFERRAL' | undefined = undefined;

    if (cleanReferral) {
      const refCheck = await referralService.validateReferralCode(cleanReferral, userId, courseId);
      if (!refCheck.valid || !refCheck.code) {
        throw new Error(refCheck.message || 'Invalid referral code.');
      }
      await referralService.lockAttribution({
        referredUserId: userId,
        rawCode: refCheck.code,
        ipAddress,
        courseId,
      });
      discountAmount = refCheck.discountAmount;
      finalAmount =
        typeof refCheck.finalAmount === 'number'
          ? refCheck.finalAmount
          : Math.max(0, Math.round((originalAmount - discountAmount) * 100) / 100);
      appliedReferral = refCheck.code;
      referralDiscountPercent = refCheck.discountPercent;
      discountSource = 'REFERRAL';
    } else if (cleanCoupon && originalAmount > 0) {
      const couponRes = await this.verifyCoupon(cleanCoupon, courseId, originalAmount);
      if (!couponRes.isValid) {
        throw new Error(couponRes.message || 'Invalid coupon code.');
      }
      discountAmount = couponRes.discountAmount;
      finalAmount = couponRes.finalAmount;
      appliedCoupon = couponRes.code;
      discountSource = 'COUPON';
    }

    const receiptNumber = `TX-REC-${Date.now()}-${Math.floor(100 + Math.random() * 900)}`;

    // Case 1: Program is free or discounted to 0
    if (finalAmount <= 0) {
      return {
        isFree: true,
        amount: 0,
        originalAmount,
        discountAmount,
        currency: 'INR',
        keyId: env.razorpay.keyId,
        receiptNumber,
        courseTitle: course.title,
        couponApplied: appliedCoupon,
        discountSource,
      };
    }

    // Case 2: Paid Enrollment via Razorpay Order (always sends server-calculated discounted amount)
    let razorpayOrderId = '';
    const amountInPaise = Math.round(finalAmount * 100);

    if (this.isRazorpayConfigured()) {
      // Call official Razorpay Orders API
      const authHeader = Buffer.from(`${env.razorpay.keyId}:${env.razorpay.keySecret}`).toString('base64');
      const response = await fetch('https://api.razorpay.com/v1/orders', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Basic ${authHeader}`,
        },
        body: JSON.stringify({
          amount: amountInPaise,
          currency: 'INR',
          receipt: receiptNumber,
          notes: {
            userId,
            courseId,
            batchId: batchId || '',
            couponCode: appliedCoupon || '',
            referralCode: appliedReferral || '',
            discountSource: discountSource || '',
            referralDiscountAmount: appliedReferral ? String(discountAmount) : '',
            receiptNumber,
          },
        }),
      });

      if (!response.ok) {
        const errorData: any = await response.json().catch(() => ({}));
        console.error('Razorpay Orders API error:', errorData);
        throw new Error(errorData.error?.description || 'Failed to initialize payment gateway order with Razorpay.');
      }

      const orderData: any = await response.json();
      razorpayOrderId = orderData.id;
    } else {
      // Simulated / Sandbox Mode for development without live keys
      console.warn('⚠️ [Razorpay] Sandbox simulated order initialized. Live credentials not detected in .env');
      razorpayOrderId = `order_sim_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;
    }

    // Record pending payment in database
    await prisma.payment.create({
      data: {
        userId,
        courseId,
        batchId: batchId || null,
        amount: finalAmount,
        originalAmount,
        discountAmount,
        couponCode: appliedCoupon || null,
        currency: 'INR',
        razorpayOrderId,
        status: PaymentStatus.PENDING,
        receiptNumber,
        metadata: JSON.stringify({
          initiatedAt: new Date().toISOString(),
          isSimulated: !this.isRazorpayConfigured(),
          discountSource: discountSource || null,
          referralCode: appliedReferral || null,
          referralDiscountPercent: referralDiscountPercent || null,
          referralDiscountAmount: appliedReferral ? discountAmount : 0,
        }),
      },
    });

    return {
      isFree: false,
      orderId: razorpayOrderId,
      amount: finalAmount,
      originalAmount,
      discountAmount,
      currency: 'INR',
      keyId: env.razorpay.keyId || 'simulated_key',
      receiptNumber,
      courseTitle: course.title,
      couponApplied: appliedCoupon,
      referralApplied: appliedReferral,
      referralDiscountPercent,
      discountSource,
    };
  },

  /**
   * Complete 100% Free / Scholarship Enrollment
   */
  async enrollFree(params: {
    userId: string;
    courseId: string;
    batchId?: string;
    couponCode?: string;
    referralCode?: string;
    ipAddress?: string;
  }) {
    const { userId, courseId, batchId, couponCode, referralCode } = params;

    if (referralCode?.trim()) {
      throw new Error('Referral discounts cannot be applied to free or 100% coupon enrollments.');
    }

    const course = await prisma.course.findUnique({
      where: { id: courseId },
    });

    if (!course) {
      throw new Error('Internship program not found.');
    }

    const originalAmount = course.isFree ? 0 : Number(course.price);
    let finalAmount = originalAmount;
    let discountAmount = 0;
    let appliedCoupon: string | null = null;

    if (originalAmount > 0) {
      if (!couponCode) {
        throw new Error('This is a paid internship track. A valid 100% waiver coupon is required for free enrollment.');
      }
      const verify = await this.verifyCoupon(couponCode, courseId, originalAmount);
      if (!verify.isValid || verify.finalAmount > 0) {
        throw new Error('Coupon does not provide 100% waiver for free enrollment.');
      }
      finalAmount = 0;
      discountAmount = originalAmount;
      appliedCoupon = verify.code || couponCode;
    }

    const receiptNumber = `TX-REC-FREE-${Date.now()}-${Math.floor(100 + Math.random() * 900)}`;

    // Create or activate Enrollment
    const enrollment = await prisma.enrollment.upsert({
      where: {
        userId_courseId: {
          userId,
          courseId,
        },
      },
      update: {
        batchId: batchId || undefined,
        status: EnrollmentStatus.ACTIVE,
      },
      create: {
        userId,
        courseId,
        batchId: batchId || null,
        status: EnrollmentStatus.ACTIVE,
      },
    });

    // Create completed zero-dollar payment audit record
    const payment = await prisma.payment.create({
      data: {
        userId,
        courseId,
        batchId: batchId || null,
        enrollmentId: enrollment.id,
        amount: 0,
        originalAmount,
        discountAmount,
        couponCode: appliedCoupon,
        currency: 'INR',
        status: PaymentStatus.COMPLETED,
        receiptNumber,
        metadata: JSON.stringify({
          type: 'FREE_SCHOLARSHIP_ENROLLMENT',
          timestamp: new Date().toISOString(),
        }),
      },
    });

    await notifyUser({
      userId,
      type: 'ENROLLMENT',
      title: `Enrolled in ${course.title}`,
      message: `Your enrollment in ${course.title} is now active. Open your classroom to get started.`,
      link: `/classroom/${courseId}`,
      dedupeKey: `enrollment:${enrollment.id}:active`,
    });

    // Increment coupon used count if applicable
    if (appliedCoupon) {
      await prisma.coupon.updateMany({
        where: { code: appliedCoupon },
        data: { usedCount: { increment: 1 } },
      }).catch(() => {});
    }

    await referralService.handleVerifiedPurchase({
      userId,
      paymentId: payment.id,
      courseId,
      amount: 0,
    }).catch(() => {});

    await offerLetterService.issueForEnrollment(enrollment.id).catch(() => {});

    return { enrollment, payment };
  },

  /**
   * Direct Enrollment (without external payment gateway)
   */
  async enrollDirect(params: {
    userId: string;
    courseId: string;
    batchId?: string;
    couponCode?: string;
    referralCode?: string;
    ipAddress?: string;
  }) {
    const { userId, courseId, batchId, couponCode, referralCode, ipAddress } = params;

    const cleanCoupon = couponCode?.trim() || undefined;
    const cleanReferral = referralCode?.trim() || undefined;

    if (cleanCoupon && cleanReferral) {
      throw new Error(
        'Referral discounts cannot be combined with promotional coupons. Please apply only one code per order.'
      );
    }

    const course = await prisma.course.findUnique({
      where: { id: courseId },
    });

    if (!course) {
      throw new Error('Internship program not found.');
    }

    const existingEnrollment = await prisma.enrollment.findUnique({
      where: {
        userId_courseId: {
          userId,
          courseId,
        },
      },
    });
    if (existingEnrollment && existingEnrollment.status === EnrollmentStatus.ACTIVE) {
      throw new Error('You are already actively enrolled in this internship track.');
    }

    const originalAmount = course.isFree ? 0 : Number(course.price);
    let finalAmount = originalAmount;
    let discountAmount = 0;
    let appliedCoupon: string | null = null;
    let appliedReferral: string | null = null;
    let referralDiscountPercent: number | null = null;
    let discountSource: 'COUPON' | 'REFERRAL' | null = null;

    if (cleanReferral) {
      const refCheck = await referralService.validateReferralCode(cleanReferral, userId, courseId);
      if (!refCheck.valid || !refCheck.code) {
        throw new Error(refCheck.message || 'Invalid referral code.');
      }
      await referralService.lockAttribution({
        referredUserId: userId,
        rawCode: refCheck.code,
        ipAddress,
        courseId,
      });
      discountAmount = refCheck.discountAmount;
      finalAmount =
        typeof refCheck.finalAmount === 'number'
          ? refCheck.finalAmount
          : Math.max(0, Math.round((originalAmount - discountAmount) * 100) / 100);
      appliedReferral = refCheck.code;
      referralDiscountPercent = refCheck.discountPercent;
      discountSource = 'REFERRAL';
    } else if (originalAmount > 0 && cleanCoupon) {
      const verify = await this.verifyCoupon(cleanCoupon, courseId, originalAmount);
      if (!verify.isValid) {
        throw new Error(verify.message || 'Invalid coupon code.');
      }
      finalAmount = verify.finalAmount;
      discountAmount = verify.discountAmount;
      appliedCoupon = verify.code || cleanCoupon;
      discountSource = 'COUPON';
    }

    const receiptNumber = `TX-REC-${Date.now()}-${Math.floor(100 + Math.random() * 900)}`;

    const enrollment = await prisma.enrollment.upsert({
      where: {
        userId_courseId: {
          userId,
          courseId,
        },
      },
      update: {
        batchId: batchId || undefined,
        status: EnrollmentStatus.ACTIVE,
      },
      create: {
        userId,
        courseId,
        batchId: batchId || null,
        status: EnrollmentStatus.ACTIVE,
      },
    });

    const payment = await prisma.payment.create({
      data: {
        userId,
        courseId,
        batchId: batchId || null,
        enrollmentId: enrollment.id,
        amount: finalAmount,
        originalAmount,
        discountAmount,
        couponCode: appliedCoupon,
        currency: 'INR',
        status: PaymentStatus.COMPLETED,
        receiptNumber,
        metadata: JSON.stringify({
          type: 'DIRECT_ENROLLMENT',
          timestamp: new Date().toISOString(),
          discountSource,
          referralCode: appliedReferral,
          referralDiscountPercent,
          referralDiscountAmount: appliedReferral ? discountAmount : 0,
        }),
      },
    });

    notifyUser({
      userId,
      type: 'ENROLLMENT',
      title: `Enrolled in ${course.title}`,
      message: `Your enrollment in ${course.title} is now active. Open your classroom to get started.`,
      link: `/classroom/${courseId}`,
      dedupeKey: `enrollment:${enrollment.id}:active`,
    }).catch(() => {});

    if (appliedCoupon) {
      await prisma.coupon.updateMany({
        where: { code: appliedCoupon },
        data: { usedCount: { increment: 1 } },
      }).catch(() => {});
    }

    await referralService.handleVerifiedPurchase({
      userId,
      paymentId: payment.id,
      courseId,
      amount: finalAmount,
      referralCode: appliedReferral || undefined,
      ipAddress,
    }).catch((err) => {
      console.error('Referral processing error on enrollDirect:', err?.message || err);
    });

    await offerLetterService.issueForEnrollment(enrollment.id).catch(() => {});

    return { enrollment, payment };
  },

  /**
   * Cryptographically Verify Razorpay Signature and Activate Paid Enrollment
   * Enforces server-side signature validation. Never trusts frontend messages.
   */
  async verifyPayment(params: {
    userId: string;
    courseId: string;
    batchId?: string;
    razorpayOrderId: string;
    razorpayPaymentId: string;
    razorpaySignature: string;
  }) {
    const { userId, courseId, batchId, razorpayOrderId, razorpayPaymentId, razorpaySignature } = params;

    // 1. Locate matching pending payment record
    const existingPayment = await prisma.payment.findFirst({
      where: {
        razorpayOrderId,
      },
    });

    if (existingPayment && (existingPayment.userId !== userId || existingPayment.courseId !== courseId)) {
      throw new Error('Payment order does not belong to this student or course.');
    }

    // Idempotency: If this payment was already completed, return existing enrollment immediately
    if (existingPayment && existingPayment.status === PaymentStatus.COMPLETED) {
      const existingEnrollment = await prisma.enrollment.findUnique({
        where: { userId_courseId: { userId, courseId } },
      });
      return {
        alreadyVerified: true,
        payment: existingPayment,
        enrollment: existingEnrollment,
      };
    }

    // 2. Cryptographic signature verification
    const isLive = this.isRazorpayConfigured();
    if (isLive) {
      const hmac = crypto.createHmac('sha256', env.razorpay.keySecret);
      hmac.update(`${razorpayOrderId}|${razorpayPaymentId}`);
      const expectedSignature = hmac.digest('hex');

      const isSignatureValid = crypto.timingSafeEqual(
        Buffer.from(expectedSignature, 'utf-8'),
        Buffer.from(razorpaySignature, 'utf-8')
      );

      if (!isSignatureValid) {
        if (existingPayment) {
          await prisma.payment.update({
            where: { id: existingPayment.id },
            data: {
              status: PaymentStatus.FAILED,
              failureReason: 'Cryptographic signature mismatch on verification.',
            },
          });
        }
        throw new Error('Payment verification failed: Invalid cryptographic signature from Razorpay.');
      }
    } else {
      // Development simulated verification
      console.warn('⚠️ [Razorpay] Development simulated payment verification passed.');
    }

    // 3. Upsert Active Enrollment
    const enrollment = await prisma.enrollment.upsert({
      where: {
        userId_courseId: {
          userId,
          courseId,
        },
      },
      update: {
        batchId: batchId || undefined,
        status: EnrollmentStatus.ACTIVE,
      },
      create: {
        userId,
        courseId,
        batchId: batchId || null,
        status: EnrollmentStatus.ACTIVE,
      },
    });

    // 4. Update Payment record to COMPLETED
    let payment;
    if (existingPayment) {
      payment = await prisma.payment.update({
        where: { id: existingPayment.id },
        data: {
          status: PaymentStatus.COMPLETED,
          razorpayPaymentId,
          razorpaySignature,
          enrollmentId: enrollment.id,
          batchId: batchId || existingPayment.batchId,
        },
      });

      if (existingPayment.couponCode) {
        await prisma.coupon.updateMany({
          where: { code: existingPayment.couponCode },
          data: { usedCount: { increment: 1 } },
        }).catch(() => {});
      }
    } else {
      // Fallback: If payment record wasn't pre-saved (e.g. direct flow)
      const course = await prisma.course.findUnique({ where: { id: courseId } });
      const amount = course ? Number(course.price) : 0;
      payment = await prisma.payment.create({
        data: {
          userId,
          courseId,
          batchId: batchId || null,
          enrollmentId: enrollment.id,
          amount,
          currency: 'INR',
          razorpayOrderId,
          razorpayPaymentId,
          razorpaySignature,
          status: PaymentStatus.COMPLETED,
          receiptNumber: `TX-REC-${Date.now()}`,
        },
      });
    }

    await notifyUser({
      userId,
      type: 'PAYMENT',
      title: 'Payment Verified & Receipt Ready',
      message: `Your payment of ₹${payment.amount} (${payment.receiptNumber || razorpayPaymentId}) has been verified.`,
      link: '/student/payments',
      dedupeKey: `payment:${payment.id}:completed`,
    });

    await notifyUser({
      userId,
      type: 'ENROLLMENT',
      title: 'Internship Enrollment Activated',
      message: 'Your payment is confirmed and your internship classroom is now unlocked.',
      link: `/classroom/${courseId}`,
      dedupeKey: `enrollment:${enrollment.id}:active`,
    });

    let referralCodeFromMeta: string | undefined;
    if (payment.metadata) {
      try {
        const meta = JSON.parse(payment.metadata);
        if (typeof meta?.referralCode === 'string' && meta.referralCode.trim()) {
          referralCodeFromMeta = meta.referralCode.trim();
        }
      } catch {
        // ignore invalid metadata JSON
      }
    }

    await referralService.handleVerifiedPurchase({
      userId,
      paymentId: payment.id,
      courseId,
      amount: Number(payment.amount || 0),
      referralCode: referralCodeFromMeta,
    }).catch((err) => {
      console.error('Referral processing error on verifyPayment:', err?.message || err);
    });

    await offerLetterService.issueForEnrollment(enrollment.id).catch(() => {});

    return {
      alreadyVerified: false,
      payment,
      enrollment,
    };
  },

  /**
   * Handle Inbound Webhooks Idempotently
   */
  async handleWebhook(rawBody: Buffer | string, signature: string) {
    const webhookSecret = env.razorpay.webhookSecret;
    if (webhookSecret && webhookSecret !== 'your_razorpay_webhook_secret') {
      const hmac = crypto.createHmac('sha256', webhookSecret);
      hmac.update(rawBody);
      const expectedSignature = hmac.digest('hex');

      if (expectedSignature !== signature) {
        throw new Error('Invalid Razorpay webhook signature');
      }
    }

    const payload = typeof rawBody === 'string' ? JSON.parse(rawBody) : JSON.parse(rawBody.toString('utf-8'));
    const eventId = payload.id || `evt_${Date.now()}`;
    const eventType = payload.event;

    // Idempotency: Check if webhook event already recorded
    const existingEvent = await prisma.webhookEvent.findUnique({
      where: { eventId },
    }).catch(() => null);

    if (existingEvent && existingEvent.isProcessed) {
      return { status: 'already_processed', eventId };
    }

    // Process event types
    if (eventType === 'payment.captured' || eventType === 'order.paid') {
      const paymentEntity = payload.payload?.payment?.entity;
      const orderId = paymentEntity?.order_id || payload.payload?.order?.entity?.id;
      const paymentId = paymentEntity?.id;

      if (orderId) {
        const payment = await prisma.payment.findUnique({
          where: { razorpayOrderId: orderId },
        });

        if (payment && payment.status !== PaymentStatus.COMPLETED) {
          // Activate enrollment
          const enrollment = await prisma.enrollment.upsert({
            where: {
              userId_courseId: {
                userId: payment.userId,
                courseId: payment.courseId,
              },
            },
            update: {
              status: EnrollmentStatus.ACTIVE,
            },
            create: {
              userId: payment.userId,
              courseId: payment.courseId,
              batchId: payment.batchId,
              status: EnrollmentStatus.ACTIVE,
            },
          });

          const updatedPayment = await prisma.payment.update({
            where: { id: payment.id },
            data: {
              status: PaymentStatus.COMPLETED,
              razorpayPaymentId: paymentId || payment.razorpayPaymentId,
              enrollmentId: enrollment.id,
            },
          });

          let referralCodeFromMeta: string | undefined;
          if (payment.metadata) {
            try {
              const meta = JSON.parse(payment.metadata);
              if (typeof meta?.referralCode === 'string' && meta.referralCode.trim()) {
                referralCodeFromMeta = meta.referralCode.trim();
              }
            } catch {
              // ignore invalid metadata JSON
            }
          }

          await referralService.handleVerifiedPurchase({
            userId: updatedPayment.userId,
            paymentId: updatedPayment.id,
            courseId: updatedPayment.courseId,
            amount: Number(updatedPayment.amount || 0),
            referralCode: referralCodeFromMeta,
          }).catch((err) => {
            console.error('Referral processing error on webhook:', err?.message || err);
          });

          await offerLetterService.issueForEnrollment(enrollment.id).catch(() => {});
        }
      }
    } else if (eventType === 'payment.failed') {
      const paymentEntity = payload.payload?.payment?.entity;
      const orderId = paymentEntity?.order_id;
      if (orderId) {
        await prisma.payment.updateMany({
          where: { razorpayOrderId: orderId },
          data: {
            status: PaymentStatus.FAILED,
            failureReason: paymentEntity?.error_description || 'Payment failed at gateway.',
          },
        });
      }
    } else if (eventType === 'refund.processed') {
      const refundEntity = payload.payload?.refund?.entity;
      const paymentId = refundEntity?.payment_id;
      if (paymentId) {
        const matchedPayments = await prisma.payment.findMany({
          where: { razorpayPaymentId: paymentId },
          select: { id: true },
        });
        await prisma.payment.updateMany({
          where: { razorpayPaymentId: paymentId },
          data: {
            status: PaymentStatus.REFUNDED,
          },
        });
        for (const mp of matchedPayments) {
          await referralService
            .handlePaymentRefundReversal(mp.id, 'Refund processed via Razorpay webhook')
            .catch(() => {});
        }
      }
    }

    // Record webhook event for auditing & idempotency
    await prisma.webhookEvent.upsert({
      where: { eventId },
      update: { isProcessed: true },
      create: {
        eventId,
        eventType,
        payload: JSON.stringify(payload),
        isProcessed: true,
      },
    }).catch(() => {});

    return { status: 'processed', eventId, eventType };
  },

  /**
   * Process Refund (Admin Action)
   */
  async processRefund(params: {
    paymentId: string;
    amount?: number;
    reason: string;
    adminUserId: string;
  }) {
    const { paymentId, amount, reason, adminUserId } = params;

    const payment = await prisma.payment.findUnique({
      where: { id: paymentId },
      include: {
        enrollment: true,
        user: true,
        course: true,
      },
    });

    if (!payment) {
      throw new Error('Payment transaction not found.');
    }

    if (payment.status !== PaymentStatus.COMPLETED) {
      throw new Error(`Cannot refund payment with status: ${payment.status}. Only completed transactions can be refunded.`);
    }

    const refundAmount = amount && amount > 0 ? Math.min(amount, payment.amount) : payment.amount;
    let razorpayRefundId = `rfnd_sim_${Date.now()}`;

    if (this.isRazorpayConfigured() && payment.razorpayPaymentId && !payment.razorpayPaymentId.startsWith('pay_sim')) {
      const authHeader = Buffer.from(`${env.razorpay.keyId}:${env.razorpay.keySecret}`).toString('base64');
      const response = await fetch(`https://api.razorpay.com/v1/payments/${payment.razorpayPaymentId}/refund`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Basic ${authHeader}`,
        },
        body: JSON.stringify({
          amount: Math.round(refundAmount * 100),
          notes: {
            reason,
            processedBy: adminUserId,
            paymentId: payment.id,
          },
        }),
      });

      if (!response.ok) {
        const errorData: any = await response.json().catch(() => ({}));
        throw new Error(errorData.error?.description || 'Failed to process refund with Razorpay provider.');
      }

      const refundData: any = await response.json();
      razorpayRefundId = refundData.id;
    }

    // Create refund audit record
    const refund = await prisma.refund.create({
      data: {
        paymentId: payment.id,
        amount: refundAmount,
        currency: payment.currency,
        reason,
        razorpayRefundId,
        status: 'PROCESSED',
        processedBy: adminUserId,
      },
    });

    // Update payment status
    await prisma.payment.update({
      where: { id: payment.id },
      data: {
        status: PaymentStatus.REFUNDED,
      },
    });

    await referralService.handlePaymentRefundReversal(payment.id, reason).catch(() => {});

    // If full refund, deactivate student enrollment
    if (refundAmount >= payment.amount) {
      await prisma.enrollment.updateMany({
        where: {
          userId: payment.userId,
          courseId: payment.courseId,
        },
        data: {
          status: EnrollmentStatus.DROPPED,
        },
      });
    }

    return { refund, payment };
  },

  /**
   * Get All Payments with Comprehensive Filters & Statistics (Admin)
   */
  async getAllPayments(query: {
    search?: string;
    status?: PaymentStatus;
    courseId?: string;
    page?: number;
    limit?: number;
  }) {
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.max(1, Math.min(100, Number(query.limit) || 20));
    const skip = (page - 1) * limit;

    const where: any = {};

    if (query.status) {
      where.status = query.status;
    }

    if (query.courseId) {
      where.courseId = query.courseId;
    }

    if (query.search) {
      const s = query.search.trim();
      where.OR = [
        { receiptNumber: { contains: s, mode: 'insensitive' } },
        { razorpayOrderId: { contains: s, mode: 'insensitive' } },
        { razorpayPaymentId: { contains: s, mode: 'insensitive' } },
        { user: { name: { contains: s, mode: 'insensitive' } } },
        { user: { email: { contains: s, mode: 'insensitive' } } },
        { course: { title: { contains: s, mode: 'insensitive' } } },
      ];
    }

    const [payments, total] = await Promise.all([
      prisma.payment.findMany({
        where,
        include: {
          user: {
            select: {
              id: true,
              name: true,
              email: true,
              phone: true,
              college: true,
            },
          },
          course: {
            select: {
              id: true,
              title: true,
              category: true,
              price: true,
            },
          },
          batch: {
            select: {
              id: true,
              name: true,
              code: true,
            },
          },
          refunds: true,
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      prisma.payment.count({ where }),
    ]);

    // Financial KPI aggregation
    const allCompletedPayments = await prisma.payment.findMany({
      where: { status: PaymentStatus.COMPLETED },
      select: { amount: true },
    });
    const totalRevenue = allCompletedPayments.reduce((acc, p) => acc + p.amount, 0);

    const allRefunds = await prisma.refund.findMany({
      select: { amount: true },
    });
    const totalRefundedAmount = allRefunds.reduce((acc, r) => acc + r.amount, 0);

    const successfulCount = await prisma.payment.count({ where: { status: PaymentStatus.COMPLETED } });
    const pendingCount = await prisma.payment.count({ where: { status: PaymentStatus.PENDING } });
    const refundedCount = await prisma.payment.count({ where: { status: PaymentStatus.REFUNDED } });

    return {
      payments,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
      stats: {
        totalRevenue,
        netRevenue: totalRevenue - totalRefundedAmount,
        totalRefundedAmount,
        successfulCount,
        pendingCount,
        refundedCount,
      },
    };
  },

  /**
   * Get Student's Own Payment History
   */
  async getStudentPayments(userId: string) {
    return prisma.payment.findMany({
      where: { userId },
      include: {
        course: {
          select: {
            id: true,
            title: true,
            category: true,
            price: true,
            durationWeeks: true,
          },
        },
        batch: {
          select: {
            id: true,
            name: true,
            code: true,
          },
        },
        refunds: true,
      },
      orderBy: { createdAt: 'desc' },
    });
  },

  /**
   * Get Full Receipt Information for Printing or Inspection
   */
  async getReceiptDetails(paymentId: string, userId?: string) {
    const payment = await prisma.payment.findUnique({
      where: { id: paymentId },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
            college: true,
          },
        },
        course: {
          select: {
            id: true,
            title: true,
            description: true,
            category: true,
            durationWeeks: true,
          },
        },
        batch: {
          select: {
            id: true,
            name: true,
            code: true,
            startDate: true,
            endDate: true,
          },
        },
        refunds: true,
      },
    });

    if (!payment) {
      throw new Error('Receipt not found.');
    }

    if (userId && payment.userId !== userId) {
      throw new Error('Access denied: You can only view your own receipts.');
    }

    return payment;
  },
};
