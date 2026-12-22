import { useEffect, useState } from 'react';
import {
  Bot,
  Send,
  Sparkles,
  LifeBuoy,
  AlertTriangle,
  CheckCircle2,
  BookOpen,
} from 'lucide-react';
import { Card, CardHeader, CardTitle, Button, Input, Badge, Modal } from '../../components/ui';
import { aiService, ChatTurn } from '../../services/ai.service';
import { useAuth } from '../../contexts/AuthContext';

interface ChatMessage {
  id: string;
  sender: 'user' | 'assistant';
  text: string;
  time: string;
  fallback?: boolean;
  suggestSupportTicket?: boolean;
  sourcesUsed?: { title: string; type: string }[];
}

const QUICK_TOPICS = [
  'How do I register and verify my OTP?',
  'How do I enroll in an internship?',
  'How do Razorpay payments and coupons work?',
  'Where can I download my payment receipt?',
  'How are certificates issued?',
];

export default function StudentAIAssistant() {
  const { user, isAuthenticated } = useAuth();
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      sender: 'assistant',
      text: "Hello! I'm the Quicky General Platform Assistant. Ask me about registration, internship enrollment, Razorpay payments, platform navigation, FAQs, or support.",
      time: 'Just now',
    },
  ]);

  const [inputPrompt, setInputPrompt] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [geminiConfigured, setGeminiConfigured] = useState<boolean | null>(null);
  const [indexedSources, setIndexedSources] = useState<number>(0);

  // Support ticket modal
  const [ticketOpen, setTicketOpen] = useState(false);
  const [ticketSubject, setTicketSubject] = useState('');
  const [ticketDesc, setTicketDesc] = useState('');
  const [guestEmail, setGuestEmail] = useState('');
  const [ticketSubmitting, setTicketSubmitting] = useState(false);
  const [ticketSuccess, setTicketSuccess] = useState(false);
  const [ticketError, setTicketError] = useState<string | null>(null);

  useEffect(() => {
    aiService
      .getGeneralStatus()
      .then((s) => {
        setGeminiConfigured(s.geminiConfigured);
        setIndexedSources(s.indexedSources);
      })
      .catch(() => setGeminiConfigured(false));
  }, []);

  const sendMessage = async (textToSend: string) => {
    const trimmed = textToSend.trim();
    if (!trimmed || isTyping) return;

    const userMsg: ChatMessage = {
      id: Date.now().toString(),
      sender: 'user',
      text: trimmed,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    const history: ChatTurn[] = messages
      .filter((m) => m.id !== 'welcome')
      .map((m) => ({ role: m.sender, text: m.text }));

    setMessages((prev) => [...prev, userMsg]);
    setInputPrompt('');
    setIsTyping(true);

    try {
      const res = await aiService.chatGeneral(trimmed, history);
      setMessages((prev) => [
        ...prev,
        {
          id: (Date.now() + 1).toString(),
          sender: 'assistant',
          text: res.reply,
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          fallback: res.fallback,
          suggestSupportTicket: res.suggestSupportTicket,
          sourcesUsed: res.sourcesUsed,
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: (Date.now() + 1).toString(),
          sender: 'assistant',
          text: 'I could not reach the assistant service right now. Please try again or create a Support Ticket so our team can assist you.',
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          fallback: true,
          suggestSupportTicket: true,
        },
      ]);
    } finally {
      setIsTyping(false);
    }
  };

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    sendMessage(inputPrompt);
  };

  const handleOpenTicket = (prefillText?: string) => {
    setTicketSuccess(false);
    setTicketError(null);
    setTicketSubject('Platform Assistance Request');
    setTicketDesc(prefillText || '');
    setTicketOpen(true);
  };

  const handleSubmitTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    setTicketSubmitting(true);
    setTicketError(null);
    try {
      const transcript = messages
        .slice(-6)
        .map((m) => `${m.sender.toUpperCase()}: ${m.text}`)
        .join('\n');
      await aiService.createSupportTicket({
        source: 'GENERAL_ASSISTANT',
        subject: ticketSubject,
        description: ticketDesc,
        guestEmail: !isAuthenticated ? guestEmail : undefined,
        guestName: user?.name || undefined,
        aiTranscript: transcript,
      });
      setTicketSuccess(true);
    } catch (err: any) {
      setTicketError(err?.response?.data?.message || 'Failed to submit support ticket.');
    } finally {
      setTicketSubmitting(false);
    }
  };

  return (
    <div className="space-y-5 py-2 max-w-4xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-200">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">General Platform Assistant</h1>
            <Badge variant={geminiConfigured ? 'success' : 'warning'}>
              <Sparkles className="w-3 h-3 mr-1 inline" />
              {geminiConfigured ? 'Gemini Connected' : 'Safe Fallback Mode'}
            </Badge>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Helps with registration, enrollment, Razorpay payments, platform navigation, FAQs, and support. For internship-specific syllabus &amp; assignments, use your Classroom AI Assistant.
          </p>
        </div>

        <Button variant="outline" size="sm" onClick={() => handleOpenTicket()}>
          <LifeBuoy className="w-3.5 h-3.5 mr-1.5" />
          Create Support Ticket
        </Button>
      </div>

      {/* Quick topic chips */}
      <div className="flex flex-wrap gap-2">
        {QUICK_TOPICS.map((topic) => (
          <button
            key={topic}
            type="button"
            onClick={() => sendMessage(topic)}
            className="text-xs px-3 py-1.5 rounded-full bg-white border border-slate-200 text-slate-700 hover:border-blue-400 hover:text-blue-700 transition-colors cursor-pointer"
          >
            {topic}
          </button>
        ))}
      </div>

      <Card className="flex flex-col h-[520px]">
        <CardHeader className="py-3 bg-slate-50 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-purple-600 text-white flex items-center justify-center">
              <Bot className="w-4 h-4" />
            </div>
            <CardTitle className="text-xs">Quicky General Platform Help</CardTitle>
          </div>
          <span className="text-[11px] text-slate-500">
            Scope: Platform &amp; FAQs ({indexedSources} indexed source{indexedSources !== 1 ? 's' : ''})
          </span>
        </CardHeader>

        {/* Chat message history */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {messages.map((m) => (
            <div
              key={m.id}
              className={`flex gap-3 text-xs ${m.sender === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              {m.sender === 'assistant' && (
                <div className="w-6 h-6 rounded-full bg-purple-100 text-purple-700 flex items-center justify-center shrink-0 mt-0.5">
                  <Bot className="w-3.5 h-3.5" />
                </div>
              )}
              <div
                className={`max-w-lg p-3.5 rounded-xl space-y-2 ${
                  m.sender === 'user'
                    ? 'bg-blue-600 text-white rounded-tr-none'
                    : m.fallback
                    ? 'bg-amber-50 border border-amber-200 text-slate-800 rounded-tl-none leading-relaxed'
                    : 'bg-slate-100 text-slate-800 rounded-tl-none leading-relaxed'
                }`}
              >
                {m.fallback && (
                  <div className="flex items-center gap-1.5 text-[10px] font-semibold text-amber-700">
                    <AlertTriangle className="w-3 h-3" />
                    <span>Fallback Response</span>
                  </div>
                )}
                <p className="whitespace-pre-wrap">{m.text}</p>

                {m.sourcesUsed && m.sourcesUsed.length > 0 && (
                  <div className="pt-1 border-t border-slate-200/70 flex flex-wrap gap-1.5 items-center">
                    <BookOpen className="w-3 h-3 text-slate-400" />
                    {m.sourcesUsed.map((s) => (
                      <span
                        key={s.title}
                        className="text-[10px] px-1.5 py-0.5 rounded bg-white border border-slate-200 text-slate-600"
                      >
                        {s.title}
                      </span>
                    ))}
                  </div>
                )}

                {m.suggestSupportTicket && (
                  <div className="pt-1">
                    <button
                      type="button"
                      onClick={() => handleOpenTicket()}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-700 hover:underline cursor-pointer"
                    >
                      <LifeBuoy className="w-3 h-3" />
                      Open a Support Ticket
                    </button>
                  </div>
                )}

                <span className={`text-[10px] block ${m.sender === 'user' ? 'text-blue-200' : 'text-slate-400'}`}>
                  {m.time}
                </span>
              </div>
            </div>
          ))}

          {isTyping && (
            <div className="flex items-center gap-2 text-xs text-slate-400">
              <Bot className="w-4 h-4 text-purple-600 animate-pulse" />
              <span>Gemini is formulating an answer...</span>
            </div>
          )}
        </div>

        {/* Input prompt */}
        <div className="p-3 bg-white border-t border-slate-100">
          <form onSubmit={handleSend} className="flex gap-2">
            <Input
              placeholder="Ask about registration, enrollment, payments, or navigation..."
              value={inputPrompt}
              onChange={(e) => setInputPrompt(e.target.value)}
              className="flex-1"
            />
            <Button type="submit" variant="primary" size="md" disabled={!inputPrompt.trim() || isTyping}>
              <Send className="w-4 h-4" />
            </Button>
          </form>
        </div>
      </Card>

      {/* Support Ticket Modal */}
      <Modal isOpen={ticketOpen} onClose={() => setTicketOpen(false)} title="Create Support Ticket" size="md">
        {ticketSuccess ? (
          <div className="py-6 text-center space-y-3">
            <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto" />
            <h3 className="text-sm font-semibold text-slate-900">Support Ticket Logged</h3>
            <p className="text-xs text-slate-500">
              Our support team has received your request and recent conversation context.
            </p>
            <Button variant="primary" size="sm" onClick={() => setTicketOpen(false)}>
              Done
            </Button>
          </div>
        ) : (
          <form onSubmit={handleSubmitTicket} className="space-y-4">
            {!isAuthenticated && (
              <Input
                label="Your Email"
                type="email"
                required
                placeholder="you@example.com"
                value={guestEmail}
                onChange={(e) => setGuestEmail(e.target.value)}
              />
            )}
            <Input
              label="Subject"
              required
              placeholder="e.g. Payment verification or registration help"
              value={ticketSubject}
              onChange={(e) => setTicketSubject(e.target.value)}
            />
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Description</label>
              <textarea
                required
                rows={4}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-blue-500"
                placeholder="Describe what you need help with..."
                value={ticketDesc}
                onChange={(e) => setTicketDesc(e.target.value)}
              />
            </div>
            {ticketError && <p className="text-xs text-red-600">{ticketError}</p>}
            <div className="flex justify-end gap-2">
              <Button type="button" variant="ghost" size="sm" onClick={() => setTicketOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" size="sm" isLoading={ticketSubmitting}>
                Submit Ticket
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
