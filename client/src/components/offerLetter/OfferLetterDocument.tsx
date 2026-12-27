import { OfferLetterRecord } from '../../services/offerLetterService';

interface OfferLetterDocumentProps {
  letter: OfferLetterRecord;
}

function formatDate(iso?: string | null): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

function toLines(raw?: string | null): string[] {
  if (!raw) return [];
  return raw
    .split(/\r?\n/)
    .map((line) => line.replace(/^[-•*]\s*/, '').trim())
    .filter(Boolean);
}

export function OfferLetterDocument({ letter }: OfferLetterDocumentProps) {
  const startLabel = formatDate(letter.startDate);
  const endLabel = formatDate(letter.endDate);
  const issueLabel = formatDate(letter.issueDate) || '';
  const objectiveLines = toLines(letter.learningObjectives);
  const responsibilityLines = toLines(letter.responsibilities);
  const termsLines = toLines(letter.termsAndConditions);

  const metaItems: Array<{ label: string; value: string }> = [
    { label: 'Internship / Program', value: letter.programTitle },
    { label: 'Department / Domain', value: letter.domain },
    { label: 'Duration', value: `${letter.durationWeeks} Weeks` },
    { label: 'Internship Mode', value: letter.internshipMode },
    { label: 'Enrollment Status', value: letter.enrollmentStatus },
    {
      label: 'Payment Status',
      value: letter.paymentStatus === 'CONFIRMED' ? 'Verified & Confirmed' : 'Free Enrollment',
    },
  ];
  if (letter.batchName) metaItems.push({ label: 'Assigned Cohort / Batch', value: letter.batchName });
  if (startLabel) metaItems.push({ label: 'Start Date', value: startLabel });
  if (endLabel) metaItems.push({ label: 'End Date', value: endLabel });

  const footerDetails = [
    letter.contactEmail,
    letter.contactPhone,
    letter.websiteUrl,
    letter.address,
  ].filter(Boolean);

  return (
    <article className="offer-letter-a4-sheet rounded-lg border border-slate-200 overflow-hidden bg-white text-slate-900">
      {/* Official Top Ribbon */}
      <div className="h-2 bg-slate-900" />
      <div className="h-1 bg-blue-600" />

      <div className="p-6 sm:p-10 md:p-12 space-y-7 text-[13px] leading-relaxed">
        {/* Letterhead */}
        <header className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 pb-6 border-b border-slate-200">
          <div className="space-y-2">
            {letter.logoUrl ? (
              <img
                src={letter.logoUrl}
                alt={letter.organizationName}
                className="h-10 sm:h-12 w-auto object-contain"
              />
            ) : (
              <span className="text-2xl font-extrabold tracking-tight text-slate-900">
                {letter.organizationName}
              </span>
            )}
            <div>
              <p className="text-sm font-bold text-slate-900">{letter.organizationName}</p>
              {letter.organizationTagline && (
                <p className="text-[11px] text-slate-500">{letter.organizationTagline}</p>
              )}
            </div>
          </div>

          <div className="sm:text-right space-y-1">
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-blue-600">
              Internship Offer Letter
            </p>
            <p className="text-xs font-mono font-semibold text-slate-800">
              ID: {letter.offerLetterId}
            </p>
            <p className="text-xs text-slate-500">Issue Date: {issueLabel}</p>
          </div>
        </header>

        {/* Recipient & Salutation */}
        <section className="space-y-3">
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
            Offer of Internship Training
          </h1>
          <div className="text-xs text-slate-600 space-y-0.5">
            <p>
              To: <strong className="text-slate-900">{letter.studentName}</strong>
            </p>
            <p>Registered Email: {letter.studentEmail}</p>
          </div>
          <p className="text-slate-700">
            Dear <strong className="text-slate-900">{letter.studentName}</strong>,
          </p>
          <p className="text-slate-700">
            We are pleased to formally confirm your enrollment and extend this offer of internship training in the{' '}
            <strong className="text-slate-900">{letter.programTitle}</strong> program ({letter.domain}) at{' '}
            <strong className="text-slate-900">{letter.organizationName}</strong>.
          </p>
        </section>

        {/* Structured Details Grid */}
        <section className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3.5 p-5 rounded-xl bg-slate-50 border border-slate-200">
          {metaItems.map((item) => (
            <div key={item.label} className="space-y-0.5">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                {item.label}
              </p>
              <p className="text-[13px] font-semibold text-slate-900">{item.value}</p>
            </div>
          ))}
        </section>

        {/* Program Overview */}
        <section className="space-y-2">
          <h2 className="text-xs font-bold uppercase tracking-widest text-slate-900 border-b-2 border-blue-600 inline-block pb-0.5">
            Program Overview
          </h2>
          <p className="text-slate-700">{letter.programOverview}</p>
        </section>

        {/* Learning Objectives (only rendered if defined on the course) */}
        {objectiveLines.length > 0 && (
          <section className="space-y-2">
            <h2 className="text-xs font-bold uppercase tracking-widest text-slate-900 border-b-2 border-blue-600 inline-block pb-0.5">
              Learning Objectives
            </h2>
            <ul className="space-y-1.5 list-disc pl-5 text-slate-700">
              {objectiveLines.map((line, i) => (
                <li key={i}>{line}</li>
              ))}
            </ul>
          </section>
        )}

        {/* Responsibilities & Learning Expectations */}
        <section className="space-y-2">
          <h2 className="text-xs font-bold uppercase tracking-widest text-slate-900 border-b-2 border-blue-600 inline-block pb-0.5">
            Responsibilities &amp; Learning Expectations
          </h2>
          <ul className="space-y-1.5 list-disc pl-5 text-slate-700">
            {responsibilityLines.map((line, i) => (
              <li key={i}>{line}</li>
            ))}
          </ul>
        </section>

        {/* Classroom Access & Mentorship */}
        <section className="space-y-2">
          <h2 className="text-xs font-bold uppercase tracking-widest text-slate-900 border-b-2 border-blue-600 inline-block pb-0.5">
            Classroom Access &amp; Mentorship
          </h2>
          <p className="text-slate-700">{letter.classroomMentorshipText}</p>
        </section>

        {/* Terms & Conditions */}
        <section className="space-y-2">
          <h2 className="text-xs font-bold uppercase tracking-widest text-slate-900 border-b-2 border-blue-600 inline-block pb-0.5">
            Terms &amp; Conditions
          </h2>
          <ul className="space-y-1.5 list-disc pl-5 text-[12px] text-slate-600">
            {termsLines.map((line, i) => (
              <li key={i}>{line}</li>
            ))}
          </ul>
        </section>

        {/* Authorized Signatory */}
        <footer className="pt-8 border-t border-slate-200 flex flex-col sm:flex-row sm:items-end sm:justify-between gap-6">
          <div className="space-y-2">
            {letter.signatorySignatureUrl ? (
              <img
                src={letter.signatorySignatureUrl}
                alt="Authorized signature"
                className="h-12 w-auto object-contain"
              />
            ) : (
              <div className="h-10" />
            )}
            <div className="w-52 border-t border-slate-400 pt-1.5">
              <p className="text-sm font-bold text-slate-900">
                {letter.signatoryName || 'Authorized Signatory'}
              </p>
              <p className="text-[11px] text-slate-500">
                {[letter.signatoryTitle || 'Program Office', letter.organizationName]
                  .filter(Boolean)
                  .join(' · ')}
              </p>
            </div>
          </div>

          <div className="sm:text-right text-[11px] text-slate-500 space-y-0.5">
            <p className="font-bold uppercase tracking-wider text-slate-400">
              Official Digital Record
            </p>
            <p className="font-mono font-semibold text-slate-700">{letter.offerLetterId}</p>
            <p>Issued on {issueLabel}</p>
          </div>
        </footer>

        {/* Organization Contact Footer (only displays configured non-empty fields) */}
        {footerDetails.length > 0 && (
          <div className="pt-4 border-t border-slate-100 text-center text-[11px] text-slate-500">
            {footerDetails.join('  ·  ')}
          </div>
        )}
      </div>
    </article>
  );
}
