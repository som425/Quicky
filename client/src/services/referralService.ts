import api from '../lib/api';

export interface ReferralCampaign {
  id: string;
  name: string;
  description: string;
  isActive: boolean;
  requirePaidPurchase: boolean;
  minOrderAmount: number;
  verificationHours: number;
}

export interface ReferralMilestoneItem {
  id: string;
  referralCount: number;
  maskedDisplay: string;
  revealedAmount: number | null;
  title: string;
  badgeLabel: string;
  unlocked: boolean;
  rewardStatus: 'UNLOCKED' | 'APPROVED' | 'DELIVERED' | 'REJECTED' | null;
}

export interface ReferralHistoryItem {
  id: string;
  referredName: string;
  referredEmailMasked: string;
  courseTitle: string;
  referralDate: string;
  purchaseAmount: number;
  purchaseStatus: 'COMPLETED' | 'REFUNDED';
  referralStatus: 'PENDING' | 'VERIFIED' | 'REJECTED' | 'REVERSED';
  rewardEligible: string;
}

export interface RewardHistoryItem {
  id: string;
  milestoneTitle: string;
  referralCount: number;
  rewardAmount: number;
  status: 'UNLOCKED' | 'APPROVED' | 'DELIVERED' | 'REJECTED';
  voucherCode: string | null;
  claimedAt: string;
  deliveredAt: string | null;
}

export interface ReferralDashboardData {
  isUnlocked: boolean;
  campaign: ReferralCampaign | null;
  referralCode: {
    code: string;
    isActive: boolean;
    activatedAt: string;
  } | null;
  stats: {
    totalReferrals: number;
    successfulReferrals: number;
    pendingReferrals: number;
    rewardsUnlocked: number;
  };
  progress: {
    currentReferrals: number;
    currentMilestoneCount: number;
    nextMilestoneCount: number;
    remainingReferrals: number;
    progressPercent: number;
    currentRewardAmount: number;
    nextRewardMasked: string | null;
  };
  milestones: ReferralMilestoneItem[];
  referrals: ReferralHistoryItem[];
  rewards: RewardHistoryItem[];
}

export interface LeaderboardEntry {
  rank: number;
  userId?: string;
  name: string;
  avatar: string | null;
  referrals: number;
  badge: string;
  isCurrentUser?: boolean;
}

export interface LeaderboardData {
  period: 'all' | 'monthly';
  isDemo: boolean;
  entries: LeaderboardEntry[];
  currentUserEntry: LeaderboardEntry | null;
}

export interface ReferralValidationResult {
  valid: boolean;
  code?: string;
  referrerName?: string;
  discountPercent?: number;
  originalAmount?: number;
  discountAmount?: number;
  finalAmount?: number;
  message: string;
}

export interface ReferralAttributionInfo {
  code: string;
  referrerName: string;
  lockedAt: string;
}

export const referralService = {
  getDashboard: async (): Promise<ReferralDashboardData> => {
    const res = await api.get('/referrals/dashboard');
    return res.data.data;
  },

  getLeaderboard: async (period: 'all' | 'monthly' = 'all'): Promise<LeaderboardData> => {
    const res = await api.get(`/referrals/leaderboard?period=${period}`);
    return res.data.data;
  },

  validateCode: async (code: string, courseId?: string): Promise<ReferralValidationResult> => {
    const res = await api.post('/referrals/validate', { code, courseId });
    return res.data.data;
  },

  getMyAttribution: async (): Promise<ReferralAttributionInfo | null> => {
    const res = await api.get('/referrals/my-attribution');
    return res.data.data;
  },

  applyAttribution: async (code: string, courseId?: string) => {
    const res = await api.post('/referrals/attribute', { code, courseId });
    return res.data.data;
  },

  // Admin endpoints
  adminGetOverview: async (search?: string) => {
    const q = search ? `?search=${encodeURIComponent(search)}` : '';
    const res = await api.get(`/referrals/admin/overview${q}`);
    return res.data.data;
  },

  adminUpdateTransaction: async (id: string, status: 'VERIFIED' | 'REJECTED' | 'REVERSED', reason?: string) => {
    const res = await api.patch(`/referrals/admin/transactions/${id}`, { status, reason });
    return res.data.data;
  },

  adminFlagAttribution: async (id: string, isSuspicious: boolean, suspiciousReason?: string) => {
    const res = await api.patch(`/referrals/admin/attributions/${id}/flag`, {
      isSuspicious,
      suspiciousReason,
    });
    return res.data.data;
  },

  adminUpdateReward: async (
    id: string,
    payload: {
      status: 'UNLOCKED' | 'APPROVED' | 'DELIVERED' | 'REJECTED';
      voucherCode?: string;
      adminNotes?: string;
    }
  ) => {
    const res = await api.patch(`/referrals/admin/rewards/${id}`, payload);
    return res.data.data;
  },

  adminSaveMilestone: async (
    id: string | null,
    payload: {
      referralCount: number;
      rewardAmount: number;
      maskedDisplay: string;
      title: string;
      badgeLabel: string;
      isActive: boolean;
    }
  ) => {
    if (id) {
      const res = await api.patch(`/referrals/admin/milestones/${id}`, payload);
      return res.data.data;
    }
    const res = await api.post('/referrals/admin/milestones', payload);
    return res.data.data;
  },

  adminUpdateCampaign: async (payload: Partial<ReferralCampaign>) => {
    const res = await api.patch('/referrals/admin/campaign', payload);
    return res.data.data;
  },
};
