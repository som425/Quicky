import api, { cachedGet } from '../lib/api';

export interface AdminOverviewStats {
  totalStudents: number;
  totalEnrollments: number;
  activeInternships: number;
  revenue: number;
  pendingSubmissions: number;
  openSupportTickets: number;
  recentStudents: any[];
}

export interface AdminStudent {
  id: string;
  name: string;
  email: string;
  phone?: string;
  college?: string;
  branch?: string;
  academicYear?: string;
  role: string;
  isVerified: boolean;
  createdAt: string;
  enrollments: {
    id: string;
    courseTitle: string;
    status: string;
    enrolledAt: string;
  }[];
  payments: {
    id: string;
    amount: number;
    status: string;
    date: string;
  }[];
  progressPercent: number;
}

export type CourseStatus =
  | 'DRAFT'
  | 'PUBLISHED'
  | 'REGISTRATION_OPEN'
  | 'REGISTRATION_CLOSED'
  | 'IN_PROGRESS'
  | 'COMPLETED'
  | 'ARCHIVED';

export interface AdminCourse {
  id: string;
  title: string;
  description: string;
  category: string;
  banner?: string;
  thumbnail?: string;
  price: number;
  durationWeeks: number;
  startDate?: string;
  endDate?: string;
  regStartDate?: string;
  regEndDate?: string;
  capacity?: number;
  eligibility?: string;
  outcomes?: string;
  curriculum?: string;
  status: CourseStatus;
  isPublished: boolean;
  instructor?: {
    name: string;
  };
  batches?: any[];
  classroom?: any;
}

export interface ClassroomBatch {
  id: string;
  courseId: string;
  name: string;
  code: string;
  startDate: string;
  endDate: string;
  capacity: number;
  status: CourseStatus;
  enrolledCount?: number;
}

export interface ClassroomSettings {
  id: string;
  courseId: string;
  zoomMeetingUrl?: string;
  zoomPassword?: string;
  googleDriveUrl?: string;
  telegramUrl?: string;
  githubOrgUrl?: string;
  defaultTab?: string;
  isActive: boolean;
}

export type AnnouncementCategory =
  | 'GENERAL'
  | 'NEW_LECTURE'
  | 'LIVE_CLASS'
  | 'ASSIGNMENT'
  | 'DEADLINE'
  | 'SCHEDULE_CHANGE'
  | 'PROJECT'
  | 'CERTIFICATE';

export type AnnouncementStatus = 'DRAFT' | 'PUBLISHED' | 'SCHEDULED' | 'ARCHIVED';

export interface AnnouncementAttachment {
  name: string;
  url: string;
  type?: string;
  size?: string;
}

export interface ClassroomAnnouncement {
  id: string;
  courseId: string;
  title: string;
  description: string;
  content?: string;
  category: AnnouncementCategory;
  attachments?: string | AnnouncementAttachment[] | null;
  isPinned: boolean;
  status: AnnouncementStatus;
  publishDate: string;
  priority: string;
  authorName: string;
  readUserIds?: string[];
  isRead?: boolean;
  createdAt: string;
  updatedAt?: string;
}

export interface ClassroomLiveAttendance {
  id: string;
  liveClassId: string;
  userId: string;
  joinTime?: string;
  leaveTime?: string;
  durationMin: number;
  verified: boolean;
  zoomUserEmail?: string;
  user?: {
    id: string;
    fullName: string;
    email: string;
    profileImage?: string;
    college?: string;
  };
}

export interface ClassroomLiveClass {
  id: string;
  courseId: string;
  batchId?: string | null;
  title: string;
  description?: string;
  scheduledAt: string;
  durationMin: number;
  meetingUrl: string;
  zoomMeetingId?: string | null;
  zoomPassword?: string | null;
  recordingUrl?: string | null;
  recordingPass?: string | null;
  calendarEventId?: string | null;
  calendarHtmlLink?: string | null;
  timezone?: string;
  status: string;
  attendances?: ClassroomLiveAttendance[];
  batch?: {
    id: string;
    name: string;
    batchCode: string;
  } | null;
}

export type SubmissionStatus =
  | 'NOT_STARTED'
  | 'SUBMITTED'
  | 'UNDER_REVIEW'
  | 'ACCEPTED'
  | 'NEEDS_REVISION'
  | 'REJECTED'
  | 'LATE';

export type ResubmissionPolicy =
  | 'ALLOWED_UNTIL_DEADLINE'
  | 'ALLOWED_AFTER_REVIEW'
  | 'UNLIMITED'
  | 'NOT_ALLOWED';

export interface ClassroomAssignment {
  id: string;
  courseId: string;
  moduleId?: string | null;
  title: string;
  description: string;
  attachments?: string | null;
  dueDate: string;
  maxMarks: number;
  allowedFormats?: string; // e.g. GITHUB_LINK,FILE_UPLOAD,TEXT_ENTRY
  resubmissionPolicy?: ResubmissionPolicy;
  maxAttempts?: number;
  isPublished?: boolean;
  submissionsCount?: number;
  module?: {
    id: string;
    title: string;
  } | null;
  submissions?: ClassroomSubmission[];
}

export interface ClassroomSubmission {
  id: string;
  assignmentId: string;
  userId: string;
  attemptNumber: number;
  githubUrl?: string | null;
  liveUrl?: string | null;
  textEntry?: string | null;
  fileUrl?: string | null;
  fileName?: string | null;
  fileSize?: string | null;
  notes?: string | null;
  score?: number | null;
  feedback?: string | null;
  evaluatedBy?: string | null;
  status: SubmissionStatus;
  submittedAt: string;
  gradedAt?: string | null;
  user?: {
    id: string;
    fullName: string;
    email: string;
    college?: string;
    profileImage?: string;
  };
}

export type StudyResourceCategory =
  | 'PDF'
  | 'PPT'
  | 'DOC'
  | 'ZIP'
  | 'REFERENCE_LINK'
  | 'INSTALLATION_GUIDE'
  | 'LAB_GUIDE';

export interface ClassroomResource {
  id: string;
  courseId: string;
  title: string;
  description?: string;
  category: StudyResourceCategory | string;
  fileUrl: string;
  downloadUrl?: string;
  driveFileId?: string;
  mimeType?: string;
  fileSize?: string;
  isPublished?: boolean;
  moduleId?: string | null;
  createdAt?: string;
}

export interface ProjectMilestone {
  title: string;
  dueDate?: string;
  description?: string;
}

export interface ProjectResource {
  name: string;
  url: string;
  type?: string;
}

export interface ClassroomProjectSubmission {
  id: string;
  projectId: string;
  userId: string;
  githubUrl?: string | null;
  demoUrl?: string | null;
  reportFileUrl?: string | null;
  reportFileName?: string | null;
  notes?: string | null;
  score?: number | null;
  feedback?: string | null;
  status: SubmissionStatus;
  submittedAt: string;
  evaluatedAt?: string | null;
  user?: {
    id: string;
    fullName: string;
    email: string;
    college?: string;
  };
}

export interface ClassroomProject {
  id: string;
  courseId: string;
  title: string;
  description: string;
  requirements?: string | null;
  instructions?: string | null;
  milestones?: string | ProjectMilestone[] | null;
  deadline?: string | null;
  maxMarks: number;
  resources?: string | ProjectResource[] | null;
  status: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
  submissions?: ClassroomProjectSubmission[];
}

export interface CompletionCriteria {
  id?: string;
  courseId: string;
  minLecturePercent: number;
  minAssignmentPass: number;
  minAttendancePercent: number;
  requireProjectPass: boolean;
  weightLecture: number;
  weightAssignment: number;
  weightAttendance: number;
  weightProject: number;
}

export interface ProgressBreakdown {
  courseId: string;
  courseTitle: string;
  userId: string;
  lectures: {
    total: number;
    completed: number;
    percent: number;
  };
  assignments: {
    total: number;
    submitted: number;
    evaluated: number;
    accepted: number;
    maxPossibleMarks: number;
    earnedMarks: number;
    averageMarksPercent: number;
    percentCompleted: number;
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
    projectScore: number | null;
    isPassed: boolean;
  };
  criteria: CompletionCriteria;
  overallPercentage: number;
  isEligibleForCertificate: boolean;
  completionStatus: 'NOT_STARTED' | 'IN_PROGRESS' | 'COMPLETED' | 'NEEDS_ATTENTION';
  learningIntegrityNote: string;
}

export interface ClassroomAIConfig {
  courseId: string;
  systemPrompt: string;
  knowledgeBase: string;
  modelName: string;
  temperature: number;
  isActive: boolean;
}

export interface ClassroomLesson {
  id: string;
  moduleId: string;
  title: string;
  description?: string;
  youtubeId?: string;
  videoUrl: string;
  thumbnail?: string;
  documentUrl?: string;
  notes?: string;
  resources?: string | any[];
  duration: number;
  order: number;
  isPublished: boolean;
  batchId?: string;
  createdAt?: string;
}

export interface ClassroomModule {
  id: string;
  courseId: string;
  title: string;
  description?: string;
  order: number;
  lessons: ClassroomLesson[];
}

export interface FullClassroomData {
  course: AdminCourse;
  classroom: ClassroomSettings;
  batches: ClassroomBatch[];
  modules: ClassroomModule[];
  announcements: ClassroomAnnouncement[];
  liveClasses: ClassroomLiveClass[];
  assignments: ClassroomAssignment[];
  resources: ClassroomResource[];
  projects: ClassroomProject[];
  certificates: any[];
  aiConfig: ClassroomAIConfig;
  completionCriteria?: CompletionCriteria | null;
}

export const adminService = {
  async getOverview(): Promise<AdminOverviewStats> {
    const response = await cachedGet('/admin/overview', undefined, 15_000);
    return response.data.data;
  },

  async getStudents(params?: { search?: string; college?: string }): Promise<AdminStudent[]> {
    const response = await cachedGet('/admin/students', { params }, 15_000);
    return response.data.data;
  },

  async getStudentById(id: string): Promise<AdminStudent> {
    const response = await api.get(`/admin/students/${id}`);
    return response.data.data;
  },

  async getCourses(): Promise<AdminCourse[]> {
    const response = await cachedGet('/admin/courses', undefined, 15_000);
    return response.data.data;
  },

  async createCourse(data: any): Promise<AdminCourse> {
    const response = await api.post('/admin/courses', data);
    return response.data.data;
  },

  async updateCourse(id: string, data: any): Promise<AdminCourse> {
    const response = await api.put(`/admin/courses/${id}`, data);
    return response.data.data;
  },

  async togglePublishCourse(id: string, isPublished: boolean): Promise<AdminCourse> {
    const response = await api.patch(`/admin/courses/${id}/publish`, { isPublished });
    return response.data.data;
  },

  async archiveCourse(id: string): Promise<void> {
    await api.delete(`/admin/courses/${id}`);
  },

  // Classroom & Batch API Calls
  async getClassroom(courseId: string): Promise<FullClassroomData> {
    const response = await api.get(`/classroom/${courseId}`);
    return response.data.data;
  },

  async getCourseEnrolledStudents(courseId: string): Promise<{
    id: string;
    name: string;
    email: string;
    batchId: string | null;
    batchName: string | null;
  }[]> {
    const response = await api.get(`/classroom/${courseId}/enrolled-students`);
    return response.data.data || [];
  },

  async updateClassroomSettings(courseId: string, settings: Partial<ClassroomSettings>): Promise<ClassroomSettings> {
    const response = await api.put(`/classroom/${courseId}/settings`, settings);
    return response.data.data;
  },

  async createBatch(courseId: string, batchData: any): Promise<ClassroomBatch> {
    const response = await api.post(`/classroom/${courseId}/batches`, batchData);
    return response.data.data;
  },

  async createAnnouncement(courseId: string, annData: any): Promise<ClassroomAnnouncement> {
    const response = await api.post(`/classroom/${courseId}/announcements`, annData);
    return response.data.data;
  },

  async updateAnnouncement(courseId: string, annId: string, annData: any): Promise<ClassroomAnnouncement> {
    const response = await api.put(`/classroom/${courseId}/announcements/${annId}`, annData);
    return response.data.data;
  },

  async deleteAnnouncement(courseId: string, annId: string): Promise<void> {
    await api.delete(`/classroom/${courseId}/announcements/${annId}`);
  },

  async markAnnouncementRead(courseId: string, annId: string): Promise<any> {
    const response = await api.post(`/classroom/${courseId}/announcements/${annId}/read`);
    return response.data.data;
  },

  async getIntegrationStatus(): Promise<{
    zoom: { configured: boolean; message: string };
    googleCalendar: { configured: boolean; message: string };
    timezone: string;
  }> {
    const response = await api.get('/classroom/integrations/status');
    return response.data.data;
  },

  async scheduleLiveClass(courseId: string, liveData: any): Promise<ClassroomLiveClass> {
    const response = await api.post(`/classroom/${courseId}/live-classes`, liveData);
    return response.data.data;
  },

  async updateLiveClass(courseId: string, liveId: string, liveData: any): Promise<ClassroomLiveClass> {
    const response = await api.put(`/classroom/${courseId}/live-classes/${liveId}`, liveData);
    return response.data.data;
  },

  async deleteLiveClass(courseId: string, liveId: string): Promise<void> {
    await api.delete(`/classroom/${courseId}/live-classes/${liveId}`);
  },

  async uploadZoomAttendanceReport(courseId: string, liveId: string, participants: Array<{ email: string; durationMin: number; joinTime?: string; leaveTime?: string }>): Promise<{ updatedCount: number; attendances: ClassroomLiveAttendance[] }> {
    const response = await api.post(`/classroom/${courseId}/live-classes/${liveId}/attendance-report`, { participants });
    return response.data.data;
  },

  async getLiveAttendanceReport(courseId: string, liveId: string): Promise<{ liveClass: ClassroomLiveClass; attendances: ClassroomLiveAttendance[] }> {
    const response = await api.get(`/classroom/${courseId}/live-classes/${liveId}/report`);
    return response.data.data;
  },

  async createAssignment(courseId: string, asgData: any): Promise<ClassroomAssignment> {
    const response = await api.post(`/classroom/${courseId}/assignments`, asgData);
    return response.data.data;
  },

  async updateAssignment(courseId: string, asgId: string, asgData: any): Promise<ClassroomAssignment> {
    const response = await api.put(`/classroom/${courseId}/assignments/${asgId}`, asgData);
    return response.data.data;
  },

  async deleteAssignment(courseId: string, asgId: string): Promise<void> {
    await api.delete(`/classroom/${courseId}/assignments/${asgId}`);
  },

  async getAssignmentSubmissions(courseId: string, asgId: string): Promise<ClassroomSubmission[]> {
    const response = await api.get(`/classroom/${courseId}/assignments/${asgId}/submissions`);
    return response.data.data;
  },

  async submitAssignment(courseId: string, asgId: string, subData: any): Promise<ClassroomSubmission> {
    const response = await api.post(`/classroom/${courseId}/assignments/${asgId}/submit`, subData);
    return response.data.data;
  },

  async gradeSubmission(courseId: string, submissionId: string, gradeData: {
    score?: number;
    feedback?: string;
    status: SubmissionStatus;
  }): Promise<ClassroomSubmission> {
    const response = await api.put(`/classroom/${courseId}/submissions/${submissionId}/grade`, gradeData);
    return response.data.data;
  },

  async createResource(courseId: string, resData: any): Promise<ClassroomResource> {
    const response = await api.post(`/classroom/${courseId}/resources`, resData);
    return response.data.data;
  },

  async updateResource(courseId: string, resId: string, resData: any): Promise<ClassroomResource> {
    const response = await api.put(`/classroom/${courseId}/resources/${resId}`, resData);
    return response.data.data;
  },

  async deleteResource(courseId: string, resId: string): Promise<void> {
    await api.delete(`/classroom/${courseId}/resources/${resId}`);
  },

  async getFilteredResources(courseId: string, params?: { category?: string; moduleId?: string }): Promise<ClassroomResource[]> {
    const response = await api.get(`/classroom/${courseId}/resources`, { params });
    return response.data.data;
  },

  async createModule(courseId: string, modData: any): Promise<any> {
    const response = await api.post(`/classroom/${courseId}/modules`, modData);
    return response.data.data;
  },

  async createLesson(courseId: string, moduleId: string, lessonData: any): Promise<any> {
    const response = await api.post(`/classroom/${courseId}/modules/${moduleId}/lessons`, lessonData);
    return response.data.data;
  },

  async updateLesson(courseId: string, moduleId: string, lessonId: string, lessonData: any): Promise<any> {
    const response = await api.put(`/classroom/${courseId}/modules/${moduleId}/lessons/${lessonId}`, lessonData);
    return response.data.data;
  },

  async deleteLesson(courseId: string, moduleId: string, lessonId: string): Promise<void> {
    await api.delete(`/classroom/${courseId}/modules/${moduleId}/lessons/${lessonId}`);
  },

  async markLessonProgress(courseId: string, lessonId: string, completed: boolean = true): Promise<any> {
    const response = await api.post(`/classroom/${courseId}/lessons/${lessonId}/progress`, { completed });
    return response.data.data;
  },

  async getStudentProgress(courseId: string): Promise<{ completedLessonIds: string[] }> {
    const response = await api.get(`/classroom/${courseId}/progress`);
    return response.data.data;
  },

  async getCourseProgressOverview(courseId: string, userId?: string): Promise<ProgressBreakdown> {
    const response = await api.get(`/classroom/${courseId}/progress/overview`, {
      params: userId ? { userId } : {},
    });
    return response.data.data;
  },

  async updateCompletionCriteria(courseId: string, criteria: Partial<CompletionCriteria>): Promise<CompletionCriteria> {
    const response = await api.put(`/classroom/${courseId}/completion-criteria`, criteria);
    return response.data.data;
  },

  async createProject(courseId: string, projData: any): Promise<ClassroomProject> {
    const response = await api.post(`/classroom/${courseId}/projects`, projData);
    return response.data.data;
  },

  async updateProject(courseId: string, projectId: string, projData: any): Promise<ClassroomProject> {
    const response = await api.put(`/classroom/${courseId}/projects/${projectId}`, projData);
    return response.data.data;
  },

  async deleteProject(courseId: string, projectId: string): Promise<void> {
    await api.delete(`/classroom/${courseId}/projects/${projectId}`);
  },

  async getProjectSubmissions(courseId: string, projectId: string): Promise<ClassroomProjectSubmission[]> {
    const response = await api.get(`/classroom/${courseId}/projects/${projectId}/submissions`);
    return response.data.data;
  },

  async submitProject(courseId: string, projectId: string, subData: any): Promise<ClassroomProjectSubmission> {
    const response = await api.post(`/classroom/${courseId}/projects/${projectId}/submit`, subData);
    return response.data.data;
  },

  async gradeProjectSubmission(courseId: string, projectId: string, subId: string, gradeData: {
    score?: number;
    feedback?: string;
    status: SubmissionStatus;
  }): Promise<ClassroomProjectSubmission> {
    const response = await api.put(`/classroom/${courseId}/projects/${projectId}/submissions/${subId}/grade`, gradeData);
    return response.data.data;
  },

  async updateAIConfig(courseId: string, aiData: any): Promise<ClassroomAIConfig> {
    const response = await api.put(`/classroom/${courseId}/ai-config`, aiData);
    return response.data.data;
  },
};
