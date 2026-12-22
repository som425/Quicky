import { useEffect, useState } from 'react';
import {
  Save,
  CheckCircle2,
  Palette,
  Mail,
  Globe,
  Bell,
  GraduationCap,
  HardDrive,
  LifeBuoy,
} from 'lucide-react';
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  Button,
  Input,
  Select,
  LoadingSpinner,
} from '../../components/ui';
import { platformService, PlatformSettingsRecord } from '../../services/platform.service';

export default function AdminSettings() {
  const [settings, setSettings] = useState<PlatformSettingsRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    platformService
      .getSettings()
      .then(setSettings)
      .catch((err) => setError(err?.response?.data?.message || 'Failed to load settings.'))
      .finally(() => setLoading(false));
  }, []);

  const updateField = <K extends keyof PlatformSettingsRecord>(
    key: K,
    value: PlatformSettingsRecord[K]
  ) => {
    setSettings((prev) => (prev ? { ...prev, [key]: value } : prev));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settings) return;
    setSaving(true);
    setError(null);
    setSuccess(false);
    try {
      const updated = await platformService.updateSettings({
        brandName: settings.brandName,
        brandTagline: settings.brandTagline,
        primaryColor: settings.primaryColor,
        supportEmail: settings.supportEmail,
        admissionsEmail: settings.admissionsEmail,
        supportPhone: settings.supportPhone,
        websiteUrl: settings.websiteUrl,
        address: settings.address,
        defaultTimezone: settings.defaultTimezone,
        enableEmailNotifications: settings.enableEmailNotifications,
        enableInAppNotifications: settings.enableInAppNotifications,
        notifyOnRegistration: settings.notifyOnRegistration,
        notifyOnEnrollment: settings.notifyOnEnrollment,
        notifyOnPayment: settings.notifyOnPayment,
        notifyOnClassroomUpdates: settings.notifyOnClassroomUpdates,
        notifyOnCertificates: settings.notifyOnCertificates,
        notifyOnTicketReply: settings.notifyOnTicketReply,
        allowSelfRegistration: settings.allowSelfRegistration,
        requireEmailOtpVerification: settings.requireEmailOtpVerification,
        allowFreeEnrollments: settings.allowFreeEnrollments,
        defaultCurrency: settings.defaultCurrency,
        maintenanceMode: settings.maintenanceMode,
        maxAssignmentFileMb: Number(settings.maxAssignmentFileMb),
        maxCertificateFileMb: Number(settings.maxCertificateFileMb),
        maxSupportAttachmentMb: Number(settings.maxSupportAttachmentMb),
        maxKnowledgeDocMb: Number(settings.maxKnowledgeDocMb),
        supportSlaHours: Number(settings.supportSlaHours),
        allowSupportAttachments: settings.allowSupportAttachments,
        autoCreateTicketFromAi: settings.autoCreateTicketFromAi,
        supportNotice: settings.supportNotice || '',
      });
      setSettings(updated);
      setSuccess(true);
      setTimeout(() => setSuccess(false), 3500);
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Failed to save platform settings.');
    } finally {
      setSaving(false);
    }
  };

  if (loading || !settings) {
    return (
      <div className="py-24 flex justify-center">
        <LoadingSpinner size="lg" label="Loading platform settings..." />
      </div>
    );
  }

  return (
    <form onSubmit={handleSave} className="space-y-6 py-2 max-w-4xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">System &amp; Platform Settings</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Configure branding, contact details, default timezone, notification preferences, enrollment rules, file size limits, and support settings.
          </p>
        </div>

        <Button type="submit" variant="primary" size="md" isLoading={saving}>
          <Save className="w-3.5 h-3.5 mr-1.5" /> Save All Settings
        </Button>
      </div>

      {success && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-lg text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>Platform settings saved to database.</span>
        </div>
      )}

      {error && (
        <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-lg text-xs">{error}</div>
      )}

      {/* 1. Branding */}
      <Card>
        <CardHeader>
          <CardTitle className="text-sm flex items-center gap-2">
            <Palette className="w-4 h-4 text-blue-600" />
            Branding
          </CardTitle>
          <CardDescription>Displayed across public portal, student workspace, and emails.</CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Input
            label="Brand Name"
            required
            value={settings.brandName}
            onChange={(e) => updateField('brandName', e.target.value)}
          />
          <Input
            label="Tagline"
            value={settings.brandTagline}
            onChange={(e) => updateField('brandTagline', e.target.value)}
          />
          <Input
            label="Primary Brand Color"
            value={settings.primaryColor}
            onChange={(e) => updateField('primaryColor', e.target.value)}
          />
        </CardContent>
      </Card>

      {/* 2. Contact Details */}
      <Card>
        <CardHeader>
          <CardTitle className="text-sm flex items-center gap-2">
            <Mail className="w-4 h-4 text-blue-600" />
            Contact Details
          </CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input
            label="Support Email"
            type="email"
            required
            value={settings.supportEmail}
            onChange={(e) => updateField('supportEmail', e.target.value)}
          />
          <Input
            label="Admissions Email"
            type="email"
            required
            value={settings.admissionsEmail}
            onChange={(e) => updateField('admissionsEmail', e.target.value)}
          />
          <Input
            label="Support Phone"
            value={settings.supportPhone}
            onChange={(e) => updateField('supportPhone', e.target.value)}
          />
          <Input
            label="Address / Location"
            value={settings.address}
            onChange={(e) => updateField('address', e.target.value)}
          />
        </CardContent>
      </Card>

      {/* 3. Default Timezone & Enrollment Settings */}
      <Card>
        <CardHeader>
          <CardTitle className="text-sm flex items-center gap-2">
            <Globe className="w-4 h-4 text-blue-600" />
            Timezone &amp; Enrollment Settings
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Select
              label="Default Timezone"
              value={settings.defaultTimezone}
              onChange={(e) => updateField('defaultTimezone', e.target.value)}
              options={[
                { value: 'Asia/Kolkata', label: 'Asia/Kolkata (IST, UTC+5:30)' },
                { value: 'UTC', label: 'UTC' },
                { value: 'America/New_York', label: 'America/New_York (EST/EDT)' },
                { value: 'Europe/London', label: 'Europe/London (GMT/BST)' },
              ]}
            />
            <Select
              label="Default Billing Currency"
              value={settings.defaultCurrency}
              onChange={(e) => updateField('defaultCurrency', e.target.value as 'INR' | 'USD')}
              options={[
                { value: 'INR', label: 'INR (₹ Indian Rupee)' },
                { value: 'USD', label: 'USD ($ US Dollar)' },
              ]}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            {(
              [
                ['allowSelfRegistration', 'Allow Student Self-Registration'],
                ['requireEmailOtpVerification', 'Require Email OTP Verification'],
                ['allowFreeEnrollments', 'Allow Free / 100% Scholarship Enrollments'],
                ['maintenanceMode', 'Maintenance Mode (Admin-only access)'],
              ] as const
            ).map(([key, label]) => (
              <label
                key={key}
                className="flex items-center justify-between p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-800 cursor-pointer"
              >
                <span className="flex items-center gap-2">
                  <GraduationCap className="w-3.5 h-3.5 text-slate-400" />
                  {label}
                </span>
                <input
                  type="checkbox"
                  checked={Boolean(settings[key])}
                  onChange={(e) => updateField(key, e.target.checked)}
                />
              </label>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* 4. Notification Preferences */}
      <Card>
        <CardHeader>
          <CardTitle className="text-sm flex items-center gap-2">
            <Bell className="w-4 h-4 text-blue-600" />
            Notification Preferences
          </CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {(
            [
              ['enableInAppNotifications', 'Enable In-App Notifications'],
              ['enableEmailNotifications', 'Enable Email Notifications'],
              ['notifyOnRegistration', 'Notify on Registration'],
              ['notifyOnEnrollment', 'Notify on Enrollment'],
              ['notifyOnPayment', 'Notify on Payment Verification'],
              ['notifyOnClassroomUpdates', 'Notify on Lectures, Live Classes & Announcements'],
              ['notifyOnCertificates', 'Notify on Certificate Publication'],
              ['notifyOnTicketReply', 'Notify on Support Ticket Replies'],
            ] as const
          ).map(([key, label]) => (
            <label
              key={key}
              className="flex items-center justify-between p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-800 cursor-pointer"
            >
              <span>{label}</span>
              <input
                type="checkbox"
                checked={Boolean(settings[key])}
                onChange={(e) => updateField(key, e.target.checked)}
              />
            </label>
          ))}
        </CardContent>
      </Card>

      {/* 5. File Size Limits */}
      <Card>
        <CardHeader>
          <CardTitle className="text-sm flex items-center gap-2">
            <HardDrive className="w-4 h-4 text-blue-600" />
            File Size Limits (MB)
          </CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <Input
            label="Assignments (MB)"
            type="number"
            min={1}
            max={100}
            value={settings.maxAssignmentFileMb}
            onChange={(e) => updateField('maxAssignmentFileMb', Number(e.target.value))}
          />
          <Input
            label="Certificates (MB)"
            type="number"
            min={1}
            max={50}
            value={settings.maxCertificateFileMb}
            onChange={(e) => updateField('maxCertificateFileMb', Number(e.target.value))}
          />
          <Input
            label="Support Files (MB)"
            type="number"
            min={1}
            max={50}
            value={settings.maxSupportAttachmentMb}
            onChange={(e) => updateField('maxSupportAttachmentMb', Number(e.target.value))}
          />
          <Input
            label="AI Knowledge Docs (MB)"
            type="number"
            min={1}
            max={50}
            value={settings.maxKnowledgeDocMb}
            onChange={(e) => updateField('maxKnowledgeDocMb', Number(e.target.value))}
          />
        </CardContent>
      </Card>

      {/* 6. Support Configuration */}
      <Card>
        <CardHeader>
          <CardTitle className="text-sm flex items-center gap-2">
            <LifeBuoy className="w-4 h-4 text-blue-600" />
            Support Configuration
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Target Response SLA (Hours)"
              type="number"
              min={1}
              max={168}
              value={settings.supportSlaHours}
              onChange={(e) => updateField('supportSlaHours', Number(e.target.value))}
            />
            <Input
              label="Support Portal Notice"
              value={settings.supportNotice || ''}
              onChange={(e) => updateField('supportNotice', e.target.value)}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="flex items-center justify-between p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-800 cursor-pointer">
              <span>Allow Student File Attachments on Tickets</span>
              <input
                type="checkbox"
                checked={settings.allowSupportAttachments}
                onChange={(e) => updateField('allowSupportAttachments', e.target.checked)}
              />
            </label>
            <label className="flex items-center justify-between p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-800 cursor-pointer">
              <span>Allow AI Assistant Fallback Ticket Escalation</span>
              <input
                type="checkbox"
                checked={settings.autoCreateTicketFromAi}
                onChange={(e) => updateField('autoCreateTicketFromAi', e.target.checked)}
              />
            </label>
          </div>
        </CardContent>
      </Card>
    </form>
  );
}
