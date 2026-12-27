import { z } from 'zod';

export const validateCodeSchema = z.object({
  code: z.string().trim().min(3, 'Referral code is required').max(32),
  courseId: z.string().optional(),
});

export const applyAttributionSchema = z.object({
  code: z.string().trim().min(3, 'Referral code is required').max(32),
  courseId: z.string().optional(),
});

export const leaderboardQuerySchema = z.object({
  period: z.enum(['all', 'monthly']).default('all'),
});

export const adminUpdateTransactionSchema = z.object({
  status: z.enum(['VERIFIED', 'REJECTED', 'REVERSED']),
  reason: z.string().trim().max(500).optional(),
});

export const adminFlagAttributionSchema = z.object({
  isSuspicious: z.boolean(),
  suspiciousReason: z.string().trim().max(500).optional(),
});

export const adminUpdateRewardSchema = z.object({
  status: z.enum(['UNLOCKED', 'APPROVED', 'DELIVERED', 'REJECTED']),
  voucherCode: z.string().trim().max(120).optional(),
  adminNotes: z.string().trim().max(500).optional(),
});

export const adminUpdateMilestoneSchema = z.object({
  referralCount: z.number().int().min(1).max(10000),
  rewardAmount: z.number().min(1).max(1000000),
  maskedDisplay: z.string().trim().min(2).max(30),
  title: z.string().trim().min(2).max(80),
  badgeLabel: z.string().trim().min(2).max(40).default('Milestone'),
  isActive: z.boolean().default(true),
});

export const adminUpdateCampaignSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  description: z.string().trim().min(5).max(500).optional(),
  isActive: z.boolean().optional(),
  requirePaidPurchase: z.boolean().optional(),
  minOrderAmount: z.number().min(0).optional(),
  verificationHours: z.number().int().min(0).max(720).optional(),
});
