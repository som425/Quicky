import {
  PaymentStatus,
  ReferralRewardStatus,
  ReferralTransactionStatus,
} from '@prisma/client';
import prisma from '../../config/database';
import { notifyUser } from '../../services/notification.service';

const DEFAULT_MILESTONES = [
  {
    referralCount: 10,
    rewardAmount: 200,
    maskedDisplay: '₹2XX',
    title: 'Starter Amazon Voucher',
    badgeLabel: 'Bronze',
    sortOrder: 1,
  },
  {
    referralCount: 20,
    rewardAmount: 500,
    maskedDisplay: '₹5XX',
    title: 'Network Builder Voucher',
    badgeLabel: 'Silver',
    sortOrder: 2,
  },
  {
    referralCount: 30,
    rewardAmount: 800,
    maskedDisplay: '₹8XX',
    title: 'Growth Partner Voucher',
    badgeLabel: 'Gold',
    sortOrder: 3,
  },
  {
    referralCount: 50,
    rewardAmount: 1500,
    maskedDisplay: '₹1,XXX',
    title: 'Campus Ambassador Voucher',
    badgeLabel: 'Platinum',
    sortOrder: 4,
  },
  {
    referralCount: 75,
    rewardAmount: 2500,
    maskedDisplay: '₹2,XXX',
    title: 'Elite Referrer Voucher',
    badgeLabel: 'Diamond',
    sortOrder: 5,
  },
  {
    referralCount: 100,
    rewardAmount: 4000,
    maskedDisplay: '₹4,XXX',
    title: 'Quicky Legend Voucher',
    badgeLabel: 'Crown',
    sortOrder: 6,
  },
];

const DEMO_LEADERBOARD_ENTRIES = [
  { rank: 1, name: 'Aarav Sharma', referrals: 42, badge: 'Campus Ambassador', avatar: null },
  { rank: 2, name: 'Priya Verma', referrals: 35, badge: 'Growth Partner', avatar: null },
  { rank: 3, name: 'Rahul Patel', referrals: 29, badge: 'Network Builder', avatar: null },
  { rank: 4, name: 'Ananya Singh', referrals: 24, badge: 'Network Builder', avatar: null },
  { rank: 5, name: 'Aditya Gupta', referrals: 21, badge: 'Network Builder', avatar: null },
  { rank: 6, name: 'Sneha Joshi', referrals: 18, badge: 'Starter Referrer', avatar: null },
  { rank: 7, name: 'Rohan Mehta', referrals: 15, badge: 'Starter Referrer', avatar: null },
  { rank: 8, name: 'Kavya Jain', referrals: 12, badge: 'Starter Referrer', avatar: null },
  { rank: 9, name: 'Arjun Mishra', referrals: 10, badge: 'Starter Referrer', avatar: null },
  { rank: 10, name: 'Neha Soni', referrals: 8, badge: 'Rising Star', avatar: null },
];

export const REFERRAL_DISCOUNT_PERCENT = 10;

export function calculateReferralDiscount(coursePrice: number) {
  const originalAmount = Math.max(0, Math.round(Number(coursePrice || 0) * 100) / 100);
  if (originalAmount <= 0) {
    return {
      originalAmount: 0,
      discountPercent: 0,
      discountAmount: 0,
      finalAmount: 0,
    };
  }
  const discountAmount = Math.round(originalAmount * (REFERRAL_DISCOUNT_PERCENT / 100) * 100) / 100;
  const finalAmount = Math.max(0, Math.round((originalAmount - discountAmount) * 100) / 100);
  return {
    originalAmount,
    discountPercent: REFERRAL_DISCOUNT_PERCENT,
    discountAmount,
    finalAmount,
  };
}

export class ReferralService {
  private defaultsEnsured = false;

  async ensureDefaults() {
    if (this.defaultsEnsured) return;

    await prisma.referralCampaign.upsert({
      where: { id: 'default' },
      update: {},
      create: {
        id: 'default',
        name: 'Quicky Amazon Rewards Program',
        description: 'Refer friends to Quicky internships and unlock cumulative Amazon Gift Card milestones.',
        isActive: true,
        requirePaidPurchase: true,
        minOrderAmount: 0,
        verificationHours: 0,
      },
    });

    const existingCount = await prisma.referralMilestone.count();
    if (existingCount === 0) {
      for (const m of DEFAULT_MILESTONES) {
        await prisma.referralMilestone.upsert({
          where: { referralCount: m.referralCount },
          update: {},
          create: m,
        });
      }
    }

    this.defaultsEnsured = true;
  }

  private buildCodePrefix(name?: string | null, email?: string | null): string {
    const raw = (name || email?.split('@')[0] || 'QKY')
      .replace(/[^a-zA-Z0-9]/g, '')
      .toUpperCase();
    const prefix = raw.slice(0, 3).padEnd(3, 'X');
    return prefix;
  }

  async generateUniqueCode(name?: string | null, email?: string | null): Promise<string> {
    const prefix = this.buildCodePrefix(name, email);
    for (let attempt = 0; attempt < 25; attempt++) {
      const num = Math.floor(100 + Math.random() * 900);
      const candidate = `${prefix}${num}`;
      const existing = await prisma.referralCode.findUnique({ where: { code: candidate } });
      if (!existing) return candidate;
    }
    const fallback = `${prefix}${Date.now().toString().slice(-4)}`;
    return fallback;
  }

  /**
   * Checks if student has at least one verified/completed course purchase.
   */
  async hasCompletedPurchase(userId: string): Promise<{ hasPurchase: boolean; latestPaymentId?: string }> {
    const payment = await prisma.payment.findFirst({
      where: { userId, status: PaymentStatus.COMPLETED },
      orderBy: { createdAt: 'desc' },
      select: { id: true },
    });
    if (payment) return { hasPurchase: true, latestPaymentId: payment.id };

    const activeEnrollment = await prisma.enrollment.findFirst({
      where: { userId, status: { in: ['ACTIVE', 'COMPLETED'] } },
      select: { id: true },
    });
    return { hasPurchase: Boolean(activeEnrollment) };
  }

  /**
   * Automatically generates and activates one permanent referral code after first verified purchase.
   */
  async ensureStudentReferralActivated(userId: string, paymentId?: string) {
    await this.ensureDefaults();

    const existing = await prisma.referralCode.findUnique({ where: { userId } });
    if (existing) {
      if (!existing.isActive) {
        const purchaseCheck = await this.hasCompletedPurchase(userId);
        if (purchaseCheck.hasPurchase) {
          return prisma.referralCode.update({
            where: { id: existing.id },
            data: {
              isActive: true,
              activatedAt: new Date(),
              activatedByPaymentId: paymentId || existing.activatedByPaymentId,
            },
          });
        }
      }
      return existing;
    }

    const purchaseCheck = await this.hasCompletedPurchase(userId);
    if (!purchaseCheck.hasPurchase) {
      return null;
    }

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { name: true, email: true },
    });
    if (!user) return null;

    const code = await this.generateUniqueCode(user.name, user.email);
    try {
      return await prisma.referralCode.create({
        data: {
          userId,
          code,
          isActive: true,
          activatedAt: new Date(),
          activatedByPaymentId: paymentId || purchaseCheck.latestPaymentId || null,
        },
      });
    } catch (err: any) {
      if (err?.code === 'P2002') {
        return prisma.referralCode.findUnique({ where: { userId } });
      }
      throw err;
    }
  }

  /**
   * Returns a student's locked unused referral attribution (if any) before first purchase.
   */
  async getMyUnusedAttribution(userId: string) {
    await this.ensureDefaults();

    const priorPurchase = await prisma.payment.findFirst({
      where: { userId, status: PaymentStatus.COMPLETED },
      select: { id: true },
    });
    if (priorPurchase) return null;

    const attribution = await prisma.referralAttribution.findUnique({
      where: { referredUserId: userId },
      include: {
        referralCode: { select: { code: true, isActive: true } },
        referrer: { select: { name: true } },
        transaction: { select: { id: true } },
      },
    });

    if (!attribution || attribution.transaction || !attribution.referralCode.isActive) {
      return null;
    }

    return {
      code: attribution.referralCode.code,
      referrerName: attribution.referrer.name || 'Quicky Learner',
      lockedAt: attribution.lockedAt,
    };
  }

  /**
   * Validates a referral code for a prospective referred student and calculates
   * the authoritative 10% first-purchase discount on the backend.
   */
  async validateReferralCode(rawCode: string, currentUserId?: string, courseId?: string) {
    await this.ensureDefaults();
    const code = (rawCode || '').trim().toUpperCase();

    if (!code) {
      return {
        valid: false,
        discountPercent: 0,
        discountAmount: 0,
        message: 'Please enter a referral code.',
      };
    }

    const campaign = await prisma.referralCampaign.findUnique({ where: { id: 'default' } });
    if (campaign && !campaign.isActive) {
      return {
        valid: false,
        discountPercent: 0,
        discountAmount: 0,
        message: 'The referral campaign is currently paused.',
      };
    }

    const referralCode = await prisma.referralCode.findUnique({
      where: { code },
      include: {
        user: { select: { id: true, name: true, email: true } },
      },
    });

    if (!referralCode || !referralCode.isActive) {
      return {
        valid: false,
        discountPercent: 0,
        discountAmount: 0,
        message: 'Invalid or inactive referral code.',
      };
    }

    if (currentUserId) {
      if (referralCode.userId === currentUserId) {
        return {
          valid: false,
          discountPercent: 0,
          discountAmount: 0,
          message: 'Self-referrals are not allowed.',
        };
      }

      const existingAttribution = await prisma.referralAttribution.findUnique({
        where: { referredUserId: currentUserId },
        include: { referralCode: true },
      });

      if (existingAttribution && existingAttribution.referralCodeId !== referralCode.id) {
        return {
          valid: false,
          discountPercent: 0,
          discountAmount: 0,
          message: `Your account is already attributed to referral code ${existingAttribution.referralCode.code} and cannot be changed.`,
        };
      }

      const priorTx = await prisma.referralTransaction.findUnique({
        where: { referredUserId: currentUserId },
      });
      if (priorTx) {
        return {
          valid: false,
          discountPercent: 0,
          discountAmount: 0,
          message: 'Referral codes apply only to your first eligible course purchase.',
        };
      }

      const priorPurchase = await prisma.payment.findFirst({
        where: { userId: currentUserId, status: PaymentStatus.COMPLETED },
      });
      if (priorPurchase) {
        return {
          valid: false,
          discountPercent: 0,
          discountAmount: 0,
          message: 'Referral discounts can only be applied on your first course purchase.',
        };
      }
    }

    const referrerName = referralCode.user.name || 'Quicky Learner';

    if (courseId) {
      const course = await prisma.course.findUnique({
        where: { id: courseId },
        select: { id: true, title: true, price: true, isFree: true },
      });
      if (!course) {
        return {
          valid: false,
          discountPercent: 0,
          discountAmount: 0,
          message: 'Selected course was not found.',
        };
      }

      const rawPrice = course.isFree ? 0 : Number(course.price);
      if (rawPrice <= 0) {
        return {
          valid: false,
          discountPercent: 0,
          discountAmount: 0,
          message: 'Referral discounts apply only to eligible paid courses.',
        };
      }

      if (campaign && rawPrice < campaign.minOrderAmount) {
        return {
          valid: false,
          discountPercent: 0,
          discountAmount: 0,
          message: `This referral code requires a minimum course fee of ₹${campaign.minOrderAmount.toLocaleString('en-IN')}.`,
        };
      }

      const discount = calculateReferralDiscount(rawPrice);
      const formattedDiscount = discount.discountAmount.toLocaleString('en-IN', {
        minimumFractionDigits: Number.isInteger(discount.discountAmount) ? 0 : 2,
        maximumFractionDigits: 2,
      });

      return {
        valid: true,
        code: referralCode.code,
        referrerName,
        discountPercent: discount.discountPercent,
        originalAmount: discount.originalAmount,
        discountAmount: discount.discountAmount,
        finalAmount: discount.finalAmount,
        message: `Referral code ${referralCode.code} applied! You get ${discount.discountPercent}% OFF (-₹${formattedDiscount}).`,
      };
    }

    return {
      valid: true,
      code: referralCode.code,
      referrerName,
      discountPercent: REFERRAL_DISCOUNT_PERCENT,
      discountAmount: 0,
      message: `Referral code ${referralCode.code} is valid! You get ${REFERRAL_DISCOUNT_PERCENT}% OFF your first eligible course purchase.`,
    };
  }

  /**
   * Locks attribution for a referred student (idempotent; cannot change once locked).
   */
  async lockAttribution(params: {
    referredUserId: string;
    rawCode: string;
    ipAddress?: string;
    courseId?: string;
  }) {
    await this.ensureDefaults();
    const code = params.rawCode.trim().toUpperCase();

    const validation = await this.validateReferralCode(code, params.referredUserId, params.courseId);
    if (!validation.valid) {
      throw new Error(validation.message || 'Invalid referral code.');
    }

    const referralCode = await prisma.referralCode.findUnique({ where: { code } });
    if (!referralCode) throw new Error('Referral code not found.');

    const existing = await prisma.referralAttribution.findUnique({
      where: { referredUserId: params.referredUserId },
    });
    if (existing) {
      if (existing.referralCodeId !== referralCode.id) {
        throw new Error('Referral attribution is already locked to a different referrer.');
      }
      return existing;
    }

    try {
      return await prisma.referralAttribution.create({
        data: {
          referrerUserId: referralCode.userId,
          referredUserId: params.referredUserId,
          referralCodeId: referralCode.id,
          ipAddress: params.ipAddress || null,
        },
      });
    } catch (err: any) {
      if (err?.code === 'P2002') {
        const locked = await prisma.referralAttribution.findUnique({
          where: { referredUserId: params.referredUserId },
        });
        if (locked && locked.referralCodeId === referralCode.id) {
          return locked;
        }
        throw new Error('Referral attribution is already locked to a different referrer.');
      }
      throw err;
    }
  }

  /**
   * Syncs cumulative milestone rewards for a referrer based on their verified referral count.
   * Never credits the same milestone twice.
   */
  async syncUserMilestoneRewards(referrerUserId: string) {
    await this.ensureDefaults();

    const verifiedCount = await prisma.referralTransaction.count({
      where: {
        referrerUserId,
        status: ReferralTransactionStatus.VERIFIED,
      },
    });

    const milestones = await prisma.referralMilestone.findMany({
      where: { isActive: true },
      orderBy: { referralCount: 'asc' },
    });

    const newlyUnlocked: { title: string; rewardAmount: number; referralCount: number }[] = [];

    for (const milestone of milestones) {
      if (verifiedCount >= milestone.referralCount) {
        const existingReward = await prisma.referralReward.findUnique({
          where: {
            userId_milestoneId: {
              userId: referrerUserId,
              milestoneId: milestone.id,
            },
          },
        });

        if (!existingReward) {
          await prisma.referralReward.create({
            data: {
              userId: referrerUserId,
              milestoneId: milestone.id,
              referralCount: milestone.referralCount,
              rewardAmount: milestone.rewardAmount,
              status: ReferralRewardStatus.UNLOCKED,
            },
          });
          newlyUnlocked.push({
            title: milestone.title,
            rewardAmount: milestone.rewardAmount,
            referralCount: milestone.referralCount,
          });
        }
      }
    }

    for (const unlocked of newlyUnlocked) {
      notifyUser({
        userId: referrerUserId,
        type: 'PAYMENT',
        title: `Amazon Reward Unlocked: ₹${unlocked.rewardAmount.toLocaleString('en-IN')}`,
        message: `Congratulations! You reached ${unlocked.referralCount} verified referrals and unlocked the ${unlocked.title} (₹${unlocked.rewardAmount.toLocaleString('en-IN')} Amazon Gift Card).`,
        link: '/student/referrals',
        dedupeKey: `referral:milestone:${referrerUserId}:${unlocked.referralCount}`,
      }).catch(() => {});
    }

    return { verifiedCount, newlyUnlocked };
  }

  /**
   * Promotes PENDING referral transactions whose verification period has elapsed.
   */
  async promoteDuePendingTransactions(referrerUserId?: string) {
    const now = new Date();
    const dueTransactions = await prisma.referralTransaction.findMany({
      where: {
        ...(referrerUserId ? { referrerUserId } : {}),
        status: ReferralTransactionStatus.PENDING,
        eligibleAt: { lte: now },
        attribution: { isSuspicious: false },
      },
      include: {
        attribution: true,
      },
    });

    if (dueTransactions.length === 0) return;

    const affectedReferrers = new Set<string>();
    for (const tx of dueTransactions) {
      const payment = await prisma.payment.findUnique({ where: { id: tx.paymentId } });
      if (!payment || payment.status !== PaymentStatus.COMPLETED) {
        await prisma.referralTransaction.update({
          where: { id: tx.id },
          data: {
            status: ReferralTransactionStatus.REVERSED,
            reversedAt: new Date(),
            reversalReason: 'Underlying purchase is no longer completed.',
          },
        });
        continue;
      }

      const currentVerified = await prisma.referralTransaction.count({
        where: {
          referrerUserId: tx.referrerUserId,
          status: ReferralTransactionStatus.VERIFIED,
        },
      });

      await prisma.referralTransaction.update({
        where: { id: tx.id },
        data: {
          status: ReferralTransactionStatus.VERIFIED,
          verifiedAt: new Date(),
          milestoneCountAtVerify: currentVerified + 1,
        },
      });
      affectedReferrers.add(tx.referrerUserId);
    }

    for (const refId of affectedReferrers) {
      await this.syncUserMilestoneRewards(refId);
    }
  }

  /**
   * Processes referral activation & referral conversion on a verified purchase.
   * Idempotent by paymentId and enforces 1 successful referral per referred student.
   */
  async handleVerifiedPurchase(params: {
    userId: string;
    paymentId: string;
    courseId: string;
    amount: number;
    referralCode?: string;
    ipAddress?: string;
  }) {
    const { userId, paymentId, courseId, amount, referralCode, ipAddress } = params;
    await this.ensureDefaults();

    // 1. Activate the buyer's own permanent referral code upon first purchase
    await this.ensureStudentReferralActivated(userId, paymentId);

    // 2. Check if this payment was already processed idempotently
    const existingByPayment = await prisma.referralTransaction.findUnique({
      where: { paymentId },
    });
    if (existingByPayment) return existingByPayment;

    // 3. Check if referred student already counted once before
    const existingByStudent = await prisma.referralTransaction.findUnique({
      where: { referredUserId: userId },
    });
    if (existingByStudent) return null;

    // 4. Lock attribution if referral code was provided during checkout
    let attribution = await prisma.referralAttribution.findUnique({
      where: { referredUserId: userId },
    });

    if (!attribution && referralCode?.trim()) {
      try {
        attribution = await this.lockAttribution({
          referredUserId: userId,
          rawCode: referralCode.trim(),
          ipAddress,
        });
      } catch {
        // Invalid or self-referral code does not block course enrollment
        return null;
      }
    }

    if (!attribution) return null;
    if (attribution.referrerUserId === userId) return null;

    // 5. Check campaign eligibility rules
    const campaign = await prisma.referralCampaign.findUnique({ where: { id: 'default' } });
    if (campaign && !campaign.isActive) return null;
    if (campaign?.requirePaidPurchase && amount <= 0) return null;
    if (campaign && amount < campaign.minOrderAmount) return null;

    // 6. Create transaction (PENDING if verification window > 0 or suspicious, else VERIFIED)
    const verificationHours = campaign?.verificationHours ?? 0;
    const eligibleAt = new Date(Date.now() + verificationHours * 60 * 60 * 1000);
    const shouldVerifyNow = verificationHours === 0 && !attribution.isSuspicious;

    let verifiedCountBefore = 0;
    if (shouldVerifyNow) {
      verifiedCountBefore = await prisma.referralTransaction.count({
        where: {
          referrerUserId: attribution.referrerUserId,
          status: ReferralTransactionStatus.VERIFIED,
        },
      });
    }

    let tx;
    try {
      tx = await prisma.referralTransaction.create({
        data: {
          attributionId: attribution.id,
          referrerUserId: attribution.referrerUserId,
          referredUserId: userId,
          paymentId,
          courseId,
          amount,
          status: shouldVerifyNow
            ? ReferralTransactionStatus.VERIFIED
            : ReferralTransactionStatus.PENDING,
          eligibleAt,
          verifiedAt: shouldVerifyNow ? new Date() : null,
          milestoneCountAtVerify: shouldVerifyNow ? verifiedCountBefore + 1 : null,
        },
      });
    } catch (err: any) {
      if (err?.code === 'P2002') {
        return prisma.referralTransaction.findUnique({ where: { paymentId } });
      }
      throw err;
    }

    if (shouldVerifyNow) {
      await this.syncUserMilestoneRewards(attribution.referrerUserId);
      notifyUser({
        userId: attribution.referrerUserId,
        type: 'PAYMENT',
        title: 'New Verified Referral!',
        message: `Your friend completed their first course purchase on Quicky. Your referral count is now ${verifiedCountBefore + 1}.`,
        link: '/student/referrals',
        dedupeKey: `referral:tx:${tx.id}:verified`,
      }).catch(() => {});
    }

    return tx;
  }

  /**
   * Reverses referral credit & un-delivered rewards if a purchase is refunded.
   */
  async handlePaymentRefundReversal(paymentId: string, reason = 'Purchase refunded') {
    const tx = await prisma.referralTransaction.findUnique({
      where: { paymentId },
    });

    if (tx && tx.status !== ReferralTransactionStatus.REVERSED) {
      await prisma.referralTransaction.update({
        where: { id: tx.id },
        data: {
          status: ReferralTransactionStatus.REVERSED,
          reversedAt: new Date(),
          reversalReason: reason,
        },
      });

      const verifiedCount = await prisma.referralTransaction.count({
        where: {
          referrerUserId: tx.referrerUserId,
          status: ReferralTransactionStatus.VERIFIED,
        },
      });

      // Reject any UNLOCKED (not yet delivered) rewards above the revised verified count
      await prisma.referralReward.updateMany({
        where: {
          userId: tx.referrerUserId,
          referralCount: { gt: verifiedCount },
          status: ReferralRewardStatus.UNLOCKED,
        },
        data: {
          status: ReferralRewardStatus.REJECTED,
          adminNotes: 'Automatically reversed due to referred student refund.',
        },
      });
    }

    // If the refunded user has no other completed purchases, deactivate their referral code
    const payment = await prisma.payment.findUnique({
      where: { id: paymentId },
      select: { userId: true },
    });
    if (payment) {
      const otherCompleted = await prisma.payment.count({
        where: {
          userId: payment.userId,
          status: PaymentStatus.COMPLETED,
          id: { not: paymentId },
        },
      });
      if (otherCompleted === 0) {
        await prisma.referralCode.updateMany({
          where: { userId: payment.userId },
          data: { isActive: false },
        });
      }
    }
  }

  /**
   * Builds complete student referral dashboard payload.
   */
  async getStudentDashboard(userId: string) {
    await this.ensureDefaults();

    const [, purchaseCheck, campaign] = await Promise.all([
      this.promoteDuePendingTransactions(userId),
      this.hasCompletedPurchase(userId),
      prisma.referralCampaign.findUnique({ where: { id: 'default' } }),
    ]);

    if (!purchaseCheck.hasPurchase) {
      const milestones = await prisma.referralMilestone.findMany({
        where: { isActive: true },
        orderBy: { referralCount: 'asc' },
      });
      return {
        isUnlocked: false,
        campaign,
        referralCode: null,
        stats: {
          totalReferrals: 0,
          successfulReferrals: 0,
          pendingReferrals: 0,
          rewardsUnlocked: 0,
        },
        progress: {
          currentReferrals: 0,
          currentMilestoneCount: 0,
          nextMilestoneCount: milestones[0]?.referralCount || 10,
          remainingReferrals: milestones[0]?.referralCount || 10,
          progressPercent: 0,
          currentRewardAmount: 0,
          nextRewardMasked: milestones[0]?.maskedDisplay || '₹2XX',
        },
        milestones: milestones.map((m) => ({
          id: m.id,
          referralCount: m.referralCount,
          maskedDisplay: m.maskedDisplay,
          revealedAmount: null,
          title: m.title,
          badgeLabel: m.badgeLabel,
          unlocked: false,
          rewardStatus: null,
        })),
        referrals: [],
        rewards: [],
      };
    }

    const referralCode = await this.ensureStudentReferralActivated(userId);

    const [transactions, milestones, rewards] = await Promise.all([
      prisma.referralTransaction.findMany({
        where: { referrerUserId: userId },
        include: {
          referred: { select: { id: true, name: true, email: true } },
        },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.referralMilestone.findMany({
        where: { isActive: true },
        orderBy: { referralCount: 'asc' },
      }),
      prisma.referralReward.findMany({
        where: { userId },
        include: { milestone: true },
        orderBy: { referralCount: 'asc' },
      }),
    ]);

    const courseIds = Array.from(new Set(transactions.map((t) => t.courseId)));
    const courses = courseIds.length
      ? await prisma.course.findMany({
          where: { id: { in: courseIds } },
          select: { id: true, title: true },
        })
      : [];
    const courseTitleMap = new Map(courses.map((c) => [c.id, c.title]));

    const successfulReferrals = transactions.filter(
      (t) => t.status === ReferralTransactionStatus.VERIFIED
    ).length;
    const pendingReferrals = transactions.filter(
      (t) => t.status === ReferralTransactionStatus.PENDING
    ).length;

    const rewardByMilestoneId = new Map(rewards.map((r) => [r.milestoneId, r]));

    // Cumulative progress calculation
    const unlockedMilestones = milestones.filter((m) => successfulReferrals >= m.referralCount);
    const currentMilestone = unlockedMilestones[unlockedMilestones.length - 1] || null;
    const nextMilestone = milestones.find((m) => successfulReferrals < m.referralCount) || null;

    const currentRewardAmount = currentMilestone ? currentMilestone.rewardAmount : 0;
    const nextMilestoneCount = nextMilestone
      ? nextMilestone.referralCount
      : currentMilestone?.referralCount || 100;
    const remainingReferrals = nextMilestone
      ? Math.max(0, nextMilestone.referralCount - successfulReferrals)
      : 0;
    const progressPercent = nextMilestone
      ? Math.min(100, Math.round((successfulReferrals / nextMilestone.referralCount) * 100))
      : 100;

    return {
      isUnlocked: true,
      campaign,
      referralCode: referralCode
        ? {
            code: referralCode.code,
            isActive: referralCode.isActive,
            activatedAt: referralCode.activatedAt,
          }
        : null,
      stats: {
        totalReferrals: transactions.length,
        successfulReferrals,
        pendingReferrals,
        rewardsUnlocked: rewards.filter((r) => r.status !== ReferralRewardStatus.REJECTED).length,
      },
      progress: {
        currentReferrals: successfulReferrals,
        currentMilestoneCount: currentMilestone?.referralCount || 0,
        nextMilestoneCount,
        remainingReferrals,
        progressPercent,
        currentRewardAmount,
        nextRewardMasked: nextMilestone ? nextMilestone.maskedDisplay : null,
      },
      milestones: milestones.map((m) => {
        const reward = rewardByMilestoneId.get(m.id);
        const isUnlocked =
          successfulReferrals >= m.referralCount &&
          reward?.status !== ReferralRewardStatus.REJECTED;
        return {
          id: m.id,
          referralCount: m.referralCount,
          maskedDisplay: m.maskedDisplay,
          revealedAmount: isUnlocked ? m.rewardAmount : null,
          title: m.title,
          badgeLabel: m.badgeLabel,
          unlocked: isUnlocked,
          rewardStatus: reward?.status || null,
        };
      }),
      referrals: transactions.map((t) => ({
        id: t.id,
        referredName: t.referred.name || t.referred.email.split('@')[0],
        referredEmailMasked: t.referred.email.replace(/(.{2}).+(@.+)/, '$1***$2'),
        courseTitle: courseTitleMap.get(t.courseId) || 'Quicky Internship',
        referralDate: t.createdAt,
        purchaseAmount: t.amount,
        purchaseStatus:
          t.status === ReferralTransactionStatus.REVERSED ? 'REFUNDED' : 'COMPLETED',
        referralStatus: t.status,
        rewardEligible:
          t.status === ReferralTransactionStatus.VERIFIED
            ? 'Eligible'
            : t.status === ReferralTransactionStatus.PENDING
              ? 'Pending Verification'
              : 'Not Eligible',
      })),
      rewards: rewards.map((r) => ({
        id: r.id,
        milestoneTitle: r.milestone.title,
        referralCount: r.referralCount,
        rewardAmount: r.rewardAmount,
        status: r.status,
        voucherCode: r.status === ReferralRewardStatus.DELIVERED ? r.voucherCode : null,
        claimedAt: r.claimedAt,
        deliveredAt: r.deliveredAt,
      })),
    };
  }

  /**
   * Returns genuine top-10 leaderboard + current user rank, or illustrative demo leaderboard
   * when the platform has zero genuine referral activity yet.
   */
  async getLeaderboard(period: 'all' | 'monthly', currentUserId: string) {
    await this.ensureDefaults();
    await this.promoteDuePendingTransactions();

    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

    const verifiedTx = await prisma.referralTransaction.findMany({
      where: {
        status: ReferralTransactionStatus.VERIFIED,
        ...(period === 'monthly' ? { verifiedAt: { gte: monthStart } } : {}),
      },
      include: {
        referrer: { select: { id: true, name: true, avatar: true } },
      },
      orderBy: { verifiedAt: 'asc' },
    });

    if (verifiedTx.length === 0) {
      return {
        period,
        isDemo: true,
        entries: DEMO_LEADERBOARD_ENTRIES,
        currentUserEntry: null,
      };
    }

    const grouped = new Map<
      string,
      { userId: string; name: string; avatar: string | null; referrals: number; lastReachedAt: Date }
    >();

    for (const tx of verifiedTx) {
      const prev = grouped.get(tx.referrerUserId);
      const reachedAt = tx.verifiedAt || tx.createdAt;
      if (!prev) {
        grouped.set(tx.referrerUserId, {
          userId: tx.referrerUserId,
          name: tx.referrer.name || 'Quicky Learner',
          avatar: tx.referrer.avatar || null,
          referrals: 1,
          lastReachedAt: reachedAt,
        });
      } else {
        prev.referrals += 1;
        if (reachedAt > prev.lastReachedAt) {
          prev.lastReachedAt = reachedAt;
        }
      }
    }

    const sorted = Array.from(grouped.values()).sort((a, b) => {
      if (b.referrals !== a.referrals) return b.referrals - a.referrals;
      return a.lastReachedAt.getTime() - b.lastReachedAt.getTime();
    });

    const getBadge = (count: number) => {
      if (count >= 100) return 'Quicky Legend';
      if (count >= 75) return 'Elite Referrer';
      if (count >= 50) return 'Campus Ambassador';
      if (count >= 30) return 'Growth Partner';
      if (count >= 20) return 'Network Builder';
      if (count >= 10) return 'Starter Referrer';
      return 'Rising Star';
    };

    const ranked = sorted.map((item, idx) => ({
      rank: idx + 1,
      userId: item.userId,
      name: item.name,
      avatar: item.avatar,
      referrals: item.referrals,
      badge: getBadge(item.referrals),
      isCurrentUser: item.userId === currentUserId,
    }));

    const top10 = ranked.slice(0, 10);
    const currentUserEntry = ranked.find((r) => r.userId === currentUserId) || null;

    return {
      period,
      isDemo: false,
      entries: top10,
      currentUserEntry,
    };
  }

  // ─── ADMIN MANAGEMENT ────────────────────────────────────────────────────────

  async getAdminOverview(search?: string) {
    await this.ensureDefaults();
    await this.promoteDuePendingTransactions();

    const searchFilter = search?.trim()
      ? {
          OR: [
            { name: { contains: search.trim(), mode: 'insensitive' as const } },
            { email: { contains: search.trim(), mode: 'insensitive' as const } },
          ],
        }
      : undefined;

    const [campaign, milestones, codes, transactions, rewards, attributions] = await Promise.all([
      prisma.referralCampaign.findUnique({ where: { id: 'default' } }),
      prisma.referralMilestone.findMany({ orderBy: { referralCount: 'asc' } }),
      prisma.referralCode.findMany({
        where: searchFilter ? { user: searchFilter } : undefined,
        include: {
          user: { select: { id: true, name: true, email: true } },
          _count: { select: { attributions: true } },
        },
        orderBy: { createdAt: 'desc' },
        take: 100,
      }),
      prisma.referralTransaction.findMany({
        where: searchFilter
          ? {
              OR: [{ referrer: searchFilter }, { referred: searchFilter }],
            }
          : undefined,
        include: {
          referrer: { select: { id: true, name: true, email: true } },
          referred: { select: { id: true, name: true, email: true } },
          attribution: { select: { isSuspicious: true, suspiciousReason: true, ipAddress: true } },
        },
        orderBy: { createdAt: 'desc' },
        take: 150,
      }),
      prisma.referralReward.findMany({
        where: searchFilter ? { user: searchFilter } : undefined,
        include: {
          user: { select: { id: true, name: true, email: true } },
          milestone: { select: { title: true, referralCount: true } },
        },
        orderBy: { createdAt: 'desc' },
        take: 150,
      }),
      prisma.referralAttribution.findMany({
        where: { isSuspicious: true },
        include: {
          referrer: { select: { id: true, name: true, email: true } },
          referred: { select: { id: true, name: true, email: true } },
          referralCode: { select: { code: true } },
        },
        orderBy: { createdAt: 'desc' },
      }),
    ]);

    const courseIds = Array.from(new Set(transactions.map((t) => t.courseId)));
    const courses = courseIds.length
      ? await prisma.course.findMany({
          where: { id: { in: courseIds } },
          select: { id: true, title: true },
        })
      : [];
    const courseMap = new Map(courses.map((c) => [c.id, c.title]));

    const summary = {
      totalCodes: await prisma.referralCode.count(),
      totalReferrals: transactions.length,
      verifiedReferrals: transactions.filter((t) => t.status === 'VERIFIED').length,
      pendingReferrals: transactions.filter((t) => t.status === 'PENDING').length,
      rejectedOrReversed: transactions.filter((t) => t.status === 'REJECTED' || t.status === 'REVERSED').length,
      suspiciousCount: attributions.length,
      rewardsPendingDelivery: rewards.filter((r) => r.status === 'UNLOCKED' || r.status === 'APPROVED').length,
      rewardsDelivered: rewards.filter((r) => r.status === 'DELIVERED').length,
    };

    return {
      summary,
      campaign,
      milestones,
      codes,
      transactions: transactions.map((t) => ({
        ...t,
        courseTitle: courseMap.get(t.courseId) || 'Internship',
      })),
      rewards,
      suspiciousAttributions: attributions,
    };
  }

  async adminUpdateTransaction(
    id: string,
    status: 'VERIFIED' | 'REJECTED' | 'REVERSED',
    reason?: string
  ) {
    const tx = await prisma.referralTransaction.findUnique({ where: { id } });
    if (!tx) throw new Error('Referral transaction not found.');

    const updated = await prisma.referralTransaction.update({
      where: { id },
      data: {
        status,
        verifiedAt: status === 'VERIFIED' ? new Date() : tx.verifiedAt,
        reversedAt: status === 'REVERSED' || status === 'REJECTED' ? new Date() : null,
        reversalReason: reason || tx.reversalReason,
      },
    });

    await this.syncUserMilestoneRewards(tx.referrerUserId);
    return updated;
  }

  async adminFlagAttribution(id: string, isSuspicious: boolean, suspiciousReason?: string) {
    return prisma.referralAttribution.update({
      where: { id },
      data: {
        isSuspicious,
        suspiciousReason: isSuspicious ? suspiciousReason || 'Flagged by administrator' : null,
      },
    });
  }

  async adminUpdateReward(
    id: string,
    adminUserId: string,
    payload: {
      status: 'UNLOCKED' | 'APPROVED' | 'DELIVERED' | 'REJECTED';
      voucherCode?: string;
      adminNotes?: string;
    }
  ) {
    const reward = await prisma.referralReward.findUnique({ where: { id } });
    if (!reward) throw new Error('Referral reward not found.');

    const updated = await prisma.referralReward.update({
      where: { id },
      data: {
        status: payload.status,
        voucherCode: payload.voucherCode !== undefined ? payload.voucherCode : reward.voucherCode,
        adminNotes: payload.adminNotes !== undefined ? payload.adminNotes : reward.adminNotes,
        approvedAt:
          payload.status === 'APPROVED' || payload.status === 'DELIVERED'
            ? reward.approvedAt || new Date()
            : reward.approvedAt,
        deliveredAt: payload.status === 'DELIVERED' ? new Date() : reward.deliveredAt,
        updatedBy: adminUserId,
      },
    });

    if (payload.status === 'DELIVERED') {
      notifyUser({
        userId: reward.userId,
        type: 'PAYMENT',
        title: `Amazon Gift Card Delivered (₹${reward.rewardAmount.toLocaleString('en-IN')})`,
        message: 'Your Amazon Gift Card reward has been delivered! Check your Referral Rewards History to view it.',
        link: '/student/referrals',
        dedupeKey: `referral:reward:${reward.id}:delivered`,
      }).catch(() => {});
    }

    return updated;
  }

  async adminUpsertMilestone(
    id: string | null,
    payload: {
      referralCount: number;
      rewardAmount: number;
      maskedDisplay: string;
      title: string;
      badgeLabel: string;
      isActive: boolean;
    }
  ) {
    if (id) {
      return prisma.referralMilestone.update({
        where: { id },
        data: payload,
      });
    }
    return prisma.referralMilestone.create({
      data: {
        ...payload,
        sortOrder: payload.referralCount,
      },
    });
  }

  async adminUpdateCampaign(
    adminUserId: string,
    payload: {
      name?: string;
      description?: string;
      isActive?: boolean;
      requirePaidPurchase?: boolean;
      minOrderAmount?: number;
      verificationHours?: number;
    }
  ) {
    await this.ensureDefaults();
    return prisma.referralCampaign.update({
      where: { id: 'default' },
      data: {
        ...payload,
        updatedBy: adminUserId,
      },
    });
  }
}

export const referralService = new ReferralService();
