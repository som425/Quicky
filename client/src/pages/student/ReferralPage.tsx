import '../../styles/referral.css';
import { LoadingSpinner, ErrorMessage } from '../../components/ui';
import { useReferral } from '../../hooks/useReferral';
import { ReferralHero } from '../../components/referral/ReferralHero';
import { ReferralLockedState } from '../../components/referral/ReferralLockedState';
import { ReferralCodeCard } from '../../components/referral/ReferralCodeCard';
import { ReferralStats } from '../../components/referral/ReferralStats';
import { RewardProgress } from '../../components/referral/RewardProgress';
import { RewardMilestones } from '../../components/referral/RewardMilestones';
import { ReferralLeaderboard } from '../../components/referral/ReferralLeaderboard';
import { ReferralHistory } from '../../components/referral/ReferralHistory';
import { RewardHistory } from '../../components/referral/RewardHistory';

export default function ReferralPage() {
  const {
    dashboard,
    leaderboard,
    period,
    setPeriod,
    loading,
    refreshing,
    error,
    refresh,
  } = useReferral();

  if (loading) {
    return (
      <div className="py-20 flex justify-center">
        <LoadingSpinner size="lg" label="Loading your referral & Amazon rewards workspace..." />
      </div>
    );
  }

  if (error || !dashboard) {
    return (
      <div className="max-w-2xl mx-auto py-12">
        <ErrorMessage
          title="Unable to Load Referral Program"
          message={error || 'Please try again in a moment.'}
        />
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-6xl mx-auto pb-10">
      {/* Section 1: Hero */}
      <ReferralHero
        isActive={Boolean(dashboard.referralCode?.isActive)}
        campaignActive={dashboard.campaign?.isActive ?? true}
        refreshing={refreshing}
        onRefresh={refresh}
      />

      {!dashboard.isUnlocked ? (
        <>
          <ReferralLockedState />
          <RewardMilestones
            milestones={dashboard.milestones}
            currentReferrals={0}
          />
          <ReferralLeaderboard
            leaderboard={leaderboard}
            period={period}
            onPeriodChange={setPeriod}
          />
        </>
      ) : (
        <>
          {/* Section 2: Personal Referral Code + Explore Internships Sharing */}
          {dashboard.referralCode && (
            <ReferralCodeCard
              code={dashboard.referralCode.code}
              isActive={dashboard.referralCode.isActive}
            />
          )}

          {/* Section 3: Referral Statistics */}
          <ReferralStats stats={dashboard.stats} />

          {/* Section 4: Live Amazon Voucher Progress */}
          <RewardProgress progress={dashboard.progress} />

          {/* Section 5: Reward Milestones */}
          <RewardMilestones
            milestones={dashboard.milestones}
            currentReferrals={dashboard.progress.currentReferrals}
          />

          {/* Section 6: Referral Leaderboard */}
          <ReferralLeaderboard
            leaderboard={leaderboard}
            period={period}
            onPeriodChange={setPeriod}
          />

          {/* Section 7: Referral History */}
          <ReferralHistory referrals={dashboard.referrals} />

          {/* Section 8: Reward History */}
          <RewardHistory rewards={dashboard.rewards} />
        </>
      )}
    </div>
  );
}
