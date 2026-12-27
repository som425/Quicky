import api, { cachedGet } from '../lib/api';

export interface DashboardSummary {
  enrolledCount: number;
  overallPercentage: number;
  completedLessonsCount: number;
  totalLessonsCount: number;
  enrollments: any[];
  upcomingLiveClasses: {
    id: string;
    title: string;
    instructor: string;
    scheduledAt: string;
    durationMinutes: number;
    zoomLink: string;
  }[];
  pendingAssignments: {
    id: string;
    title: string;
    dueDate: string;
    status: string;
  }[];
  announcements: {
    id: string;
    title: string;
    date: string;
    content: string;
  }[];
  recentlyWatched: {
    lessonId: string;
    title: string;
    courseTitle: string;
    durationMinutes: number;
    progressPercent: number;
  }[];
}

export interface CourseProgressBreakdown {
  lectures: { total: number; completed: number; percent: number };
  assignments: {
    total: number;
    submitted: number;
    evaluated: number;
    accepted: number;
    averageMarksPercent: number;
  };
  attendance: {
    totalSessions: number;
    attendedSessions: number;
    attendancePercent: number;
  };
  projects: {
    total: number;
    submitted: number;
    accepted: number;
    isPassed: boolean;
  };
  overallPercentage: number;
  isEligibleForCertificate: boolean;
  completionStatus: 'NOT_STARTED' | 'IN_PROGRESS' | 'COMPLETED' | 'NEEDS_ATTENTION';
}

export interface CourseProgress {
  courseId: string;
  courseTitle: string;
  category: string;
  batchName?: string | null;
  totalLessons: number;
  completedLessons: number;
  percentage: number;
  status: string;
  breakdown?: CourseProgressBreakdown;
}

export interface StudentProgressSummary {
  overallAveragePercentage: number;
  internships: CourseProgress[];
  learningIntegrityNotice?: string;
}

export interface StudentNotification {
  id: string;
  title: string;
  message: string;
  type: 'INFO' | 'SUCCESS' | 'WARNING';
  read: boolean;
  createdAt: string;
}

export interface StudentPayment {
  id: string;
  amount: number;
  currency: string;
  status: string;
  razorpayOrderId?: string;
  razorpayPaymentId?: string;
  createdAt: string;
  course?: {
    title: string;
  };
}

export interface StudentCalendarEvent {
  id: string;
  sourceId: string;
  entityType: 'LIVE_CLASS' | 'ASSIGNMENT' | 'PROJECT' | 'ANNOUNCEMENT';
  type: 'LIVE_CLASS' | 'ASSIGNMENT_DEADLINE' | 'PROJECT_DEADLINE' | 'ANNOUNCEMENT_EVENT';
  title: string;
  description: string;
  scheduledAt: string;
  endAt: string;
  durationMin: number;
  courseId: string;
  courseTitle: string;
  courseCategory: string;
  batchId: string | null;
  batchName: string | null;
  instructorName: string;
  status: string;
  meetingUrl: string | null;
  zoomMeetingId: string | null;
  zoomPassword: string | null;
  submissionStatus: string | null;
  maxMarks: number | null;
  visibilityScope: 'COURSE' | 'BATCH' | 'STUDENTS';
  updatedAt: string;
}

export interface StudentCalendarResponse {
  events: StudentCalendarEvent[];
  enrolledCourses: { id: string; title: string; category: string }[];
}

export const studentService = {
  async getDashboardSummary(): Promise<DashboardSummary> {
    const response = await cachedGet('/student/dashboard', undefined, 20_000);
    return response.data.data;
  },

  async getMyInternships(): Promise<any[]> {
    const response = await cachedGet('/student/internships', undefined, 20_000);
    return response.data.data;
  },

  async enrollInCourse(courseId: string): Promise<any> {
    const response = await api.post('/student/enroll', { courseId });
    return response.data.data;
  },

  async getMyProgress(): Promise<StudentProgressSummary> {
    const response = await cachedGet('/student/progress', undefined, 20_000);
    const payload = response.data.data;
    if (Array.isArray(payload)) {
      const avg =
        payload.length > 0
          ? Math.round(payload.reduce((sum, item) => sum + (item.percentage || 0), 0) / payload.length)
          : 0;
      return { overallAveragePercentage: avg, internships: payload };
    }
    return {
      overallAveragePercentage: payload?.overallAveragePercentage ?? 0,
      internships: Array.isArray(payload?.internships) ? payload.internships : [],
      learningIntegrityNotice: payload?.learningIntegrityNotice,
    };
  },

  async getCalendar(params?: { courseId?: string; type?: string }): Promise<StudentCalendarResponse> {
    const response = await cachedGet('/student/calendar', { params }, 20_000);
    return response.data.data;
  },

  async getNotifications(): Promise<StudentNotification[]> {
    const response = await api.get('/student/notifications');
    return response.data.data;
  },

  async markNotificationRead(id: string): Promise<void> {
    await api.patch(`/student/notifications/${id}/read`);
  },

  async getPayments(): Promise<StudentPayment[]> {
    const response = await api.get('/student/payments');
    return response.data.data;
  },

  async updateProfile(data: {
    name?: string;
    phone?: string;
    college?: string;
    branch?: string;
    academicYear?: string;
  }): Promise<any> {
    const response = await api.put('/student/profile', data);
    return response.data.data;
  },
};
