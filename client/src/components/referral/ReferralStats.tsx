import { Users, CheckCircle2, Clock, Award } from 'lucide-react';
import { Card, CardContent } from '../ui';

interface ReferralStatsProps {
  stats: {
    totalReferrals: number;
    successfulReferrals: number;
    pendingReferrals: number;
    rewardsUnlocked: number;
  };
}

export function ReferralStats({ stats }: ReferralStatsProps) {
  const items = [
    {
      label: 'Total Referrals',
      value: stats.totalReferrals,
      icon: Users,
      accent: 'text-blue-600 bg-blue-50 dark:bg-blue-500/15 dark:text-blue-400',
    },
    {
      label: 'Successful Referrals',
      value: stats.successfulReferrals,
      icon: CheckCircle2,
      accent: 'text-emerald-600 bg-emerald-50 dark:bg-emerald-500/15 dark:text-emerald-400',
    },
    {
      label: 'Pending Referrals',
      value: stats.pendingReferrals,
      icon: Clock,
      accent: 'text-amber-600 bg-amber-50 dark:bg-amber-500/15 dark:text-amber-400',
    },
    {
      label: 'Rewards Unlocked',
      value: stats.rewardsUnlocked,
      icon: Award,
      accent: 'text-purple-600 bg-purple-50 dark:bg-purple-500/15 dark:text-purple-400',
    },
  ];

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
      {items.map((item) => {
        const Icon = item.icon;
        return (
          <Card key={item.label} className="border-slate-200 dark:border-[#30313B]">
            <CardContent className="p-5 flex items-center justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  {item.label}
                </p>
                <p className="text-2xl font-bold text-slate-900 dark:text-white mt-1">
                  {item.value}
                </p>
              </div>
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${item.accent}`}>
                <Icon className="w-5 h-5" />
              </div>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
