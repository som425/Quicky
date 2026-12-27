import { useState, MouseEvent } from 'react';
import { Copy, Check, Share2, MessageCircle, ExternalLink, Ticket } from 'lucide-react';
import { Card, CardContent, Button, Badge } from '../ui';

interface ReferralCodeCardProps {
  code: string;
  isActive?: boolean;
}

async function copyTextWithFallback(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fallback below for restricted / non-HTTPS contexts
    }
  }
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.top = '-9999px';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export function ReferralCodeCard({ code, isActive = true }: ReferralCodeCardProps) {
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [shareFeedback, setShareFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const cleanCode = (code || '').trim();
  const exploreUrl =
    typeof window !== 'undefined' && window.location?.origin
      ? `${window.location.origin}/courses`
      : '';

  const shareMessage = cleanCode && exploreUrl
    ? `Hey! Explore internships and courses on Quicky.\n\nDiscover opportunities here:\n${exploreUrl}\n\nUse my referral code ${cleanCode} when purchasing your first course and get 10% OFF!\n\nLet's grow together!`
    : '';

  const whatsAppUrl = shareMessage
    ? `https://wa.me/?text=${encodeURIComponent(shareMessage)}`
    : '';

  const showFeedback = (type: 'success' | 'error', message: string) => {
    setShareFeedback({ type, message });
    setTimeout(() => {
      setShareFeedback((curr) => (curr?.message === message ? null : curr));
    }, 3500);
  };

  const handleCopyCode = async () => {
    if (!cleanCode) {
      showFeedback('error', 'Referral code is unavailable. Please refresh the page.');
      return;
    }
    const ok = await copyTextWithFallback(cleanCode);
    if (ok) {
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
    } else {
      showFeedback('error', 'Could not copy code. Please select and copy it manually.');
    }
  };

  const handleCopyExploreLink = async () => {
    if (!exploreUrl) {
      showFeedback('error', 'Explore Internships URL is unavailable.');
      return;
    }
    const ok = await copyTextWithFallback(exploreUrl);
    if (ok) {
      setCopiedLink(true);
      showFeedback('success', 'Explore Internships link copied!');
      setTimeout(() => setCopiedLink(false), 2000);
    } else {
      showFeedback('error', 'Could not copy link. Please copy it manually.');
    }
  };

  const handleWhatsAppClick = (e: MouseEvent<HTMLAnchorElement>) => {
    if (!cleanCode || !exploreUrl || !whatsAppUrl) {
      e.preventDefault();
      showFeedback('error', 'Unable to open WhatsApp share: referral code is missing. Please refresh.');
    }
  };

  const handleNativeShare = async () => {
    if (!cleanCode || !exploreUrl || !shareMessage) {
      showFeedback('error', 'Unable to share: referral code is unavailable. Please refresh.');
      return;
    }

    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: 'Explore Internships on Quicky',
          text: shareMessage,
        });
        return;
      } catch (err: any) {
        if (err?.name === 'AbortError') {
          return;
        }
        // Non-cancel failure falls through to clipboard copy fallback
      }
    }

    const ok = await copyTextWithFallback(shareMessage);
    if (ok) {
      showFeedback('success', 'Referral sharing message copied! Paste it anywhere to share.');
    } else {
      showFeedback('error', 'Sharing is unavailable on this browser. Please copy the message below.');
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      {/* Personal Referral Code Card */}
      <Card className="lg:col-span-5 border-slate-200 dark:border-[#30313B]">
        <CardContent className="p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-blue-50 dark:bg-blue-500/15 text-blue-600 dark:text-blue-400 flex items-center justify-center">
                <Ticket className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Your Personal Referral Code
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Permanent &amp; unique to your account
                </p>
              </div>
            </div>
            <Badge variant={isActive ? 'success' : 'warning'} size="sm">
              {isActive ? 'Active' : 'Inactive'}
            </Badge>
          </div>

          <div className="flex items-center justify-between gap-3 p-4 rounded-xl bg-slate-50 dark:bg-[#101116] border border-dashed border-slate-300 dark:border-[#30313B]">
            <span className="font-mono text-2xl font-bold tracking-widest text-slate-900 dark:text-white">
              {cleanCode || 'UNAVAILABLE'}
            </span>
            <Button
              variant="primary"
              size="sm"
              onClick={handleCopyCode}
              disabled={!cleanCode}
              className="gap-1.5 shrink-0"
            >
              {copiedCode ? (
                <>
                  <Check className="w-3.5 h-3.5" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copy Code</span>
                </>
              )}
            </Button>
          </div>

          <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
            Remind your friends to enter{' '}
            <strong className="text-slate-800 dark:text-slate-200 font-mono">
              {cleanCode || 'your code'}
            </strong>{' '}
            in the checkout referral box when purchasing their first course to get 10% OFF.
          </p>
        </CardContent>
      </Card>

      {/* Explore Internships Sharing Section */}
      <Card className="lg:col-span-7 border-slate-200 dark:border-[#30313B]">
        <CardContent className="p-6 space-y-4">
          <div className="space-y-1">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Your Friends. Your Network. Your Rewards.
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Share Quicky&apos;s Explore Internships page along with your referral code.
            </p>
          </div>

          <div className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg bg-slate-50 dark:bg-[#101116] border border-slate-200 dark:border-[#30313B] text-xs">
            <span className="font-mono text-slate-700 dark:text-slate-300 truncate">
              {exploreUrl || 'Unavailable'}
            </span>
            {exploreUrl && (
              <a
                href={exploreUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-blue-600 dark:text-blue-400 hover:underline inline-flex items-center gap-1 shrink-0 font-medium"
              >
                <span>Open</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Button
              variant="outline"
              size="sm"
              onClick={handleCopyExploreLink}
              className="gap-1.5"
            >
              {copiedLink ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedLink ? 'Explore Link Copied' : 'Copy Explore Link'}</span>
            </Button>

            <a
              href={whatsAppUrl || '#'}
              target="_blank"
              rel="noopener noreferrer"
              onClick={handleWhatsAppClick}
              aria-disabled={!whatsAppUrl}
              className={`inline-flex items-center justify-center font-medium rounded-lg transition-all duration-150 focus:outline-none focus:ring-2 focus:ring-offset-1 focus:ring-emerald-500/40 active:scale-[0.99] whitespace-nowrap text-xs px-3 py-1.5 gap-1.5 bg-emerald-600 hover:bg-emerald-700 border border-emerald-600 text-white shadow-xs ${
                !whatsAppUrl ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'
              }`}
            >
              <MessageCircle className="w-3.5 h-3.5" />
              <span>Share on WhatsApp</span>
            </a>

            <Button
              variant="outline"
              size="sm"
              onClick={handleNativeShare}
              className="gap-1.5"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>Share Link</span>
            </Button>
          </div>

          {shareFeedback && (
            <p
              role="status"
              className={`text-xs font-medium ${
                shareFeedback.type === 'success'
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-rose-600 dark:text-rose-400'
              }`}
            >
              {shareFeedback.message}
            </p>
          )}

          <div className="p-3 rounded-lg bg-slate-50/80 dark:bg-[#101116]/80 border border-slate-200/80 dark:border-[#30313B] text-[11px] text-slate-600 dark:text-slate-400 whitespace-pre-line">
            {shareMessage || 'Referral sharing message will appear once your referral code is active.'}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
