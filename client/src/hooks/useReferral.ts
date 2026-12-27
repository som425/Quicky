import { useState, useEffect, useCallback } from 'react';
import {
  referralService,
  ReferralDashboardData,
  LeaderboardData,
} from '../services/referralService';

export function useReferral() {
  const [dashboard, setDashboard] = useState<ReferralDashboardData | null>(null);
  const [leaderboard, setLeaderboard] = useState<LeaderboardData | null>(null);
  const [period, setPeriod] = useState<'all' | 'monthly'>('all');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchAll = useCallback(
    async (silent = false) => {
      if (silent) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setError(null);

      try {
        const [dashRes, lbRes] = await Promise.all([
          referralService.getDashboard(),
          referralService.getLeaderboard(period),
        ]);
        setDashboard(dashRes);
        setLeaderboard(lbRes);
      } catch (err: any) {
        setError(err?.response?.data?.message || 'Unable to load referral rewards data.');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [period]
  );

  useEffect(() => {
    fetchAll(false);
  }, [fetchAll]);

  // Light visibility-aware refresh so hidden tabs never spam backend APIs
  useEffect(() => {
    const interval = setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return;
      fetchAll(true);
    }, 60000);
    return () => clearInterval(interval);
  }, [fetchAll]);

  return {
    dashboard,
    leaderboard,
    period,
    setPeriod,
    loading,
    refreshing,
    error,
    refresh: () => fetchAll(true),
  };
}
