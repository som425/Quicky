import { useEffect, useState } from 'react';
import { Download, Printer, X, FileText, Sparkles } from 'lucide-react';
import '../../styles/offerLetter.css';
import { Button } from '../ui';
import { OfferLetterRecord } from '../../services/offerLetterService';
import { OfferLetterDocument } from './OfferLetterDocument';
import { downloadOfferLetterPdf } from '../../utils/offerLetterPdf';

interface OfferLetterModalProps {
  isOpen: boolean;
  letter: OfferLetterRecord | null;
  isFirstTime?: boolean;
  onClose: () => void;
}

export function OfferLetterModal({
  isOpen,
  letter,
  isFirstTime = false,
  onClose,
}: OfferLetterModalProps) {
  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', handleKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [isOpen, onClose]);

  if (!isOpen || !letter) return null;

  const handleDownload = async () => {
    setDownloading(true);
    setDownloadError(null);
    try {
      await downloadOfferLetterPdf(letter);
    } catch {
      setDownloadError('Unable to generate PDF automatically. Please use Print → Save as PDF.');
    } finally {
      setDownloading(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div
      className="offer-letter-backdrop fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex flex-col items-center overflow-y-auto p-3 sm:p-6"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Internship Offer Letter"
    >
      <div
        className="offer-letter-modal-panel w-full max-w-4xl my-auto flex flex-col gap-3"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Action Bar */}
        <div className="offer-letter-no-print flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-xl bg-slate-900 border border-slate-700/80 px-4 py-3 text-white shadow-xl">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-blue-600/20 border border-blue-500/30 flex items-center justify-center text-blue-400 shrink-0">
              {isFirstTime ? <Sparkles className="w-4 h-4" /> : <FileText className="w-4 h-4" />}
            </div>
            <div className="min-w-0">
              <p className="text-sm font-bold truncate">
                {isFirstTime
                  ? 'Welcome! Your Internship Offer Letter is Ready'
                  : 'Internship Offer Letter'}
              </p>
              <p className="text-[11px] text-slate-400 font-mono truncate">
                {letter.offerLetterId} · {letter.programTitle}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Button
              variant="primary"
              size="sm"
              onClick={handleDownload}
              disabled={downloading}
              className="gap-1.5"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{downloading ? 'Generating PDF...' : 'Download PDF'}</span>
            </Button>

            <Button
              variant="outline"
              size="sm"
              onClick={handlePrint}
              className="gap-1.5 bg-slate-800 border-slate-600 text-white hover:bg-slate-700"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print</span>
            </Button>

            <Button
              variant="ghost"
              size="sm"
              onClick={onClose}
              className="gap-1 text-slate-300 hover:bg-slate-800 hover:text-white"
            >
              <X className="w-4 h-4" />
              <span>Close</span>
            </Button>
          </div>
        </div>

        {downloadError && (
          <div className="offer-letter-no-print rounded-lg bg-rose-50 border border-rose-200 px-3 py-2 text-xs text-rose-700">
            {downloadError}
          </div>
        )}

        {/* Printable A4 Sheet */}
        <div className="offer-letter-print-root">
          <OfferLetterDocument letter={letter} />
        </div>
      </div>
    </div>
  );
}
