import { Users } from 'lucide-react';
import { Card, CardContent, Badge, EmptyState } from '../ui';
import { ReferralHistoryItem } from '../../services/referralService';

interface ReferralHistoryProps {
  referrals: ReferralHistoryItem[];
}

export function ReferralHistory({ referrals }: ReferralHistoryProps) {
  const statusVariant = (status: ReferralHistoryItem['referralStatus']) => {
    switch (status) {
      case 'VERIFIED':
        return 'success';
      case 'PENDING':
        return 'warning';
      case 'REVERSED':
      case 'REJECTED':
        return 'danger';
      default:
        return 'neutral';
    }
  };

  return (
    <Card className="border-slate-200 dark:border-[#30313B]">
      <CardContent className="p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Referral History
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Friends who signed up and purchased their first course with your code
            </p>
          </div>
          <Badge variant="neutral" size="sm">
            {referrals.length} total
          </Badge>
        </div>

        {referrals.length === 0 ? (
          <EmptyState
            icon={<Users className="w-8 h-8" />}
            title="No referrals yet"
            description="Share your referral code with friends so they can enter it at checkout on their first course purchase."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-[#30313B] text-slate-500 dark:text-slate-400">
                  <th className="py-2.5 pr-4 font-semibold">Referred Student</th>
                  <th className="py-2.5 px-4 font-semibold">Course</th>
                  <th className="py-2.5 px-4 font-semibold">Referral Date</th>
                  <th className="py-2.5 px-4 font-semibold">Purchase Status</th>
                  <th className="py-2.5 px-4 font-semibold">Referral Status</th>
                  <th className="py-2.5 pl-4 font-semibold text-right">Reward Eligibility</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-[#30313B]">
                {referrals.map((r) => (
                  <tr key={r.id} className="text-slate-700 dark:text-slate-300">
                    <td className="py-3 pr-4">
                      <p className="font-semibold text-slate-900 dark:text-white">
                        {r.referredName}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {r.referredEmailMasked}
                      </p>
                    </td>
                    <td className="py-3 px-4">{r.courseTitle}</td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      {new Date(r.referralDate).toLocaleDateString('en-IN', {
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric',
                      })}
                    </td>
                    <td className="py-3 px-4">
                      <Badge
                        variant={r.purchaseStatus === 'COMPLETED' ? 'success' : 'danger'}
                        size="sm"
                      >
                        {r.purchaseStatus}
                      </Badge>
                    </td>
                    <td className="py-3 px-4">
                      <Badge variant={statusVariant(r.referralStatus)} size="sm">
                        {r.referralStatus}
                      </Badge>
                    </td>
                    <td className="py-3 pl-4 text-right font-medium">{r.rewardEligible}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
