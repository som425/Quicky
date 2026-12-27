import api, { cachedGet } from '../lib/api';

export interface Lesson {
  id: string;
  title: string;
  description?: string;
  videoUrl?: string;
  documentUrl?: string;
  order: number;
  duration?: number;
}

export interface Module {
  id: string;
  title: string;
  order: number;
  lessons: Lesson[];
}

export interface CourseBatch {
  id: string;
  name: string;
  code: string;
  startDate: string;
  endDate: string;
  capacity: number;
  status: string;
}

export interface Course {
  id: string;
  title: string;
  description: string;
  category: string;
  thumbnail?: string;
  price: number;
  durationWeeks: number;
  startDate?: string;
  endDate?: string;
  eligibility?: string;
  outcomes?: string;
  isFree: boolean;
  isPublished: boolean;
  isFeatured: boolean;
  instructor?: {
    name: string | null;
    avatar: string | null;
  };
  modules?: Module[];
  batches?: CourseBatch[];
}

export const courseService = {
  async getCourses(params?: { category?: string; search?: string; featured?: boolean }): Promise<Course[]> {
    const response = await cachedGet('/courses', { params }, 60_000);
    return response.data.data;
  },

  async getCourseById(id: string): Promise<Course> {
    const response = await cachedGet(`/courses/${id}`, undefined, 60_000);
    return response.data.data;
  },
};

export interface ContactData {
  name: string;
  email: string;
  subject: string;
  message: string;
}

export const contactService = {
  async sendMessage(data: ContactData): Promise<{ message: string }> {
    const response = await api.post('/contact', data);
    return response.data;
  },
};
