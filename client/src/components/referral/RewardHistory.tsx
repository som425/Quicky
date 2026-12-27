import { useState } from 'react';
import { Gift, Copy, Check } from 'lucide-react';
import { Card, CardContent, Badge, EmptyState } from '../ui';
import { RewardHistoryItem } from '../../services/referralService';

interface RewardHistoryProps {
  rewards: RewardHistoryItem[];
}

export function RewardHistory({ rewards }: RewardHistoryProps) {
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const statusVariant = (status: RewardHistoryItem['status']) => {
    switch (status) {
      case 'DELIVERED':
        return 'success';
      case 'APPROVED':
        return 'primary';
      case 'UNLOCKED':
        return 'warning';
      case 'REJECTED':
        return 'danger';
      default:
        return 'neutral';
    }
  };

  const handleCopyVoucher = async (id: string, code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      // ignore
    }
  };

  return (
    <Card className="border-slate-200 dark:border-[#30313B]">
      <CardContent className="p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Reward History
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Unlocked Amazon Gift Card milestones and voucher delivery status
            </p>
          </div>
          <Badge variant="neutral" size="sm">
            {rewards.length} unlocked
          </Badge>
        </div>

        {rewards.length === 0 ? (
          <EmptyState
            icon={<Gift className="w-8 h-8" />}
            title="No rewards unlocked yet"
            description="Reach 10 verified referrals to unlock your first ₹200 Amazon Gift Card milestone."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-[#30313B] text-slate-500 dark:text-slate-400">
                  <th className="py-2.5 pr-4 font-semibold">Milestone Achieved</th>
                  <th className="py-2.5 px-4 font-semibold">Amazon Voucher</th>
                  <th className="py-2.5 px-4 font-semibold">Delivery Status</th>
                  <th className="py-2.5 px-4 font-semibold">Claim Date</th>
                  <th className="py-2.5 pl-4 font-semibold text-right">Delivery / Voucher</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-[#30313B]">
                {rewards.map((reward) => (
                  <tr key={reward.id} className="text-slate-700 dark:text-slate-300">
                    <td className="py-3 pr-4">
                      <p className="font-semibold text-slate-900 dark:text-white">
                        {reward.milestoneTitle}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {reward.referralCount} Referrals
                      </p>
                    </td>
                    <td className="py-3 px-4 font-bold text-emerald-600 dark:text-emerald-400">
                      ₹{reward.rewardAmount.toLocaleString('en-IN')}
                    </td>
                    <td className="py-3 px-4">
                      <Badge variant={statusVariant(reward.status)} size="sm">
                        {reward.status}
                      </Badge>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      {new Date(reward.claimedAt).toLocaleDateString('en-IN', {
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric',
                      })}
                    </td>
                    <td className="py-3 pl-4 text-right">
                      {reward.status === 'DELIVERED' && reward.voucherCode ? (
                        <button
                          type="button"
                          onClick={() => handleCopyVoucher(reward.id, reward.voucherCode!)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-500/30 text-emerald-700 dark:text-emerald-300 font-mono text-[11px] cursor-pointer"
                        >
                          <span>{reward.voucherCode}</span>
                          {copiedId === reward.id ? (
                            <Check className="w-3 h-3" />
                          ) : (
                            <Copy className="w-3 h-3" />
                          )}
                        </button>
                      ) : reward.deliveredAt ? (
                        new Date(reward.deliveredAt).toLocaleDateString('en-IN')
                      ) : (
                        <span className="text-slate-400">Pending fulfillment</span>
                      )}
                    </td>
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
