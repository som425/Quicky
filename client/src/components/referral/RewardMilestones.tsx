import { Gift, CheckCircle2, Lock } from 'lucide-react';
import { Card, CardContent, Badge } from '../ui';
import { ReferralMilestoneItem } from '../../services/referralService';

interface RewardMilestonesProps {
  milestones: ReferralMilestoneItem[];
  currentReferrals: number;
}

function MaskedRewardText({ masked }: { masked: string }) {
  const idx = masked.search(/X/);
  if (idx === -1) return <span>{masked}</span>;
  const visible = masked.slice(0, idx);
  const hidden = masked.slice(idx);
  return (
    <span className="referral-masked-digits">
      <span>{visible}</span>
      <span className="masked-suffix">{hidden}</span>
    </span>
  );
}

export function RewardMilestones({ milestones, currentReferrals }: RewardMilestonesProps) {
  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            Amazon Gift Card Milestones
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Cumulative milestone rewards — exact voucher values unlock as soon as you reach each referral tier
          </p>
        </div>
        <Badge variant="neutral" size="sm">
          6 Cumulative Tiers
        </Badge>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {milestones.map((m) => {
          const pct = Math.min(100, Math.round((currentReferrals / m.referralCount) * 100));
          return (
            <Card
              key={m.id}
              className={`referral-milestone-card transition-all ${
                m.unlocked
                  ? 'border-emerald-300 dark:border-emerald-500/40 bg-emerald-50/40 dark:bg-emerald-500/5'
                  : 'border-slate-200 dark:border-[#30313B] hover:border-blue-300 dark:hover:border-blue-500/40'
              }`}
            >
              <CardContent className="p-5 space-y-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="space-y-1">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      {m.badgeLabel} Tier
                    </span>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                      {m.referralCount} Referrals
                    </h3>
                  </div>

                  {m.unlocked ? (
                    <Badge variant="success" size="sm" className="gap-1">
                      <CheckCircle2 className="w-3 h-3" />
                      <span>Unlocked</span>
                    </Badge>
                  ) : (
                    <Badge variant="neutral" size="sm" className="gap-1">
                      <Lock className="w-3 h-3" />
                      <span>Locked</span>
                    </Badge>
                  )}
                </div>

                <div className="flex items-center justify-between p-3.5 rounded-xl bg-white dark:bg-[#101116] border border-slate-200/80 dark:border-[#30313B]">
                  <div className="flex items-center gap-2.5">
                    <div
                      className={`w-9 h-9 rounded-lg flex items-center justify-center ${
                        m.unlocked
                          ? 'bg-emerald-100 dark:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400'
                          : 'bg-amber-50 dark:bg-amber-500/15 text-amber-600 dark:text-amber-400'
                      }`}
                    >
                      <Gift className="w-4 h-4" />
                    </div>
                    <div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        Amazon Voucher
                      </p>
                      <div
                        className={`text-xl font-extrabold ${
                          m.unlocked
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-slate-900 dark:text-white'
                        }`}
                      >
                        {m.unlocked && m.revealedAmount !== null ? (
                          `₹${m.revealedAmount.toLocaleString('en-IN')}`
                        ) : (
                          <MaskedRewardText masked={m.maskedDisplay} />
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex justify-between text-[11px] text-slate-500 dark:text-slate-400">
                    <span>{m.title}</span>
                    <span>{pct}%</span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-[#101116] overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${
                        m.unlocked ? 'bg-emerald-500' : 'bg-blue-500'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
