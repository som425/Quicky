import crypto from 'crypto';
import { PaymentStatus } from '@prisma/client';
import prisma from '../../config/database';

export class OfferLetterService {
  private cleanNullable(value?: string | null): string | null {
    if (!value) return null;
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : null;
  }

  private async generateOfferLetterId(): Promise<string> {
    const year = new Date().getFullYear();
    for (let attempt = 0; attempt < 20; attempt++) {
      const suffix = crypto.randomBytes(3).toString('hex').toUpperCase();
      const candidate = `QKY-OL-${year}-${suffix}`;
      const existing = await prisma.offerLetter.findUnique({
        where: { offerLetterId: candidate },
        select: { id: true },
      });
      if (!existing) return candidate;
    }
    return `QKY-OL-${year}-${Date.now().toString().slice(-6)}`;
  }

  async getOrCreateTemplate() {
    const existing = await prisma.offerLetterTemplate.findUnique({
      where: { id: 'default' },
    });
    if (existing) return existing;

    // Seed optional contact fields strictly from existing PlatformSettings (no invented details)
    const settings = await prisma.platformSettings
      .findUnique({ where: { id: 'default' } })
      .catch(() => null);

    return prisma.offerLetterTemplate.upsert({
      where: { id: 'default' },
      update: {},
      create: {
        id: 'default',
        organizationName: 'Quicky',
        organizationTagline: 'Engineering Internships & Learning Workspace',
        logoUrl: '/quicky-logo.jpg',
        contactEmail: settings?.supportEmail || settings?.admissionsEmail || null,
        contactPhone: settings?.supportPhone || null,
        websiteUrl: settings?.websiteUrl && !settings.websiteUrl.includes('localhost')
          ? settings.websiteUrl
          : null,
        address: settings?.address || null,
        internshipMode: 'Online / Remote',
      },
    });
  }

  /**
   * Generates & stores an immutable OfferLetter snapshot for one eligible enrollment.
   * Never creates duplicates and never issues before payment/enrollment confirmation.
   */
  async issueForEnrollment(enrollmentId: string) {
    const alreadyIssued = await prisma.offerLetter.findUnique({
      where: { enrollmentId },
    });
    if (alreadyIssued) return alreadyIssued;

    const enrollment = await prisma.enrollment.findUnique({
      where: { id: enrollmentId },
      include: {
        user: {
          select: { id: true, name: true, email: true },
        },
        course: {
          select: {
            id: true,
            title: true,
            category: true,
            durationWeeks: true,
            startDate: true,
            endDate: true,
            price: true,
            isFree: true,
            outcomes: true,
          },
        },
        batch: {
          select: { id: true, name: true, code: true, startDate: true, endDate: true },
        },
        payments: {
          where: { status: PaymentStatus.COMPLETED },
          orderBy: { createdAt: 'desc' },
          take: 1,
          select: { id: true, status: true },
        },
      },
    });

    if (!enrollment) {
      const err: any = new Error('Enrollment not found.');
      err.statusCode = 404;
      throw err;
    }

    if (enrollment.status !== 'ACTIVE' && enrollment.status !== 'COMPLETED') {
      const err: any = new Error('Offer letter is only available for active or completed enrollments.');
      err.statusCode = 403;
      throw err;
    }

    const isPaidCourse = !enrollment.course.isFree && Number(enrollment.course.price) > 0;
    const completedPayment = enrollment.payments[0] || null;

    // Also check completed payments matching (userId, courseId) in case enrollmentId wasn't linked
    const fallbackPayment =
      !completedPayment && isPaidCourse
        ? await prisma.payment.findFirst({
            where: {
              userId: enrollment.userId,
              courseId: enrollment.courseId,
              status: PaymentStatus.COMPLETED,
            },
            orderBy: { createdAt: 'desc' },
            select: { id: true, status: true },
          })
        : null;

    const qualifyingPayment = completedPayment || fallbackPayment;

    if (isPaidCourse && !qualifyingPayment) {
      const err: any = new Error(
        'Offer letter cannot be issued before payment confirmation for this internship.'
      );
      err.statusCode = 403;
      throw err;
    }

    const template = await this.getOrCreateTemplate();
    const offerLetterId = await this.generateOfferLetterId();

    // Dynamic real dates only — omit cleanly if not configured on batch or course
    const startDate = enrollment.batch?.startDate || enrollment.course.startDate || null;
    const endDate = enrollment.batch?.endDate || enrollment.course.endDate || null;
    const batchName = enrollment.batch
      ? `${enrollment.batch.name} (${enrollment.batch.code})`
      : null;

    try {
      return await prisma.offerLetter.create({
        data: {
          offerLetterId,
          enrollmentId: enrollment.id,
          userId: enrollment.userId,
          courseId: enrollment.courseId,
          batchId: enrollment.batchId,
          paymentId: qualifyingPayment?.id || null,
          issueDate: new Date(),
          studentName: enrollment.user.name?.trim() || enrollment.user.email,
          studentEmail: enrollment.user.email,
          programTitle: enrollment.course.title,
          domain: enrollment.course.category,
          durationWeeks: enrollment.course.durationWeeks,
          startDate,
          endDate,
          batchName,
          internshipMode: template.internshipMode,
          enrollmentStatus: enrollment.status,
          paymentStatus: qualifyingPayment ? 'CONFIRMED' : 'FREE_ENROLLMENT',
          organizationName: template.organizationName,
          organizationTagline: template.organizationTagline,
          logoUrl: template.logoUrl,
          contactEmail: template.contactEmail,
          contactPhone: template.contactPhone,
          websiteUrl: template.websiteUrl,
          address: template.address,
          programOverview: template.programOverview,
          learningObjectives: this.cleanNullable(enrollment.course.outcomes),
          responsibilities: template.responsibilities,
          classroomMentorshipText: template.classroomMentorshipText,
          termsAndConditions: template.termsAndConditions,
          signatoryName: template.signatoryName,
          signatoryTitle: template.signatoryTitle,
          signatorySignatureUrl: template.signatorySignatureUrl,
        },
      });
    } catch (err: any) {
      // Idempotent race-condition safety on unique enrollmentId
      if (err?.code === 'P2002') {
        const existing = await prisma.offerLetter.findUnique({ where: { enrollmentId } });
        if (existing) return existing;
      }
      throw err;
    }
  }

  /**
   * Fetches (or auto-issues on first classroom entry) the student's offer letter
   * for a given courseId, and reports whether the first-time modal should auto-open.
   */
  async getOrIssueForStudentCourse(userId: string, courseId: string) {
    const enrollment = await prisma.enrollment.findUnique({
      where: { userId_courseId: { userId, courseId } },
      select: { id: true, status: true },
    });

    if (!enrollment) {
      const err: any = new Error('No active enrollment found for this internship.');
      err.statusCode = 404;
      throw err;
    }

    let letter = await this.issueForEnrollment(enrollment.id);
    const shouldAutoOpen = !letter.popupDismissedAt;

    if (!letter.firstViewedAt) {
      letter = await prisma.offerLetter.update({
        where: { id: letter.id },
        data: { firstViewedAt: new Date() },
      });
    }

    return { offerLetter: letter, shouldAutoOpen };
  }

  async markPopupSeen(id: string, userId: string) {
    const letter = await prisma.offerLetter.findUnique({ where: { id } });
    if (!letter) {
      const err: any = new Error('Offer letter not found.');
      err.statusCode = 404;
      throw err;
    }
    if (letter.userId !== userId) {
      const err: any = new Error('Access denied: You can only update your own offer letter.');
      err.statusCode = 403;
      throw err;
    }
    if (letter.popupDismissedAt) return letter;

    return prisma.offerLetter.update({
      where: { id: letter.id },
      data: {
        firstViewedAt: letter.firstViewedAt || new Date(),
        popupDismissedAt: new Date(),
      },
    });
  }

  async getStudentOfferLetters(userId: string) {
    return prisma.offerLetter.findMany({
      where: { userId },
      orderBy: { issueDate: 'desc' },
    });
  }

  async getById(id: string, requesterId: string, isAdmin: boolean) {
    const letter = await prisma.offerLetter.findUnique({ where: { id } });
    if (!letter) {
      const err: any = new Error('Offer letter not found.');
      err.statusCode = 404;
      throw err;
    }
    if (!isAdmin && letter.userId !== requesterId) {
      const err: any = new Error('Access denied: You cannot view another student’s offer letter.');
      err.statusCode = 403;
      throw err;
    }
    return letter;
  }

  // ─── ADMIN ──────────────────────────────────────────────────────────────────

  async updateTemplate(
    adminUserId: string,
    payload: Record<string, string | null | undefined>
  ) {
    await this.getOrCreateTemplate();
    const updateData: Record<string, any> = { updatedBy: adminUserId };

    for (const [key, val] of Object.entries(payload)) {
      if (val === undefined) continue;
      if (
        [
          'organizationTagline',
          'logoUrl',
          'contactEmail',
          'contactPhone',
          'websiteUrl',
          'address',
          'signatoryName',
          'signatoryTitle',
          'signatorySignatureUrl',
        ].includes(key)
      ) {
        updateData[key] = this.cleanNullable(val);
      } else {
        updateData[key] = val;
      }
    }

    return prisma.offerLetterTemplate.update({
      where: { id: 'default' },
      data: updateData,
    });
  }

  async listAdminOfferLetters(params?: { search?: string; courseId?: string }) {
    const search = params?.search?.trim();
    const where: any = {};

    if (params?.courseId && params.courseId !== 'ALL') {
      where.courseId = params.courseId;
    }
    if (search) {
      where.OR = [
        { offerLetterId: { contains: search, mode: 'insensitive' } },
        { studentName: { contains: search, mode: 'insensitive' } },
        { studentEmail: { contains: search, mode: 'insensitive' } },
        { programTitle: { contains: search, mode: 'insensitive' } },
      ];
    }

    return prisma.offerLetter.findMany({
      where,
      orderBy: { issueDate: 'desc' },
      take: 200,
    });
  }
}

export const offerLetterService = new OfferLetterService();
