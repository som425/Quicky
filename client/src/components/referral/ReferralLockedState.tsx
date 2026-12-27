import { Lock, Compass, Gift, Sparkles } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button, Card, CardContent } from '../ui';

export function ReferralLockedState() {
  return (
    <Card className="border-slate-200 dark:border-[#30313B] overflow-hidden">
      <CardContent className="p-8 sm:p-12 text-center max-w-xl mx-auto space-y-5">
        <div className="mx-auto w-14 h-14 rounded-2xl bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/30 flex items-center justify-center text-amber-600 dark:text-amber-400">
          <Lock className="w-7 h-7" />
        </div>

        <div className="space-y-2">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-[11px] font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300">
            <Sparkles className="w-3 h-3 text-amber-500" />
            <span>First Course Required</span>
          </div>
          <h2 className="text-2xl font-bold text-slate-900 dark:text-white">
            Unlock Your Referral Rewards
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            Purchase your first course on Quicky to unlock your personal referral code and start earning Amazon Gift Cards.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
          <Link to="/courses">
            <Button variant="primary" size="md" className="gap-2">
              <Compass className="w-4 h-4" />
              <span>Explore Internships &amp; Courses</span>
            </Button>
          </Link>
          <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
            <Gift className="w-3.5 h-3.5 text-emerald-600" />
            <span>Auto-activates right after enrollment</span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
