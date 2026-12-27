import { Gift, Target, ArrowRight, Sparkles } from 'lucide-react';
import { Card, CardContent, Badge } from '../ui';

interface RewardProgressProps {
  progress: {
    currentReferrals: number;
    currentMilestoneCount: number;
    nextMilestoneCount: number;
    remainingReferrals: number;
    progressPercent: number;
    currentRewardAmount: number;
    nextRewardMasked: string | null;
  };
}

function renderMaskedAmount(masked: string) {
  const idx = masked.search(/X/);
  if (idx === -1) return <span>{masked}</span>;
  const visible = masked.slice(0, idx);
  const hidden = masked.slice(idx);
  return (
    <span className="referral-masked-digits font-bold">
      <span>{visible}</span>
      <span className="masked-suffix">{hidden}</span>
    </span>
  );
}

export function RewardProgress({ progress }: RewardProgressProps) {
  const allCompleted = progress.nextRewardMasked === null;

  return (
    <Card className="border-slate-200 dark:border-[#30313B] overflow-hidden">
      <CardContent className="p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Gift className="w-4 h-4 text-amber-500" />
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Your Amazon Rewards Journey
              </h2>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Live verified progress toward your next cumulative Amazon Gift Card milestone
            </p>
          </div>

          <Badge variant={allCompleted ? 'success' : 'primary'} size="sm" className="gap-1 self-start sm:self-auto">
            <Sparkles className="w-3 h-3" />
            <span>
              {allCompleted
                ? 'All Milestones Unlocked!'
                : `Current Progress: ${progress.currentReferrals} / ${progress.nextMilestoneCount}`}
            </span>
          </Badge>
        </div>

        {/* Progress Bar */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs font-medium">
            <span className="text-slate-700 dark:text-slate-300">
              {progress.currentReferrals} verified {progress.currentReferrals === 1 ? 'referral' : 'referrals'}
            </span>
            <span className="text-blue-600 dark:text-blue-400 font-semibold">
              {progress.progressPercent}%
            </span>
          </div>

          <div className="h-3 w-full rounded-full bg-slate-100 dark:bg-[#101116] border border-slate-200 dark:border-[#30313B] overflow-hidden">
            <div
              className="referral-progress-bar-fill h-full rounded-full bg-gradient-to-r from-blue-600 via-indigo-500 to-amber-500"
              style={{ width: `${progress.progressPercent}%` }}
            />
          </div>
        </div>

        {/* Key Journey Metrics */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#101116] border border-slate-200 dark:border-[#30313B]">
            <p className="text-[11px] text-slate-500 dark:text-slate-400">Current Milestone</p>
            <p className="text-sm font-bold text-slate-900 dark:text-white mt-0.5">
              {progress.currentMilestoneCount > 0
                ? `${progress.currentMilestoneCount} Referrals`
                : 'Not yet reached'}
            </p>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#101116] border border-slate-200 dark:border-[#30313B]">
            <p className="text-[11px] text-slate-500 dark:text-slate-400">Current Reward</p>
            <p className="text-sm font-bold text-emerald-600 dark:text-emerald-400 mt-0.5">
              ₹{progress.currentRewardAmount.toLocaleString('en-IN')}
            </p>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#101116] border border-slate-200 dark:border-[#30313B]">
            <p className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1">
              <Target className="w-3 h-3 text-blue-500" />
              <span>Next Milestone</span>
            </p>
            <p className="text-sm font-bold text-slate-900 dark:text-white mt-0.5">
              {allCompleted ? 'Max Tier Reached' : `${progress.nextMilestoneCount} referrals`}
            </p>
          </div>

          <div className="p-3.5 rounded-xl bg-amber-50/70 dark:bg-amber-500/10 border border-amber-200/80 dark:border-amber-500/30">
            <p className="text-[11px] text-amber-700 dark:text-amber-300 flex items-center gap-1">
              <span>Next Reward</span>
              <ArrowRight className="w-3 h-3" />
            </p>
            <div className="text-base font-bold text-amber-700 dark:text-amber-300 mt-0.5">
              {allCompleted
                ? `₹${progress.currentRewardAmount.toLocaleString('en-IN')}`
                : renderMaskedAmount(progress.nextRewardMasked || '₹2XX')}
            </div>
            {!allCompleted && (
              <p className="text-[11px] text-amber-700/80 dark:text-amber-300/80 mt-0.5">
                Remaining: {progress.remainingReferrals} {progress.remainingReferrals === 1 ? 'referral' : 'referrals'}
              </p>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
