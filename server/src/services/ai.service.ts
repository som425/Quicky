/**
 * AI Service — Two isolated Gemini AI experiences + Knowledge Source Indexing + Support Tickets.
 *
 * 1. General Platform Assistant:
 *    - Public / student-accessible help for registration, enrollment, payments,
 *      platform navigation, basic FAQs, and support guidance.
 *    - Uses ONLY `scope = 'GENERAL'` indexed knowledge sources + platform guide.
 *    - Never queries internship-specific classroom content.
 *
 * 2. Internship-Specific Classroom Assistant:
 *    - Requires authenticated user + backend enrollment verification (or ADMIN role).
 *    - Strictly isolated by `courseId`: retrieves ONLY that internship's published
 *      syllabus, lecture notes, study materials, assignment instructions, and
 *      `scope = 'CLASSROOM', courseId = <id>` indexed knowledge chunks.
 *
 * Security & Honesty:
 *  - GEMINI_API_KEY stays strictly on the backend (env.gemini.apiKey).
 *  - Documents are ONLY marked `INDEXED` if text extraction and chunking succeed.
 *  - If Gemini is unconfigured, unreachable, or errors out, returns a safe
 *    fallback response with `suggestSupportTicket: true`.
 */

import prisma from '../config/database';
import { env } from '../config/env';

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

// ─── Gemini Configuration & REST Call ────────────────────────────────────────

export function isGeminiConfigured(): boolean {
  const key = env.gemini.apiKey?.trim();
  return Boolean(key && key !== 'your_gemini_api_key' && key.length > 10);
}

async function callGemini(params: {
  systemPrompt: string;
  history: ChatTurn[];
  userMessage: string;
  modelName?: string;
  temperature?: number;
}): Promise<{ ok: true; text: string; model: string } | { ok: false; reason: string; model: string }> {
  const model = params.modelName || 'gemini-1.5-flash';
  if (!isGeminiConfigured()) {
    return { ok: false, reason: 'GEMINI_API_KEY is not configured on the server.', model };
  }

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:generateContent?key=${encodeURIComponent(env.gemini.apiKey)}`;

  // Format conversation history for Gemini
  const contents = [
    ...params.history.slice(-8).map((turn) => ({
      role: turn.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: turn.text }],
    })),
    {
      role: 'user',
      parts: [{ text: params.userMessage }],
    },
  ];

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 25000);

  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        systemInstruction: {
          parts: [{ text: params.systemPrompt }],
        },
        contents,
        generationConfig: {
          temperature: params.temperature ?? 0.35,
          maxOutputTokens: 1024,
        },
      }),
    });

    if (!response.ok) {
      const errText = await response.text().catch(() => '');
      return {
        ok: false,
        reason: `Gemini API returned HTTP ${response.status}${errText ? `: ${errText.slice(0, 180)}` : ''}`,
        model,
      };
    }

    const data: any = await response.json();
    const candidate = data?.candidates?.[0];
    const text = candidate?.content?.parts?.map((p: any) => p.text || '').join('').trim();

    if (!text) {
      const finishReason = candidate?.finishReason || 'EMPTY_RESPONSE';
      return { ok: false, reason: `Gemini returned no text (${finishReason}).`, model };
    }

    return { ok: true, text, model };
  } catch (err: any) {
    return {
      ok: false,
      reason: err?.name === 'AbortError' ? 'Gemini API request timed out.' : err?.message || 'Gemini request failed.',
      model,
    };
  } finally {
    clearTimeout(timeout);
  }
}

// ─── Document Extraction & Chunking ──────────────────────────────────────────

/**
 * Best-effort text extraction from an uploaded PDF buffer without external native deps.
 * Extracts parenthesized PDF text strings `( ... ) Tj` / `TJ` and readable UTF-8 segments.
 * Returns empty string if the PDF is scanned/image-only or encrypted.
 */
function extractTextFromPdfBuffer(buffer: Buffer): string {
  const magic = buffer.slice(0, 4).toString('ascii');
  if (magic !== '%PDF') {
    throw new Error('File does not have a valid %PDF header.');
  }

  const raw = buffer.toString('latin1');
  const extractedParts: string[] = [];

  // Match PDF text operators: (text) Tj or [(text)...] TJ
  const tjMatches = raw.match(/\(([^()\\]*(?:\\.[^()\\]*)*)\)\s*Tj/g) || [];
  for (const m of tjMatches) {
    const inner = m.replace(/^\(/, '').replace(/\)\s*Tj$/, '');
    const cleaned = inner
      .replace(/\\n/g, '\n')
      .replace(/\\r/g, ' ')
      .replace(/\\t/g, ' ')
      .replace(/\\\(/g, '(')
      .replace(/\\\)/g, ')')
      .replace(/\\\\/g, '\\');
    if (/[a-zA-Z0-9]{2,}/.test(cleaned)) {
      extractedParts.push(cleaned);
    }
  }

  const tjArrayMatches = raw.match(/\[([^\]]+)\]\s*TJ/g) || [];
  for (const block of tjArrayMatches) {
    const innerStrings = block.match(/\(([^()\\]*(?:\\.[^()\\]*)*)\)/g) || [];
    const line = innerStrings
      .map((s) => s.slice(1, -1).replace(/\\\(/g, '(').replace(/\\\)/g, ')'))
      .join('');
    if (/[a-zA-Z0-9]{2,}/.test(line)) {
      extractedParts.push(line);
    }
  }

  return extractedParts.join(' ').replace(/\s+/g, ' ').trim();
}

function chunkText(text: string, maxChars = 800, overlap = 120): string[] {
  const normalized = text.replace(/\r\n/g, '\n').trim();
  if (!normalized) return [];

  const chunks: string[] = [];
  let start = 0;
  while (start < normalized.length) {
    let end = Math.min(normalized.length, start + maxChars);
    if (end < normalized.length) {
      const lastBreak = Math.max(normalized.lastIndexOf('\n', end), normalized.lastIndexOf('. ', end));
      if (lastBreak > start + 250) {
        end = lastBreak + 1;
      }
    }
    const piece = normalized.slice(start, end).trim();
    if (piece.length > 0) chunks.push(piece);
    if (end >= normalized.length) break;
    start = Math.max(start + 1, end - overlap);
  }
  return chunks;
}

/**
 * Processes a KnowledgeSource into searchable KnowledgeChunks.
 * Guarantees that `processingStatus` is ONLY set to `INDEXED` if text extraction
 * and chunk creation actually succeeded. Otherwise sets `FAILED` with `processingError`.
 */
export async function processKnowledgeSource(sourceId: string, fileBase64?: string) {
  const source = await prisma.knowledgeSource.findUnique({ where: { id: sourceId } });
  if (!source) throw new Error('Knowledge source not found.');

  await prisma.knowledgeSource.update({
    where: { id: sourceId },
    data: { processingStatus: 'PROCESSING', processingError: null },
  });

  try {
    let extractedText = source.content?.trim() || '';

    if (source.sourceType === 'DOCUMENT' && fileBase64) {
      const buf = Buffer.from(fileBase64, 'base64');
      const lowerName = (source.fileName || '').toLowerCase();
      if (lowerName.endsWith('.pdf') || buf.slice(0, 4).toString('ascii') === '%PDF') {
        extractedText = extractTextFromPdfBuffer(buf);
        if (!extractedText || extractedText.length < 20) {
          throw new Error(
            'Could not extract readable text from this PDF (it may be scanned/image-only or compressed). Please paste the text content directly or upload a .txt/.md file.'
          );
        }
      } else if (
        lowerName.endsWith('.txt') ||
        lowerName.endsWith('.md') ||
        lowerName.endsWith('.csv') ||
        lowerName.endsWith('.json')
      ) {
        extractedText = buf.toString('utf8').trim();
      } else {
        throw new Error('Unsupported document format. Please upload .pdf, .txt, .md, or .csv.');
      }
    } else if (source.sourceType === 'URL' && source.sourceUrl && !extractedText) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 10000);
      try {
        const resp = await fetch(source.sourceUrl, { signal: controller.signal });
        if (!resp.ok) throw new Error(`URL returned HTTP ${resp.status}`);
        const html = await resp.text();
        extractedText = html
          .replace(/<script[\s\S]*?<\/script>/gi, ' ')
          .replace(/<style[\s\S]*?<\/style>/gi, ' ')
          .replace(/<[^>]+>/g, ' ')
          .replace(/\s+/g, ' ')
          .trim()
          .slice(0, 30000);
      } finally {
        clearTimeout(timer);
      }
    }

    if (!extractedText || extractedText.length < 10) {
      throw new Error('Source has insufficient text content to index (minimum 10 characters required).');
    }

    const chunks = chunkText(extractedText);
    if (chunks.length === 0) {
      throw new Error('Chunking produced 0 searchable segments.');
    }

    await prisma.$transaction([
      prisma.knowledgeChunk.deleteMany({ where: { sourceId } }),
      prisma.knowledgeChunk.createMany({
        data: chunks.map((content, idx) => ({
          sourceId,
          scope: source.scope,
          courseId: source.scope === 'CLASSROOM' ? source.courseId : null,
          chunkIndex: idx,
          content,
          tokenEstimate: Math.ceil(content.length / 4),
        })),
      }),
      prisma.knowledgeSource.update({
        where: { id: sourceId },
        data: {
          content: extractedText,
          processingStatus: 'INDEXED',
          processingError: null,
          chunkCount: chunks.length,
          processedAt: new Date(),
        },
      }),
    ]);

    return prisma.knowledgeSource.findUnique({
      where: { id: sourceId },
      include: { course: { select: { id: true, title: true } } },
    });
  } catch (err: any) {
    const updated = await prisma.knowledgeSource.update({
      where: { id: sourceId },
      data: {
        processingStatus: 'FAILED',
        processingError: err?.message || 'Document processing failed.',
        chunkCount: 0,
      },
      include: { course: { select: { id: true, title: true } } },
    });
    return updated;
  }
}

/** Simple lexical relevance scorer for selecting top indexed chunks for a query. */
function selectRelevantChunks<T extends { content: string }>(
  chunks: T[],
  query: string,
  limit = 6
): T[] {
  const tokens = query
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length >= 3);

  if (tokens.length === 0) return chunks.slice(0, limit);

  const scored = chunks.map((chunk) => {
    const lower = chunk.content.toLowerCase();
    let score = 0;
    for (const tok of tokens) {
      if (lower.includes(tok)) score += 1;
    }
    return { chunk, score };
  });

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, limit).map((s) => s.chunk);
}

// ─── 1. General Platform Assistant ───────────────────────────────────────────

const PLATFORM_GUIDE_CONTEXT = `
Quicky LMS Platform Guide:
- Registration: Users can register with Email + OTP verification or Google OAuth at /register and /login.
- Enrollment: Browse internships at /courses, select an internship and batch, review the fee, optionally apply a valid coupon code, and complete checkout (or confirm free enrollment for free/100%-scholarship internships).
- Payments & Receipts: Paid enrollments use Razorpay checkout with server-side signature verification. Students can view payment history and download/print receipts at /student/payments.
- Platform Navigation:
  - /student: Student Dashboard (enrolled internships, upcoming live classes, pending assignments)
  - /student/internships: Enrolled internships and classroom launch links
  - /student/progress: Internship & overall progress breakdown
  - /student/calendar: Live session schedule (IST)
  - /student/certificates: Manually issued completion certificates (preview & download)
  - /student/payments: Payment history & receipts
  - /student/support: Submit a support ticket for human assistance
  - /classroom/:courseId: Individual internship classroom (Lectures, Announcements, Assignments, Live Classes, Study Materials, Projects, AI Assistant)
- Support: If a student has account, payment, enrollment, or technical issues, they can submit a Support Ticket directly.
`;

function buildGeneralFallbackReply(query: string): string {
  const q = query.toLowerCase();
  if (q.includes('register') || q.includes('sign up') || q.includes('login') || q.includes('otp')) {
    return 'To register on Quicky LMS, visit the Register page (/register), enter your details, and verify your email with the OTP sent to you (or use Google Sign-In). If you still have trouble signing in, please create a Support Ticket below.';
  }
  if (q.includes('pay') || q.includes('razorpay') || q.includes('coupon') || q.includes('refund') || q.includes('receipt')) {
    return 'Payments are processed securely via Razorpay on the internship details page. After verified payment, your enrollment activates automatically and receipts are available in Student Portal → Payments (/student/payments). For payment or refund issues, please raise a Support Ticket.';
  }
  if (q.includes('enroll') || q.includes('join') || q.includes('internship')) {
    return 'To enroll, open Explore Programs (/courses), select an internship, choose your batch, and click Enroll. Free internships activate immediately; paid ones activate after Razorpay verification.';
  }
  if (q.includes('certificate')) {
    return 'Certificates are manually uploaded and published by your internship administrator after completion. Once published, you can preview and download them at Student Portal → Certificates (/student/certificates).';
  }
  return 'I am currently operating in safe fallback mode (live AI service is unavailable or your query needs human assistance). You can browse Explore Programs (/courses), check Payments (/student/payments), or submit a Support Ticket below so our team can help you directly.';
}

export async function askGeneralAssistant(params: {
  message: string;
  history?: ChatTurn[];
}): Promise<AssistantResponse> {
  const { message, history = [] } = params;

  // Strictly retrieve ONLY GENERAL & INDEXED sources
  const indexedChunks = await prisma.knowledgeChunk.findMany({
    where: {
      scope: 'GENERAL',
      courseId: null,
      source: { processingStatus: 'INDEXED', isActive: true },
    },
    include: { source: { select: { title: true, sourceType: true } } },
    take: 60,
  });

  const relevant = selectRelevantChunks(indexedChunks, message, 6);
  const sourcesUsed = Array.from(
    new Map(relevant.map((r) => [r.source.title, { title: r.source.title, type: r.source.sourceType }])).values()
  );

  const knowledgeBlock =
    relevant.length > 0
      ? relevant.map((c, i) => `[Source ${i + 1}: ${c.source.title}]\n${c.content}`).join('\n\n')
      : 'No additional custom general knowledge sources indexed yet.';

  const systemPrompt = `You are the Quicky General Platform Assistant.
Your scope is STRICTLY limited to:
- Registration & login guidance
- Internship enrollment steps
- Payment, coupon, receipt, and refund help
- Platform navigation
- Basic platform FAQs & support guidance

STRICT RULES:
1. You do NOT have access to private internship classroom syllabi, lecture notes, assignments, or student records. If asked about specific internship technical content or private classroom materials, tell the user to open their enrolled Classroom Assistant.
2. Answer concisely and accurately using only the Platform Guide and Indexed General Knowledge below.
3. If you are unsure or the user needs account-specific help (e.g. failed payment, missing enrollment), tell them to use the "Create Support Ticket" button.

--- PLATFORM GUIDE ---
${PLATFORM_GUIDE_CONTEXT}

--- INDEXED GENERAL KNOWLEDGE ---
${knowledgeBlock}`;

  const result = await callGemini({
    systemPrompt,
    history,
    userMessage: message,
  });

  if (!result.ok) {
    return {
      reply: buildGeneralFallbackReply(message),
      model: result.model,
      fallback: true,
      suggestSupportTicket: true,
      sourcesUsed,
      scope: 'GENERAL',
    };
  }

  const lowerReply = result.text.toLowerCase();
  const suggestTicket =
    lowerReply.includes('support ticket') ||
    lowerReply.includes('not sure') ||
    lowerReply.includes('cannot access');

  return {
    reply: result.text,
    model: result.model,
    fallback: false,
    suggestSupportTicket: suggestTicket,
    sourcesUsed,
    scope: 'GENERAL',
  };
}

// ─── 2. Internship-Specific Classroom Assistant ──────────────────────────────

export async function askClassroomAssistant(params: {
  courseId: string;
  userId: string;
  userRole: string;
  message: string;
  history?: ChatTurn[];
}): Promise<AssistantResponse> {
  const { courseId, userId, userRole, message, history = [] } = params;

  // 1. Mandatory backend enrollment & permission check
  if (userRole !== 'ADMIN') {
    const enrollment = await prisma.enrollment.findUnique({
      where: { userId_courseId: { userId, courseId } },
    });
    if (!enrollment || enrollment.status === 'DROPPED') {
      const err: any = new Error('Forbidden: You are not enrolled in this internship classroom.');
      err.statusCode = 403;
      throw err;
    }
  }

  // 2. Fetch ONLY this course's authorized & published content (strict courseId isolation)
  const [course, modules, resources, assignments, indexedChunks] = await Promise.all([
    prisma.course.findUnique({
      where: { id: courseId },
      include: { aiConfig: true },
    }),
    prisma.module.findMany({
      where: { courseId },
      orderBy: { order: 'asc' },
      include: {
        lessons: {
          where: { isPublished: true },
          orderBy: { order: 'asc' },
          select: { title: true, description: true, notes: true, duration: true },
        },
      },
    }),
    prisma.resource.findMany({
      where: { courseId, isPublished: true },
      select: { title: true, description: true, category: true, module: { select: { title: true } } },
    }),
    prisma.assignment.findMany({
      where: { courseId, isPublished: true },
      select: {
        title: true,
        description: true,
        dueDate: true,
        maxMarks: true,
        allowedFormats: true,
        resubmissionPolicy: true,
      },
    }),
    prisma.knowledgeChunk.findMany({
      where: {
        scope: 'CLASSROOM',
        courseId, // MANDATORY ISOLATION: never retrieve other courses' chunks
        source: { processingStatus: 'INDEXED', isActive: true },
      },
      include: { source: { select: { title: true, sourceType: true } } },
      take: 80,
    }),
  ]);

  if (!course) {
    const err: any = new Error('Internship classroom not found.');
    err.statusCode = 404;
    throw err;
  }

  if (course.aiConfig && !course.aiConfig.isActive) {
    return {
      reply: `The AI Teaching Assistant is currently disabled for ${course.title}. Please raise a Support Ticket if you need help from a mentor.`,
      model: course.aiConfig.modelName || 'gemini-1.5-flash',
      fallback: true,
      suggestSupportTicket: true,
      sourcesUsed: [],
      scope: 'CLASSROOM',
      courseId,
    };
  }

  // Build strictly scoped context blocks
  const sourcesUsed: { title: string; type: string }[] = [];

  const syllabusText = modules
    .map((m) => {
      const lessonLines = m.lessons
        .map(
          (l) =>
            `  - Lecture: ${l.title}${l.description ? ` — ${l.description}` : ''}${
              l.notes ? `\n    Notes: ${l.notes.slice(0, 600)}` : ''
            }`
        )
        .join('\n');
      return `Module ${m.order + 1}: ${m.title}${m.description ? ` (${m.description})` : ''}\n${lessonLines}`;
    })
    .join('\n\n');

  if (modules.length > 0) sourcesUsed.push({ title: `${course.title} Syllabus & Lecture Notes`, type: 'SYLLABUS' });

  const materialsText = resources
    .map(
      (r) =>
        `- [${r.category}] ${r.title}${r.module ? ` (Module: ${r.module.title})` : ''}${
          r.description ? `: ${r.description}` : ''
        }`
    )
    .join('\n');

  if (resources.length > 0) sourcesUsed.push({ title: `Study Materials (${resources.length})`, type: 'STUDY_MATERIALS' });

  const assignmentsText = assignments
    .map(
      (a) =>
        `- Assignment: ${a.title} | Max Marks: ${a.maxMarks} | Due: ${new Date(a.dueDate).toLocaleDateString(
          'en-IN'
        )} | Formats: ${a.allowedFormats} | Resubmission: ${a.resubmissionPolicy}\n  Instructions: ${a.description.slice(
          0,
          700
        )}`
    )
    .join('\n\n');

  if (assignments.length > 0) sourcesUsed.push({ title: `Assignments (${assignments.length})`, type: 'ASSIGNMENTS' });

  const relevantChunks = selectRelevantChunks(indexedChunks, message, 6);
  for (const c of relevantChunks) {
    if (!sourcesUsed.some((s) => s.title === c.source.title)) {
      sourcesUsed.push({ title: c.source.title, type: c.source.sourceType });
    }
  }

  const indexedDocsText =
    relevantChunks.length > 0
      ? relevantChunks.map((c, i) => `[Doc ${i + 1}: ${c.source.title}]\n${c.content}`).join('\n\n')
      : 'No additional indexed documents for this internship.';

  const customConfigPrompt = course.aiConfig?.systemPrompt || '';
  const customKnowledgeBase = course.aiConfig?.knowledgeBase || '';

  const systemPrompt = `You are the dedicated Classroom AI Teaching Assistant strictly for the internship "${course.title}" (Course ID: ${course.id}).
${customConfigPrompt}

MANDATORY ISOLATION & SAFETY RULES:
1. You ONLY know about "${course.title}". You MUST NOT answer using content from any other internship or domain (e.g. if this is Cybersecurity, do not answer Web Development curriculum questions, and vice versa).
2. Base your answers strictly on the authorized syllabus, lecture notes, study materials, assignment instructions, and indexed documents provided below.
3. For assignments, give conceptual explanations, debugging guidance, and rubric clarification — do NOT write complete ready-to-submit solutions.
4. If the question cannot be answered from the authorized materials below, state clearly that it is outside the current classroom materials and suggest creating a Support Ticket for mentor review.

--- INTERNSHIP OVERVIEW ---
Title: ${course.title}
Category: ${course.category}
Description: ${course.description || 'N/A'}
${customKnowledgeBase ? `Additional Course Context:\n${customKnowledgeBase}` : ''}

--- AUTHORIZED SYLLABUS & LECTURE NOTES ---
${syllabusText || 'No published modules yet.'}

--- AUTHORIZED STUDY MATERIALS ---
${materialsText || 'No published study materials yet.'}

--- AUTHORIZED ASSIGNMENT INSTRUCTIONS ---
${assignmentsText || 'No published assignments yet.'}

--- INDEXED INTERNSHIP KNOWLEDGE & FAQS ---
${indexedDocsText}`;

  const result = await callGemini({
    systemPrompt,
    history,
    userMessage: message,
    modelName: course.aiConfig?.modelName || 'gemini-1.5-flash',
    temperature: course.aiConfig?.temperature ?? 0.35,
  });

  if (!result.ok) {
    return {
      reply: `I could not reach the live Gemini AI service right now for "${course.title}". Please check your module lecture notes, study materials, or assignment instructions in the classroom tabs — or click "Create Support Ticket" below to ask your mentor directly.`,
      model: result.model,
      fallback: true,
      suggestSupportTicket: true,
      sourcesUsed,
      scope: 'CLASSROOM',
      courseId,
    };
  }

  const lowerReply = result.text.toLowerCase();
  const suggestTicket =
    lowerReply.includes('support ticket') ||
    lowerReply.includes('outside the current classroom') ||
    lowerReply.includes('ask your mentor');

  return {
    reply: result.text,
    model: result.model,
    fallback: false,
    suggestSupportTicket: suggestTicket,
    sourcesUsed,
    scope: 'CLASSROOM',
    courseId,
  };
}

// ─── 3. Knowledge Source Management (Admin) ──────────────────────────────────

export async function listKnowledgeSources(filter: { scope?: string; courseId?: string }) {
  const where: any = {};
  if (filter.scope) where.scope = filter.scope;
  if (filter.courseId) where.courseId = filter.courseId;

  return prisma.knowledgeSource.findMany({
    where,
    orderBy: { createdAt: 'desc' },
    include: { course: { select: { id: true, title: true } } },
  });
}

export async function createKnowledgeSource(params: {
  scope: 'GENERAL' | 'CLASSROOM';
  courseId?: string;
  title: string;
  sourceType: 'FAQ' | 'TEXT' | 'SYLLABUS_NOTE' | 'DOCUMENT' | 'URL';
  content?: string;
  sourceUrl?: string;
  fileName?: string;
  fileSize?: string;
  fileBase64?: string;
  createdBy: string;
}) {
  if (params.scope === 'CLASSROOM' && !params.courseId) {
    throw new Error('courseId is required when scope is CLASSROOM.');
  }

  const created = await prisma.knowledgeSource.create({
    data: {
      scope: params.scope,
      courseId: params.scope === 'CLASSROOM' ? params.courseId : null,
      title: params.title,
      sourceType: params.sourceType,
      content: params.content || '',
      sourceUrl: params.sourceUrl,
      fileName: params.fileName,
      fileSize: params.fileSize,
      processingStatus: 'PENDING',
      createdBy: params.createdBy,
    },
  });

  // Immediately run real processing + chunking
  return processKnowledgeSource(created.id, params.fileBase64);
}

// ─── 4. Support Tickets ──────────────────────────────────────────────────────

export async function createSupportTicket(params: {
  userId?: string;
  courseId?: string;
  guestName?: string;
  guestEmail?: string;
  source: 'GENERAL_ASSISTANT' | 'CLASSROOM_ASSISTANT' | 'SUPPORT_CENTER';
  subject: string;
  description: string;
  aiTranscript?: string;
}) {
  const year = new Date().getFullYear();
  const count = await prisma.supportTicket.count();
  const ticketNumber = `TKT-${year}-${String(count + 1).padStart(4, '0')}`;

  return prisma.supportTicket.create({
    data: {
      ticketNumber,
      userId: params.userId || null,
      courseId: params.courseId || null,
      guestName: params.guestName || null,
      guestEmail: params.guestEmail || null,
      source: params.source,
      category: params.source === 'CLASSROOM_ASSISTANT' ? 'CLASSROOM_CONTENT' : 'GENERAL',
      subject: params.subject,
      description: params.description,
      aiTranscript: params.aiTranscript || null,
      status: 'OPEN',
    },
    include: {
      course: { select: { id: true, title: true } },
    },
  });
}
