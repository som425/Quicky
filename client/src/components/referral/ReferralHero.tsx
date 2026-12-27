import { Gift, RefreshCw, CheckCircle2, PauseCircle } from 'lucide-react';
import { Badge, Button } from '../ui';

interface ReferralHeroProps {
  isActive: boolean;
  campaignActive: boolean;
  refreshing: boolean;
  onRefresh: () => void;
}

export function ReferralHero({
  isActive,
  campaignActive,
  refreshing,
  onRefresh,
}: ReferralHeroProps) {
  return (
    <div className="relative overflow-hidden rounded-2xl border border-slate-200 dark:border-[#30313B] bg-white dark:bg-[#191A22] p-6 sm:p-8 shadow-xs">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div className="space-y-2.5 max-w-2xl">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="primary" size="sm" className="gap-1">
              <Gift className="w-3 h-3" />
              <span>Amazon Gift Card Rewards</span>
            </Badge>
            {isActive && campaignActive ? (
              <Badge variant="success" size="sm" className="gap-1">
                <CheckCircle2 className="w-3 h-3" />
                <span>Referral Status: Active</span>
              </Badge>
            ) : (
              <Badge variant="warning" size="sm" className="gap-1">
                <PauseCircle className="w-3 h-3" />
                <span>{campaignActive ? 'Inactive' : 'Campaign Paused'}</span>
              </Badge>
            )}
          </div>

          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
            Refer Friends. Earn Amazon Rewards.
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            Invite friends to explore Quicky engineering internships. When they use your personal referral code on their first course purchase, they get 10% OFF and you climb the milestone ladder toward Amazon Gift Cards.
          </p>
        </div>

        <div className="shrink-0">
          <Button
            variant="outline"
            size="sm"
            onClick={onRefresh}
            disabled={refreshing}
            className="gap-1.5"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            <span>{refreshing ? 'Refreshing...' : 'Refresh Progress'}</span>
          </Button>
        </div>
      </div>
    </div>
  );
}
