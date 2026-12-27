import { useState } from 'react';
import { Copy, Check, Share2, MessageCircle, ExternalLink, Ticket } from 'lucide-react';
import { Card, CardContent, Button, Badge } from '../ui';

interface ReferralCodeCardProps {
  code: string;
}

export function ReferralCodeCard({ code }: ReferralCodeCardProps) {
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const exploreUrl = `${window.location.origin}/courses`;

  const shareMessage = `Hey! Explore internships and courses on Quicky.\n\nDiscover opportunities here: ${exploreUrl}\n\nUse my referral code ${code} when purchasing your first course.\n\nLet's grow together!`;

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleCopyExploreLink = async () => {
    try {
      await navigator.clipboard.writeText(exploreUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleWhatsAppShare = () => {
    const waUrl = `https://wa.me/?text=${encodeURIComponent(shareMessage)}`;
    window.open(waUrl, '_blank', 'noopener,noreferrer');
  };

  const handleNativeShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'Explore Internships on Quicky',
          text: shareMessage,
          url: exploreUrl,
        });
        return;
      } catch {
        // user cancelled or fallback
      }
    }
    await handleCopyExploreLink();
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
            <Badge variant="success" size="sm">Active</Badge>
          </div>

          <div className="flex items-center justify-between gap-3 p-4 rounded-xl bg-slate-50 dark:bg-[#101116] border border-dashed border-slate-300 dark:border-[#30313B]">
            <span className="font-mono text-2xl font-bold tracking-widest text-slate-900 dark:text-white">
              {code}
            </span>
            <Button
              variant="primary"
              size="sm"
              onClick={handleCopyCode}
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
            Remind your friends to enter <strong className="text-slate-800 dark:text-slate-200 font-mono">{code}</strong> in the checkout referral box when purchasing their first course.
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
              {exploreUrl}
            </span>
            <a
              href={exploreUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-blue-600 dark:text-blue-400 hover:underline inline-flex items-center gap-1 shrink-0 font-medium"
            >
              <span>Open</span>
              <ExternalLink className="w-3 h-3" />
            </a>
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

            <Button
              variant="primary"
              size="sm"
              onClick={handleWhatsAppShare}
              className="gap-1.5 bg-emerald-600 hover:bg-emerald-700 border-emerald-600 text-white"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              <span>Share on WhatsApp</span>
            </Button>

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

          <div className="p-3 rounded-lg bg-slate-50/80 dark:bg-[#101116]/80 border border-slate-200/80 dark:border-[#30313B] text-[11px] text-slate-600 dark:text-slate-400 whitespace-pre-line">
            {shareMessage}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
