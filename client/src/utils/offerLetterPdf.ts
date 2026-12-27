import { jsPDF } from 'jspdf';
import { OfferLetterRecord } from '../services/offerLetterService';

function formatDate(iso?: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

async function loadImageAsDataUrl(src?: string | null): Promise<{ dataUrl: string; format: 'PNG' | 'JPEG' } | null> {
  if (!src) return null;
  if (src.startsWith('data:image/')) {
    const isPng = src.startsWith('data:image/png');
    return { dataUrl: src, format: isPng ? 'PNG' : 'JPEG' };
  }
  try {
    const resolved = src.startsWith('/') ? `${window.location.origin}${src}` : src;
    const res = await fetch(resolved);
    if (!res.ok) return null;
    const blob = await res.blob();
    const isPng = blob.type.includes('png');
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(String(reader.result));
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
    return { dataUrl, format: isPng ? 'PNG' : 'JPEG' };
  } catch {
    return null;
  }
}

export async function downloadOfferLetterPdf(letter: OfferLetterRecord): Promise<void> {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = 210;
  const pageHeight = 297;
  const marginX = 16;
  const contentWidth = pageWidth - marginX * 2;
  let y = 16;

  const ensurePage = (needed = 16) => {
    if (y + needed > pageHeight - 18) {
      doc.addPage();
      y = 18;
      // Top thin accent bar on continuation pages
      doc.setFillColor(15, 23, 42);
      doc.rect(0, 0, pageWidth, 3, 'F');
    }
  };

  // Top accent bar & outer subtle border
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, pageWidth, 4, 'F');
  doc.setFillColor(37, 99, 235);
  doc.rect(0, 4, pageWidth, 1.2, 'F');

  // Header: Logo + Org Info
  const logoImg = await loadImageAsDataUrl(letter.logoUrl || '/quicky-logo.jpg');
  if (logoImg) {
    try {
      doc.addImage(logoImg.dataUrl, logoImg.format, marginX, y, 32, 11);
    } catch {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(18);
      doc.setTextColor(15, 23, 42);
      doc.text(letter.organizationName, marginX, y + 8);
    }
  } else {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(18);
    doc.setTextColor(15, 23, 42);
    doc.text(letter.organizationName, marginX, y + 8);
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(37, 99, 235);
  doc.text('INTERNSHIP OFFER LETTER', pageWidth - marginX, y + 4, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.2);
  doc.setTextColor(71, 85, 105);
  doc.text(`Offer ID: ${letter.offerLetterId}`, pageWidth - marginX, y + 9, { align: 'right' });
  doc.text(`Issued: ${formatDate(letter.issueDate)}`, pageWidth - marginX, y + 13.5, { align: 'right' });

  y += 16;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text(letter.organizationName, marginX, y);
  if (letter.organizationTagline) {
    y += 4.2;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.2);
    doc.setTextColor(100, 116, 139);
    doc.text(letter.organizationTagline, marginX, y);
  }

  y += 4;
  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.35);
  doc.line(marginX, y, pageWidth - marginX, y);
  y += 8;

  // Title banner
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13.5);
  doc.setTextColor(15, 23, 42);
  doc.text('Offer of Internship Training', marginX, y);
  y += 6.5;

  // Recipient block
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(30, 41, 59);
  doc.text('Dear ', marginX, y);
  doc.setFont('helvetica', 'bold');
  doc.text(`${letter.studentName},`, marginX + doc.getTextWidth('Dear '), y);
  y += 4.5;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text(`Registered Email: ${letter.studentEmail}`, marginX, y);
  y += 6.5;

  // Opening paragraph
  doc.setFontSize(9.2);
  doc.setTextColor(30, 41, 59);
  const intro = `We are pleased to formally confirm your selection and offer you a training internship seat in the "${letter.programTitle}" program under the ${letter.domain} domain at ${letter.organizationName}.`;
  const introLines = doc.splitTextToSize(intro, contentWidth);
  doc.text(introLines, marginX, y);
  y += introLines.length * 4.6 + 4;

  // Metadata Box
  const details: Array<[string, string]> = [
    ['Program Title', letter.programTitle],
    ['Domain / Department', letter.domain],
    ['Duration', `${letter.durationWeeks} Weeks`],
    ['Internship Mode', letter.internshipMode],
    ['Enrollment Status', letter.enrollmentStatus],
    ['Payment Status', letter.paymentStatus === 'CONFIRMED' ? 'Verified / Confirmed' : 'Free Enrollment'],
  ];
  if (letter.batchName) details.push(['Batch / Cohort', letter.batchName]);
  if (letter.startDate) details.push(['Start Date', formatDate(letter.startDate)]);
  if (letter.endDate) details.push(['End Date', formatDate(letter.endDate)]);

  const rows = Math.ceil(details.length / 2);
  const boxHeight = rows * 11 + 6;
  ensurePage(boxHeight + 6);
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(marginX, y, contentWidth, boxHeight, 2, 2, 'FD');

  const colWidth = contentWidth / 2;
  details.forEach(([label, value], idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const x = marginX + 4 + col * colWidth;
    const ry = y + 6 + row * 11;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7);
    doc.setTextColor(100, 116, 139);
    doc.text(label.toUpperCase(), x, ry);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.8);
    doc.setTextColor(15, 23, 42);
    doc.text(doc.splitTextToSize(value, colWidth - 8)[0] || value, x, ry + 4.3);
  });
  y += boxHeight + 7;

  const drawSectionHeading = (title: string) => {
    ensurePage(14);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(15, 23, 42);
    doc.text(title.toUpperCase(), marginX, y);
    y += 1.6;
    doc.setDrawColor(37, 99, 235);
    doc.setLineWidth(0.5);
    doc.line(marginX, y, marginX + 18, y);
    y += 4.5;
  };

  const drawParagraph = (text: string) => {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.8);
    doc.setTextColor(51, 65, 85);
    const lines = doc.splitTextToSize(text, contentWidth);
    for (const line of lines) {
      ensurePage(6);
      doc.text(line, marginX, y);
      y += 4.3;
    }
    y += 3;
  };

  const drawBulletList = (raw: string) => {
    const items = raw
      .split(/\r?\n/)
      .map((s) => s.replace(/^[-•*]\s*/, '').trim())
      .filter(Boolean);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.6);
    doc.setTextColor(51, 65, 85);
    for (const item of items) {
      const lines = doc.splitTextToSize(item, contentWidth - 5);
      ensurePage(lines.length * 4.2 + 2);
      doc.setFillColor(37, 99, 235);
      doc.circle(marginX + 1.5, y - 1.2, 0.7, 'F');
      doc.text(lines, marginX + 4.5, y);
      y += lines.length * 4.2 + 1.2;
    }
    y += 2.5;
  };

  drawSectionHeading('Program Overview');
  drawParagraph(letter.programOverview);

  if (letter.learningObjectives) {
    drawSectionHeading('Learning Objectives');
    drawBulletList(letter.learningObjectives);
  }

  drawSectionHeading('Responsibilities & Expectations');
  drawBulletList(letter.responsibilities);

  drawSectionHeading('Classroom Access & Mentorship');
  drawParagraph(letter.classroomMentorshipText);

  drawSectionHeading('Terms & Conditions');
  drawBulletList(letter.termsAndConditions);

  // Authorized Signatory Section
  ensurePage(36);
  y += 4;
  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.3);
  doc.line(marginX, y, pageWidth - marginX, y);
  y += 8;

  if (letter.signatorySignatureUrl) {
    const sigImg = await loadImageAsDataUrl(letter.signatorySignatureUrl);
    if (sigImg) {
      try {
        doc.addImage(sigImg.dataUrl, sigImg.format, marginX, y, 36, 12);
        y += 14;
      } catch {
        y += 6;
      }
    }
  } else {
    y += 10;
  }

  doc.setDrawColor(100, 116, 139);
  doc.setLineWidth(0.3);
  doc.line(marginX, y, marginX + 58, y);
  y += 4.5;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(15, 23, 42);
  doc.text(letter.signatoryName || 'Authorized Signatory', marginX, y);
  y += 4.2;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.2);
  doc.setTextColor(71, 85, 105);
  doc.text(
    [letter.signatoryTitle || 'Program Office', letter.organizationName].filter(Boolean).join(' · '),
    marginX,
    y
  );

  // Right-side verification note
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  doc.text('OFFICIALLY RECORDED BY', pageWidth - marginX, y - 4.2, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(15, 23, 42);
  doc.text(`${letter.organizationName} (${letter.offerLetterId})`, pageWidth - marginX, y, {
    align: 'right',
  });

  // Footer with real configured contact details only
  const footerParts = [
    letter.organizationName,
    letter.contactEmail,
    letter.contactPhone,
    letter.websiteUrl,
    letter.address,
  ].filter(Boolean);
  if (footerParts.length > 0) {
    const footerY = pageHeight - 10;
    doc.setDrawColor(226, 232, 240);
    doc.line(marginX, footerY - 3.5, pageWidth - marginX, footerY - 3.5);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    doc.setTextColor(100, 116, 139);
    const footerLine = doc.splitTextToSize(footerParts.join('  |  '), contentWidth);
    doc.text(footerLine, pageWidth / 2, footerY, { align: 'center' });
  }

  const safeName = letter.offerLetterId.replace(/[^A-Za-z0-9_-]/g, '_');
  doc.save(`${safeName}.pdf`);
}
