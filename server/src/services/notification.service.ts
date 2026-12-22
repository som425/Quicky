/**
 * Centralized Notification Service (In-App + Email Integration)
 *
 * Guarantees idempotency via `dedupeKey`:
 *  - If a notification with the same `dedupeKey` already exists, no duplicate
 *    in-app notification or duplicate email is sent on retries.
 */

import prisma from '../config/database';
import { sendNotificationEmail } from '../utils/email';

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

export interface NotifyUserParams {
  userId: string;
  type: NotificationType;
  title: string;
  message: string;
  link?: string;
  dedupeKey?: string;
  sendEmail?: boolean;
  metadata?: Record<string, any>;
}

/**
 * Create an in-app notification for a single user (idempotent via dedupeKey)
 * and optionally send an email notification.
 */
export async function notifyUser(params: NotifyUserParams) {
  const {
    userId,
    type,
    title,
    message,
    link,
    dedupeKey,
    sendEmail = true,
    metadata,
  } = params;

  try {
    // Check dedupeKey first to avoid unnecessary email or P2002 error logs
    if (dedupeKey) {
      const existing = await prisma.notification.findUnique({
        where: { dedupeKey },
      });
      if (existing) {
        return { created: false, notification: existing };
      }
    }

    const notification = await prisma.notification.create({
      data: {
        userId,
        type,
        title,
        message,
        link: link || null,
        dedupeKey: dedupeKey || null,
        metadata: metadata ? JSON.stringify(metadata) : null,
      },
    });

    if (sendEmail) {
      const user = await prisma.user.findUnique({
        where: { id: userId },
        select: { email: true, name: true },
      });
      if (user?.email) {
        const sent = await sendNotificationEmail({
          to: user.email,
          recipientName: user.name || undefined,
          title,
          message,
          link,
          categoryLabel: type.replace(/_/g, ' '),
        });
        if (sent) {
          await prisma.notification
            .update({ where: { id: notification.id }, data: { emailSent: true } })
            .catch(() => {});
        }
      }
    }

    return { created: true, notification };
  } catch (err: any) {
    // Handle race-condition duplicate on dedupeKey gracefully
    if (err?.code === 'P2002' && dedupeKey) {
      const existing = await prisma.notification.findUnique({ where: { dedupeKey } });
      return { created: false, notification: existing };
    }
    console.warn(`[Notification Warning] Failed for user ${userId}: ${err?.message}`);
    return { created: false, notification: null };
  }
}

/**
 * Fan out an idempotent notification to all active/completed enrolled students
 * of an internship (`courseId`).
 */
export async function notifyEnrolledCourseStudents(params: {
  courseId: string;
  type: NotificationType;
  title: string;
  message: string;
  link?: string;
  dedupePrefix: string; // e.g. "announcement:<id>" -> "<prefix>:user:<userId>"
  sendEmail?: boolean;
  metadata?: Record<string, any>;
  scope?: 'COURSE' | 'BATCH' | 'STUDENTS';
  batchId?: string | null;
  studentIds?: string[];
}) {
  try {
    const whereClause: any = {
      courseId: params.courseId,
      status: { in: ['ACTIVE', 'COMPLETED'] },
    };

    if (params.scope === 'STUDENTS') {
      const targetIds = Array.isArray(params.studentIds) ? params.studentIds.filter(Boolean) : [];
      if (targetIds.length === 0) {
        return { totalRecipients: 0, createdCount: 0 };
      }
      whereClause.userId = { in: targetIds };
    } else if (params.scope === 'BATCH' && params.batchId) {
      whereClause.batchId = params.batchId;
    }

    const enrollments = await prisma.enrollment.findMany({
      where: whereClause,
      select: { userId: true },
    });

    const results = await Promise.all(
      enrollments.map((enr) =>
        notifyUser({
          userId: enr.userId,
          type: params.type,
          title: params.title,
          message: params.message,
          link: params.link || `/classroom/${params.courseId}`,
          dedupeKey: `${params.dedupePrefix}:user:${enr.userId}`,
          sendEmail: params.sendEmail ?? true,
          metadata: params.metadata,
        })
      )
    );

    return {
      totalRecipients: enrollments.length,
      createdCount: results.filter((r) => r.created).length,
    };
  } catch (err: any) {
    console.warn(`[Notification Broadcast Warning] Course ${params.courseId}: ${err?.message}`);
    return { totalRecipients: 0, createdCount: 0 };
  }
}
