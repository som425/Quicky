import api from '../lib/api';

export interface OfferLetterTemplate {
  id: string;
  organizationName: string;
  organizationTagline?: string | null;
  logoUrl?: string | null;
  contactEmail?: string | null;
  contactPhone?: string | null;
  websiteUrl?: string | null;
  address?: string | null;
  internshipMode: string;
  programOverview: string;
  responsibilities: string;
  classroomMentorshipText: string;
  termsAndConditions: string;
  signatoryName?: string | null;
  signatoryTitle?: string | null;
  signatorySignatureUrl?: string | null;
  updatedAt?: string;
}

export interface OfferLetterRecord {
  id: string;
  offerLetterId: string;
  enrollmentId: string;
  userId: string;
  courseId: string;
  batchId?: string | null;
  paymentId?: string | null;
  issueDate: string;
  firstViewedAt?: string | null;
  popupDismissedAt?: string | null;
  studentName: string;
  studentEmail: string;
  programTitle: string;
  domain: string;
  durationWeeks: number;
  startDate?: string | null;
  endDate?: string | null;
  batchName?: string | null;
  internshipMode: string;
  enrollmentStatus: string;
  paymentStatus: string;
  organizationName: string;
  organizationTagline?: string | null;
  logoUrl?: string | null;
  contactEmail?: string | null;
  contactPhone?: string | null;
  websiteUrl?: string | null;
  address?: string | null;
  programOverview: string;
  learningObjectives?: string | null;
  responsibilities: string;
  classroomMentorshipText: string;
  termsAndConditions: string;
  signatoryName?: string | null;
  signatoryTitle?: string | null;
  signatorySignatureUrl?: string | null;
}

export const offerLetterService = {
  async getMyLetters(): Promise<OfferLetterRecord[]> {
    const res = await api.get('/offer-letters/my');
    return res.data.data || [];
  },

  async getForCourse(
    courseId: string
  ): Promise<{ offerLetter: OfferLetterRecord; shouldAutoOpen: boolean }> {
    const res = await api.get(`/offer-letters/course/${courseId}`);
    return res.data.data;
  },

  async markSeen(id: string): Promise<OfferLetterRecord> {
    const res = await api.post(`/offer-letters/${id}/mark-seen`);
    return res.data.data;
  },

  async getById(id: string): Promise<OfferLetterRecord> {
    const res = await api.get(`/offer-letters/${id}`);
    return res.data.data;
  },

  // Admin endpoints
  async adminGetTemplate(): Promise<OfferLetterTemplate> {
    const res = await api.get('/offer-letters/admin/template');
    return res.data.data;
  },

  async adminUpdateTemplate(
    payload: Partial<OfferLetterTemplate>
  ): Promise<OfferLetterTemplate> {
    const res = await api.put('/offer-letters/admin/template', payload);
    return res.data.data;
  },

  async adminListIssued(params?: {
    search?: string;
    courseId?: string;
  }): Promise<OfferLetterRecord[]> {
    const res = await api.get('/offer-letters/admin/issued', { params });
    return res.data.data || [];
  },
};
