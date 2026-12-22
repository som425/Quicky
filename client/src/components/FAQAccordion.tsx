import { useState } from 'react';
import { ChevronDown, ChevronUp, HelpCircle } from 'lucide-react';
import { Card, CardContent } from './ui';

export interface FAQItem {
  question: string;
  answer: string;
  category?: string;
}

export const DEFAULT_FAQS: FAQItem[] = [
  {
    category: 'Admissions',
    question: 'How do I apply for an internship program?',
    answer: 'Select your preferred internship track from our Explore catalog, review the eligibility and syllabus, and click "Enroll in Cohort". You will be asked to verify your email via an instant OTP, after which your application and seat reservation will be processed.',
  },
  {
    category: 'Curriculum',
    question: 'What is the format of the live classes and project mentorship?',
    answer: 'Each track features weekly live mentor-led sessions hosted on Zoom, complemented by self-paced YouTube unlisted lecture modules, downloadable Google Drive documentation, and real-time guidance via our integrated Gemini AI assistant.',
  },
  {
    category: 'Certification',
    question: 'Do I receive an industry-recognized certificate upon completion?',
    answer: 'Yes. Students who successfully submit their milestone projects and final capstone deliverable receive an encrypted, verifiable Certificate of Internship Completion with a unique verification code.',
  },
  {
    category: 'Payments',
    question: 'What payment options are supported?',
    answer: 'We support all major payment methods including UPI (Google Pay, PhonePe, Paytm), credit/debit cards, and net banking powered by Razorpay. Zero-cost EMI options are also available on eligible cards.',
  },
  {
    category: 'Prerequisites',
    question: 'Can beginners or non-computer science students apply?',
    answer: 'Yes! While tracks like AI Engineering recommend foundational programming knowledge, we offer beginner-friendly tracks with step-by-step onboarding modules that guide you from fundamental concepts to production code.',
  },
  {
    category: 'Job Assistance',
    question: 'Is career support and resume guidance provided?',
    answer: 'Yes. In the final weeks of each cohort, learners receive 1-on-1 resume reviews, GitHub portfolio audits, LinkedIn profile optimization, and direct referrals to hiring partner networks.',
  },
];

export const FAQAccordion = ({ faqs = DEFAULT_FAQS }: { faqs?: FAQItem[] }) => {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  return (
    <div className="space-y-3">
      {faqs.map((faq, idx) => {
        const isOpen = openIndex === idx;
        return (
          <Card key={idx} className="transition-colors">
            <button
              onClick={() => setOpenIndex(isOpen ? null : idx)}
              className="w-full px-5 py-4 flex items-center justify-between text-left text-sm font-semibold text-slate-800 hover:text-blue-600 transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-2.5 pr-4">
                <HelpCircle className="w-4 h-4 text-blue-500 shrink-0" />
                <span>{faq.question}</span>
              </div>
              {isOpen ? (
                <ChevronUp className="w-4 h-4 text-slate-400 shrink-0" />
              ) : (
                <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
              )}
            </button>
            {isOpen && (
              <CardContent className="pt-0 pb-4 text-xs text-slate-600 leading-relaxed border-t border-slate-100 mt-1">
                {faq.answer}
              </CardContent>
            )}
          </Card>
        );
      })}
    </div>
  );
};
