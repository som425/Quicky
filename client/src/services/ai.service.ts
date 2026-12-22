import api from '../lib/api';

export interface ChatTurn {
  role: 'user' | 'assistant';
  text: string;
}

export interface AssistantResponse {
  reply: string;
  model: string;
  fallback: boolean;
  suggestSupportTicket: boolean;
  sourcesUsed: { title: string; type: string }[];
  scope: 'GENERAL' | 'CLASSROOM';
  courseId?: string;
}

export type KnowledgeScope = 'GENERAL' | 'CLASSROOM';
export type KnowledgeSourceType = 'FAQ' | 'TEXT' | 'SYLLABUS_NOTE' | 'DOCUMENT' | 'URL';
export type DocumentProcessingStatus = 'PENDING' | 'PROCESSING' | 'INDEXED' | 'FAILED';

export interface KnowledgeSourceRecord {
  id: string;
  scope: KnowledgeScope;
  courseId?: string | null;
  course?: { id: string; title: string } | null;
  title: string;
  sourceType: KnowledgeSourceType;
  content: string;
  sourceUrl?: string | null;
  fileName?: string | null;
  fileSize?: string | null;
  processingStatus: DocumentProcessingStatus;
  processingError?: string | null;
  chunkCount: number;
  processedAt?: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface SupportTicketRecord {
  id: string;
  userId?: string | null;
  courseId?: string | null;
  course?: { id: string; title: string } | null;
  user?: { id: string; name?: string | null; email: string } | null;
  guestName?: string | null;
  guestEmail?: string | null;
  source: string;
  subject: string;
  description: string;
  aiTranscript?: string | null;
  status: 'OPEN' | 'IN_PROGRESS' | 'RESOLVED';
  adminNotes?: string | null;
  createdAt: string;
}

export const aiService = {
  getGeneralStatus: async (): Promise<{ geminiConfigured: boolean; indexedSources: number }> => {
    const res = await api.get('/ai/general/status');
    return res.data.data;
  },

  chatGeneral: async (message: string, history: ChatTurn[] = []): Promise<AssistantResponse> => {
    const res = await api.post('/ai/general/chat', { message, history });
    return res.data.data;
  },

  chatClassroom: async (
    courseId: string,
    message: string,
    history: ChatTurn[] = []
  ): Promise<AssistantResponse> => {
    const res = await api.post(`/ai/classroom/${courseId}/chat`, { message, history });
    return res.data.data;
  },

  createSupportTicket: async (payload: {
    courseId?: string;
    guestName?: string;
    guestEmail?: string;
    source: 'GENERAL_ASSISTANT' | 'CLASSROOM_ASSISTANT' | 'SUPPORT_CENTER';
    subject: string;
    description: string;
    aiTranscript?: string;
  }): Promise<SupportTicketRecord> => {
    const res = await api.post('/ai/support-tickets', payload);
    return res.data.data;
  },

  getMySupportTickets: async (): Promise<SupportTicketRecord[]> => {
    const res = await api.get('/ai/support-tickets/my');
    return res.data.data;
  },

  // Admin Knowledge Management
  adminListSources: async (params?: {
    scope?: KnowledgeScope;
    courseId?: string;
  }): Promise<{ geminiConfigured: boolean; sources: KnowledgeSourceRecord[] }> => {
    const q = new URLSearchParams();
    if (params?.scope) q.set('scope', params.scope);
    if (params?.courseId) q.set('courseId', params.courseId);
    const res = await api.get(`/ai/admin/sources?${q.toString()}`);
    return res.data.data;
  },

  adminCreateSource: async (payload: {
    scope: KnowledgeScope;
    courseId?: string;
    title: string;
    sourceType: KnowledgeSourceType;
    content?: string;
    sourceUrl?: string;
    fileName?: string;
    fileSize?: string;
    fileBase64?: string;
  }): Promise<KnowledgeSourceRecord> => {
    const res = await api.post('/ai/admin/sources', payload);
    return res.data.data;
  },

  adminReprocessSource: async (id: string): Promise<KnowledgeSourceRecord> => {
    const res = await api.post(`/ai/admin/sources/${id}/reprocess`);
    return res.data.data;
  },

  adminToggleSource: async (id: string): Promise<KnowledgeSourceRecord> => {
    const res = await api.patch(`/ai/admin/sources/${id}/toggle`);
    return res.data.data;
  },

  adminDeleteSource: async (id: string): Promise<void> => {
    await api.delete(`/ai/admin/sources/${id}`);
  },

  adminListSupportTickets: async (): Promise<SupportTicketRecord[]> => {
    const res = await api.get('/ai/admin/support-tickets');
    return res.data.data;
  },

  adminUpdateSupportTicket: async (
    id: string,
    payload: { status?: 'OPEN' | 'IN_PROGRESS' | 'RESOLVED'; adminNotes?: string }
  ): Promise<SupportTicketRecord> => {
    const res = await api.patch(`/ai/admin/support-tickets/${id}`, payload);
    return res.data.data;
  },
};
