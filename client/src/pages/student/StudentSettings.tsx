import { useState, useEffect, FormEvent } from 'react';
import { User, Save, CheckCircle2 } from 'lucide-react';
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  Button,
  Input,
  Select,
  ErrorMessage,
} from '../../components/ui';
import { useAuth } from '../../contexts/AuthContext';
import { studentService } from '../../services/student.service';
import { authService } from '../../services/auth.service';

export default function StudentSettings() {
  const { user, login } = useAuth();

  const [formData, setFormData] = useState({
    name: user?.name || '',
    phone: user?.phone || '',
    college: user?.college || '',
    branch: user?.branch || '',
    academicYear: user?.academicYear || '3rd Year',
  });

  useEffect(() => {
    if (user) {
      setFormData({
        name: user.name || '',
        phone: user.phone || '',
        college: user.college || '',
        branch: user.branch || '',
        academicYear: user.academicYear || '3rd Year',
      });
    }
  }, [user]);

  const [isLoading, setIsLoading] = useState(false);
  const [successMsg, setSuccessMsg] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const academicYearOptions = [
    { value: '1st Year', label: '1st Year Undergraduate' },
    { value: '2nd Year', label: '2nd Year Undergraduate' },
    { value: '3rd Year', label: '3rd Year Undergraduate' },
    { value: '4th Year / Final Year', label: '4th Year / Final Year' },
    { value: 'Postgraduate', label: 'Postgraduate / Masters' },
    { value: 'Recent Graduate', label: 'Recent Graduate (0-1 yrs)' },
  ];

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setErrorMsg(null);
    setSuccessMsg(false);

    try {
      const updated = await studentService.updateProfile(formData);
      login(authService.getToken('student') || '', updated);
      setSuccessMsg(true);
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || 'Failed to update profile.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="space-y-6 py-2 max-w-3xl mx-auto">
      <div className="pb-4 border-b border-slate-200">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Student Profile & Settings</h1>
        <p className="text-xs text-slate-500 mt-0.5">
          Keep your academic and contact records accurate for certification issuance.
        </p>
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <User className="w-4 h-4 text-blue-600" />
            <CardTitle>Academic & Personal Details</CardTitle>
          </div>
          <CardDescription>
            Your full name and college will be printed on your verified completion certificate.
          </CardDescription>
        </CardHeader>

        <CardContent className="p-6">
          {errorMsg && (
            <ErrorMessage
              message={errorMsg}
              onDismiss={() => setErrorMsg(null)}
              className="mb-4"
            />
          )}

          {successMsg && (
            <div className="p-3 mb-4 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-800 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>Profile updated successfully!</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="Full Name"
                required
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              />

              <Input
                label="Email Address"
                disabled
                value={user?.email || ''}
                helperText="Email cannot be modified directly"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="Phone Number"
                placeholder="+91 98765 43210"
                value={formData.phone}
                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
              />

              <Select
                label="Academic Year"
                options={academicYearOptions}
                value={formData.academicYear}
                onChange={(e) => setFormData({ ...formData, academicYear: e.target.value })}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="College / University"
                placeholder="e.g. RV College of Engineering"
                value={formData.college}
                onChange={(e) => setFormData({ ...formData, college: e.target.value })}
              />

              <Input
                label="Branch / Major"
                placeholder="e.g. Computer Science & Eng."
                value={formData.branch}
                onChange={(e) => setFormData({ ...formData, branch: e.target.value })}
              />
            </div>

            <div className="pt-2 flex justify-end">
              <Button type="submit" variant="primary" size="md" isLoading={isLoading}>
                <Save className="w-3.5 h-3.5 mr-1.5" />
                Save Changes
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
