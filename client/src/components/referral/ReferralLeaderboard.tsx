import { Crown, Medal, Trophy, Info } from 'lucide-react';
import { Card, CardContent, Badge } from '../ui';
import { LeaderboardData } from '../../services/referralService';

interface ReferralLeaderboardProps {
  leaderboard: LeaderboardData | null;
  period: 'all' | 'monthly';
  onPeriodChange: (period: 'all' | 'monthly') => void;
}

function getInitials(name: string) {
  return name
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
}

export function ReferralLeaderboard({
  leaderboard,
  period,
  onPeriodChange,
}: ReferralLeaderboardProps) {
  const entries = leaderboard?.entries || [];
  const top3 = entries.slice(0, 3);
  const rest = entries.slice(3, 10);
  const currentUserEntry = leaderboard?.currentUserEntry || null;
  const userOutsideTop10 = currentUserEntry && currentUserEntry.rank > 10;

  return (
    <Card className="border-slate-200 dark:border-[#30313B]">
      <CardContent className="p-6 space-y-6">
        {/* Header & Period Switcher */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <Trophy className="w-5 h-5 text-amber-500" />
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                Top Quicky Referrers
              </h2>
              {leaderboard?.isDemo && (
                <Badge variant="warning" size="sm" className="gap-1">
                  <Info className="w-3 h-3" />
                  <span>Demo Leaderboard · Illustrative Data</span>
                </Badge>
              )}
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Invite more friends. Climb the leaderboard. Win bigger rewards.
            </p>
          </div>

          <div className="inline-flex rounded-lg border border-slate-200 dark:border-[#30313B] bg-slate-50 dark:bg-[#101116] p-1 self-start">
            <button
              type="button"
              onClick={() => onPeriodChange('all')}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                period === 'all'
                  ? 'bg-white dark:bg-[#191A22] text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              All-Time
            </button>
            <button
              type="button"
              onClick={() => onPeriodChange('monthly')}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                period === 'monthly'
                  ? 'bg-white dark:bg-[#191A22] text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Monthly
            </button>
          </div>
        </div>

        {leaderboard?.isDemo && (
          <div className="px-3.5 py-2.5 rounded-xl bg-amber-50/70 dark:bg-amber-500/10 border border-amber-200/80 dark:border-amber-500/30 text-xs text-amber-800 dark:text-amber-200">
            <strong>Illustrative Preview:</strong> No verified referrals have been recorded on the platform yet. These sample rankings demonstrate the leaderboard and do not represent live achievements or real vouchers.
          </div>
        )}

        {entries.length === 0 ? (
          <div className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
            No verified referrals recorded for this period yet.
          </div>
        ) : (
          <>
            {/* Top 3 Podium */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {top3.map((entry) => {
                const isFirst = entry.rank === 1;
                const isSecond = entry.rank === 2;
                const podiumClass = isFirst
                  ? 'referral-podium-1 border-amber-300 dark:border-amber-500/40'
                  : isSecond
                    ? 'referral-podium-2 border-slate-300 dark:border-slate-500/40'
                    : 'referral-podium-3 border-orange-300 dark:border-orange-500/40';

                return (
                  <div
                    key={`${entry.rank}-${entry.name}`}
                    className={`rounded-xl border p-4 flex flex-col justify-between gap-3 ${podiumClass} ${
                      entry.isCurrentUser ? 'ring-2 ring-blue-500' : ''
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 text-xs font-bold">
                        {isFirst ? (
                          <Crown className="w-4 h-4 text-amber-500" />
                        ) : isSecond ? (
                          <Medal className="w-4 h-4 text-slate-500" />
                        ) : (
                          <Medal className="w-4 h-4 text-amber-700" />
                        )}
                        <span className="text-slate-800 dark:text-slate-100">
                          Rank #{entry.rank}
                        </span>
                      </span>
                      <Badge variant={isFirst ? 'warning' : 'neutral'} size="sm">
                        {entry.badge}
                      </Badge>
                    </div>

                    <div className="flex items-center gap-3">
                      {entry.avatar ? (
                        <img
                          src={entry.avatar}
                          alt={entry.name}
                          className="w-10 h-10 rounded-full object-cover border border-slate-200 dark:border-[#30313B]"
                        />
                      ) : (
                        <div className="w-10 h-10 rounded-full bg-slate-900 dark:bg-slate-700 text-white text-xs font-bold flex items-center justify-center shrink-0">
                          {getInitials(entry.name)}
                        </div>
                      )}
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
                          {entry.name} {entry.isCurrentUser ? '(You)' : ''}
                        </p>
                        <p className="text-xs font-semibold text-blue-600 dark:text-blue-400">
                          {entry.referrals} verified referrals
                        </p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Ranks 4 - 10 */}
            {rest.length > 0 && (
              <div className="divide-y divide-slate-200 dark:divide-[#30313B] rounded-xl border border-slate-200 dark:border-[#30313B] overflow-hidden">
                {rest.map((entry) => (
                  <div
                    key={`${entry.rank}-${entry.name}`}
                    className={`flex items-center justify-between gap-3 px-4 py-3 text-xs ${
                      entry.isCurrentUser
                        ? 'bg-blue-50/70 dark:bg-blue-500/10'
                        : 'bg-white dark:bg-[#191A22]'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="w-7 text-center font-bold text-slate-500 dark:text-slate-400">
                        #{entry.rank}
                      </span>
                      {entry.avatar ? (
                        <img
                          src={entry.avatar}
                          alt={entry.name}
                          className="w-8 h-8 rounded-full object-cover"
                        />
                      ) : (
                        <div className="w-8 h-8 rounded-full bg-slate-100 dark:bg-[#101116] text-slate-700 dark:text-slate-300 font-bold text-[11px] flex items-center justify-center shrink-0">
                          {getInitials(entry.name)}
                        </div>
                      )}
                      <div className="min-w-0">
                        <p className="font-semibold text-slate-900 dark:text-white truncate">
                          {entry.name} {entry.isCurrentUser ? '(You)' : ''}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          {entry.badge}
                        </p>
                      </div>
                    </div>

                    <div className="font-bold text-slate-900 dark:text-white shrink-0">
                      {entry.referrals} referrals
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Current User Rank if outside Top 10 */}
            {userOutsideTop10 && currentUserEntry && (
              <div className="flex items-center justify-between gap-3 px-4 py-3 rounded-xl border border-blue-300 dark:border-blue-500/40 bg-blue-50/70 dark:bg-blue-500/10 text-xs">
                <div className="flex items-center gap-3">
                  <span className="font-bold text-blue-700 dark:text-blue-300">
                    Your Rank: #{currentUserEntry.rank}
                  </span>
                  <span className="font-semibold text-slate-900 dark:text-white">
                    {currentUserEntry.name}
                  </span>
                </div>
                <span className="font-bold text-blue-700 dark:text-blue-300">
                  {currentUserEntry.referrals} referrals
                </span>
              </div>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}
