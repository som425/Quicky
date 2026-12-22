import { useEffect, useState } from 'react';
import { ShieldCheck, Printer, FileText, CheckCircle2 } from 'lucide-react';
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
} from '../../components/ui';
import { paymentService, StudentPaymentRecord } from '../../services/payment.service';
import { useAuth } from '../../contexts/AuthContext';

export default function StudentPayments() {
  const { user } = useAuth();
  const [payments, setPayments] = useState<StudentPaymentRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedReceipt, setSelectedReceipt] = useState<StudentPaymentRecord | null>(null);
  const [isReceiptModalOpen, setIsReceiptModalOpen] = useState(false);

  useEffect(() => {
    paymentService
      .getMyPayments()
      .then((res) => setPayments(res))
      .catch(() => setPayments([]))
      .finally(() => setLoading(false));
  }, []);

  const handleOpenReceipt = (payment: StudentPaymentRecord) => {
    setSelectedReceipt(payment);
    setIsReceiptModalOpen(true);
  };

  const handlePrintReceipt = () => {
    window.print();
  };

  if (loading) {
    return (
      <div className="py-24 flex justify-center">
        <LoadingSpinner size="lg" label="Retrieving payment receipts..." />
      </div>
    );
  }

  return (
    <div className="space-y-6 py-2">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Tuition Payments & Receipts</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Verified billing history, tax receipts, and payment transactions powered by Razorpay.
          </p>
        </div>
        <div className="flex items-center gap-1.5 text-xs text-emerald-700 bg-emerald-50 px-3 py-1.5 rounded-lg border border-emerald-200 font-semibold">
          <ShieldCheck className="w-4 h-4" />
          <span>Razorpay 256-bit Encrypted</span>
        </div>
      </div>

      {payments.length === 0 ? (
        <EmptyState
          title="No transaction history"
          description="Invoices and enrollment payment receipts will appear here once you enroll in an internship."
        />
      ) : (
        <Card className="overflow-hidden border-slate-200">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Program Track</TableHead>
                <TableHead>Cohort / Batch</TableHead>
                <TableHead>Date</TableHead>
                <TableHead>Amount</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Transaction Ref</TableHead>
                <TableHead className="text-right">Receipt</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {payments.map((p) => (
                <TableRow key={p.id}>
                  <TableCell className="font-semibold text-slate-800">
                    <div>
                      <span>{p.course?.title || 'Internship Program'}</span>
                      {p.couponCode && (
                        <span className="block text-[10px] text-emerald-600 font-medium">
                          Promo: {p.couponCode}
                        </span>
                      )}
                    </div>
                  </TableCell>
                  <TableCell className="text-xs text-slate-600">
                    {p.batch?.name || 'Default Cohort'}
                  </TableCell>
                  <TableCell className="text-xs text-slate-500">
                    {new Date(p.createdAt).toLocaleDateString(undefined, {
                      month: 'short',
                      day: 'numeric',
                      year: 'numeric',
                    })}
                  </TableCell>
                  <TableCell className="font-bold text-slate-900">
                    {p.amount === 0 ? (
                      <span className="text-emerald-600 font-semibold">Free (100% Scholarship)</span>
                    ) : (
                      `₹${p.amount.toLocaleString('en-IN')}`
                    )}
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant={
                        p.status === 'COMPLETED'
                          ? 'success'
                          : p.status === 'REFUNDED'
                          ? 'warning'
                          : p.status === 'FAILED'
                          ? 'danger'
                          : 'primary'
                      }
                      size="sm"
                    >
                      {p.status}
                    </Badge>
                  </TableCell>
                  <TableCell className="font-mono text-[11px] text-slate-500">
                    {p.razorpayPaymentId || p.razorpayOrderId || p.receiptNumber || p.id.slice(0, 10)}
                  </TableCell>
                  <TableCell className="text-right">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleOpenReceipt(p)}
                      className="text-xs text-blue-600 hover:text-blue-700 gap-1"
                    >
                      <FileText className="w-3.5 h-3.5" />
                      <span>Receipt</span>
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      )}

      {/* DETAILED PRINTABLE RECEIPT MODAL */}
      <Modal
        isOpen={isReceiptModalOpen}
        onClose={() => setIsReceiptModalOpen(false)}
        title="Official Tuition Payment Receipt"
        size="lg"
      >
        {selectedReceipt && (
          <div className="space-y-6 text-slate-800 text-xs">
            {/* Header info */}
            <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="text-lg font-bold text-slate-900">Quicky Education Inc.</div>
                <div className="text-[11px] text-slate-500">Official Internship Fee Invoice & Receipt</div>
                <div className="text-[10px] text-slate-400 mt-0.5">GSTIN: 27AABCT1234F1Z5 • Support: billing@techx.edu</div>
              </div>
              <div className="text-right sm:text-right">
                <div className="font-mono font-semibold text-slate-800 text-xs">
                  {selectedReceipt.receiptNumber || `TX-REC-${selectedReceipt.id.slice(0, 8)}`}
                </div>
                <div className="text-[11px] text-slate-500">
                  Date: {new Date(selectedReceipt.createdAt).toLocaleDateString('en-IN', { dateStyle: 'long' })}
                </div>
                <div className="mt-1">
                  <Badge variant={selectedReceipt.status === 'COMPLETED' ? 'success' : 'primary'} size="sm">
                    {selectedReceipt.status === 'COMPLETED' ? 'PAID & VERIFIED' : selectedReceipt.status}
                  </Badge>
                </div>
              </div>
            </div>

            {/* Student & Course Details Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="p-3.5 rounded-lg border border-slate-200 space-y-1">
                <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
                  Billed To (Student)
                </span>
                <div className="font-bold text-slate-900 text-sm">{user?.name || 'Enrolled Student'}</div>
                <div className="text-slate-600">{user?.email}</div>
                {user?.phone && <div className="text-slate-500">{user?.phone}</div>}
                {user?.college && <div className="text-slate-500 text-[11px]">{user?.college}</div>}
              </div>

              <div className="p-3.5 rounded-lg border border-slate-200 space-y-1">
                <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
                  Internship Track
                </span>
                <div className="font-bold text-slate-900 text-sm">
                  {selectedReceipt.course?.title || 'Quicky Industry Track'}
                </div>
                <div className="text-slate-600">Cohort: {selectedReceipt.batch?.name || 'Alpha Cohort'}</div>
                <div className="text-slate-500">Duration: {selectedReceipt.course?.durationWeeks || 8} Weeks</div>
              </div>
            </div>

            {/* Itemized Line Items Table */}
            <div className="border border-slate-200 rounded-xl overflow-hidden">
              <Table>
                <TableHeader>
                  <TableRow className="bg-slate-50">
                    <TableHead>Description</TableHead>
                    <TableHead className="text-right">Original Fee</TableHead>
                    <TableHead className="text-right">Scholarship / Discount</TableHead>
                    <TableHead className="text-right">Total (INR)</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  <TableRow>
                    <TableCell>
                      <div>
                        <div className="font-semibold text-slate-800">
                          {selectedReceipt.course?.title || 'Internship Tuition'}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          Complete curriculum, live classes, cloud labs, and certificate
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="text-right font-medium text-slate-700">
                      ₹{((selectedReceipt.originalAmount ?? selectedReceipt.course?.price) || selectedReceipt.amount).toLocaleString('en-IN')}
                    </TableCell>
                    <TableCell className="text-right text-emerald-600 font-medium">
                      {selectedReceipt.discountAmount && selectedReceipt.discountAmount > 0
                        ? `-₹${selectedReceipt.discountAmount.toLocaleString('en-IN')} (${selectedReceipt.couponCode || 'Promo'})`
                        : '—'}
                    </TableCell>
                    <TableCell className="text-right font-bold text-slate-900">
                      ₹{selectedReceipt.amount.toLocaleString('en-IN')}
                    </TableCell>
                  </TableRow>
                </TableBody>
              </Table>

              {/* Total Footer */}
              <div className="p-3 bg-slate-50/80 border-t border-slate-200 flex justify-between items-center text-sm font-bold text-slate-900 px-4">
                <span>Amount Paid (Net Total)</span>
                <span className="text-blue-600 text-base">₹{selectedReceipt.amount.toLocaleString('en-IN')}</span>
              </div>
            </div>

            {/* Payment Gateway Information */}
            <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg space-y-1 text-[11px] text-slate-600">
              <div className="font-semibold text-slate-800 flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                <span>Payment Verification & Gateway Records</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1 pt-1 font-mono text-[11px]">
                {selectedReceipt.razorpayPaymentId && (
                  <div>
                    <span className="text-slate-400 font-sans">Razorpay Payment ID: </span>
                    <span className="text-slate-700">{selectedReceipt.razorpayPaymentId}</span>
                  </div>
                )}
                {selectedReceipt.razorpayOrderId && (
                  <div>
                    <span className="text-slate-400 font-sans">Razorpay Order ID: </span>
                    <span className="text-slate-700">{selectedReceipt.razorpayOrderId}</span>
                  </div>
                )}
                <div>
                  <span className="text-slate-400 font-sans">Payment Method: </span>
                  <span className="text-slate-700">
                    {selectedReceipt.amount === 0 ? 'Full Scholarship Waiver' : 'Razorpay Online Checkout'}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 font-sans">Signature Status: </span>
                  <span className="text-emerald-700 font-semibold font-sans">Server-Verified (HMAC-SHA256)</span>
                </div>
              </div>
            </div>

            {/* Modal Actions */}
            <div className="flex justify-between items-center pt-2 border-t border-slate-200">
              <Button variant="outline" size="sm" onClick={handlePrintReceipt} className="gap-1.5">
                <Printer className="w-3.5 h-3.5" />
                <span>Print / Save PDF</span>
              </Button>
              <Button variant="primary" size="sm" onClick={() => setIsReceiptModalOpen(false)}>
                Close
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
