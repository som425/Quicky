import { useState, useEffect, useCallback } from 'react';
import {
  Gift,
  Search,
  Download,
  ShieldAlert,
  CheckCircle2,
  XCircle,
  RefreshCw,
  Settings,
  Ticket,
  Users,
} from 'lucide-react';
import {
  Card,
  CardContent,
  Badge,
  Button,
  Input,
  LoadingSpinner,
  ErrorMessage,
  Modal,
} from '../../components/ui';
import { referralService } from '../../services/referralService';

type AdminTab = 'transactions' | 'rewards' | 'codes' | 'settings';

export default function AdminReferralManagement() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [tab, setTab] = useState<AdminTab>('transactions');
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  // Reward delivery modal state
  const [editingReward, setEditingReward] = useState<any | null>(null);
  const [rewardStatus, setRewardStatus] = useState<'UNLOCKED' | 'APPROVED' | 'DELIVERED' | 'REJECTED'>('DELIVERED');
  const [voucherCode, setVoucherCode] = useState('');
  const [adminNotes, setAdminNotes] = useState('');

  // Campaign settings state
  const [campaignForm, setCampaignForm] = useState({
    isActive: true,
    requirePaidPurchase: false,
    minOrderAmount: 0,
    verificationHours: 0,
  });

  const loadData = useCallback(async (query = search) => {
    setLoading(true);
    setError(null);
    try {
      const res = await referralService.adminGetOverview(query);
      setData(res);
      if (res.campaign) {
        setCampaignForm({
          isActive: res.campaign.isActive,
          requirePaidPurchase: res.campaign.requirePaidPurchase,
          minOrderAmount: res.campaign.minOrderAmount,
          verificationHours: res.campaign.verificationHours,
        });
      }
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Failed to load referral management data.');
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    loadData('');
  }, []);

  const handleTransactionStatus = async (id: string, status: 'VERIFIED' | 'REJECTED' | 'REVERSED') => {
    setActionLoading(id);
    try {
      await referralService.adminUpdateTransaction(id, status, `Updated by admin to ${status}`);
      await loadData(search);
    } catch (err: any) {
      alert(err?.response?.data?.message || 'Failed to update transaction');
    } finally {
      setActionLoading(null);
    }
  };

  const handleToggleSuspicious = async (attributionId: string, currentlySuspicious: boolean) => {
    setActionLoading(attributionId);
    try {
      await referralService.adminFlagAttribution(
        attributionId,
        !currentlySuspicious,
        !currentlySuspicious ? 'Flagged for manual review' : undefined
      );
      await loadData(search);
    } catch (err: any) {
      alert(err?.response?.data?.message || 'Failed to update suspicious flag');
    } finally {
      setActionLoading(null);
    }
  };

  const openRewardModal = (reward: any) => {
    setEditingReward(reward);
    setRewardStatus(reward.status === 'UNLOCKED' ? 'DELIVERED' : reward.status);
    setVoucherCode(reward.voucherCode || '');
    setAdminNotes(reward.adminNotes || '');
  };

  const handleSaveReward = async () => {
    if (!editingReward) return;
    setActionLoading(editingReward.id);
    try {
      await referralService.adminUpdateReward(editingReward.id, {
        status: rewardStatus,
        voucherCode: voucherCode.trim() || undefined,
        adminNotes: adminNotes.trim() || undefined,
      });
      setEditingReward(null);
      await loadData(search);
    } catch (err: any) {
      alert(err?.response?.data?.message || 'Failed to update reward');
    } finally {
      setActionLoading(null);
    }
  };

  const handleSaveCampaign = async () => {
    setActionLoading('campaign');
    try {
      await referralService.adminUpdateCampaign(campaignForm);
      await loadData(search);
    } catch (err: any) {
      alert(err?.response?.data?.message || 'Failed to save campaign settings');
    } finally {
      setActionLoading(null);
    }
  };

  const handleSaveMilestone = async (m: any, newAmount: number) => {
    setActionLoading(m.id);
    try {
      await referralService.adminSaveMilestone(m.id, {
        referralCount: m.referralCount,
        rewardAmount: newAmount,
        maskedDisplay: m.maskedDisplay,
        title: m.title,
        badgeLabel: m.badgeLabel,
        isActive: m.isActive,
      });
      await loadData(search);
    } catch (err: any) {
      alert(err?.response?.data?.message || 'Failed to update milestone');
    } finally {
      setActionLoading(null);
    }
  };

  const handleExportCsv = () => {
    if (!data?.transactions) return;
    const rows = [
      ['Referrer', 'Referrer Email', 'Referred', 'Referred Email', 'Course', 'Amount', 'Status', 'Date'],
      ...data.transactions.map((t: any) => [
        t.referrer?.name || '',
        t.referrer?.email || '',
        t.referred?.name || '',
        t.referred?.email || '',
        t.courseTitle || '',
        String(t.amount ?? 0),
        t.status,
        new Date(t.createdAt).toISOString(),
      ]),
    ];
    const csv = rows.map((r) => r.map((c: string) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `quicky-referrals-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (loading && !data) {
    return (
      <div className="py-20 flex justify-center">
        <LoadingSpinner size="lg" label="Loading Referral Management Console..." />
      </div>
    );
  }

  if (error) {
    return <ErrorMessage title="Referral Management Error" message={error} />;
  }

  const summary = data?.summary || {};

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Gift className="w-6 h-6 text-amber-500" />
            <span>Referral &amp; Amazon Rewards Management</span>
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Monitor referral attributions, suspicious activity, Amazon voucher delivery, and campaign rules.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => loadData(search)} className="gap-1.5">
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Refresh</span>
          </Button>
          <Button variant="primary" size="sm" onClick={handleExportCsv} className="gap-1.5">
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </Button>
        </div>
      </div>

      {/* KPI Summary */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: 'Active Referral Codes', value: summary.totalCodes ?? 0 },
          { label: 'Verified Referrals', value: summary.verifiedReferrals ?? 0 },
          { label: 'Suspicious Flags', value: summary.suspiciousCount ?? 0 },
          { label: 'Pending Voucher Delivery', value: summary.rewardsPendingDelivery ?? 0 },
        ].map((kpi) => (
          <Card key={kpi.label}>
            <CardContent className="p-4">
              <p className="text-xs text-slate-500 dark:text-slate-400">{kpi.label}</p>
              <p className="text-2xl font-bold text-slate-900 dark:text-white mt-1">{kpi.value}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Search & Tabs */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {[
            { id: 'transactions', label: 'Referrals', icon: Users },
            { id: 'rewards', label: 'Amazon Vouchers', icon: Gift },
            { id: 'codes', label: 'Referral Codes', icon: Ticket },
            { id: 'settings', label: 'Milestones & Rules', icon: Settings },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <Button
                key={item.id}
                variant={tab === item.id ? 'primary' : 'outline'}
                size="sm"
                onClick={() => setTab(item.id as AdminTab)}
                className="gap-1.5"
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{item.label}</span>
              </Button>
            );
          })}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            loadData(search);
          }}
          className="flex gap-2 w-full md:w-80"
        >
          <Input
            placeholder="Search student name or email..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="flex-1"
          />
          <Button type="submit" variant="outline" size="sm" className="gap-1">
            <Search className="w-3.5 h-3.5" />
            <span>Search</span>
          </Button>
        </form>
      </div>

      {/* TAB 1: Referrals & Transactions */}
      {tab === 'transactions' && (
        <Card>
          <CardContent className="p-5 overflow-x-auto">
            {data.transactions.length === 0 ? (
              <p className="text-sm text-slate-500 py-8 text-center">No referral transactions found.</p>
            ) : (
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-[#30313B] text-slate-500">
                    <th className="py-2.5 pr-3">Referrer</th>
                    <th className="py-2.5 px-3">Referred Student</th>
                    <th className="py-2.5 px-3">Course / Amount</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 px-3">Risk</th>
                    <th className="py-2.5 pl-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-[#30313B]">
                  {data.transactions.map((tx: any) => (
                    <tr key={tx.id}>
                      <td className="py-3 pr-3">
                        <p className="font-semibold text-slate-900 dark:text-white">{tx.referrer?.name || 'Learner'}</p>
                        <p className="text-[11px] text-slate-500">{tx.referrer?.email}</p>
                      </td>
                      <td className="py-3 px-3">
                        <p className="font-semibold text-slate-900 dark:text-white">{tx.referred?.name || 'Learner'}</p>
                        <p className="text-[11px] text-slate-500">{tx.referred?.email}</p>
                      </td>
                      <td className="py-3 px-3">
                        <p className="font-medium">{tx.courseTitle}</p>
                        <p className="text-[11px] text-slate-500">₹{Number(tx.amount || 0).toLocaleString('en-IN')}</p>
                      </td>
                      <td className="py-3 px-3">
                        <Badge
                          variant={
                            tx.status === 'VERIFIED'
                              ? 'success'
                              : tx.status === 'PENDING'
                                ? 'warning'
                                : 'danger'
                          }
                          size="sm"
                        >
                          {tx.status}
                        </Badge>
                      </td>
                      <td className="py-3 px-3">
                        {tx.attribution?.isSuspicious ? (
                          <Badge variant="danger" size="sm" className="gap-1">
                            <ShieldAlert className="w-3 h-3" />
                            <span>Suspicious</span>
                          </Badge>
                        ) : (
                          <span className="text-slate-400">Clean</span>
                        )}
                      </td>
                      <td className="py-3 pl-3 text-right space-x-1 whitespace-nowrap">
                        {tx.status !== 'VERIFIED' && (
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={actionLoading === tx.id}
                            onClick={() => handleTransactionStatus(tx.id, 'VERIFIED')}
                          >
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                          </Button>
                        )}
                        {tx.status !== 'REJECTED' && (
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={actionLoading === tx.id}
                            onClick={() => handleTransactionStatus(tx.id, 'REJECTED')}
                          >
                            <XCircle className="w-3.5 h-3.5 text-rose-600" />
                          </Button>
                        )}
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={actionLoading === tx.attributionId}
                          onClick={() =>
                            handleToggleSuspicious(tx.attributionId, Boolean(tx.attribution?.isSuspicious))
                          }
                        >
                          <ShieldAlert className="w-3.5 h-3.5 text-amber-600" />
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </CardContent>
        </Card>
      )}

      {/* TAB 2: Amazon Rewards */}
      {tab === 'rewards' && (
        <Card>
          <CardContent className="p-5 overflow-x-auto">
            {data.rewards.length === 0 ? (
              <p className="text-sm text-slate-500 py-8 text-center">No unlocked milestone rewards yet.</p>
            ) : (
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-[#30313B] text-slate-500">
                    <th className="py-2.5 pr-3">Student</th>
                    <th className="py-2.5 px-3">Milestone</th>
                    <th className="py-2.5 px-3">Amazon Value</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 px-3">Voucher Code</th>
                    <th className="py-2.5 pl-3 text-right">Fulfillment</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-[#30313B]">
                  {data.rewards.map((r: any) => (
                    <tr key={r.id}>
                      <td className="py-3 pr-3">
                        <p className="font-semibold text-slate-900 dark:text-white">{r.user?.name || 'Learner'}</p>
                        <p className="text-[11px] text-slate-500">{r.user?.email}</p>
                      </td>
                      <td className="py-3 px-3">
                        {r.milestone?.title} ({r.referralCount} referrals)
                      </td>
                      <td className="py-3 px-3 font-bold text-emerald-600">
                        ₹{Number(r.rewardAmount).toLocaleString('en-IN')}
                      </td>
                      <td className="py-3 px-3">
                        <Badge
                          variant={
                            r.status === 'DELIVERED'
                              ? 'success'
                              : r.status === 'APPROVED'
                                ? 'primary'
                                : r.status === 'UNLOCKED'
                                  ? 'warning'
                                  : 'danger'
                          }
                          size="sm"
                        >
                          {r.status}
                        </Badge>
                      </td>
                      <td className="py-3 px-3 font-mono">{r.voucherCode || '—'}</td>
                      <td className="py-3 pl-3 text-right">
                        <Button size="sm" variant="outline" onClick={() => openRewardModal(r)}>
                          Manage
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </CardContent>
        </Card>
      )}

      {/* TAB 3: Referral Codes */}
      {tab === 'codes' && (
        <Card>
          <CardContent className="p-5 overflow-x-auto">
            {data.codes.length === 0 ? (
              <p className="text-sm text-slate-500 py-8 text-center">No referral codes generated yet.</p>
            ) : (
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-[#30313B] text-slate-500">
                    <th className="py-2.5 pr-3">Student</th>
                    <th className="py-2.5 px-3">Code</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 px-3">Attributions</th>
                    <th className="py-2.5 pl-3 text-right">Activated On</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-[#30313B]">
                  {data.codes.map((c: any) => (
                    <tr key={c.id}>
                      <td className="py-3 pr-3">
                        <p className="font-semibold text-slate-900 dark:text-white">{c.user?.name || 'Learner'}</p>
                        <p className="text-[11px] text-slate-500">{c.user?.email}</p>
                      </td>
                      <td className="py-3 px-3 font-mono font-bold">{c.code}</td>
                      <td className="py-3 px-3">
                        <Badge variant={c.isActive ? 'success' : 'neutral'} size="sm">
                          {c.isActive ? 'Active' : 'Inactive'}
                        </Badge>
                      </td>
                      <td className="py-3 px-3">{c._count?.attributions ?? 0}</td>
                      <td className="py-3 pl-3 text-right">
                        {new Date(c.activatedAt).toLocaleDateString('en-IN')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </CardContent>
        </Card>
      )}

      {/* TAB 4: Milestones & Campaign Rules */}
      {tab === 'settings' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card>
            <CardContent className="p-5 space-y-4">
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Campaign Eligibility Rules
              </h2>
              <div className="space-y-3 text-xs">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={campaignForm.isActive}
                    onChange={(e) => setCampaignForm({ ...campaignForm, isActive: e.target.checked })}
                  />
                  <span>Referral Campaign Active</span>
                </label>

                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={campaignForm.requirePaidPurchase}
                    onChange={(e) =>
                      setCampaignForm({ ...campaignForm, requirePaidPurchase: e.target.checked })
                    }
                  />
                  <span>Require Paid Purchase (Amount &gt; ₹0)</span>
                </label>

                <div>
                  <label className="block font-medium mb-1">Minimum Order Amount (₹)</label>
                  <Input
                    type="number"
                    value={campaignForm.minOrderAmount}
                    onChange={(e) =>
                      setCampaignForm({ ...campaignForm, minOrderAmount: Number(e.target.value) || 0 })
                    }
                  />
                </div>

                <div>
                  <label className="block font-medium mb-1">Verification Holding Period (Hours)</label>
                  <Input
                    type="number"
                    value={campaignForm.verificationHours}
                    onChange={(e) =>
                      setCampaignForm({
                        ...campaignForm,
                        verificationHours: Number(e.target.value) || 0,
                      })
                    }
                  />
                </div>

                <Button
                  variant="primary"
                  size="sm"
                  onClick={handleSaveCampaign}
                  disabled={actionLoading === 'campaign'}
                >
                  {actionLoading === 'campaign' ? 'Saving...' : 'Save Campaign Settings'}
                </Button>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-5 space-y-4">
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Amazon Milestone Values
              </h2>
              <div className="space-y-2.5">
                {data.milestones.map((m: any) => (
                  <div
                    key={m.id}
                    className="flex items-center justify-between gap-3 p-3 rounded-lg border border-slate-200 dark:border-[#30313B] text-xs"
                  >
                    <div>
                      <p className="font-bold text-slate-900 dark:text-white">
                        {m.referralCount} Referrals ({m.maskedDisplay})
                      </p>
                      <p className="text-slate-500">{m.title}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-emerald-600">
                        ₹{Number(m.rewardAmount).toLocaleString('en-IN')}
                      </span>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          const input = window.prompt(
                            `Enter new reward amount (₹) for ${m.referralCount} referrals:`,
                            String(m.rewardAmount)
                          );
                          if (input && !Number.isNaN(Number(input))) {
                            handleSaveMilestone(m, Number(input));
                          }
                        }}
                      >
                        Edit
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Reward Fulfillment Modal */}
      <Modal
        isOpen={Boolean(editingReward)}
        onClose={() => setEditingReward(null)}
        title="Manage Amazon Gift Card Fulfillment"
        size="md"
      >
        {editingReward && (
          <div className="space-y-4 text-xs">
            <div className="p-3 rounded-lg bg-slate-50 dark:bg-[#101116] border border-slate-200 dark:border-[#30313B]">
              <p className="font-semibold text-slate-900 dark:text-white">
                {editingReward.user?.name || editingReward.user?.email}
              </p>
              <p className="text-slate-500 mt-0.5">
                {editingReward.milestone?.title} — ₹{Number(editingReward.rewardAmount).toLocaleString('en-IN')}
              </p>
            </div>

            <div>
              <label className="block font-semibold mb-1">Fulfillment Status</label>
              <select
                value={rewardStatus}
                onChange={(e) => setRewardStatus(e.target.value as any)}
                className="w-full rounded-lg border border-slate-300 dark:border-[#30313B] bg-white dark:bg-[#191A22] p-2"
              >
                <option value="UNLOCKED">UNLOCKED</option>
                <option value="APPROVED">APPROVED</option>
                <option value="DELIVERED">DELIVERED</option>
                <option value="REJECTED">REJECTED</option>
              </select>
            </div>

            <div>
              <label className="block font-semibold mb-1">Amazon Voucher Code (Private to Student)</label>
              <Input
                placeholder="e.g. AMZN-XXXX-XXXX-XXXX"
                value={voucherCode}
                onChange={(e) => setVoucherCode(e.target.value)}
              />
            </div>

            <div>
              <label className="block font-semibold mb-1">Admin Notes</label>
              <Input
                placeholder="Optional internal fulfillment notes"
                value={adminNotes}
                onChange={(e) => setAdminNotes(e.target.value)}
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" size="sm" onClick={() => setEditingReward(null)}>
                Cancel
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={handleSaveReward}
                disabled={actionLoading === editingReward.id}
              >
                {actionLoading === editingReward.id ? 'Saving...' : 'Save Fulfillment'}
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
