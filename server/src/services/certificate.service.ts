/**
 * Certificate Service — Manual certificate management for Quicky LMS.
 *
 * Rules enforced here:
 *  - One certificate per (student, internship) pair.
 *  - Secure file URL: certificates are served through authenticated backend routes,
 *    never exposed as raw storage paths on the client.
 *  - Audit: every upload, publish, reissue, and revoke is recorded (issuedBy, issuedByName,
 *    publishedAt, revokedAt, reissueCount).
 *  - Notification: student is emailed once when a certificate is first published.
 *  - Admin access: any ADMIN user may upload/publish; reissue/revoke requires ADMIN role.
 *  - Student access: a student may only fetch their own certificate(s).
 *
 * File storage: In this implementation, certificate PDFs are stored on the local filesystem
 * under /uploads/certificates/<certId>.pdf, served through an authenticated route.
 * Replace the storage section with S3/GCS calls in production.
 */

import fs from 'fs';
import path from 'path';
import prisma from '../config/database';
import { sendCertificateEmail } from '../utils/email';
import { notifyUser } from './notification.service';

// ─── Storage helpers ─────────────────────────────────────────────────────────

const UPLOAD_BASE = process.env.VERCEL ? '/tmp/uploads' : path.resolve(process.cwd(), 'uploads');
const CERT_DIR = path.join(UPLOAD_BASE, 'certificates');

/** Ensure the upload directory exists. */
function ensureCertDir() {
  if (!fs.existsSync(CERT_DIR)) {
    fs.mkdirSync(CERT_DIR, { recursive: true });
  }
}

/**
 * Save uploaded file buffer to disk.
 * Returns the relative path stored in the DB (never exposed directly to clients).
 */
function saveCertFile(certId: string, buffer: Buffer, originalName: string): { filePath: string; fileSize: string } {
  ensureCertDir();
  const ext = path.extname(originalName).toLowerCase() || '.pdf';
  const fileName = `${certId}${ext}`;
  const filePath = path.join(CERT_DIR, fileName);
  fs.writeFileSync(filePath, buffer);
  const stats = fs.statSync(filePath);
  const kb = stats.size / 1024;
  const fileSize = kb >= 1024 ? `${(kb / 1024).toFixed(1)} MB` : `${Math.round(kb)} KB`;
  return { filePath: `certificates/${fileName}`, fileSize };
}

/** Delete certificate file from disk (used on revoke/reissue). */
function deleteCertFile(relPath: string) {
  try {
    const abs = path.resolve(process.cwd(), 'uploads', relPath);
    if (fs.existsSync(abs)) fs.unlinkSync(abs);
  } catch {
    // Non-fatal — log and continue
    console.warn(`[Certificate] Could not delete file: ${relPath}`);
  }
}

// ─── Certificate number generator ────────────────────────────────────────────

/**
 * Generates a certificate number in the format TECHX-YYYY-NNNN (zero-padded, sequential).
 * Example: TECHX-2026-0042
 */
async function generateCertNo(): Promise<string> {
  const year = new Date().getFullYear();
  const count = await prisma.certificate.count();
  const seq = String(count + 1).padStart(4, '0');
  return `TECHX-${year}-${seq}`;
}

// ─── Admin operations ─────────────────────────────────────────────────────────

export interface UploadCertParams {
  courseId: string;
  userId: string;             // Student user ID
  recipientName: string;
  issueDate: string;          // ISO date string
  certificateNo?: string;     // Admin can supply custom number; auto-generated if omitted
  fileBuffer: Buffer;
  originalFileName: string;
  adminId: string;
  adminName: string;
}

/**
 * Upload a certificate PDF and save it as DRAFT.
 * If a certificate already exists for this (student, course) pair it is REPLACED:
 * the old file is deleted, reissueCount is incremented.
 */
export async function uploadCertificate(params: UploadCertParams) {
  const {
    courseId, userId, recipientName, issueDate,
    fileBuffer, originalFileName, adminId, adminName,
  } = params;

  // Validate student enrollment
  const enrollment = await prisma.enrollment.findUnique({
    where: { userId_courseId: { userId, courseId } },
  });
  if (!enrollment) {
    throw new Error('Student is not enrolled in this internship.');
  }

  // Check for existing certificate
  const existing = await prisma.certificate.findUnique({
    where: { courseId_userId: { courseId, userId } },
  });

  const certId = existing?.id ?? `cert_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const certNo = params.certificateNo ?? (existing?.certificateNo ?? await generateCertNo());

  // Save file
  const { filePath, fileSize } = saveCertFile(certId, fileBuffer, originalFileName);

  if (existing) {
    // Delete old file before replacing
    deleteCertFile(existing.fileUrl);
    const updated = await prisma.certificate.update({
      where: { id: existing.id },
      data: {
        recipientName,
        issueDate: new Date(issueDate),
        certificateNo: certNo,
        fileUrl: filePath,
        fileSize,
        status: 'DRAFT',
        issuedBy: adminId,
        issuedByName: adminName,
        reissueCount: { increment: 1 },
        // Reset publish/notify timestamps on reissue so student is re-notified on new publish
        publishedAt: null,
        notifiedAt: null,
        revokedAt: null,
        revokedReason: null,
        updatedAt: new Date(),
      },
      include: { course: { select: { title: true } }, user: { select: { name: true, email: true } } },
    });
    return updated;
  }

  // Create new
  const created = await prisma.certificate.create({
    data: {
      id: certId,
      certificateNo: certNo,
      courseId,
      userId,
      recipientName,
      issueDate: new Date(issueDate),
      fileUrl: filePath,
      fileSize,
      status: 'DRAFT',
      issuedBy: adminId,
      issuedByName: adminName,
    },
    include: { course: { select: { title: true } }, user: { select: { name: true, email: true } } },
  });
  return created;
}

/**
 * Publish a DRAFT certificate, making it visible to the student.
 * Sends a notification email once.
 */
export async function publishCertificate(certId: string, adminId: string, adminName: string) {
  const cert = await prisma.certificate.findUnique({
    where: { id: certId },
    include: { course: { select: { title: true } }, user: { select: { name: true, email: true } } },
  });
  if (!cert) throw new Error('Certificate not found.');
  if (cert.status === 'REVOKED') throw new Error('Cannot publish a revoked certificate. Reissue first.');

  const published = await prisma.certificate.update({
    where: { id: certId },
    data: {
      status: 'PUBLISHED',
      publishedAt: cert.publishedAt ?? new Date(), // keep original publish date if re-publishing
      issuedBy: adminId,
      issuedByName: adminName,
    },
    include: { course: { select: { title: true } }, user: { select: { name: true, email: true } } },
  });

  // Send in-app + email notification once (idempotent via dedupeKey + notifiedAt)
  if (!cert.notifiedAt) {
    if (published.user?.email) {
      await sendCertificateEmail({
        to: published.user.email,
        studentName: published.recipientName,
        internshipTitle: published.course.title,
        certificateNo: published.certificateNo,
      });
    }
    await notifyUser({
      userId: published.userId,
      type: 'CERTIFICATE_PUBLICATION',
      title: `Certificate Published — ${published.course.title}`,
      message: `Your certificate (${published.certificateNo}) is now published and ready to preview or download.`,
      link: '/student/certificates',
      dedupeKey: `certificate:${published.id}:published:${published.reissueCount}`,
      sendEmail: false, // Dedicated certificate email already dispatched above
    });
    await prisma.certificate.update({
      where: { id: certId },
      data: { notifiedAt: new Date() },
    });
  }

  return published;
}

/**
 * Revoke a certificate (removes student access, keeps DB record for audit).
 */
export async function revokeCertificate(certId: string, reason: string, adminId: string) {
  const cert = await prisma.certificate.findUnique({ where: { id: certId } });
  if (!cert) throw new Error('Certificate not found.');

  return prisma.certificate.update({
    where: { id: certId },
    data: {
      status: 'REVOKED',
      revokedAt: new Date(),
      revokedReason: reason,
      issuedBy: adminId,
    },
  });
}

// ─── Admin queries ────────────────────────────────────────────────────────────

export interface AdminCertQuery {
  courseId?: string;
  search?: string;    // searches recipientName or certificateNo
  status?: string;
  page?: number;
  limit?: number;
}

export async function adminListCertificates(query: AdminCertQuery) {
  const page = Math.max(1, query.page ?? 1);
  const limit = Math.min(50, Math.max(1, query.limit ?? 20));
  const skip = (page - 1) * limit;

  const where: any = {};
  if (query.courseId) where.courseId = query.courseId;
  if (query.status) where.status = query.status;
  if (query.search) {
    where.OR = [
      { recipientName: { contains: query.search, mode: 'insensitive' } },
      { certificateNo: { contains: query.search, mode: 'insensitive' } },
      { user: { email: { contains: query.search, mode: 'insensitive' } } },
    ];
  }

  const [data, total] = await Promise.all([
    prisma.certificate.findMany({
      where,
      skip,
      take: limit,
      orderBy: { createdAt: 'desc' },
      include: {
        course: { select: { id: true, title: true } },
        user: { select: { id: true, name: true, email: true, avatar: true } },
      },
    }),
    prisma.certificate.count({ where }),
  ]);

  // Strip internal file paths — replace with secure access URLs
  const safe = data.map(c => ({
    ...c,
    fileUrl: undefined,          // never send raw path to client
    downloadUrl: `/api/certificates/${c.id}/download`,
    previewUrl: `/api/certificates/${c.id}/preview`,
  }));

  return { data: safe, total, page, limit };
}

export async function adminGetCertificate(certId: string) {
  const cert = await prisma.certificate.findUnique({
    where: { id: certId },
    include: {
      course: { select: { id: true, title: true } },
      user: { select: { id: true, name: true, email: true, avatar: true } },
    },
  });
  if (!cert) throw new Error('Certificate not found.');
  return {
    ...cert,
    fileUrl: undefined,
    downloadUrl: `/api/certificates/${cert.id}/download`,
    previewUrl: `/api/certificates/${cert.id}/preview`,
  };
}

/** List students enrolled in a course who don't yet have a certificate (for the search-student panel). */
export async function listEligibleStudents(courseId: string, search?: string) {
  const existing = await prisma.certificate.findMany({
    where: { courseId },
    select: { userId: true },
  });
  const issuedUserIds = existing.map(c => c.userId);

  const where: any = {
    courseId,
    status: 'ACTIVE',
    ...(issuedUserIds.length ? { userId: { notIn: issuedUserIds } } : {}),
  };

  if (search) {
    where.user = {
      OR: [
        { name: { contains: search, mode: 'insensitive' } },
        { email: { contains: search, mode: 'insensitive' } },
      ],
    };
  }

  const enrollments = await prisma.enrollment.findMany({
    where,
    include: { user: { select: { id: true, name: true, email: true, avatar: true } } },
    take: 20,
  });

  return enrollments.map(e => e.user);
}

// ─── Secure file serving ──────────────────────────────────────────────────────

/**
 * Returns the absolute filesystem path of the certificate PDF if the requesting
 * user is authorized (admin, or the student who owns it).
 * Throws if not found or not authorized.
 */
export async function resolveCertFile(certId: string, requestingUserId: string, role: string): Promise<string> {
  const cert = await prisma.certificate.findUnique({ where: { id: certId } });
  if (!cert) throw new Error('Certificate not found.');

  if (role !== 'ADMIN') {
    // Students can only access their own PUBLISHED certificates
    if (cert.userId !== requestingUserId) throw new Error('Forbidden.');
    if (cert.status !== 'PUBLISHED') throw new Error('Certificate is not yet available.');
  }

  const absPath = path.resolve(process.cwd(), 'uploads', cert.fileUrl);
  if (!fs.existsSync(absPath)) throw new Error('Certificate file not found on server.');
  return absPath;
}

// ─── Student queries ──────────────────────────────────────────────────────────

/** Returns all PUBLISHED certificates belonging to the given student. */
export async function studentListCertificates(userId: string) {
  const certs = await prisma.certificate.findMany({
    where: { userId, status: 'PUBLISHED' },
    orderBy: { publishedAt: 'desc' },
    include: { course: { select: { id: true, title: true, thumbnail: true } } },
  });

  return certs.map(c => ({
    ...c,
    fileUrl: undefined,
    downloadUrl: `/api/certificates/${c.id}/download`,
    previewUrl: `/api/certificates/${c.id}/preview`,
  }));
}

/** Returns a single certificate for a student — only if PUBLISHED and owned. */
export async function studentGetCertificate(certId: string, userId: string) {
  const cert = await prisma.certificate.findUnique({
    where: { id: certId },
    include: { course: { select: { id: true, title: true } } },
  });
  if (!cert || cert.userId !== userId) throw new Error('Certificate not found.');
  if (cert.status !== 'PUBLISHED') throw new Error('Certificate is not yet available.');

  return {
    ...cert,
    fileUrl: undefined,
    downloadUrl: `/api/certificates/${cert.id}/download`,
    previewUrl: `/api/certificates/${cert.id}/preview`,
  };
}
