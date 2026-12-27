import api from '../lib/api';

export interface RazorpayOrderData {
  isFree: boolean;
  orderId?: string;
  amount: number;
  originalAmount: number;
  discountAmount: number;
  currency: string;
  keyId: string;
  receiptNumber: string;
  courseTitle: string;
  couponApplied?: string;
  referralApplied?: string;
  referralDiscountPercent?: number;
  discountSource?: 'COUPON' | 'REFERRAL';
}

export interface CouponVerifyResponse {
  isValid: boolean;
  code?: string;
  discountType?: 'PERCENTAGE' | 'FLAT';
  discountValue?: number;
  discountAmount: number;
  finalAmount: number;
  message: string;
}

export interface PaymentRefundRecord {
  id: string;
  amount: number;
  reason?: string;
  status: string;
  createdAt: string;
}

export interface StudentPaymentRecord {
  id: string;
  amount: number;
  originalAmount?: number;
  discountAmount?: number;
  couponCode?: string;
  currency: string;
  razorpayOrderId?: string;
  razorpayPaymentId?: string;
  status: 'PENDING' | 'COMPLETED' | 'FAILED' | 'REFUNDED';
  receiptNumber?: string;
  createdAt: string;
  course?: {
    id: string;
    title: string;
    category: string;
    price: number;
    durationWeeks: number;
  };
  batch?: {
    id: string;
    name: string;
    code: string;
  };
  refunds?: PaymentRefundRecord[];
}

export interface AdminPaymentRecord extends StudentPaymentRecord {
  user: {
    id: string;
    name: string;
    email: string;
    phone?: string;
    college?: string;
  };
}

export interface AdminPaymentOverview {
  payments: AdminPaymentRecord[];
  pagination: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
  stats: {
    totalRevenue: number;
    netRevenue: number;
    totalRefundedAmount: number;
    successfulCount: number;
    pendingCount: number;
    refundedCount: number;
  };
}

export function loadRazorpayScript(): Promise<boolean> {
  return new Promise((resolve) => {
    if ((window as any).Razorpay) {
      resolve(true);
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export const paymentService = {
  /**
   * Verify coupon code against course fee
   */
  async verifyCoupon(code: string, courseId: string, originalAmount: number): Promise<CouponVerifyResponse> {
    const res = await api.post('/payments/verify-coupon', { code, courseId, originalAmount });
    return res.data.data;
  },

  /**
   * Initialize Razorpay Checkout Order
   */
  async createOrder(params: {
    courseId: string;
    batchId?: string;
    couponCode?: string;
    referralCode?: string;
  }): Promise<RazorpayOrderData> {
    const res = await api.post('/payments/create-order', params);
    return res.data.data;
  },

  /**
   * Enroll directly for free / 100% scholarship programs
   */
  async enrollFree(params: {
    courseId: string;
    batchId?: string;
    couponCode?: string;
    referralCode?: string;
  }) {
    const res = await api.post('/payments/enroll-free', params);
    return res.data.data;
  },

  /**
   * Direct enrollment without external payment gateway
   */
  async enrollDirect(params: {
    courseId: string;
    batchId?: string;
    couponCode?: string;
    referralCode?: string;
  }) {
    const res = await api.post('/payments/enroll-direct', params);
    return res.data.data;
  },

  /**
   * Submit Razorpay cryptographic verification payload
   */
  async verifyPayment(params: {
    courseId: string;
    batchId?: string;
    razorpayOrderId: string;
    razorpayPaymentId: string;
    razorpaySignature: string;
  }) {
    const res = await api.post('/payments/verify-payment', params);
    return res.data.data;
  },

  /**
   * Get authenticated student's payment history
   */
  async getMyPayments(): Promise<StudentPaymentRecord[]> {
    const res = await api.get('/payments/my-payments');
    return res.data.data;
  },

  /**
   * Get specific invoice receipt details
   */
  async getReceipt(paymentId: string) {
    const res = await api.get(`/payments/receipt/${paymentId}`);
    return res.data.data;
  },

  /**
   * Admin: List all transactions with search, filter, and metrics
   */
  async getAdminPayments(params?: {
    search?: string;
    status?: string;
    courseId?: string;
    page?: number;
    limit?: number;
  }): Promise<AdminPaymentOverview> {
    const res = await api.get('/payments/admin/all', { params });
    return res.data.data;
  },

  /**
   * Admin: Process full or partial refund
   */
  async processRefund(params: {
    paymentId: string;
    amount?: number;
    reason: string;
  }) {
    const res = await api.post('/payments/admin/refund', params);
    return res.data.data;
  },
};
