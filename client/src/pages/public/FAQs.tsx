import { FAQAccordion, DEFAULT_FAQS } from '../../components/FAQAccordion';
import { HelpCircle, Mail } from 'lucide-react';
import { Button, Card, CardContent } from '../../components/ui';
import { Link } from 'react-router-dom';

export default function FAQs() {
  return (
    <div className="space-y-10 py-4 max-w-4xl mx-auto">
      {/* Header */}
      <div className="text-center space-y-3">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 text-blue-700 text-xs font-semibold">
          <HelpCircle className="w-3.5 h-3.5" />
          <span>Knowledge Base</span>
        </div>
        <h1 className="text-3xl font-bold tracking-tight text-slate-900">
          Frequently Asked Questions
        </h1>
        <p className="text-sm text-slate-500 max-w-xl mx-auto">
          Everything you need to know about Quicky internship admissions, curriculum structure, live sessions, and industry certification.
        </p>
      </div>

      {/* FAQs List */}
      <FAQAccordion faqs={DEFAULT_FAQS} />

      {/* Still have questions banner */}
      <Card className="bg-slate-900 text-white border-0 mt-8">
        <CardContent className="p-8 text-center sm:text-left sm:flex sm:items-center sm:justify-between gap-6">
          <div className="space-y-1.5 mb-4 sm:mb-0">
            <h3 className="text-base font-semibold text-white">Still have questions?</h3>
            <p className="text-xs text-slate-400 max-w-md">
              Can't find the answer you're looking for? Reach out directly to our student support and academic admissions team.
            </p>
          </div>
          <div className="flex items-center justify-center gap-2 shrink-0">
            <Link to="/contact">
              <Button variant="primary" size="sm" className="bg-blue-600 hover:bg-blue-500">
                <Mail className="w-3.5 h-3.5 mr-1" /> Contact Admissions
              </Button>
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
