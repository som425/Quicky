import { z } from 'zod';

const safeAssetUrlSchema = z
  .string()
  .trim()
  .max(2_500_000)
  .refine(
    (val) =>
      val === '' ||
      val.startsWith('/') ||
      val.startsWith('https://') ||
      val.startsWith('http://') ||
      /^data:image\/(png|jpeg|jpg|webp);base64,/i.test(val),
    'Asset URL must be an https URL, relative path, or PNG/JPEG/WEBP image data URI.'
  )
  .nullable()
  .optional();

export const updateOfferLetterTemplateSchema = z.object({
  organizationName: z.string().trim().min(2).max(120).optional(),
  organizationTagline: z.string().trim().max(200).nullable().optional(),
  logoUrl: safeAssetUrlSchema,
  contactEmail: z.string().trim().email().or(z.literal('')).nullable().optional(),
  contactPhone: z.string().trim().max(40).nullable().optional(),
  websiteUrl: z.string().trim().max(200).nullable().optional(),
  address: z.string().trim().max(300).nullable().optional(),
  internshipMode: z.string().trim().min(2).max(60).optional(),
  programOverview: z.string().trim().min(10).max(2000).optional(),
  responsibilities: z.string().trim().min(10).max(3000).optional(),
  classroomMentorshipText: z.string().trim().min(10).max(2000).optional(),
  termsAndConditions: z.string().trim().min(10).max(4000).optional(),
  signatoryName: z.string().trim().max(120).nullable().optional(),
  signatoryTitle: z.string().trim().max(120).nullable().optional(),
  signatorySignatureUrl: safeAssetUrlSchema,
});
