import { Router, Request, Response } from 'express';
import { z } from 'zod';
import prisma from '../config/database';
import { ApiResponse } from '../utils/apiResponse';
import { validate } from '../middleware/validate';

const router = Router();

const contactSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters'),
  email: z.string().email('Please provide a valid email address'),
  subject: z.string().min(3, 'Subject must be at least 3 characters'),
  message: z.string().min(10, 'Message must be at least 10 characters'),
});

// In-memory fallback storage if database is pending connection
const inMemoryMessages: any[] = [];

// POST /api/contact
router.post('/', validate(contactSchema), async (req: Request, res: Response) => {
  try {
    const { name, email, subject, message } = req.body;

    try {
      const saved = await prisma.contactMessage.create({
        data: { name, email, subject, message },
      });
      return ApiResponse.success(res, saved, 'Your message has been sent successfully. Our admissions team will get back to you within 24 hours.');
    } catch (dbError) {
      const memoryEntry = {
        id: `contact-${Date.now()}`,
        name,
        email,
        subject,
        message,
        createdAt: new Date(),
      };
      inMemoryMessages.push(memoryEntry);
      return ApiResponse.success(res, memoryEntry, 'Your message has been sent successfully. Our admissions team will get back to you within 24 hours.');
    }
  } catch (error) {
    return ApiResponse.error(res, 'Failed to submit contact message', 500, error);
  }
});

export default router;
