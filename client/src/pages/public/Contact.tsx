import React, { useState } from 'react';
import { Mail, Phone, MapPin, Send, CheckCircle2, Clock } from 'lucide-react';
import { Input, Button, Card, CardContent, ErrorMessage } from '../../components/ui';
import { contactService, ContactData } from '../../services/public.service';

export default function Contact() {
  const [formData, setFormData] = useState<ContactData>({
    name: '',
    email: '',
    subject: '',
    message: '',
  });

  const [isLoading, setIsLoading] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrorMsg(null);
    setIsLoading(true);

    try {
      const [web3Res] = await Promise.all([
        fetch('https://api.web3forms.com/submit', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
          },
          body: JSON.stringify({
            access_key: '85fb4bc9-50a8-46ce-944f-9a0917241068',
            name: formData.name,
            email: formData.email,
            subject: formData.subject,
            message: formData.message,
          }),
        }).then((r) => r.json()),
        contactService.sendMessage(formData).catch(() => null),
      ]);

      if (!web3Res?.success) {
        throw new Error(web3Res?.message || 'Failed to submit contact message. Please try again.');
      }

      setIsSuccess(true);
      setFormData({ name: '', email: '', subject: '', message: '' });
    } catch (err: any) {
      const message =
        err.response?.data?.message || err.message || 'Failed to submit contact message. Please try again.';
      setErrorMsg(message);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="space-y-10 py-4 max-w-5xl mx-auto">
      {/* Header */}
      <div className="text-center space-y-2">
        <h1 className="text-3xl font-bold tracking-tight text-slate-900">
          Get in Touch
        </h1>
        <p className="text-sm text-slate-500 max-w-lg mx-auto">
          Have inquiries about program fees, cohort timelines, or corporate partnership opportunities? We're here to help.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
        {/* Contact Info Sidebar */}
        <div className="space-y-4">
          <Card className="bg-blue-600 text-white border-0">
            <CardContent className="p-6 space-y-6">
              <div>
                <h3 className="text-base font-semibold text-white">Contact Information</h3>
                <p className="text-xs text-blue-100 mt-1">
                  Fill out the form and our admissions team will respond within 24 hours.
                </p>
              </div>

              <div className="space-y-4 text-xs">
                <div className="flex items-start gap-3 text-blue-50">
                  <Mail className="w-4 h-4 shrink-0 mt-0.5 text-blue-200" />
                  <div>
                    <p className="font-semibold text-white">Email</p>
                    <p className="text-blue-100">admissions@techx-learning.com</p>
                  </div>
                </div>

                <div className="flex items-start gap-3 text-blue-50">
                  <Phone className="w-4 h-4 shrink-0 mt-0.5 text-blue-200" />
                  <div>
                    <p className="font-semibold text-white">Support Helpline</p>
                    <p className="text-blue-100">+91 (080) 4123-9876</p>
                  </div>
                </div>

                <div className="flex items-start gap-3 text-blue-50">
                  <MapPin className="w-4 h-4 shrink-0 mt-0.5 text-blue-200" />
                  <div>
                    <p className="font-semibold text-white">Headquarters</p>
                    <p className="text-blue-100">Quicky Innovation Hub, Koramangala 4th Block, Bengaluru, India</p>
                  </div>
                </div>

                <div className="flex items-start gap-3 text-blue-50">
                  <Clock className="w-4 h-4 shrink-0 mt-0.5 text-blue-200" />
                  <div>
                    <p className="font-semibold text-white">Office Hours</p>
                    <p className="text-blue-100">Monday – Saturday: 9:00 AM – 7:00 PM IST</p>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Contact Form */}
        <div className="md:col-span-2">
          <Card>
            <CardContent className="p-6 sm:p-8">
              {isSuccess ? (
                <div className="py-8 text-center space-y-4">
                  <div className="w-12 h-12 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto">
                    <CheckCircle2 className="w-6 h-6" />
                  </div>
                  <h3 className="text-lg font-bold text-slate-900">Message Received</h3>
                  <p className="text-xs text-slate-500 max-w-md mx-auto">
                    Thank you for reaching out. A confirmation has been logged, and our team will get back to you shortly.
                  </p>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setIsSuccess(false)}
                  >
                    Send Another Message
                  </Button>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-4">
                  {errorMsg && (
                    <ErrorMessage
                      title="Submission Error"
                      message={errorMsg}
                      onDismiss={() => setErrorMsg(null)}
                    />
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <Input
                      label="Full Name"
                      name="name"
                      required
                      placeholder="e.g. Rahul Verma"
                      value={formData.name}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    />
                    <Input
                      label="Email Address"
                      name="email"
                      type="email"
                      required
                      placeholder="e.g. rahul@example.com"
                      value={formData.email}
                      onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    />
                  </div>

                  <Input
                    label="Subject"
                    name="subject"
                    required
                    placeholder="e.g. Query regarding Full-Stack Internship syllabus"
                    value={formData.subject}
                    onChange={(e) => setFormData({ ...formData, subject: e.target.value })}
                  />

                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 mb-1.5">
                      Message
                    </label>
                    <textarea
                      required
                      rows={5}
                      className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600"
                      placeholder="How can we assist you?"
                      value={formData.message}
                      onChange={(e) => setFormData({ ...formData, message: e.target.value })}
                    />
                  </div>

                  <div className="pt-2 flex justify-end">
                    <Button
                      type="submit"
                      variant="primary"
                      isLoading={isLoading}
                      className="w-full sm:w-auto"
                    >
                      <Send className="w-3.5 h-3.5 mr-1.5" />
                      Send Message
                    </Button>
                  </div>
                </form>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
