import api from '../lib/api';

export type SupportTicketCategory =
  | 'GENERAL'
  | 'REGISTRATION'
  | 'ENROLLMENT'
  | 'PAYMENT_BILLING'
  | 'CLASSROOM_CONTENT'
  | 'LIVE_CLASS'
  | 'ASSIGNMENT'
  | 'CERTIFICATE'
  | 'TECHNICAL';

export type SupportTicketStatus =
  | 'OPEN'
  | 'IN_PROGRESS'
  | 'WAITING_FOR_STUDENT'
  | 'RESOLVED'
  | 'CLOSED';

export type TicketPriority = 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';

export type NotificationType =
  | 'REGISTRATION'
  | 'ENROLLMENT'
  | 'PAYMENT'
  | 'NEW_ANNOUNCEMENT'
  | 'NEW_LECTURE'
  | 'UPCOMING_LIVE_CLASS'
  | 'ASSIGNMENT_DEADLINE'
  | 'SUBMISSION_CONFIRMATION'
  | 'EVALUATION'
  | 'CERTIFICATE_PUBLICATION'
  | 'TICKET_RESPONSE';

export interface SupportTicketMessageRecord {
  id: string;
  ticketId: string;
  senderRole: 'STUDENT' | 'ADMIN';
  senderName: string;
  message: string;
  attachmentName?: string | null;
  attachmentSize?: string | null;
  hasAttachment?: boolean;
  attachmentDownloadUrl?: string | null;
  createdAt: string;
}

export interface SupportTicketItem {
  id: string;
  ticketNumber?: string | null;
  userId?: string | null;
  user?: { id: string; name?: string | null; email: string } | null;
  courseId?: string | null;
  course?: { id: string; title: string } | null;
  guestName?: string | null;
  guestEmail?: string | null;
  source: string;
  category: SupportTicketCategory;
  priority?: TicketPriority;
  subject: string;
  description: string;
  attachmentName?: string | null;
  attachmentSize?: string | null;
  hasAttachment?: boolean;
  attachmentDownloadUrl?: string | null;
  status: SupportTicketStatus;
  adminNotes?: string | null;
  createdAt: string;
  updatedAt: string;
  messages: SupportTicketMessageRecord[];
}

export interface NotificationItem {
  id: string;
  userId: string;
  type: NotificationType;
  title: string;
  message: string;
  link?: string | null;
  isRead: boolean;
  readAt?: string | null;
  emailSent: boolean;
  createdAt: string;
  user?: { id: string; name?: string | null; email: string };
}

export const supportNotificationService = {
  // Student Support Tickets
  createTicket: async (payload: {
    courseId?: string;
    category: SupportTicketCategory;
    subject: string;
    description: string;
    attachmentName?: string;
    attachmentBase64?: string;
  }): Promise<SupportTicketItem> => {
    const res = await api.post('/support', payload);
    return res.data.data;
  },

  getMyTickets: async (): Promise<SupportTicketItem[]> => {
    const res = await api.get('/support/my');
    return res.data.data;
  },

  replyAsStudent: async (
    ticketId: string,
    payload: { message: string; attachmentName?: string; attachmentBase64?: string }
  ): Promise<SupportTicketMessageRecord> => {
    const res = await api.post(`/support/${ticketId}/reply`, payload);
    return res.data.data;
  },

  downloadAttachment: async (relativeUrl: string, fileName: string): Promise<void> => {
    const path = relativeUrl.startsWith('/api/') ? relativeUrl.slice(4) : relativeUrl;
    const res = await api.get(path, { responseType: 'blob' });
    const blobUrl = URL.createObjectURL(res.data);
    const a = document.createElement('a');
    a.href = blobUrl;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(blobUrl), 4000);
  },

  // Admin Support Tickets
  adminListTickets: async (params?: {
    status?: string;
    category?: string;
    priority?: string;
    search?: string;
  }): Promise<SupportTicketItem[]> => {
    const q = new URLSearchParams();
    if (params?.status) q.set('status', params.status);
    if (params?.category) q.set('category', params.category);
    if (params?.priority) q.set('priority', params.priority);
    if (params?.search) q.set('search', params.search);
    const res = await api.get(`/support/admin/all?${q.toString()}`);
    return res.data.data;
  },

  adminReplyTicket: async (
    ticketId: string,
    payload: {
      message: string;
      nextStatus?: SupportTicketStatus;
      attachmentName?: string;
      attachmentBase64?: string;
    }
  ): Promise<SupportTicketMessageRecord> => {
    const res = await api.post(`/support/admin/${ticketId}/reply`, payload);
    return res.data.data;
  },

  adminUpdateTicket: async (
    ticketId: string,
    payload: { status?: SupportTicketStatus; priority?: TicketPriority; adminNotes?: string }
  ): Promise<SupportTicketItem> => {
    const res = await api.patch(`/support/admin/${ticketId}`, payload);
    return res.data.data;
  },

  // Student Notifications
  getMyNotifications: async (params?: {
    type?: NotificationType;
    unreadOnly?: boolean;
  }): Promise<{ notifications: NotificationItem[]; unreadCount: number }> => {
    const q = new URLSearchParams();
    if (params?.type) q.set('type', params.type);
    if (params?.unreadOnly) q.set('unreadOnly', 'true');
    const res = await api.get(`/notifications/my?${q.toString()}`);
    return res.data.data;
  },

  markNotificationRead: async (id: string): Promise<void> => {
    await api.patch(`/notifications/${id}/read`);
  },

  markAllNotificationsRead: async (): Promise<void> => {
    await api.patch('/notifications/read-all');
  },

  // Admin Notifications
  adminGetNotificationHistory: async (): Promise<NotificationItem[]> => {
    const res = await api.get('/notifications/admin/history');
    return res.data.data;
  },

  adminDispatchNotification: async (payload: {
    target: 'COURSE' | 'ALL_STUDENTS';
    courseId?: string;
    type: NotificationType;
    title: string;
    message: string;
    link?: string;
    sendEmail?: boolean;
    eventKey?: string;
  }): Promise<{ totalRecipients: number; createdCount: number }> => {
    const res = await api.post('/notifications/admin/dispatch', payload);
    return res.data.data;
  },
};
