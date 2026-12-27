import { useEffect, useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import {
  CheckCircle2,
  BookOpen,
  ArrowRight,
  Video,
  User,
  ShieldCheck,
  Tag,
  Sparkles,
  Check,
  Layers,
  GraduationCap,
  FileText,
} from 'lucide-react';
import {
  Card,
  CardHeader,
  CardTitle,
  CardContent,
  Badge,
  Button,
  LoadingSpinner,
  ErrorMessage,
  Modal,
  Input,
} from '../../components/ui';
import { courseService, Course } from '../../services/public.service';
import { paymentService } from '../../services/payment.service';
import { referralService } from '../../services/referralService';
import { useAuth } from '../../contexts/AuthContext';
import { studentService } from '../../services/student.service';
import { OfferLetterModal } from '../../components/offerLetter/OfferLetterModal';
import { offerLetterService, OfferLetterRecord } from '../../services/offerLetterService';

export default function InternshipDetails() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();

  const [course, setCourse] = useState<Course | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isEnrolled, setIsEnrolled] = useState(false);
  const [offerLetter, setOfferLetter] = useState<OfferLetterRecord | null>(null);
  const [offerModalOpen, setOfferModalOpen] = useState(false);
  const [loadingOfferLetter, setLoadingOfferLetter] = useState(false);
  const [offerLetterError, setOfferLetterError] = useState<string | null>(null);

  const handleOpenOfferLetter = async () => {
    if (!course?.id) return;
    setLoadingOfferLetter(true);
    setOfferLetterError(null);
    try {
      const res = await offerLetterService.getForCourse(course.id);
      if (res?.offerLetter) {
        setOfferLetter(res.offerLetter);
        setOfferModalOpen(true);
      }
    } catch (err: any) {
      setOfferLetterError(
        err?.response?.data?.message || 'Offer letter is not available for this enrollment yet.'
      );
    } finally {
      setLoadingOfferLetter(false);
    }
  };

  // Checkout Modal State
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);
  const [selectedBatchId, setSelectedBatchId] = useState<string>('');
  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<string | null>(null);
  const [couponDiscount, setCouponDiscount] = useState<number>(0);
  const [couponError, setCouponError] = useState<string | null>(null);
  const [couponSuccess, setCouponSuccess] = useState<string | null>(null);
  const [checkingCoupon, setCheckingCoupon] = useState(false);
  const [referralInput, setReferralInput] = useState('');
  const [appliedReferralCode, setAppliedReferralCode] = useState<string | null>(null);
  const [referralDiscount, setReferralDiscount] = useState<number>(0);
  const [referralDiscountPercent, setReferralDiscountPercent] = useState<number>(0);
  const [referralFinalAmount, setReferralFinalAmount] = useState<number | null>(null);
  const [referralLockedNotice, setReferralLockedNotice] = useState<string | null>(null);
  const [referralError, setReferralError] = useState<string | null>(null);
  const [referralSuccess, setReferralSuccess] = useState<string | null>(null);
  const [checkingReferral, setCheckingReferral] = useState(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [processingCheckout, setProcessingCheckout] = useState(false);
  const [checkoutStep, setCheckoutStep] = useState<'REVIEW' | 'PROCESSING' | 'SUCCESS'>('REVIEW');

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    courseService
      .getCourseById(id)
      .then((data) => {
        setCourse(data);
        if (data?.title) {
          document.title = `${data.title} | Quicky LMS`;
          const descEl = document.querySelector('meta[name="description"]');
          if (descEl && data.description) {
            descEl.setAttribute('content', data.description.slice(0, 160));
          }
          let ldScript = document.getElementById('course-jsonld') as HTMLScriptElement | null;
          if (!ldScript) {
            ldScript = document.createElement('script');
            ldScript.id = 'course-jsonld';
            ldScript.type = 'application/ld+json';
            document.head.appendChild(ldScript);
          }
          ldScript.textContent = JSON.stringify({
            '@context': 'https://schema.org',
            '@type': 'Course',
            name: data.title,
            description: data.description || data.title,
            provider: {
              '@type': 'EducationalOrganization',
              name: 'Quicky',
              url: window.location.origin,
            },
          });
        }
        if (data.batches && data.batches.length > 0) {
          setSelectedBatchId(data.batches[0].id);
        }
      })
      .catch((err) => setError(err.response?.data?.message || 'Internship not found'))
      .finally(() => setLoading(false));

    // Check if authenticated student is already enrolled
    if (isAuthenticated) {
      studentService
        .getMyInternships()
        .then((internships) => {
          const match = internships.find((item) => item.course?.id === id || item.id === id);
          if (match && match.status === 'ACTIVE') {
            setIsEnrolled(true);
          }
        })
        .catch(() => {});
    }
  }, [id, isAuthenticated]);

  const formatCurrency = (amount: number) =>
    amount.toLocaleString('en-IN', {
      minimumFractionDigits: Number.isInteger(amount) ? 0 : 2,
      maximumFractionDigits: 2,
    });

  const handleOpenEnrollment = () => {
    if (!isAuthenticated) {
      navigate(`/login?redirect=/courses/${id}`);
      return;
    }
    setCheckoutStep('REVIEW');
    setAppliedCoupon(null);
    setCouponDiscount(0);
    setCouponError(null);
    setCouponSuccess(null);
    setCouponInput('');
    setAppliedReferralCode(null);
    setReferralDiscount(0);
    setReferralDiscountPercent(0);
    setReferralFinalAmount(null);
    setReferralLockedNotice(null);
    setReferralError(null);
    setReferralSuccess(null);
    setReferralInput('');
    setCheckoutError(null);
    setIsCheckoutOpen(true);

    if (course && !course.isFree && Number(course.price) > 0) {
      referralService
        .getMyAttribution()
        .then(async (attr) => {
          if (!attr?.code) return;
          setReferralInput(attr.code);
          const check = await referralService.validateCode(attr.code, course.id);
          if (check.valid && check.code) {
            setAppliedReferralCode(check.code);
            setReferralDiscount(check.discountAmount ?? 0);
            setReferralDiscountPercent(check.discountPercent ?? 10);
            setReferralFinalAmount(typeof check.finalAmount === 'number' ? check.finalAmount : null);
            setReferralSuccess(check.message);
            setReferralLockedNotice(`Account attributed to ${check.code}.`);
          }
        })
        .catch(() => {});
    }
  };

  const handleApplyReferral = async () => {
    if (!course || !referralInput.trim()) return;
    if (appliedCoupon) {
      setReferralError(
        'Referral discounts cannot be combined with promotional coupons. Remove the coupon first.'
      );
      return;
    }
    setCheckingReferral(true);
    setReferralError(null);
    setReferralSuccess(null);
    setCheckoutError(null);

    try {
      const res = await referralService.validateCode(referralInput.trim().toUpperCase(), course.id);
      if (res.valid && res.code) {
        setAppliedReferralCode(res.code);
        setReferralDiscount(res.discountAmount ?? 0);
        setReferralDiscountPercent(res.discountPercent ?? 10);
        setReferralFinalAmount(typeof res.finalAmount === 'number' ? res.finalAmount : null);
        setReferralSuccess(res.message);
      } else {
        setAppliedReferralCode(null);
        setReferralDiscount(0);
        setReferralDiscountPercent(0);
        setReferralFinalAmount(null);
        setReferralError(res.message || 'Invalid referral code.');
      }
    } catch (err: any) {
      setReferralError(err.response?.data?.message || 'Unable to validate referral code.');
    } finally {
      setCheckingReferral(false);
    }
  };

  const handleRemoveReferral = () => {
    setAppliedReferralCode(null);
    setReferralDiscount(0);
    setReferralDiscountPercent(0);
    setReferralFinalAmount(null);
    setReferralSuccess(null);
    setReferralError(null);
    setReferralLockedNotice(null);
    setReferralInput('');
  };

  const handleApplyCoupon = async () => {
    if (!course || !couponInput.trim()) return;
    if (appliedReferralCode) {
      setCouponError(
        'Promotional coupons cannot be combined with referral discounts. Remove the referral code first.'
      );
      return;
    }
    setCheckingCoupon(true);
    setCouponError(null);
    setCouponSuccess(null);
    setCheckoutError(null);

    try {
      const originalAmount = course.isFree ? 0 : Number(course.price);
      const res = await paymentService.verifyCoupon(couponInput.trim(), course.id, originalAmount);
      if (res.isValid) {
        setAppliedCoupon(res.code || couponInput.trim().toUpperCase());
        setCouponDiscount(res.discountAmount);
        setCouponSuccess(res.message);
      } else {
        setCouponError(res.message);
      }
    } catch (err: any) {
      setCouponError(err.response?.data?.message || 'Failed to validate coupon code.');
    } finally {
      setCheckingCoupon(false);
    }
  };

  const handleRemoveCoupon = () => {
    setAppliedCoupon(null);
    setCouponDiscount(0);
    setCouponSuccess(null);
    setCouponError(null);
    setCouponInput('');
  };

  const calculateFinalAmount = () => {
    if (!course) return 0;
    const original = course.isFree ? 0 : Number(course.price);
    if (appliedReferralCode && referralFinalAmount !== null) {
      return Math.max(0, referralFinalAmount);
    }
    if (appliedReferralCode) {
      return Math.max(0, original - referralDiscount);
    }
    return Math.max(0, original - couponDiscount);
  };

  const handleStartPayment = async () => {
    if (!course) return;
    setProcessingCheckout(true);
    setCouponError(null);
    setReferralError(null);
    setCheckoutError(null);
    setCheckoutStep('PROCESSING');

    try {
      await paymentService.enrollDirect({
        courseId: course.id,
        batchId: selectedBatchId || undefined,
        couponCode: !appliedReferralCode && appliedCoupon ? appliedCoupon : undefined,
        referralCode: appliedReferralCode || undefined,
      });
      setIsEnrolled(true);
      setCheckoutStep('SUCCESS');
    } catch (err: any) {
      setCheckoutError(err.response?.data?.message || err.message || 'Enrollment failed. Please try again.');
      setCheckoutStep('REVIEW');
    } finally {
      setProcessingCheckout(false);
    }
  };

  if (loading) {
    return (
      <div className="py-24 flex justify-center">
        <LoadingSpinner size="lg" label="Fetching internship curriculum..." />
      </div>
    );
  }

  if (error || !course) {
    return (
      <div className="py-12 max-w-xl mx-auto space-y-4">
        <ErrorMessage title="Error" message={error || 'Internship not found'} />
        <Link to="/courses">
          <Button variant="outline" size="sm">
            Back to All Internships
          </Button>
        </Link>
      </div>
    );
  }

  const finalPayable = calculateFinalAmount();

  return (
    <div className="space-y-10 py-4 max-w-6xl mx-auto">
      {/* Breadcrumb */}
      <div className="flex items-center gap-2 text-xs text-slate-500">
        <Link to="/courses" className="hover:text-blue-600">Internships</Link>
        <span>/</span>
        <span className="text-slate-800 font-medium truncate">{course.title}</span>
      </div>

      {/* Main Hero Overview */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
        {/* Left Column: Details & Syllabus */}
        <div className="lg:col-span-2 space-y-8">
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <Badge variant="primary" size="sm">{course.category}</Badge>
              <Badge variant="success" size="sm">Admissions Open</Badge>
              {isEnrolled && (
                <Badge variant="success" size="sm">Enrolled Student</Badge>
              )}
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
              {course.title}
            </h1>
            <p className="text-sm text-slate-600 leading-relaxed">
              {course.description}
            </p>
          </div>

          {/* Key Facts Bar */}
          <div className="grid grid-cols-3 gap-4 p-4 bg-slate-50 border border-slate-200 rounded-xl text-xs">
            <div>
              <span className="text-slate-400 block font-medium">Duration</span>
              <span className="text-sm font-bold text-slate-800">{course.durationWeeks} Weeks</span>
            </div>
            <div>
              <span className="text-slate-400 block font-medium">Cohort Begins</span>
              <span className="text-sm font-bold text-slate-800">
                {course.startDate
                  ? new Date(course.startDate).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
                  : 'Flexible Rolling'}
              </span>
            </div>
            <div>
              <span className="text-slate-400 block font-medium">Format</span>
              <span className="text-sm font-bold text-slate-800">Live + Practical</span>
            </div>
          </div>

          {/* Learning Outcomes */}
          {course.outcomes && (
            <div className="space-y-3">
              <h2 className="text-base font-bold text-slate-900">What You Will Achieve</h2>
              <div className="p-4 bg-white border border-slate-200 rounded-xl space-y-2 text-xs text-slate-600 leading-relaxed">
                <p>{course.outcomes}</p>
              </div>
            </div>
          )}

          {/* Eligibility Criteria */}
          {course.eligibility && (
            <div className="space-y-3">
              <h2 className="text-base font-bold text-slate-900">Eligibility & Prerequisites</h2>
              <div className="p-4 bg-white border border-slate-200 rounded-xl space-y-2 text-xs text-slate-600 leading-relaxed">
                <p>{course.eligibility}</p>
              </div>
            </div>
          )}

          {/* Curriculum Structure */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">Curriculum & Project Modules</h2>
              <span className="text-xs text-slate-500 font-medium">
                {course.modules?.length || 0} Modules
              </span>
            </div>

            <div className="space-y-3">
              {course.modules && course.modules.length > 0 ? (
                course.modules.map((module) => (
                  <Card key={module.id} className="overflow-hidden">
                    <CardHeader className="bg-slate-50/80 py-3">
                      <div className="flex items-center gap-2">
                        <BookOpen className="w-4 h-4 text-blue-600" />
                        <CardTitle className="text-sm">{module.title}</CardTitle>
                      </div>
                      <span className="text-xs text-slate-500">
                        {module.lessons?.length || 0} lessons
                      </span>
                    </CardHeader>
                    <CardContent className="p-0 divide-y divide-slate-100">
                      {module.lessons?.map((lesson) => (
                        <div key={lesson.id} className="px-5 py-3 flex items-center justify-between text-xs hover:bg-slate-50/50">
                          <div className="flex items-center gap-2.5">
                            <Video className="w-3.5 h-3.5 text-slate-400" />
                            <span className="text-slate-700 font-medium">{lesson.title}</span>
                          </div>
                          {lesson.duration && (
                            <span className="text-[11px] text-slate-400">{lesson.duration}m</span>
                          )}
                        </div>
                      ))}
                    </CardContent>
                  </Card>
                ))
              ) : (
                <div className="p-4 text-xs text-slate-500 border border-dashed rounded-lg text-center">
                  Detailed lesson schedule will be published before cohort start.
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right Column: Enrollment Card Sidebar */}
        <div className="space-y-6">
          <Card className="shadow-sm border-slate-200 sticky top-20">
            {course.thumbnail && (
              <div className="h-44 w-full overflow-hidden bg-slate-100 border-b border-slate-100">
                <img
                  src={course.thumbnail}
                  alt={course.title}
                  className="w-full h-full object-cover"
                />
              </div>
            )}
            <CardContent className="p-6 space-y-5">
              <div className="flex items-baseline justify-between">
                <div>
                  <span className="text-xs text-slate-400 block font-medium">Total Program Fee</span>
                  <span className="text-2xl font-bold text-slate-900">
                    {course.isFree ? 'Free' : `₹${course.price.toLocaleString('en-IN')}`}
                  </span>
                </div>
                <Badge variant={course.isFree ? 'success' : 'primary'} size="sm">
                  {course.isFree ? '100% Free' : 'Seats Open'}
                </Badge>
              </div>

              {/* Enrollment CTA */}
              <div className="space-y-2">
                {isEnrolled ? (
                  <>
                    <Link to={`/classroom/${course.id}`} className="block w-full">
                      <Button variant="primary" size="lg" className="w-full bg-emerald-600 hover:bg-emerald-700 text-white">
                        <GraduationCap className="w-4 h-4 mr-1.5" />
                        Open Active Classroom
                      </Button>
                    </Link>
                    <Button
                      variant="outline"
                      size="sm"
                      className="w-full"
                      disabled={loadingOfferLetter}
                      onClick={handleOpenOfferLetter}
                    >
                      <FileText className="w-4 h-4 mr-1.5" />
                      {loadingOfferLetter ? 'Loading Offer Letter...' : 'View Offer Letter'}
                    </Button>
                    {offerLetterError && (
                      <p className="text-[11px] text-center text-rose-600">{offerLetterError}</p>
                    )}
                  </>
                ) : (
                  <Button
                    variant="primary"
                    size="lg"
                    className="w-full"
                    onClick={handleOpenEnrollment}
                  >
                    Enroll in Cohort <ArrowRight className="w-4 h-4 ml-1.5" />
                  </Button>
                )}
                <p className="text-[11px] text-center text-slate-400">
                  Instant seat confirmation with Razorpay 256-bit encryption
                </p>
              </div>

              {/* Perks list */}
              <div className="pt-4 border-t border-slate-100 space-y-2.5 text-xs text-slate-600">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                  <span>Live weekly interactive Zoom classrooms</span>
                </div>
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                  <span>Verified Internship Completion Certificate</span>
                </div>
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                  <span>24/7 AI tutor powered by Google Gemini</span>
                </div>
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                  <span>Code reviews & capstone project evaluations</span>
                </div>
              </div>

              {/* Lead Instructor */}
              {course.instructor?.name && (
                <div className="pt-4 border-t border-slate-100 flex items-center gap-3">
                  <div className="w-9 h-9 rounded-full bg-slate-100 overflow-hidden flex items-center justify-center text-slate-600">
                    {course.instructor.avatar ? (
                      <img src={course.instructor.avatar} alt={course.instructor.name} className="w-full h-full object-cover" />
                    ) : (
                      <User className="w-4 h-4" />
                    )}
                  </div>
                  <div>
                    <span className="text-[11px] text-slate-400 block font-medium">Lead Instructor</span>
                    <span className="text-xs font-semibold text-slate-800">{course.instructor.name}</span>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* RAZORPAY CHECKOUT & ENROLLMENT MODAL */}
      <Modal
        isOpen={isCheckoutOpen}
        onClose={() => {
          if (!processingCheckout) setIsCheckoutOpen(false);
        }}
        title="Complete Internship Enrollment"
        size="md"
      >
        {checkoutStep === 'PROCESSING' && (
          <div className="py-12 text-center space-y-4">
            <LoadingSpinner size="lg" />
            <h3 className="text-sm font-semibold text-slate-900">
              Confirming Your Enrollment...
            </h3>
            <p className="text-xs text-slate-500 max-w-sm mx-auto">
              Please wait while we save your enrollment and activate your classroom access.
            </p>
          </div>
        )}

        {checkoutStep === 'SUCCESS' && (
          <div className="py-8 text-center space-y-4">
            <div className="w-14 h-14 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
              <Check className="w-8 h-8" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-slate-900">Enrollment Successful!</h3>
              <p className="text-xs text-slate-600 mt-1 max-w-sm mx-auto">
                Your enrollment has been saved. Welcome to <strong>{course.title}</strong>.
              </p>
            </div>
            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-xs text-slate-600 space-y-1">
              <div className="flex justify-between">
                <span>Enrollment Record:</span>
                <span className="font-semibold text-emerald-600">Saved</span>
              </div>
              <div className="flex justify-between">
                <span>Classroom Access:</span>
                <span className="font-semibold text-blue-600">Active</span>
              </div>
            </div>
            <div className="pt-2 flex justify-center gap-3">
              <Button
                variant="primary"
                onClick={() => {
                  setIsCheckoutOpen(false);
                  navigate(`/classroom/${course.id}`);
                }}
              >
                Open Classroom <ArrowRight className="w-4 h-4 ml-1" />
              </Button>
            </div>
          </div>
        )}

        {checkoutStep === 'REVIEW' && (
          <div className="space-y-4 text-slate-800 text-xs">
            {/* Program Track Info */}
            <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-slate-900 text-sm">{course.title}</span>
                <Badge variant="primary">{course.durationWeeks} Weeks</Badge>
              </div>
              <p className="text-slate-500 line-clamp-2">{course.description}</p>
            </div>

            {/* Batch Selection (if available) */}
            {course.batches && course.batches.length > 0 && (
              <div>
                <label className="block text-slate-700 font-semibold mb-1 flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5 text-blue-600" />
                  <span>Select Active Cohort Batch:</span>
                </label>
                <select
                  value={selectedBatchId}
                  onChange={(e) => setSelectedBatchId(e.target.value)}
                  className="w-full bg-white border border-slate-300 rounded-lg p-2 text-xs text-slate-800 focus:outline-hidden focus:ring-1 focus:ring-blue-500"
                >
                  {course.batches.map((batch) => (
                    <option key={batch.id} value={batch.id}>
                      {batch.name} ({batch.code}) — Starts {new Date(batch.startDate).toLocaleDateString()}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Coupon Code Section */}
            {!course.isFree && (
              <div className="space-y-1.5 pt-1">
                <label className="block text-slate-700 font-semibold flex items-center gap-1">
                  <Tag className="w-3.5 h-3.5 text-blue-600" />
                  <span>Promotional Coupon or Scholarship Code:</span>
                </label>

                {appliedCoupon ? (
                  <div className="flex items-center justify-between p-2.5 bg-emerald-50 border border-emerald-200 rounded-lg text-emerald-800">
                    <div className="flex items-center gap-1.5 font-medium">
                      <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
                      <span>Coupon <strong>{appliedCoupon}</strong> Applied! (-₹{couponDiscount.toLocaleString('en-IN')})</span>
                    </div>
                    <button
                      type="button"
                      onClick={handleRemoveCoupon}
                      className="text-xs text-rose-600 hover:underline font-semibold cursor-pointer"
                    >
                      Remove
                    </button>
                  </div>
                ) : (
                  <div className="flex gap-2">
                    <Input
                      placeholder="e.g. TECHX100, EARLYBIRD50, WELCOME500"
                      value={couponInput}
                      onChange={(e) => setCouponInput(e.target.value)}
                      disabled={Boolean(appliedReferralCode)}
                      className="uppercase font-mono flex-1"
                    />
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={handleApplyCoupon}
                      disabled={checkingCoupon || !couponInput.trim() || Boolean(appliedReferralCode)}
                    >
                      {checkingCoupon ? 'Checking...' : 'Apply'}
                    </Button>
                  </div>
                )}

                {appliedReferralCode && !appliedCoupon && (
                  <p className="text-[11px] text-slate-500 mt-1">
                    Remove the referral code above to apply a promotional coupon instead (discounts do not stack).
                  </p>
                )}
                {couponError && <p className="text-[11px] text-rose-600 mt-1">{couponError}</p>}
                {couponSuccess && !appliedCoupon && <p className="text-[11px] text-emerald-600 mt-1">{couponSuccess}</p>}

                {/* Helpful promo code suggestions */}
                <div className="flex items-center gap-2 pt-1 text-[11px] text-slate-500">
                  <span>Available promos:</span>
                  <button
                    type="button"
                    disabled={Boolean(appliedReferralCode)}
                    onClick={() => {
                      setCouponInput('TECHX100');
                    }}
                    className="font-mono text-blue-600 hover:underline cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    TECHX100 (100% Free)
                  </button>
                  <span>•</span>
                  <button
                    type="button"
                    disabled={Boolean(appliedReferralCode)}
                    onClick={() => {
                      setCouponInput('WELCOME500');
                    }}
                    className="font-mono text-blue-600 hover:underline cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    WELCOME500 (₹500 off)
                  </button>
                </div>
              </div>
            )}

            {/* Referral Code Section */}
            {!course.isFree && (
              <div className="space-y-1.5 pt-1">
                <label className="block text-slate-700 font-semibold flex items-center gap-1">
                  <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                  <span>Referral Code (10% OFF First Course Purchase):</span>
                </label>

                {appliedReferralCode ? (
                  <div className="p-2.5 bg-emerald-50 border border-emerald-200 rounded-lg text-emerald-800 flex items-center justify-between gap-2 font-medium">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      <span className="truncate">
                        {referralSuccess ||
                          `Referral code ${appliedReferralCode} applied! (${referralDiscountPercent || 10}% OFF)`}
                      </span>
                    </div>
                    {!referralLockedNotice && (
                      <button
                        type="button"
                        onClick={handleRemoveReferral}
                        className="text-xs text-rose-600 hover:underline font-semibold cursor-pointer shrink-0"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="flex gap-2">
                    <Input
                      placeholder="Enter Referral Code (e.g. SOM137)"
                      value={referralInput}
                      onChange={(e) => {
                        setReferralInput(e.target.value.toUpperCase());
                        if (referralError) setReferralError(null);
                      }}
                      disabled={Boolean(appliedCoupon)}
                      className="uppercase font-mono flex-1"
                    />
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={handleApplyReferral}
                      disabled={checkingReferral || !referralInput.trim() || Boolean(appliedCoupon)}
                    >
                      {checkingReferral ? 'Checking...' : 'Apply'}
                    </Button>
                  </div>
                )}

                {appliedCoupon && !appliedReferralCode && (
                  <p className="text-[11px] text-slate-500 mt-1">
                    Remove the promotional coupon above to apply a referral code for 10% OFF.
                  </p>
                )}
                {referralLockedNotice && appliedReferralCode && (
                  <p className="text-[11px] text-slate-500 mt-1">{referralLockedNotice}</p>
                )}
                {referralError && <p className="text-[11px] text-rose-600 mt-1">{referralError}</p>}
              </div>
            )}

            {/* Fee Breakdown Summary */}
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
              <div className="flex justify-between text-slate-600">
                <span>Course Price</span>
                <span>{course.isFree ? 'Free' : `₹${formatCurrency(Number(course.price))}`}</span>
              </div>
              {appliedReferralCode && (
                <>
                  <div className="flex justify-between text-slate-600">
                    <span>Referral Code</span>
                    <span className="font-mono font-semibold text-slate-800">{appliedReferralCode}</span>
                  </div>
                  <div className="flex justify-between text-emerald-600 font-medium">
                    <span>Referral Discount ({referralDiscountPercent || 10}%)</span>
                    <span>-₹{formatCurrency(referralDiscount)}</span>
                  </div>
                </>
              )}
              {!appliedReferralCode && couponDiscount > 0 && (
                <div className="flex justify-between text-emerald-600 font-medium">
                  <span>Coupon Discount ({appliedCoupon})</span>
                  <span>-₹{formatCurrency(couponDiscount)}</span>
                </div>
              )}
              <div className="pt-2 border-t border-slate-200 flex justify-between items-baseline font-bold text-slate-900 text-sm">
                <span>Final Payable Amount</span>
                <span className="text-base text-blue-600">
                  {finalPayable <= 0 ? '₹0 (Free)' : `₹${formatCurrency(finalPayable)}`}
                </span>
              </div>
            </div>

            {checkoutError && (
              <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-[11px]">
                {checkoutError}
              </div>
            )}

            {/* Trust and Guarantee Badge */}
            <div className="flex items-center gap-2 p-2.5 rounded-lg bg-blue-50 border border-blue-200 text-blue-900 text-[11px]">
              <ShieldCheck className="w-4 h-4 text-blue-600 shrink-0" />
              <span>
                Immediate active classroom activation upon enrollment confirmation.
              </span>
            </div>

            {/* Action Buttons */}
            <div className="flex justify-end gap-2 pt-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setIsCheckoutOpen(false)}
                disabled={processingCheckout}
              >
                Cancel
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={handleStartPayment}
                disabled={processingCheckout}
                className="gap-1.5"
              >
                {processingCheckout ? (
                  <>
                    <LoadingSpinner size="sm" />
                    <span>Processing...</span>
                  </>
                ) : (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    <span>Confirm Enrollment</span>
                  </>
                )}
              </Button>
            </div>
          </div>
        )}
      </Modal>

      <OfferLetterModal
        isOpen={offerModalOpen}
        letter={offerLetter}
        isFirstTime={false}
        onClose={() => setOfferModalOpen(false)}
      />
    </div>
  );
}
