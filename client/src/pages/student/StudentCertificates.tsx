/**
 * StudentCertificates — Student-facing certificate portal.
 *
 * Shows all PUBLISHED certificates belonging to the logged-in student.
 * Students can preview and download their own certificates only.
 * No other student's certificates are accessible.
 *
 * Note: Certificates are issued manually by administrators.
 * This page does not claim or imply any automatic certification.
 */

import { useEffect, useState } from 'react';
import {
  Award,
  Download,
  Eye,
  Calendar,
  Hash,
  BookOpen,
  RefreshCw,
  Clock,
} from 'lucide-react';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Badge,
  Button,
  LoadingSpinner,
  EmptyState,
  Modal,
} from '../../components/ui';
import {
  certificateStudentService,
  CertificateRecord,
  fetchCertBlobUrl,
  downloadCertPdf,
} from '../../services/certificate.service';

// ─── Helpers ──────────────────────────────────────────────────────────────────

function fmtDate(d?: string | null) {
  if (!d) return '—';
  return new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'long', year: 'numeric' });
}

// ─── Certificate card ─────────────────────────────────────────────────────────

function CertCard({ cert, onPreview }: { cert: CertificateRecord; onPreview: (c: CertificateRecord) => void }) {
  return (
    <Card className="relative overflow-hidden group hover:border-amber-800/60 transition-colors">
      {/* Decorative top bar */}
      <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-amber-600 to-amber-400 opacity-70" />

      <CardContent className="p-6 pt-5">
        {/* Header row */}
        <div className="flex items-start justify-between mb-4">
          <div className="w-10 h-10 rounded-full bg-amber-900/40 flex items-center justify-center">
            <Award className="w-5 h-5 text-amber-400" />
          </div>
          <Badge variant="success">Issued</Badge>
        </div>

        {/* Title */}
        <h3 className="text-base font-semibold text-slate-100 mb-1 leading-snug">
          {cert.course?.title ?? 'Internship Certificate'}
        </h3>
        <p className="text-sm text-slate-400 mb-4">{cert.recipientName}</p>

        {/* Meta */}
        <div className="space-y-2 text-xs text-slate-500 mb-5">
          <div className="flex items-center gap-2">
            <Hash className="w-3.5 h-3.5" />
            <span className="font-mono text-blue-400">{cert.certificateNo}</span>
          </div>
          <div className="flex items-center gap-2">
            <Calendar className="w-3.5 h-3.5" />
            <span>Issued {fmtDate(cert.issueDate)}</span>
          </div>
          {cert.publishedAt && (
            <div className="flex items-center gap-2">
              <Clock className="w-3.5 h-3.5" />
              <span>Available since {fmtDate(cert.publishedAt)}</span>
            </div>
          )}
        </div>

        {/* Actions */}
        <div className="flex gap-2">
          <Button variant="ghost" size="sm" onClick={() => onPreview(cert)} className="flex-1">
            <Eye className="w-4 h-4 mr-1.5" />
            Preview
          </Button>
          <Button
            variant="primary"
            size="sm"
            onClick={() => downloadCertPdf(cert.downloadUrl, `Quicky-Certificate-${cert.certificateNo}.pdf`)}
            className="flex-1"
          >
            <Download className="w-4 h-4 mr-1.5" />
            Download
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

// ─── Main page ────────────────────────────────────────────────────────────────

export default function StudentCertificates() {
  const [certs, setCerts] = useState<CertificateRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [previewCert, setPreviewCert] = useState<CertificateRecord | null>(null);
  const [previewBlobUrl, setPreviewBlobUrl] = useState<string | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);

  const load = () => {
    setLoading(true);
    setError(null);
    certificateStudentService.list()
      .then(setCerts)
      .catch(err => setError(err.response?.data?.message ?? 'Failed to load certificates.'))
      .finally(() => setLoading(false));
  };

  useEffect(load, []);

  useEffect(() => {
    if (!previewCert) {
      setPreviewBlobUrl(null);
      return;
    }
    let active = true;
    let urlToRevoke: string | null = null;
    setPreviewLoading(true);
    fetchCertBlobUrl(previewCert.previewUrl)
      .then((url) => {
        if (!active) { URL.revokeObjectURL(url); return; }
        urlToRevoke = url;
        setPreviewBlobUrl(url);
      })
      .catch(() => { if (active) setPreviewBlobUrl(null); })
      .finally(() => { if (active) setPreviewLoading(false); });
    return () => {
      active = false;
      if (urlToRevoke) URL.revokeObjectURL(urlToRevoke);
    };
  }, [previewCert]);

  return (
    <div className="space-y-6 py-2">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-4 border-b border-[var(--glass-border)]">
        <div>
          <h1 className="text-2xl font-bold text-[var(--glass-text-primary)] flex items-center gap-2">
            <Award className="w-6 h-6 text-amber-400" />
            My Certificates
          </h1>
          <p className="text-sm text-[var(--glass-text-secondary)] mt-1">
            Certificates issued by your programme administrator for completed internships.
          </p>
        </div>
        <button
          onClick={load}
          className="flex items-center gap-2 text-xs text-[var(--glass-text-secondary)] hover:text-[var(--glass-text-primary)] transition-colors"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Refresh
        </button>
      </div>

      {/* Disclaimer */}
      <div className="bg-amber-950/20 border border-amber-900/40 rounded-xl px-5 py-4 flex gap-3">
        <Award className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
        <div className="text-sm text-amber-200/80">
          <p className="font-medium text-amber-300 mb-1">About Your Certificate</p>
          <p>
            Certificates shown here are issued manually by your internship administrator upon programme completion.
            They are <strong>not automatically generated</strong> and represent your administrator's assessment of your performance.
          </p>
        </div>
      </div>

      {/* Content */}
      {loading ? (
        <div className="flex justify-center py-24"><LoadingSpinner size="lg" /></div>
      ) : error ? (
        <Card>
          <CardContent className="p-8 text-center text-red-400 text-sm">{error}</CardContent>
        </Card>
      ) : certs.length === 0 ? (
        <EmptyState
          icon={<Award className="w-10 h-10 text-amber-400/50" />}
          title="No certificates yet"
          description="Certificates will appear here once your administrator issues them after programme completion."
        />
      ) : (
        <>
          {/* Stats strip */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
            <Card>
              <CardContent className="p-4 flex items-center gap-3">
                <Award className="w-5 h-5 text-amber-400" />
                <div>
                  <p className="text-2xl font-bold text-slate-100">{certs.length}</p>
                  <p className="text-xs text-slate-400">Certificate{certs.length !== 1 ? 's' : ''}</p>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4 flex items-center gap-3">
                <BookOpen className="w-5 h-5 text-blue-400" />
                <div>
                  <p className="text-2xl font-bold text-slate-100">{new Set(certs.map(c => c.courseId)).size}</p>
                  <p className="text-xs text-slate-400">Internship{new Set(certs.map(c => c.courseId)).size !== 1 ? 's' : ''}</p>
                </div>
              </CardContent>
            </Card>
            <Card className="hidden sm:block">
              <CardContent className="p-4 flex items-center gap-3">
                <Calendar className="w-5 h-5 text-green-400" />
                <div>
                  <p className="text-sm font-semibold text-slate-100">{fmtDate(certs[0]?.publishedAt)}</p>
                  <p className="text-xs text-slate-400">Latest certificate</p>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Certificate grid */}
          <div>
            <CardHeader className="px-0 pb-3">
              <CardTitle className="text-sm font-semibold text-slate-300">Issued Certificates</CardTitle>
            </CardHeader>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {certs.map(cert => (
                <CertCard key={cert.id} cert={cert} onPreview={setPreviewCert} />
              ))}
            </div>
          </div>
        </>
      )}

      {/* Preview modal */}
      {previewCert && (
        <Modal isOpen onClose={() => setPreviewCert(null)} title={`Preview — ${previewCert.certificateNo}`} size="xl">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="text-sm text-slate-400">
                {previewCert.course?.title} · {fmtDate(previewCert.issueDate)}
              </div>
              <button
                onClick={() => downloadCertPdf(previewCert.downloadUrl, `Quicky-Certificate-${previewCert.certificateNo}.pdf`)}
                className="flex items-center gap-1 text-xs text-blue-400 hover:text-blue-300 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Download PDF
              </button>
            </div>

            <div className="border border-slate-700 rounded-xl overflow-hidden flex items-center justify-center bg-slate-900" style={{ height: 500 }}>
              {previewLoading ? (
                <LoadingSpinner size="lg" />
              ) : previewBlobUrl ? (
                <iframe
                  src={previewBlobUrl}
                  className="w-full h-full"
                  title="Certificate Preview"
                />
              ) : (
                <p className="text-sm text-slate-400">Unable to load certificate preview.</p>
              )}
            </div>

            <div className="bg-slate-800 rounded-lg px-4 py-3 text-xs text-slate-400 space-y-1">
              <div className="flex justify-between">
                <span>Certificate No.</span>
                <span className="font-mono text-blue-300">{previewCert.certificateNo}</span>
              </div>
              <div className="flex justify-between">
                <span>Issued To</span>
                <span className="text-slate-200">{previewCert.recipientName}</span>
              </div>
              <div className="flex justify-between">
                <span>Issue Date</span>
                <span className="text-slate-200">{fmtDate(previewCert.issueDate)}</span>
              </div>
            </div>

            <p className="text-xs text-slate-600">
              This certificate is accessible only to you. The download link requires authentication and cannot be shared publicly.
            </p>
          </div>
        </Modal>
      )}
    </div>
  );
}
