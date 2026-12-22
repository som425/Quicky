/**
 * Client-side Certificate Service — Quicky LMS
 *
 * All file transfer uses base64 encoding in JSON (consistent with existing
 * pattern — no multipart/form-data to avoid CORS + middleware complexity).
 *
 * Secure URLs (/api/certificates/:id/preview and /api/certificates/:id/download)
 * are authenticated by the backend via the Bearer token.
 */

import api from '../lib/api';

// ─── Types ────────────────────────────────────────────────────────────────────

export type CertificateStatus = 'DRAFT' | 'PUBLISHED' | 'REVOKED';

export interface CertificateRecord {
  id: string;
  certificateNo: string;
  courseId: string;
  userId: string;
  recipientName: string;
  issueDate: string;
  fileSize?: string;
  status: CertificateStatus;
  issuedByName?: string;
  reissueCount: number;
  notifiedAt?: string;
  publishedAt?: string;
  revokedAt?: string;
  revokedReason?: string;
  createdAt: string;
  updatedAt: string;
  previewUrl: string;
  downloadUrl: string;
  course?: { id: string; title: string; thumbnail?: string };
  user?: { id: string; name?: string; email: string; avatar?: string };
}

export interface EligibleStudent {
  id: string;
  name?: string;
  email: string;
  avatar?: string;
}

export interface AdminCertListResponse {
  data: CertificateRecord[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
}

export interface UploadCertPayload {
  courseId: string;
  userId: string;
  recipientName: string;
  issueDate: string;
  certificateNo?: string;
  fileBase64: string;
  originalFileName: string;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

/** Convert a File object to a base64 string for transport in JSON body. */
export function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      // Strip the data URI prefix (e.g. "data:application/pdf;base64,")
      resolve(result.split(',')[1] ?? result);
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

/** Build a fully-qualified API URL for the preview/download stream routes. */
export function buildSecureUrl(relativeUrl: string): string {
  const base = import.meta.env.VITE_API_URL || '/api';
  // relativeUrl looks like /api/certificates/:id/preview
  // Strip leading /api if base already includes it
  const path = relativeUrl.startsWith('/api/') ? relativeUrl.slice(4) : relativeUrl;
  return `${base}${path}`;
}

/** Fetch a protected certificate PDF using the Bearer auth header and return a Blob object URL. */
export async function fetchCertBlobUrl(relativeUrl: string): Promise<string> {
  const path = relativeUrl.startsWith('/api/') ? relativeUrl.slice(4) : relativeUrl;
  const res = await api.get(path, { responseType: 'blob' });
  const blob = new Blob([res.data], { type: 'application/pdf' });
  return URL.createObjectURL(blob);
}

/** Download a protected certificate PDF via authenticated API request. */
export async function downloadCertPdf(relativeUrl: string, filename: string): Promise<void> {
  const blobUrl = await fetchCertBlobUrl(relativeUrl);
  const a = document.createElement('a');
  a.href = blobUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(blobUrl), 5000);
}

// ─── Admin API ────────────────────────────────────────────────────────────────

export const certificateAdminService = {
  list: async (params: {
    courseId?: string;
    search?: string;
    status?: string;
    page?: number;
    limit?: number;
  }): Promise<AdminCertListResponse> => {
    const q = new URLSearchParams();
    if (params.courseId) q.set('courseId', params.courseId);
    if (params.search) q.set('search', params.search);
    if (params.status) q.set('status', params.status);
    if (params.page) q.set('page', String(params.page));
    if (params.limit) q.set('limit', String(params.limit));
    const res = await api.get(`/certificates/admin/list?${q.toString()}`);
    return res.data;
  },

  eligibleStudents: async (courseId: string, search?: string): Promise<EligibleStudent[]> => {
    const q = new URLSearchParams({ courseId });
    if (search) q.set('search', search);
    const res = await api.get(`/certificates/admin/eligible-students?${q.toString()}`);
    return res.data.data;
  },

  get: async (certId: string): Promise<CertificateRecord> => {
    const res = await api.get(`/certificates/admin/${certId}`);
    return res.data.data;
  },

  upload: async (payload: UploadCertPayload): Promise<CertificateRecord> => {
    const res = await api.post('/certificates/admin/upload', payload);
    return res.data.data;
  },

  publish: async (certId: string): Promise<CertificateRecord> => {
    const res = await api.patch(`/certificates/admin/${certId}/publish`);
    return res.data.data;
  },

  revoke: async (certId: string, reason: string): Promise<CertificateRecord> => {
    const res = await api.patch(`/certificates/admin/${certId}/revoke`, { reason });
    return res.data.data;
  },
};

// ─── Student API ──────────────────────────────────────────────────────────────

export const certificateStudentService = {
  list: async (): Promise<CertificateRecord[]> => {
    const res = await api.get('/certificates/my');
    return res.data.data;
  },

  get: async (certId: string): Promise<CertificateRecord> => {
    const res = await api.get(`/certificates/my/${certId}`);
    return res.data.data;
  },
};
