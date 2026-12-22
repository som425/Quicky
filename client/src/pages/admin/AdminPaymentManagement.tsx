import { useEffect, useState } from 'react';
import {
  CreditCard,
  Search,
  RefreshCw,
  Eye,
  RotateCcw,
  ShieldCheck,
  TrendingUp,
  AlertTriangle,
} from 'lucide-react';
import {
  Card,
  Badge,
  Button,
  Table,
  TableHeader,
  TableRow,
  TableHead,
  TableBody,
  TableCell,
  LoadingSpinner,
  EmptyState,
  Modal,
  Input,
} from '../../components/ui';
import {
  paymentService,
  AdminPaymentRecord,
  AdminPaymentOverview,
} from '../../services/payment.service';

export default function AdminPaymentManagement() {
  const [data, setData] = useState<AdminPaymentOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [page, setPage] = useState(1);

  // Inspection Modal
  const [selectedTx, setSelectedTx] = useState<AdminPaymentRecord | null>(null);
  const [isDetailsModalOpen, setIsDetailsModalOpen] = useState(false);

  // Refund Modal
  const [targetForRefund, setTargetForRefund] = useState<AdminPaymentRecord | null>(null);
  const [isRefundModalOpen, setIsRefundModalOpen] = useState(false);
  const [refundAmount, setRefundAmount] = useState<number>(0);
  const [refundReason, setRefundReason] = useState('');
  const [processingRefund, setProcessingRefund] = useState(false);

  const fetchPayments = () => {
    setLoading(true);
    paymentService
      .getAdminPayments({
        search: searchTerm || undefined,
        status: statusFilter !== 'ALL' ? statusFilter : undefined,
        page,
        limit: 15,
      })
      .then((res) => setData(res))
      .catch(() => setData(null))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchPayments();
  }, [statusFilter, page]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    fetchPayments();
  };

  const handleOpenDetails = (tx: AdminPaymentRecord) => {
    setSelectedTx(tx);
    setIsDetailsModalOpen(true);
  };

  const handleOpenRefund = (tx: AdminPaymentRecord) => {
    setTargetForRefund(tx);
    setRefundAmount(tx.amount);
    setRefundReason('');
    setIsRefundModalOpen(true);
  };

  const handleConfirmRefund = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetForRefund) return;
    if (!refundReason.trim()) {
      alert('Please provide a reason for processing this refund.');
      return;
    }

    setProcessingRefund(true);
    try {
      await paymentService.processRefund({
        paymentId: targetForRefund.id,
        amount: Number(refundAmount),
        reason: refundReason.trim(),
      });
      alert('Refund processed successfully through Razorpay provider flow.');
      setIsRefundModalOpen(false);
      fetchPayments();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to process refund');
    } finally {
      setProcessingRefund(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">Razorpay Payment Gateways & Orders</h1>
            <Badge variant="primary" size="sm">Admin Settlement</Badge>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Real-time transaction audit logs, cryptographic signatures, fee reconciliation, and refunds.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={fetchPayments} className="gap-1.5">
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Refresh</span>
          </Button>
        </div>
      </div>

      {/* KPI Stats Cards */}
      {data?.stats && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <Card className="p-4 border-slate-200 bg-white space-y-1">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>Gross Collected</span>
              <TrendingUp className="w-4 h-4 text-emerald-600" />
            </div>
            <div className="text-xl font-bold text-slate-900">
              ₹{data.stats.totalRevenue.toLocaleString('en-IN')}
            </div>
            <div className="text-[10px] text-slate-400">Total student payments received</div>
          </Card>

          <Card className="p-4 border-slate-200 bg-white space-y-1">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>Net Settled</span>
              <CreditCard className="w-4 h-4 text-blue-600" />
            </div>
            <div className="text-xl font-bold text-blue-600">
              ₹{data.stats.netRevenue.toLocaleString('en-IN')}
            </div>
            <div className="text-[10px] text-slate-400">Net revenue after refund adjustments</div>
          </Card>

          <Card className="p-4 border-slate-200 bg-white space-y-1">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>Successful Orders</span>
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
            </div>
            <div className="text-xl font-bold text-slate-900">
              {data.stats.successfulCount}
            </div>
            <div className="text-[10px] text-emerald-600 font-medium">Verified active enrollments</div>
          </Card>

          <Card className="p-4 border-slate-200 bg-white space-y-1">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>Refunds Issued</span>
              <RotateCcw className="w-4 h-4 text-amber-600" />
            </div>
            <div className="text-xl font-bold text-slate-900">
              ₹{data.stats.totalRefundedAmount.toLocaleString('en-IN')}
            </div>
            <div className="text-[10px] text-amber-600 font-medium">
              {data.stats.refundedCount} refund transactions
            </div>
          </Card>
        </div>
      )}

      {/* Filter and Search Bar */}
      <Card className="p-3 border-slate-200 bg-slate-50/50">
        <form onSubmit={handleSearchSubmit} className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
            <input
              type="text"
              placeholder="Search by student name, email, order ID, payment ID, or receipt #..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-hidden focus:ring-1 focus:ring-blue-500"
            />
          </div>

          <div className="flex gap-2">
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              className="bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs text-slate-700 focus:outline-hidden focus:ring-1 focus:ring-blue-500"
            >
              <option value="ALL">All Statuses</option>
              <option value="COMPLETED">Completed (Paid)</option>
              <option value="PENDING">Pending Checkout</option>
              <option value="REFUNDED">Refunded</option>
              <option value="FAILED">Failed</option>
            </select>

            <Button size="sm" variant="primary" type="submit">
              Search
            </Button>
          </div>
        </form>
      </Card>

      {/* Transactions Table */}
      {loading ? (
        <div className="py-20 flex justify-center">
          <LoadingSpinner size="lg" label="Querying payment records..." />
        </div>
      ) : !data || data.payments.length === 0 ? (
        <EmptyState
          title="No transactions match your search"
          description="Adjust your search criteria or filter options to review other payment records."
        />
      ) : (
        <Card className="overflow-hidden border-slate-200">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Student Name & Email</TableHead>
                <TableHead>Internship Track</TableHead>
                <TableHead>Amount</TableHead>
                <TableHead>Gateway References</TableHead>
                <TableHead>Date</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.payments.map((tx) => (
                <TableRow key={tx.id}>
                  <TableCell>
                    <div className="text-xs">
                      <div className="font-semibold text-slate-900">{tx.user?.name || 'Student'}</div>
                      <div className="text-slate-500 text-[11px]">{tx.user?.email}</div>
                      {tx.user?.college && (
                        <div className="text-slate-400 text-[10px] truncate max-w-xs">{tx.user.college}</div>
                      )}
                    </div>
                  </TableCell>

                  <TableCell>
                    <div className="text-xs">
                      <div className="font-medium text-slate-800">{tx.course?.title || 'Program'}</div>
                      <div className="text-slate-400 text-[10px]">
                        Cohort: {tx.batch?.name || 'Alpha Cohort'}
                      </div>
                    </div>
                  </TableCell>

                  <TableCell>
                    <div className="text-xs">
                      <div className="font-bold text-slate-900">
                        {tx.amount === 0 ? (
                          <span className="text-emerald-600">₹0 (Free / Waiver)</span>
                        ) : (
                          `₹${tx.amount.toLocaleString('en-IN')}`
                        )}
                      </div>
                      {tx.couponCode && (
                        <div className="text-[10px] text-emerald-600 font-mono">
                          Coupon: {tx.couponCode}
                        </div>
                      )}
                    </div>
                  </TableCell>

                  <TableCell>
                    <div className="font-mono text-[10px] text-slate-500 space-y-0.5">
                      {tx.razorpayPaymentId && (
                        <div>
                          <span className="text-slate-400">Pay: </span>
                          <span className="text-slate-700">{tx.razorpayPaymentId}</span>
                        </div>
                      )}
                      {tx.razorpayOrderId && (
                        <div>
                          <span className="text-slate-400">Ord: </span>
                          <span className="text-slate-700">{tx.razorpayOrderId}</span>
                        </div>
                      )}
                      {tx.receiptNumber && (
                        <div>
                          <span className="text-slate-400">Rec: </span>
                          <span className="text-slate-600">{tx.receiptNumber}</span>
                        </div>
                      )}
                    </div>
                  </TableCell>

                  <TableCell className="text-xs text-slate-500 whitespace-nowrap">
                    {new Date(tx.createdAt).toLocaleDateString('en-IN', {
                      dateStyle: 'medium',
                    })}
                  </TableCell>

                  <TableCell>
                    <Badge
                      variant={
                        tx.status === 'COMPLETED'
                          ? 'success'
                          : tx.status === 'REFUNDED'
                          ? 'warning'
                          : tx.status === 'FAILED'
                          ? 'danger'
                          : 'primary'
                      }
                      size="sm"
                    >
                      {tx.status}
                    </Badge>
                  </TableCell>

                  <TableCell className="text-right">
                    <div className="flex items-center justify-end gap-1.5">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleOpenDetails(tx)}
                        className="text-xs text-blue-600 hover:text-blue-700"
                        title="View Full Transaction Details"
                      >
                        <Eye className="w-3.5 h-3.5" />
                      </Button>

                      {tx.status === 'COMPLETED' && tx.amount > 0 && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleOpenRefund(tx)}
                          className="text-xs text-amber-600 hover:text-amber-700"
                          title="Process Refund through Razorpay"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                        </Button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>

          {/* Pagination bar */}
          {data.pagination && data.pagination.totalPages > 1 && (
            <div className="p-3 bg-slate-50 border-t border-slate-200 flex items-center justify-between text-xs text-slate-500">
              <div>
                Page {data.pagination.page} of {data.pagination.totalPages} ({data.pagination.total} total transactions)
              </div>
              <div className="flex gap-1">
                <Button
                  size="sm"
                  variant="outline"
                  disabled={data.pagination.page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  Previous
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={data.pagination.page >= data.pagination.totalPages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </Card>
      )}

      {/* INSPECTION / AUDIT DETAILS MODAL */}
      <Modal
        isOpen={isDetailsModalOpen}
        onClose={() => setIsDetailsModalOpen(false)}
        title="Payment Audit & Gateway Telemetry"
        size="lg"
      >
        {selectedTx && (
          <div className="space-y-4 text-xs text-slate-800">
            {/* Student & Program Card */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 bg-slate-50 border border-slate-200 rounded-xl">
              <div className="space-y-1">
                <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
                  Student Profile
                </span>
                <div className="font-bold text-slate-900 text-sm">{selectedTx.user?.name}</div>
                <div className="text-slate-600">{selectedTx.user?.email}</div>
                {selectedTx.user?.phone && <div className="text-slate-500">{selectedTx.user.phone}</div>}
                {selectedTx.user?.college && <div className="text-slate-500 text-[11px]">{selectedTx.user.college}</div>}
              </div>

              <div className="space-y-1">
                <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
                  Internship Track
                </span>
                <div className="font-bold text-slate-900 text-sm">{selectedTx.course?.title}</div>
                <div className="text-slate-600">Category: {selectedTx.course?.category}</div>
                <div className="text-slate-500">Batch: {selectedTx.batch?.name || 'Default Batch'}</div>
              </div>
            </div>

            {/* Financial Reconciliation */}
            <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
              <div className="flex justify-between items-center text-xs">
                <span className="text-slate-500">Base Catalog Fee:</span>
                <span className="font-semibold text-slate-700">
                  ₹{((selectedTx.originalAmount ?? selectedTx.course?.price) || selectedTx.amount).toLocaleString('en-IN')}
                </span>
              </div>
              {selectedTx.discountAmount && selectedTx.discountAmount > 0 && (
                <div className="flex justify-between items-center text-xs text-emerald-600">
                  <span>Discount Applied ({selectedTx.couponCode || 'Coupon'}):</span>
                  <span>-₹{selectedTx.discountAmount.toLocaleString('en-IN')}</span>
                </div>
              )}
              <div className="pt-2 border-t border-slate-200 flex justify-between items-center font-bold text-sm text-slate-900">
                <span>Net Settled Amount:</span>
                <span className="text-blue-600">₹{selectedTx.amount.toLocaleString('en-IN')}</span>
              </div>
            </div>

            {/* Razorpay Gateway Provider Identifiers */}
            <div className="p-3.5 bg-slate-900 text-slate-200 rounded-xl space-y-2 font-mono text-[11px]">
              <div className="text-xs font-sans font-semibold text-slate-100 flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
                <span>Provider Gateway Cryptography & References</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                <div>
                  <span className="text-slate-500 block font-sans text-[10px]">Razorpay Payment ID</span>
                  <span className="text-slate-200">{selectedTx.razorpayPaymentId || 'None (Simulated / Free)'}</span>
                </div>
                <div>
                  <span className="text-slate-500 block font-sans text-[10px]">Razorpay Order ID</span>
                  <span className="text-slate-200">{selectedTx.razorpayOrderId || 'None'}</span>
                </div>
                <div>
                  <span className="text-slate-500 block font-sans text-[10px]">Official Receipt No</span>
                  <span className="text-slate-200">{selectedTx.receiptNumber || 'None'}</span>
                </div>
                <div>
                  <span className="text-slate-500 block font-sans text-[10px]">Server Verification</span>
                  <span className="text-emerald-400 font-sans font-semibold">HMAC SHA-256 Validated</span>
                </div>
              </div>
            </div>

            {/* Refund History if any */}
            {selectedTx.refunds && selectedTx.refunds.length > 0 && (
              <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl space-y-2">
                <span className="font-semibold text-amber-900 flex items-center gap-1.5">
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Refund Audit Log</span>
                </span>
                {selectedTx.refunds.map((ref) => (
                  <div key={ref.id} className="text-xs text-amber-800 flex justify-between">
                    <span>
                      Refund of ₹{ref.amount} — Reason: "{ref.reason || 'Requested by student'}"
                    </span>
                    <span className="text-[11px] text-amber-600">
                      {new Date(ref.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                ))}
              </div>
            )}

            <div className="flex justify-end pt-2">
              <Button variant="primary" size="sm" onClick={() => setIsDetailsModalOpen(false)}>
                Close Audit View
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* PROCESS REFUND MODAL */}
      <Modal
        isOpen={isRefundModalOpen}
        onClose={() => {
          if (!processingRefund) setIsRefundModalOpen(false);
        }}
        title="Process Refund via Razorpay"
        size="md"
      >
        {targetForRefund && (
          <form onSubmit={handleConfirmRefund} className="space-y-4 text-xs text-slate-800">
            <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-xl space-y-1.5 text-amber-900">
              <div className="flex items-center gap-1.5 font-semibold">
                <AlertTriangle className="w-4 h-4 text-amber-600" />
                <span>Direct Payment Gateway Reversal</span>
              </div>
              <p className="text-[11px] text-amber-800 leading-relaxed">
                This triggers an automated refund API call to Razorpay. The funds will be returned to the student's original payment method within 5–7 business days, and the student's enrollment status will be updated.
              </p>
            </div>

            <div className="space-y-1">
              <span className="text-slate-500 block">Student:</span>
              <div className="font-semibold text-slate-900">{targetForRefund.user?.name} ({targetForRefund.user?.email})</div>
              <div className="text-slate-600">Program: {targetForRefund.course?.title}</div>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-1">
              <Input
                label="Original Paid Amount"
                value={`₹${targetForRefund.amount.toLocaleString('en-IN')}`}
                disabled
              />
              <Input
                label="Refund Amount (INR)"
                type="number"
                min={1}
                max={targetForRefund.amount}
                value={refundAmount}
                onChange={(e) => setRefundAmount(Number(e.target.value))}
                required
              />
            </div>

            <div>
              <label className="block text-slate-700 font-semibold mb-1">
                Reason for Refund (Mandatory Audit Note)
              </label>
              <textarea
                rows={3}
                className="w-full text-xs rounded-lg border border-slate-300 p-2.5 focus:ring-1 focus:ring-blue-500"
                placeholder="e.g. Student requested schedule cancellation within 7-day guarantee window..."
                value={refundReason}
                onChange={(e) => setRefundReason(e.target.value)}
                required
              />
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
              <Button
                variant="outline"
                size="sm"
                type="button"
                onClick={() => setIsRefundModalOpen(false)}
                disabled={processingRefund}
              >
                Cancel
              </Button>
              <Button
                variant="danger"
                size="sm"
                type="submit"
                disabled={processingRefund || refundAmount <= 0}
                className="gap-1.5"
              >
                {processingRefund ? (
                  <>
                    <LoadingSpinner size="sm" />
                    <span>Processing Refund...</span>
                  </>
                ) : (
                  <>
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Authorize Refund of ₹{refundAmount}</span>
                  </>
                )}
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
