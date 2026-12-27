import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  Video,
  FileText,
  ArrowLeft,
  Calendar,
  Bot,
  Menu,
  CheckCircle2,
  ExternalLink,
  Sparkles,
  Send,
  Download,
  Pin,
  Megaphone,
  Layers,
  FileCheck2,
  Check,
  Paperclip,
  PlayCircle,
  ChevronLeft,
  ChevronRight,
  Bookmark,
  Clock,
  Key,
  GitBranch,
  Upload,
  History,
  LifeBuoy,
  ShieldCheck,
  AlertTriangle,
} from 'lucide-react';
import { Button, Badge, LoadingSpinner, Modal, Input, BrandLogo } from '../components/ui';
import { aiService } from '../services/ai.service';
import {
  adminService,
  FullClassroomData,
  AnnouncementAttachment,
  ClassroomAssignment,
  ClassroomSubmission,
  ClassroomProject,
  ClassroomProjectSubmission,
  ProgressBreakdown,
} from '../services/admin.service';
import { useAuth } from '../contexts/AuthContext';
import { OfferLetterModal } from '../components/offerLetter/OfferLetterModal';
import { offerLetterService, OfferLetterRecord } from '../services/offerLetterService';

export const ClassroomLayout = () => {
  const { courseId } = useParams<{ courseId: string }>();
  const { user } = useAuth();
  const [data, setData] = useState<FullClassroomData | null>(null);
  const [loading, setLoading] = useState(true);
  const [classroomError, setClassroomError] = useState<string | null>(null);
  const [curriculumOpen, setCurriculumOpen] = useState(true);
  const [aiTutorOpen, setAiTutorOpen] = useState(false);

  // Active sub-view within Classroom
  const [activeTab, setActiveTab] = useState<'overview' | 'theater' | 'announcements' | 'assignments' | 'projects' | 'progress' | 'live' | 'resources'>('overview');

  // Real multi-factor progress breakdown
  const [studentProgressBreakdown, setStudentProgressBreakdown] = useState<ProgressBreakdown | null>(null);

  // Project Submission Modal & State
  const [selectedProjForSubmit, setSelectedProjForSubmit] = useState<ClassroomProject | null>(null);
  const [projSubmissions, setProjSubmissions] = useState<ClassroomProjectSubmission[]>([]);
  const [loadingProjSubs, setLoadingProjSubs] = useState(false);
  const [isProjSubmitModalOpen, setIsProjSubmitModalOpen] = useState(false);
  const [submittingProj, setSubmittingProj] = useState(false);
  const [projSubmitForm, setProjSubmitForm] = useState({
    githubUrl: '',
    demoUrl: '',
    reportFileName: '',
    reportFileUrl: '',
    notes: '',
  });

  // Active lecture selection for theater
  const [selectedLesson, setSelectedLesson] = useState<any>(null);

  // Student lecture progress tracking (completed lesson IDs)
  const [completedLessons, setCompletedLessons] = useState<Record<string, boolean>>({});

  // Read announcements tracking
  const [readAnnouncements, setReadAnnouncements] = useState<Record<string, boolean>>({});

  // Offer Letter modal & state
  const [offerLetter, setOfferLetter] = useState<OfferLetterRecord | null>(null);
  const [offerModalOpen, setOfferModalOpen] = useState(false);
  const [offerIsFirstTime, setOfferIsFirstTime] = useState(false);
  const [loadingOfferLetter, setLoadingOfferLetter] = useState(false);

  // Assignment Submission Modal & State
  const [selectedAsgForSubmit, setSelectedAsgForSubmit] = useState<ClassroomAssignment | null>(null);
  const [asgSubmissions, setAsgSubmissions] = useState<ClassroomSubmission[]>([]);
  const [loadingAsgSubs, setLoadingAsgSubs] = useState(false);
  const [isSubmitModalOpen, setIsSubmitModalOpen] = useState(false);
  const [submittingAsg, setSubmittingAsg] = useState(false);
  const [submitForm, setSubmitForm] = useState({
    githubUrl: '',
    liveUrl: '',
    textEntry: '',
    fileName: '',
    fileUrl: '',
    fileSize: '',
    notes: '',
  });

  // Study Materials Filter State
  const [resourceCategoryFilter, setResourceCategoryFilter] = useState<string>('ALL');
  const [resourceModuleFilter, setResourceModuleFilter] = useState<string>('ALL');

  // AI chat state (strictly isolated to this courseId on backend)
  const [aiMessages, setAiMessages] = useState<
    Array<{
      role: 'user' | 'assistant';
      text: string;
      fallback?: boolean;
      suggestSupportTicket?: boolean;
      sourcesUsed?: { title: string; type: string }[];
    }>
  >([
    {
      role: 'assistant',
      text: 'Hello! I am your isolated Classroom AI Teaching Assistant. I answer using only this internship’s authorized syllabus, lecture notes, study materials, and assignment instructions.',
    },
  ]);
  const [chatInput, setChatInput] = useState('');
  const [isAiReplying, setIsAiReplying] = useState(false);
  const [aiTicketOpen, setAiTicketOpen] = useState(false);
  const [aiTicketSubject, setAiTicketSubject] = useState('');
  const [aiTicketDesc, setAiTicketDesc] = useState('');
  const [aiTicketSubmitting, setAiTicketSubmitting] = useState(false);
  const [aiTicketDone, setAiTicketDone] = useState(false);

  const fetchClassroom = () => {
    if (!courseId) return;
    setLoading(true);
    setClassroomError(null);
    Promise.all([
      adminService.getClassroom(courseId),
      adminService.getStudentProgress(courseId).catch(() => ({ completedLessonIds: [] })),
      adminService.getCourseProgressOverview(courseId, user?.id).catch(() => null),
    ])
      .then(([res, progressRes, progOverview]) => {
        setData(res);
        if (progOverview) {
          setStudentProgressBreakdown(progOverview);
        }
        // Map student completed lessons
        const compMap: Record<string, boolean> = {};
        progressRes.completedLessonIds?.forEach((id: string) => {
          compMap[id] = true;
        });
        setCompletedLessons(compMap);

        // Map initial read status
        const reads: Record<string, boolean> = {};
        res.announcements?.forEach((ann) => {
          if (ann.readUserIds?.includes(user?.id || 'guest')) {
            reads[ann.id] = true;
          }
        });
        setReadAnnouncements(reads);

        // Default select first available lesson
        if (res.modules && res.modules.length > 0 && res.modules[0].lessons && res.modules[0].lessons.length > 0) {
          setSelectedLesson(res.modules[0].lessons[0]);
        }
      })
      .catch((err: any) => {
        setClassroomError(
          err?.response?.data?.message || 'Unable to load classroom data. Please retry.'
        );
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchClassroom();
  }, [courseId, user?.id]);

  // Fetch Offer Letter independently (non-blocking) and auto-open once on first classroom entry
  useEffect(() => {
    if (!courseId || !user?.id || user.role !== 'STUDENT') return;
    let cancelled = false;
    offerLetterService
      .getForCourse(courseId)
      .then((res) => {
        if (cancelled || !res?.offerLetter) return;
        setOfferLetter(res.offerLetter);
        if (res.shouldAutoOpen) {
          setOfferIsFirstTime(true);
          setOfferModalOpen(true);
        }
      })
      .catch(() => {
        // Silently ignore if enrollment is not eligible or fetch fails; classroom must remain unaffected
      });
    return () => {
      cancelled = true;
    };
  }, [courseId, user?.id, user?.role]);

  const handleCloseOfferLetter = () => {
    const activeLetter = offerLetter;
    const wasFirstTime = offerIsFirstTime;
    setOfferModalOpen(false);
    setOfferIsFirstTime(false);
    if (wasFirstTime && activeLetter) {
      setOfferLetter((prev) =>
        prev ? { ...prev, popupDismissedAt: new Date().toISOString() } : prev
      );
      offerLetterService.markSeen(activeLetter.id).catch(() => {});
    }
  };

  const handleOpenOfferLetter = async () => {
    if (offerLetter) {
      setOfferIsFirstTime(false);
      setOfferModalOpen(true);
      return;
    }
    if (!courseId || loadingOfferLetter) return;
    setLoadingOfferLetter(true);
    try {
      const res = await offerLetterService.getForCourse(courseId);
      if (res?.offerLetter) {
        setOfferLetter(res.offerLetter);
        setOfferIsFirstTime(false);
        setOfferModalOpen(true);
      }
    } catch (err: any) {
      alert(err?.response?.data?.message || 'Offer letter is not yet available for this enrollment.');
    } finally {
      setLoadingOfferLetter(false);
    }
  };

  const handleToggleLessonComplete = async (lessonId: string) => {
    if (!courseId) return;
    const nextState = !completedLessons[lessonId];
    setCompletedLessons((prev) => ({ ...prev, [lessonId]: nextState }));
    try {
      await adminService.markLessonProgress(courseId, lessonId, nextState);
    } catch {}
  };

  const handleMarkAsRead = async (annId: string) => {
    if (!courseId || readAnnouncements[annId]) return;
    setReadAnnouncements((prev) => ({ ...prev, [annId]: true }));
    try {
      await adminService.markAnnouncementRead(courseId, annId);
    } catch {}
  };

  const handleOpenSubmitModal = async (asg: ClassroomAssignment) => {
    setSelectedAsgForSubmit(asg);
    setIsSubmitModalOpen(true);
    setLoadingAsgSubs(true);
    setSubmitForm({
      githubUrl: '',
      liveUrl: '',
      textEntry: '',
      fileName: '',
      fileUrl: '',
      fileSize: '',
      notes: '',
    });

    try {
      if (courseId) {
        const subs = await adminService.getAssignmentSubmissions(courseId, asg.id);
        setAsgSubmissions(subs || []);
      }
    } catch {
      setAsgSubmissions([]);
    } finally {
      setLoadingAsgSubs(false);
    }
  };

  const handleSubmitAssignmentForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!courseId || !selectedAsgForSubmit) return;

    if (!submitForm.githubUrl && !submitForm.fileUrl && !submitForm.textEntry) {
      alert('Please provide at least one submission item: a GitHub link, an uploaded file, or a written solution.');
      return;
    }

    setSubmittingAsg(true);
    try {
      await adminService.submitAssignment(courseId, selectedAsgForSubmit.id, {
        userId: user?.id,
        ...submitForm,
      });
      alert('Assignment submitted successfully!');
      // Refresh submissions list
      const refreshed = await adminService.getAssignmentSubmissions(courseId, selectedAsgForSubmit.id);
      setAsgSubmissions(refreshed || []);
      fetchClassroom();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to submit assignment');
    } finally {
      setSubmittingAsg(false);
    }
  };

  const handleOpenProjSubmitModal = async (proj: ClassroomProject) => {
    setSelectedProjForSubmit(proj);
    setIsProjSubmitModalOpen(true);
    setLoadingProjSubs(true);
    setProjSubmitForm({
      githubUrl: '',
      demoUrl: '',
      reportFileName: '',
      reportFileUrl: '',
      notes: '',
    });

    try {
      if (courseId) {
        const subs = await adminService.getProjectSubmissions(courseId, proj.id);
        setProjSubmissions(subs || []);
      }
    } catch {
      setProjSubmissions([]);
    } finally {
      setLoadingProjSubs(false);
    }
  };

  const handleSubmitProjectForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!courseId || !selectedProjForSubmit) return;

    if (!projSubmitForm.githubUrl && !projSubmitForm.demoUrl && !projSubmitForm.reportFileUrl) {
      alert('Please provide at least a GitHub repository URL, a live demo URL, or a project report file.');
      return;
    }

    setSubmittingProj(true);
    try {
      await adminService.submitProject(courseId, selectedProjForSubmit.id, {
        userId: user?.id,
        ...projSubmitForm,
      });
      alert('Capstone Project submitted for mentor review!');
      const refreshed = await adminService.getProjectSubmissions(courseId, selectedProjForSubmit.id);
      setProjSubmissions(refreshed || []);
      fetchClassroom();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to submit capstone project');
    } finally {
      setSubmittingProj(false);
    }
  };

  const handleSendAiMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim() || isAiReplying || !courseId) return;

    const userText = chatInput.trim();
    const history = aiMessages.slice(1).map((m) => ({ role: m.role, text: m.text }));
    setAiMessages((prev) => [...prev, { role: 'user', text: userText }]);
    setChatInput('');
    setIsAiReplying(true);

    try {
      const res = await aiService.chatClassroom(courseId, userText, history);
      setAiMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: res.reply,
          fallback: res.fallback,
          suggestSupportTicket: res.suggestSupportTicket,
          sourcesUsed: res.sourcesUsed,
        },
      ]);
    } catch (err: any) {
      const msg =
        err?.response?.status === 403
          ? 'Access denied: You must be enrolled in this internship to use its Classroom AI Assistant.'
          : 'Classroom AI Assistant is temporarily unavailable. Please raise a Support Ticket below so your mentor can assist.';
      setAiMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: msg,
          fallback: true,
          suggestSupportTicket: true,
        },
      ]);
    } finally {
      setIsAiReplying(false);
    }
  };

  const handleSubmitAiTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!courseId) return;
    setAiTicketSubmitting(true);
    try {
      const transcript = aiMessages
        .slice(-6)
        .map((m) => `${m.role.toUpperCase()}: ${m.text}`)
        .join('\n');
      await aiService.createSupportTicket({
        courseId,
        source: 'CLASSROOM_ASSISTANT',
        subject: aiTicketSubject || `Classroom Help: ${data?.course.title || courseId}`,
        description: aiTicketDesc,
        aiTranscript: transcript,
      });
      setAiTicketDone(true);
    } finally {
      setAiTicketSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center text-slate-100">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  const course = data?.course;
  const classroom = data?.classroom;
  const announcements = data?.announcements || [];
  const liveClasses = data?.liveClasses || [];
  const assignments = data?.assignments || [];
  const resources = data?.resources || [];
  const modules = data?.modules || [];

  // Parse attachments safely
  const parseAttachments = (att: any): AnnouncementAttachment[] => {
    if (!att) return [];
    if (Array.isArray(att)) return att;
    try {
      const parsed = JSON.parse(att);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  };

  // Calculate unread count
  const unreadAnnouncementsCount = announcements.filter((a) => !readAnnouncements[a.id]).length;

  // Flatten recently uploaded lectures
  const recentLectures = modules.flatMap((m: any) =>
    (m.lessons || []).map((l: any) => ({ ...l, moduleTitle: m.title }))
  ).slice(0, 4);

  const getCategoryBadge = (cat: string) => {
    switch (cat) {
      case 'LIVE_CLASS':
        return <Badge variant="primary">Live Class</Badge>;
      case 'NEW_LECTURE':
        return <Badge variant="success">New Lecture</Badge>;
      case 'ASSIGNMENT':
        return <Badge variant="warning">Assignment</Badge>;
      case 'DEADLINE':
        return <Badge variant="danger">Deadline</Badge>;
      case 'SCHEDULE_CHANGE':
        return <Badge variant="warning">Schedule Change</Badge>;
      case 'PROJECT':
        return <Badge variant="primary">Project</Badge>;
      case 'CERTIFICATE':
        return <Badge variant="success">Certificate</Badge>;
      case 'GENERAL':
      default:
        return <Badge variant="neutral">General</Badge>;
    }
  };

  return (
    <div className="glass-scope app-background classroom-glass min-h-screen flex flex-col">
      {/* Classroom Header */}
      <header className="h-12 bg-slate-950 border-b border-slate-800 px-4 flex items-center justify-between z-30 shrink-0">
        <div className="flex items-center gap-3">
          <Link to="/student" className="flex items-center shrink-0">
            <BrandLogo variant="dark" size="sm" />
          </Link>
          <span className="text-slate-700">|</span>
          <Link
            to="/student/internships"
            className="flex items-center gap-1.5 text-xs text-slate-400 hover:text-white transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Dashboard</span>
          </Link>
          <span className="text-slate-700">|</span>
          <h2 className="text-xs font-semibold text-slate-200 truncate max-w-xs sm:max-w-md">
            {course?.title || 'Internship Classroom'}
          </h2>
          <Badge variant="success">Active Cohort</Badge>
        </div>

        <div className="flex items-center gap-2">
          {user?.role === 'STUDENT' && (
            <Button
              variant="ghost"
              size="sm"
              className="text-xs text-slate-300 hover:text-white hover:bg-slate-800"
              onClick={handleOpenOfferLetter}
              disabled={loadingOfferLetter}
              title="View your Internship Offer Letter"
            >
              <FileText className="w-3.5 h-3.5 mr-1 text-blue-400" />
              <span className="hidden sm:inline">
                {loadingOfferLetter ? 'Loading...' : 'Offer Letter'}
              </span>
            </Button>
          )}

          <Button
            variant="ghost"
            size="sm"
            className={`text-xs ${aiTutorOpen ? 'bg-purple-900/40 text-purple-300' : 'text-slate-300 hover:bg-slate-800'}`}
            onClick={() => setAiTutorOpen((prev) => !prev)}
          >
            <Bot className="w-3.5 h-3.5 mr-1 text-purple-400" />
            <span>AI Tutor</span>
          </Button>

          <Button
            variant="ghost"
            size="sm"
            className="text-slate-300 hover:text-white hover:bg-slate-800 text-xs"
            onClick={() => setCurriculumOpen((prev) => !prev)}
          >
            <Menu className="w-3.5 h-3.5 mr-1" />
            <span>{curriculumOpen ? 'Hide Index' : 'Show Index'}</span>
          </Button>
        </div>
      </header>

      {/* Classroom Workspace */}
      <div className="flex-1 flex overflow-hidden">
        {/* Main Content Area */}
        <main className="flex-1 overflow-y-auto bg-slate-950 flex flex-col">
          {/* Sub Navigation Bar within Classroom */}
          <div className="bg-slate-900 border-b border-slate-800 px-4 flex gap-4 text-xs font-medium text-slate-400 overflow-x-auto whitespace-nowrap">
            {[
              { id: 'overview', label: 'Classroom Overview' },
              { id: 'theater', label: 'Lecture Theater' },
              {
                id: 'announcements',
                label: `Announcements ${unreadAnnouncementsCount > 0 ? `(${unreadAnnouncementsCount} unread)` : `(${announcements.length})`}`,
              },
              { id: 'assignments', label: `Assignments (${assignments.length})` },
              { id: 'projects', label: `Projects (${((data as any)?.projects || []).length})` },
              { id: 'progress', label: 'Multi-Factor Progress' },
              { id: 'live', label: `Live Zoom Classes (${liveClasses.length})` },
              { id: 'resources', label: `Drive Resources (${resources.length})` },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={`py-2.5 border-b-2 font-medium cursor-pointer transition-colors ${
                  activeTab === tab.id
                    ? 'border-blue-500 text-blue-400 font-semibold'
                    : 'border-transparent hover:text-slate-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex-1 p-4 sm:p-6 flex flex-col max-w-5xl mx-auto w-full">
            {classroomError && !data && (
              <div className="mb-6 p-4 rounded-xl bg-rose-950/50 border border-rose-800 text-rose-200 flex items-center justify-between gap-4">
                <span className="text-xs">{classroomError}</span>
                <Button variant="outline" size="sm" onClick={fetchClassroom}>
                  Retry
                </Button>
              </div>
            )}
            {/* ==================================================== */}
            {/* 1. INDIVIDUAL CLASSROOM OVERVIEW */}
            {/* ==================================================== */}
            {activeTab === 'overview' && (
              <div className="space-y-6">
                {/* Hero Header Card */}
                <div className="p-6 rounded-2xl bg-gradient-to-r from-slate-900 to-slate-800 border border-slate-800 shadow-xl relative overflow-hidden">
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div className="space-y-2 max-w-2xl">
                      <div className="flex items-center gap-2">
                        <Badge variant="primary">{course?.category || 'Engineering'}</Badge>
                        <span className="text-xs text-slate-400">• {course?.durationWeeks} Weeks Cohort</span>
                      </div>
                      <h1 className="text-2xl font-bold text-white tracking-tight">
                        {course?.title}
                      </h1>
                      <p className="text-xs text-slate-300 leading-relaxed">
                        {course?.description}
                      </p>
                    </div>

                    {/* Multi-Factor Real Activity Progress Indicator */}
                    <div className="p-4 rounded-xl bg-slate-950/70 border border-slate-800 flex flex-col items-center justify-center min-w-[200px] text-center">
                      <div className="text-xs text-slate-400 font-medium">Holistic Activity Progress</div>
                      <div className="text-3xl font-extrabold text-blue-400 my-1">
                        {studentProgressBreakdown ? `${studentProgressBreakdown.overallPercentage}%` : '0%'}
                      </div>
                      <div className="w-full bg-slate-800 h-1.5 rounded-full overflow-hidden">
                        <div
                          className="bg-blue-500 h-full transition-all duration-500"
                          style={{ width: `${studentProgressBreakdown?.overallPercentage || 0}%` }}
                        />
                      </div>
                      <button
                        onClick={() => setActiveTab('progress')}
                        className="text-[10px] text-emerald-400 mt-1 font-medium hover:underline cursor-pointer"
                      >
                        {studentProgressBreakdown?.isEligibleForCertificate ? 'Eligible for Certificate' : 'View Requirements & Progress'}
                      </button>
                    </div>
                  </div>
                </div>

                {/* 2-Column Grid of Overview Sections */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  {/* Latest Announcements Widget */}
                  <div className="p-5 rounded-xl bg-slate-900 border border-slate-800 space-y-4">
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
                        <Megaphone className="w-4 h-4 text-blue-400" />
                        <span>Latest Announcements</span>
                      </h3>
                      <button
                        onClick={() => setActiveTab('announcements')}
                        className="text-xs text-blue-400 hover:text-blue-300 transition-colors"
                      >
                        View all ({announcements.length})
                      </button>
                    </div>

                    <div className="space-y-3">
                      {announcements.slice(0, 3).map((ann) => {
                        const isRead = readAnnouncements[ann.id];
                        const atts = parseAttachments(ann.attachments);
                        return (
                          <div
                            key={ann.id}
                            onClick={() => handleMarkAsRead(ann.id)}
                            className={`p-3 rounded-lg border transition-colors cursor-pointer ${
                              !isRead
                                ? 'bg-slate-800/80 border-blue-500/40 shadow-xs'
                                : 'bg-slate-900/60 border-slate-800'
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="flex items-center gap-1.5">
                                {ann.isPinned && <Pin className="w-3 h-3 text-amber-400 rotate-45 shrink-0" />}
                                <h4 className="text-xs font-semibold text-slate-200 line-clamp-1">{ann.title}</h4>
                              </div>
                              <div className="flex items-center gap-1.5 shrink-0">
                                {getCategoryBadge(ann.category)}
                                {!isRead && (
                                  <span className="w-2 h-2 rounded-full bg-blue-500 shrink-0" title="Unread" />
                                )}
                              </div>
                            </div>
                            <p className="text-[11px] text-slate-400 mt-1 line-clamp-2 leading-relaxed">
                              {ann.description}
                            </p>
                            <div className="mt-2 flex items-center justify-between text-[10px] text-slate-500">
                              <span>{ann.authorName} • {new Date(ann.publishDate || ann.createdAt).toLocaleDateString()}</span>
                              {atts.length > 0 && (
                                <span className="flex items-center gap-1 text-blue-400">
                                  <Paperclip className="w-3 h-3" />
                                  <span>{atts.length} attachment{atts.length > 1 ? 's' : ''}</span>
                                </span>
                              )}
                            </div>
                          </div>
                        );
                      })}
                      {announcements.length === 0 && (
                        <div className="text-xs text-slate-500 py-4 text-center">No announcements posted yet.</div>
                      )}
                    </div>
                  </div>

                  {/* Upcoming Live Sessions Widget */}
                  <div className="p-5 rounded-xl bg-slate-900 border border-slate-800 space-y-4">
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
                        <Video className="w-4 h-4 text-purple-400" />
                        <span>Upcoming Live Mentorship Sessions</span>
                      </h3>
                      <button
                        onClick={() => setActiveTab('live')}
                        className="text-xs text-blue-400 hover:text-blue-300 transition-colors"
                      >
                        All sessions
                      </button>
                    </div>

                    <div className="space-y-3">
                      {liveClasses.slice(0, 3).map((live) => (
                        <div key={live.id} className="p-3 rounded-lg bg-slate-800/60 border border-slate-800 flex items-center justify-between gap-3">
                          <div className="space-y-0.5">
                            <h4 className="text-xs font-semibold text-slate-200">{live.title}</h4>
                            <div className="text-[11px] text-slate-400 flex items-center gap-1">
                              <Calendar className="w-3 h-3 text-purple-400" />
                              <span>{new Date(live.scheduledAt).toLocaleString()}</span>
                            </div>
                          </div>
                          <a
                            href={live.meetingUrl || classroom?.zoomMeetingUrl || '#'}
                            target="_blank"
                            rel="noreferrer"
                            className="px-2.5 py-1 text-xs font-semibold rounded bg-blue-600 hover:bg-blue-700 text-white shrink-0 flex items-center gap-1"
                          >
                            <span>Join</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        </div>
                      ))}
                      {liveClasses.length === 0 && (
                        <div className="text-xs text-slate-500 py-4 text-center">No live sessions scheduled.</div>
                      )}
                    </div>
                  </div>

                  {/* Pending Assignments Widget */}
                  <div className="p-5 rounded-xl bg-slate-900 border border-slate-800 space-y-4">
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
                        <FileCheck2 className="w-4 h-4 text-amber-400" />
                        <span>Pending Graded Assignments</span>
                      </h3>
                      <button
                        onClick={() => setActiveTab('assignments')}
                        className="text-xs text-blue-400 hover:text-blue-300 transition-colors"
                      >
                        All ({assignments.length})
                      </button>
                    </div>

                    <div className="space-y-3">
                      {assignments.slice(0, 3).map((asg) => (
                        <div key={asg.id} className="p-3 rounded-lg bg-slate-800/60 border border-slate-800 flex items-center justify-between gap-3">
                          <div>
                            <h4 className="text-xs font-semibold text-slate-200">{asg.title}</h4>
                            <div className="text-[11px] text-amber-400 mt-0.5">
                              Due: {new Date(asg.dueDate).toLocaleDateString()} • {asg.maxMarks} Points
                            </div>
                          </div>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setActiveTab('assignments')}
                            className="text-xs border-slate-700 hover:bg-slate-700 text-slate-300"
                          >
                            Review Task
                          </Button>
                        </div>
                      ))}
                      {assignments.length === 0 && (
                        <div className="text-xs text-slate-500 py-4 text-center">No pending assignments.</div>
                      )}
                    </div>
                  </div>

                  {/* Recently Uploaded Lectures */}
                  <div className="p-5 rounded-xl bg-slate-900 border border-slate-800 space-y-4">
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
                        <PlayCircle className="w-4 h-4 text-emerald-400" />
                        <span>Recently Uploaded Lectures</span>
                      </h3>
                      <button
                        onClick={() => setActiveTab('theater')}
                        className="text-xs text-blue-400 hover:text-blue-300 transition-colors"
                      >
                        Open Theater
                      </button>
                    </div>

                    <div className="space-y-2">
                      {recentLectures.map((lec: any) => (
                        <div
                          key={lec.id}
                          onClick={() => {
                            setSelectedLesson(lec);
                            setActiveTab('theater');
                          }}
                          className="p-2.5 rounded-lg hover:bg-slate-800/60 transition-colors cursor-pointer flex items-center justify-between text-xs"
                        >
                          <div className="flex items-center gap-2 truncate">
                            <Video className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                            <span className="text-slate-300 truncate font-medium">{lec.title}</span>
                          </div>
                          <span className="text-[10px] text-slate-500 shrink-0 ml-2">{lec.duration || 30} mins</span>
                        </div>
                      ))}
                      {recentLectures.length === 0 && (
                        <div className="text-xs text-slate-500 py-4 text-center">No lectures available.</div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Quick Resources Bar */}
                <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-3">
                  <h3 className="text-xs font-semibold text-slate-300 uppercase tracking-wider">
                    Classroom Quick Resources & Google Drive Links
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {classroom?.googleDriveUrl && (
                      <a
                        href={classroom.googleDriveUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="p-3 rounded-lg bg-slate-800/70 hover:bg-slate-800 border border-slate-700/60 flex items-center gap-3 transition-colors text-xs"
                      >
                        <FileText className="w-4 h-4 text-emerald-400 shrink-0" />
                        <div className="truncate">
                          <div className="font-semibold text-slate-200">Google Drive Folder</div>
                          <div className="text-[10px] text-slate-400">Curriculum Documents & Slides</div>
                        </div>
                      </a>
                    )}
                    {classroom?.githubOrgUrl && (
                      <a
                        href={classroom.githubOrgUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="p-3 rounded-lg bg-slate-800/70 hover:bg-slate-800 border border-slate-700/60 flex items-center gap-3 transition-colors text-xs"
                      >
                        <Layers className="w-4 h-4 text-blue-400 shrink-0" />
                        <div className="truncate">
                          <div className="font-semibold text-slate-200">GitHub Organization</div>
                          <div className="text-[10px] text-slate-400">Starter Repositories & Tests</div>
                        </div>
                      </a>
                    )}
                    {classroom?.telegramUrl && (
                      <a
                        href={classroom.telegramUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="p-3 rounded-lg bg-slate-800/70 hover:bg-slate-800 border border-slate-700/60 flex items-center gap-3 transition-colors text-xs"
                      >
                        <Bot className="w-4 h-4 text-purple-400 shrink-0" />
                        <div className="truncate">
                          <div className="font-semibold text-slate-200">Cohort Community</div>
                          <div className="text-[10px] text-slate-400">Telegram / Discussions</div>
                        </div>
                      </a>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* ==================================================== */}
            {/* 2. RECORDED LECTURE THEATER (YouTube Unlisted) */}
            {/* ==================================================== */}
            {activeTab === 'theater' && (
              <div className="space-y-4">
                {selectedLesson ? (
                  <div>
                    {/* YouTube Unlisted / Video Player */}
                    <div className="w-full aspect-video bg-black rounded-xl overflow-hidden border border-slate-800 relative shadow-2xl">
                      <iframe
                        className="w-full h-full"
                        src={
                          selectedLesson.videoUrl?.includes('embed')
                            ? selectedLesson.videoUrl
                            : `https://www.youtube-nocookie.com/embed/${selectedLesson.youtubeId || 'dQw4w9WgXcQ'}`
                        }
                        title={selectedLesson.title}
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                        allowFullScreen
                      />
                    </div>

                    {/* Disclaimer Bar */}
                    <div className="mt-2 text-[11px] text-slate-500 flex items-center justify-between">
                      <span className="italic">
                        * Recorded lecture delivered via YouTube Unlisted stream. Links do not provide DRM-level access protection.
                      </span>
                      <span className="font-mono text-[10px] text-slate-600">ID: {selectedLesson.youtubeId || 'Unlisted'}</span>
                    </div>

                    {/* Lecture Controls & Progress Bar */}
                    <div className="mt-3 p-4 rounded-xl bg-slate-900 border border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-4">
                      <div>
                        <div className="flex items-center gap-2">
                          <h1 className="text-lg font-bold text-slate-100">{selectedLesson.title}</h1>
                          {completedLessons[selectedLesson.id] && (
                            <Badge variant="success">Completed</Badge>
                          )}
                        </div>
                        <p className="text-xs text-slate-400 mt-0.5">
                          Duration: {selectedLesson.duration || 45} mins • Track: {course?.title}
                        </p>
                      </div>

                      <div className="flex items-center gap-2 flex-wrap">
                        {/* Prev Lecture Button */}
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            const allLessons = modules.flatMap((m: any) => m.lessons || []);
                            const curIdx = allLessons.findIndex((l: any) => l.id === selectedLesson.id);
                            if (curIdx > 0) setSelectedLesson(allLessons[curIdx - 1]);
                          }}
                          className="text-xs border-slate-700 text-slate-300 hover:bg-slate-800"
                        >
                          <ChevronLeft className="w-3.5 h-3.5 mr-0.5" />
                          <span>Prev</span>
                        </Button>

                        {/* Next Lecture Button */}
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            const allLessons = modules.flatMap((m: any) => m.lessons || []);
                            const curIdx = allLessons.findIndex((l: any) => l.id === selectedLesson.id);
                            if (curIdx < allLessons.length - 1) setSelectedLesson(allLessons[curIdx + 1]);
                          }}
                          className="text-xs border-slate-700 text-slate-300 hover:bg-slate-800"
                        >
                          <span>Next</span>
                          <ChevronRight className="w-3.5 h-3.5 ml-0.5" />
                        </Button>

                        {/* Mark Complete Toggle */}
                        <Button
                          variant={completedLessons[selectedLesson.id] ? 'outline' : 'primary'}
                          size="sm"
                          onClick={() => handleToggleLessonComplete(selectedLesson.id)}
                          className={`gap-1.5 text-xs ${
                            completedLessons[selectedLesson.id]
                              ? 'border-emerald-700 text-emerald-400 hover:bg-emerald-950/40'
                              : ''
                          }`}
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>{completedLessons[selectedLesson.id] ? 'Completed' : 'Mark as Complete'}</span>
                        </Button>
                      </div>
                    </div>

                    {/* Lecture Description & Notes */}
                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mt-4">
                      <div className="lg:col-span-2 p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-3">
                        <h3 className="text-xs font-semibold text-slate-300 uppercase tracking-wider">
                          Lecture Overview & Concepts Covered
                        </h3>
                        <p className="text-xs text-slate-300 leading-relaxed whitespace-pre-line">
                          {selectedLesson.description ||
                            'In this session, explore core technical architectures and production-level patterns.'}
                        </p>

                        {selectedLesson.notes && (
                          <div className="mt-4 pt-3 border-t border-slate-800 space-y-2">
                            <h4 className="text-xs font-semibold text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
                              <Bookmark className="w-3.5 h-3.5 text-blue-400" />
                              <span>Lecture Notes & Key Takeaways</span>
                            </h4>
                            <div className="p-3 bg-slate-950 rounded-lg text-xs font-mono text-slate-300 leading-relaxed whitespace-pre-line border border-slate-800">
                              {selectedLesson.notes}
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Related Resources & Drive Docs */}
                      <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-3">
                        <h3 className="text-xs font-semibold text-slate-300 uppercase tracking-wider">
                          Related Resources
                        </h3>

                        <div className="space-y-2">
                          {selectedLesson.documentUrl && (
                            <a
                              href={selectedLesson.documentUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="p-2.5 rounded-lg bg-slate-800 hover:bg-slate-700/80 border border-slate-700 text-xs text-slate-200 flex items-center justify-between transition-colors"
                            >
                              <div className="flex items-center gap-2 truncate">
                                <FileText className="w-4 h-4 text-blue-400 shrink-0" />
                                <span className="font-medium truncate">Official Lecture Slides</span>
                              </div>
                              <ExternalLink className="w-3 h-3 text-slate-400 shrink-0" />
                            </a>
                          )}

                          {(() => {
                            const parsedRes = parseAttachments(selectedLesson.resources);
                            return parsedRes.map((r, i) => (
                              <a
                                key={i}
                                href={r.url}
                                target="_blank"
                                rel="noreferrer"
                                className="p-2.5 rounded-lg bg-slate-800 hover:bg-slate-700/80 border border-slate-700 text-xs text-slate-200 flex items-center justify-between transition-colors"
                              >
                                <div className="flex items-center gap-2 truncate">
                                  <Paperclip className="w-4 h-4 text-emerald-400 shrink-0" />
                                  <span className="font-medium truncate">{r.name}</span>
                                </div>
                                <ExternalLink className="w-3 h-3 text-slate-400 shrink-0" />
                              </a>
                            ));
                          })()}

                          {!selectedLesson.documentUrl && !selectedLesson.resources && (
                            <div className="text-xs text-slate-500 py-3 text-center">
                              No additional resources attached to this lecture.
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="p-16 text-center text-slate-500">
                    <p>Select a lesson from the curriculum index on the right.</p>
                  </div>
                )}
              </div>
            )}

            {/* ==================================================== */}
            {/* 3. STUDENT ANNOUNCEMENTS MODULE */}
            {/* ==================================================== */}
            {activeTab === 'announcements' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-base font-bold text-slate-100">Cohort Announcements</h3>
                    <p className="text-xs text-slate-400 mt-0.5">Official updates, schedule changes, and releases from mentors.</p>
                  </div>
                  {unreadAnnouncementsCount > 0 && (
                    <Badge variant="primary">{unreadAnnouncementsCount} Unread</Badge>
                  )}
                </div>

                <div className="space-y-4">
                  {announcements.map((ann) => {
                    const isRead = readAnnouncements[ann.id];
                    const atts = parseAttachments(ann.attachments);

                    return (
                      <div
                        key={ann.id}
                        onClick={() => handleMarkAsRead(ann.id)}
                        className={`p-5 rounded-xl border transition-all ${
                          !isRead
                            ? 'bg-slate-900 border-blue-500/50 shadow-md ring-1 ring-blue-500/20'
                            : 'bg-slate-900/60 border-slate-800'
                        }`}
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-800/80">
                          <div className="flex items-center gap-2">
                            {ann.isPinned && (
                              <span className="flex items-center gap-1 text-[11px] font-semibold text-amber-400 bg-amber-950/40 px-2 py-0.5 rounded border border-amber-800/60">
                                <Pin className="w-3 h-3 rotate-45" />
                                Pinned
                              </span>
                            )}
                            <h4 className="text-sm font-semibold text-slate-100">{ann.title}</h4>
                          </div>

                          <div className="flex items-center gap-2">
                            {getCategoryBadge(ann.category)}
                            {isRead ? (
                              <span className="text-[10px] text-slate-500 flex items-center gap-1">
                                <Check className="w-3 h-3 text-emerald-400" /> Read
                              </span>
                            ) : (
                              <span className="text-[10px] font-semibold text-blue-400 flex items-center gap-1">
                                <span className="w-1.5 h-1.5 rounded-full bg-blue-400 animate-pulse" /> Unread
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="text-xs text-slate-400 mt-2 flex items-center gap-2">
                          <span>By <strong className="text-slate-300">{ann.authorName}</strong></span>
                          <span>•</span>
                          <span>Published {new Date(ann.publishDate || ann.createdAt).toLocaleString()}</span>
                        </div>

                        <p className="text-xs text-slate-300 leading-relaxed mt-3 whitespace-pre-line">
                          {ann.description || ann.content}
                        </p>

                        {/* Attachments Display */}
                        {atts.length > 0 && (
                          <div className="mt-4 pt-3 border-t border-slate-800 space-y-2">
                            <div className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                              <Paperclip className="w-3 h-3 text-slate-400" />
                              <span>Attachments ({atts.length})</span>
                            </div>
                            <div className="flex flex-wrap gap-2">
                              {atts.map((att, idx) => (
                                <a
                                  key={idx}
                                  href={att.url}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs text-slate-200 transition-colors"
                                >
                                  <FileText className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                                  <span className="font-medium truncate max-w-xs">{att.name}</span>
                                  <Download className="w-3 h-3 text-slate-400 shrink-0" />
                                </a>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* ==================================================== */}
            {/* 4. ASSIGNMENTS */}
            {/* ==================================================== */}
            {activeTab === 'assignments' && (
              <div className="space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-slate-800">
                  <div>
                    <h3 className="text-base font-bold text-slate-100">Coursework Assignments & Milestones</h3>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Submit projects, code repositories, and documentation before deadlines. Review marks and detailed mentor feedback.
                    </p>
                  </div>
                </div>

                <div className="space-y-3">
                  {assignments.map((asg) => {
                    const isPassedDeadline = new Date() > new Date(asg.dueDate);
                    const attList = parseAttachments(asg.attachments);

                    return (
                      <div
                        key={asg.id}
                        className="p-5 rounded-xl bg-slate-900 border border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-4 transition-all hover:border-slate-700"
                      >
                        <div className="space-y-2 max-w-2xl">
                          <div className="flex items-center gap-2 flex-wrap">
                            <h4 className="text-sm font-semibold text-slate-100">{asg.title}</h4>
                            <Badge variant={isPassedDeadline ? 'neutral' : 'warning'}>
                              {isPassedDeadline ? 'Past Deadline' : 'Active Milestone'}
                            </Badge>
                            {asg.moduleId && (
                              <span className="text-[10px] text-slate-400 bg-slate-800 px-2 py-0.5 rounded border border-slate-700 font-mono">
                                {modules.find((m) => m.id === asg.moduleId)?.title || 'Module Linked'}
                              </span>
                            )}
                          </div>

                          <p className="text-xs text-slate-300 leading-relaxed whitespace-pre-line">
                            {asg.description}
                          </p>

                          <div className="flex items-center gap-4 text-xs text-slate-400 flex-wrap pt-1">
                            <div className="flex items-center gap-1.5 text-amber-400 font-medium">
                              <Clock className="w-3.5 h-3.5" />
                              <span>Due: {new Date(asg.dueDate).toLocaleDateString('en-IN', { dateStyle: 'medium' })}</span>
                            </div>
                            <span>•</span>
                            <span className="text-slate-300 font-semibold">{asg.maxMarks} Max Marks</span>
                            <span>•</span>
                            <span className="text-slate-400">
                              Allowed: {asg.allowedFormats?.split(',').join(', ') || 'GitHub, Files, Text'}
                            </span>
                          </div>

                          {/* Assignment Attachments if any */}
                          {attList.length > 0 && (
                            <div className="flex items-center gap-2 flex-wrap pt-1">
                              <span className="text-[11px] text-slate-400 font-semibold flex items-center gap-1">
                                <Paperclip className="w-3 h-3" /> Starter Resources:
                              </span>
                              {attList.map((att, idx) => (
                                <a
                                  key={idx}
                                  href={att.url}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="text-[11px] text-blue-400 hover:underline flex items-center gap-1 bg-slate-800/80 px-2 py-0.5 rounded border border-slate-700"
                                >
                                  <span>{att.name}</span>
                                  <ExternalLink className="w-2.5 h-2.5" />
                                </a>
                              ))}
                            </div>
                          )}
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <Button
                            variant="primary"
                            size="sm"
                            onClick={() => handleOpenSubmitModal(asg)}
                            className="text-xs gap-1.5 shadow-md"
                          >
                            <FileCheck2 className="w-3.5 h-3.5" />
                            <span>Submit Solution</span>
                          </Button>
                        </div>
                      </div>
                    );
                  })}

                  {assignments.length === 0 && (
                    <div className="p-8 text-center text-xs text-slate-500 italic rounded-xl bg-slate-900/40 border border-dashed border-slate-800">
                      No assignments published for this internship yet.
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* ==================================================== */}
            {/* 4.5. CAPSTONE PROJECTS TAB */}
            {/* ==================================================== */}
            {activeTab === 'projects' && (
              <div className="space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-slate-800">
                  <div>
                    <h3 className="text-base font-bold text-slate-100">Industry Capstone Projects</h3>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Deliver production-grade code, architecture reports, and live demos to demonstrate job-ready competency.
                    </p>
                  </div>
                </div>

                <div className="space-y-4">
                  {((data as any)?.projects || []).map((proj: ClassroomProject) => {
                    const isPassedDeadline = proj.deadline ? new Date() > new Date(proj.deadline) : false;

                    return (
                      <div
                        key={proj.id}
                        className="p-5 rounded-xl bg-slate-900 border border-slate-800 space-y-4 transition-all hover:border-slate-700"
                      >
                        <div className="flex flex-col md:flex-row md:items-start justify-between gap-3">
                          <div className="space-y-1.5">
                            <div className="flex items-center gap-2 flex-wrap">
                              <h4 className="text-sm font-semibold text-slate-100">{proj.title}</h4>
                              <Badge variant="primary">Capstone Project</Badge>
                              {isPassedDeadline && <Badge variant="danger">Deadline Passed</Badge>}
                            </div>
                            <p className="text-xs text-slate-300 leading-relaxed max-w-3xl whitespace-pre-line">
                              {proj.description}
                            </p>
                          </div>

                          <div className="shrink-0 flex items-center gap-2">
                            <Button
                              variant="primary"
                              size="sm"
                              onClick={() => handleOpenProjSubmitModal(proj)}
                              className="text-xs gap-1.5 shadow-md"
                            >
                              <Upload className="w-3.5 h-3.5" />
                              <span>Submit Deliverables</span>
                            </Button>
                          </div>
                        </div>

                        {/* Project Specs Grid */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-slate-800/80 text-xs text-slate-300">
                          {proj.requirements && (
                            <div className="p-3 rounded-lg bg-slate-950/60 border border-slate-800 space-y-1">
                              <span className="font-semibold text-slate-400 uppercase tracking-wider text-[10px]">
                                Requirements & Checklist
                              </span>
                              <p className="whitespace-pre-line text-slate-300 leading-relaxed">
                                {proj.requirements}
                              </p>
                            </div>
                          )}

                          {proj.instructions && (
                            <div className="p-3 rounded-lg bg-slate-950/60 border border-slate-800 space-y-1">
                              <span className="font-semibold text-slate-400 uppercase tracking-wider text-[10px]">
                                Instructions & Rubric
                              </span>
                              <p className="whitespace-pre-line text-slate-300 leading-relaxed">
                                {proj.instructions}
                              </p>
                            </div>
                          )}
                        </div>

                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-slate-400 pt-3 border-t border-slate-800">
                          <div className="flex items-center gap-3">
                            {proj.deadline && (
                              <div className="flex items-center gap-1.5 text-amber-400">
                                <Clock className="w-3.5 h-3.5" />
                                <span>Deadline: {new Date(proj.deadline).toLocaleDateString('en-IN', { dateStyle: 'medium' })}</span>
                              </div>
                            )}
                            <span>•</span>
                            <span className="text-slate-300 font-medium">Max Marks: {proj.maxMarks}</span>
                          </div>

                          <Button
                            size="sm"
                            variant="primary"
                            onClick={() => handleOpenProjSubmitModal(proj)}
                            className="gap-1.5"
                          >
                            <Upload className="w-3.5 h-3.5" />
                            <span>Submit Deliverables & Track Review</span>
                          </Button>
                        </div>
                      </div>
                    );
                  })}

                  {(!((data as any)?.projects) || ((data as any)?.projects.length === 0)) && (
                    <div className="p-8 text-center text-xs text-slate-500 italic rounded-xl bg-slate-900/40 border border-dashed border-slate-800">
                      No capstone projects published for this internship track yet.
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* ==================================================== */}
            {/* 4.6. MULTI-FACTOR REAL ACTIVITY PROGRESS TAB */}
            {/* ==================================================== */}
            {activeTab === 'progress' && (
              <div className="space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-slate-800">
                  <div>
                    <h3 className="text-base font-bold text-slate-100">Internship Multi-Factor Mastery Index</h3>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Your overall internship completion is derived strictly from real activities across lectures, assignments, verified live attendance, and projects.
                    </p>
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-blue-950/40 border border-blue-800/60 text-xs text-blue-200 space-y-1">
                  <div className="font-bold flex items-center gap-1.5 text-blue-100">
                    <Sparkles className="w-4 h-4 text-blue-400" />
                    <span>Learning Integrity & Mastery Policy</span>
                  </div>
                  <p className="text-slate-300 leading-relaxed text-[11px]">
                    Watching video lectures alone does not prove learning competency. Quicky requires active participation, homework code verification, live attendance, and a passing capstone project to unlock your certificate.
                  </p>
                </div>

                {studentProgressBreakdown && (
                  <div className="space-y-6">
                    {/* Overall Progress Banner */}
                    <div className="p-5 rounded-xl bg-slate-900 border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div>
                        <div className="text-xs text-slate-400">Weighted Internship Score</div>
                        <div className="text-3xl font-extrabold text-white mt-0.5">
                          {studentProgressBreakdown.overallPercentage}%
                        </div>
                        <div className="text-xs text-slate-400 mt-1">
                          Status:{' '}
                          <span className={`font-semibold ${
                            studentProgressBreakdown.completionStatus === 'COMPLETED'
                              ? 'text-emerald-400'
                              : studentProgressBreakdown.completionStatus === 'NEEDS_ATTENTION'
                              ? 'text-amber-400'
                              : 'text-blue-400'
                          }`}>
                            {studentProgressBreakdown.completionStatus}
                          </span>
                        </div>
                      </div>

                      <div className="p-3 rounded-lg bg-slate-950 border border-slate-800 text-xs space-y-1">
                        <span className="font-semibold text-slate-300">Certificate Eligibility</span>
                        <div className="flex items-center gap-2">
                          <Badge variant={studentProgressBreakdown.isEligibleForCertificate ? 'success' : 'neutral'}>
                            {studentProgressBreakdown.isEligibleForCertificate ? 'Eligible' : 'Incomplete Requirements'}
                          </Badge>
                        </div>
                      </div>
                    </div>

                    {/* Breakdown across 4 activity pillars */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                      {/* 1. Lectures */}
                      <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-semibold text-slate-300">1. Lectures Watched</span>
                          <span className="text-[10px] text-blue-400 font-mono">Weight: {studentProgressBreakdown.criteria.weightLecture}%</span>
                        </div>
                        <div className="text-2xl font-bold text-white">
                          {studentProgressBreakdown.lectures.percent}%
                        </div>
                        <div className="w-full bg-slate-800 h-1.5 rounded-full overflow-hidden">
                          <div className="bg-blue-500 h-full" style={{ width: `${studentProgressBreakdown.lectures.percent}%` }} />
                        </div>
                        <div className="text-[11px] text-slate-400">
                          {studentProgressBreakdown.lectures.completed} of {studentProgressBreakdown.lectures.total} lectures completed
                        </div>
                        <div className="text-[10px] text-slate-500">
                          Req: {studentProgressBreakdown.criteria.minLecturePercent}% minimum
                        </div>
                      </div>

                      {/* 2. Graded Assignments */}
                      <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-semibold text-slate-300">2. Graded Assignments</span>
                          <span className="text-[10px] text-blue-400 font-mono">Weight: {studentProgressBreakdown.criteria.weightAssignment}%</span>
                        </div>
                        <div className="text-2xl font-bold text-white">
                          {studentProgressBreakdown.assignments.averageMarksPercent}%
                        </div>
                        <div className="w-full bg-slate-800 h-1.5 rounded-full overflow-hidden">
                          <div className="bg-emerald-500 h-full" style={{ width: `${studentProgressBreakdown.assignments.averageMarksPercent}%` }} />
                        </div>
                        <div className="text-[11px] text-slate-400">
                          {studentProgressBreakdown.assignments.accepted} accepted • {studentProgressBreakdown.assignments.submitted} submitted
                        </div>
                        <div className="text-[10px] text-slate-500">
                          Req: {studentProgressBreakdown.criteria.minAssignmentPass}% average marks
                        </div>
                      </div>

                      {/* 3. Live Class Attendance */}
                      <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-semibold text-slate-300">3. Verified Attendance</span>
                          <span className="text-[10px] text-blue-400 font-mono">Weight: {studentProgressBreakdown.criteria.weightAttendance}%</span>
                        </div>
                        <div className="text-2xl font-bold text-white">
                          {studentProgressBreakdown.attendance.attendancePercent}%
                        </div>
                        <div className="w-full bg-slate-800 h-1.5 rounded-full overflow-hidden">
                          <div className="bg-purple-500 h-full" style={{ width: `${studentProgressBreakdown.attendance.attendancePercent}%` }} />
                        </div>
                        <div className="text-[11px] text-slate-400">
                          {studentProgressBreakdown.attendance.attendedSessions} of {studentProgressBreakdown.attendance.totalSessions} sessions verified
                        </div>
                        <div className="text-[10px] text-slate-500">
                          Req: {studentProgressBreakdown.criteria.minAttendancePercent}% attendance (&ge; 15m)
                        </div>
                      </div>

                      {/* 4. Capstone Project */}
                      <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-semibold text-slate-300">4. Capstone Project</span>
                          <span className="text-[10px] text-blue-400 font-mono">Weight: {studentProgressBreakdown.criteria.weightProject}%</span>
                        </div>
                        <div className="text-2xl font-bold text-white">
                          {studentProgressBreakdown.projects.isPassed ? 'ACCEPTED' : studentProgressBreakdown.projects.submitted > 0 ? 'UNDER REVIEW' : 'PENDING'}
                        </div>
                        <div className="w-full bg-slate-800 h-1.5 rounded-full overflow-hidden">
                          <div className="bg-amber-500 h-full" style={{ width: `${studentProgressBreakdown.projects.isPassed ? 100 : 0}%` }} />
                        </div>
                        <div className="text-[11px] text-slate-400">
                          {studentProgressBreakdown.projects.accepted} of {studentProgressBreakdown.projects.total} projects accepted
                        </div>
                        <div className="text-[10px] text-slate-500">
                          Req: Must be evaluated & accepted
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* ==================================================== */}
            {/* 5. LIVE ZOOM CLASSES */}
            {/* ==================================================== */}
            {activeTab === 'live' && (
              <div className="space-y-6">
                <div>
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <h3 className="text-base font-bold text-slate-100">Live Mentorship & Doubt Resolution</h3>
                      <p className="text-xs text-slate-400 mt-0.5">
                        Interactive Zoom sessions with industry mentors and scheduled Google Calendar sync.
                      </p>
                    </div>
                  </div>

                  <div className="mt-3 p-3 rounded-xl bg-blue-950/40 border border-blue-800/60 flex items-start gap-3">
                    <Calendar className="w-4 h-4 text-blue-400 mt-0.5 shrink-0" />
                    <div className="text-xs text-slate-300 space-y-1">
                      <span className="font-semibold text-blue-200">Session Schedule Timezone</span>
                      <p className="text-[11px] text-slate-400 leading-relaxed">
                        All live sessions are scheduled in <strong className="text-slate-200">India Standard Time (IST - Asia/Kolkata)</strong>. Click "Add to Google Calendar" to add the event directly to your personal schedule with automatic reminders.
                      </p>
                    </div>
                  </div>
                </div>

                {/* UPCOMING SESSIONS SECTION */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-semibold text-slate-300 uppercase tracking-wider">
                      Upcoming Sessions ({liveClasses.filter((l) => l.status !== 'COMPLETED' && l.status !== 'CANCELLED').length})
                    </h4>
                  </div>

                  <div className="space-y-3">
                    {liveClasses
                      .filter((l) => l.status !== 'COMPLETED' && l.status !== 'CANCELLED')
                      .map((live) => (
                        <div
                          key={live.id}
                          className="p-5 rounded-xl bg-slate-900 border border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-4"
                        >
                          <div className="space-y-2">
                            <div className="flex items-center gap-2 flex-wrap">
                              <h4 className="text-sm font-semibold text-slate-100">{live.title}</h4>
                              <Badge variant={live.status === 'LIVE' ? 'danger' : 'primary'}>
                                {live.status === 'LIVE' ? 'LIVE NOW' : 'SCHEDULED'}
                              </Badge>
                              {live.batch?.name && (
                                <span className="text-[10px] text-slate-400 bg-slate-800 px-2 py-0.5 rounded border border-slate-700">
                                  {live.batch.name}
                                </span>
                              )}
                            </div>

                            {live.description && (
                              <p className="text-xs text-slate-400 max-w-2xl leading-relaxed">
                                {live.description}
                              </p>
                            )}

                            <div className="flex items-center gap-4 text-xs text-slate-400 flex-wrap">
                              <div className="flex items-center gap-1.5 text-blue-400">
                                <Clock className="w-3.5 h-3.5" />
                                <span>
                                  {new Date(live.scheduledAt).toLocaleString('en-IN', {
                                    timeZone: 'Asia/Kolkata',
                                    dateStyle: 'medium',
                                    timeStyle: 'short',
                                  })}{' '}
                                  IST
                                </span>
                              </div>
                              <span>•</span>
                              <span>Duration: {live.durationMin} mins</span>
                              {live.zoomMeetingId && (
                                <>
                                  <span>•</span>
                                  <span className="font-mono text-slate-300">ID: {live.zoomMeetingId}</span>
                                </>
                              )}
                              {live.zoomPassword && (
                                <>
                                  <span>•</span>
                                  <span className="flex items-center gap-1 text-slate-300">
                                    <Key className="w-3 h-3 text-slate-400" />
                                    Pass: <strong className="font-mono">{live.zoomPassword}</strong>
                                  </span>
                                </>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0 flex-wrap">
                            {live.calendarHtmlLink && (
                              <a
                                href={live.calendarHtmlLink}
                                target="_blank"
                                rel="noreferrer"
                                className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-medium text-slate-200 flex items-center gap-1.5 transition-colors"
                              >
                                <Calendar className="w-3.5 h-3.5 text-emerald-400" />
                                <span>Add to Calendar</span>
                                <ExternalLink className="w-3 h-3 text-slate-400 ml-0.5" />
                              </a>
                            )}

                            <a
                              href={live.meetingUrl || classroom?.zoomMeetingUrl || '#'}
                              target="_blank"
                              rel="noreferrer"
                              className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-xs font-semibold text-white flex items-center gap-1.5 transition-colors shadow-md"
                            >
                              <Video className="w-4 h-4" />
                              <span>Join Zoom Meeting</span>
                              <ExternalLink className="w-3.5 h-3.5 ml-0.5" />
                            </a>
                          </div>
                        </div>
                      ))}

                    {liveClasses.filter((l) => l.status !== 'COMPLETED' && l.status !== 'CANCELLED').length === 0 && (
                      <div className="p-8 text-center text-xs text-slate-400 italic rounded-xl bg-slate-900/40 border border-dashed border-slate-800">
                        No upcoming live sessions scheduled at this moment. You will receive an announcement when new sessions are published.
                      </div>
                    )}
                  </div>
                </div>

                {/* PAST SESSIONS & RECORDING ARCHIVES */}
                <div className="space-y-3 pt-4 border-t border-slate-800">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-semibold text-slate-300 uppercase tracking-wider">
                      Past Sessions & Recordings ({liveClasses.filter((l) => l.status === 'COMPLETED' || l.recordingUrl).length})
                    </h4>
                  </div>

                  <div className="space-y-3">
                    {liveClasses
                      .filter((l) => l.status === 'COMPLETED' || l.recordingUrl)
                      .map((live) => (
                        <div
                          key={live.id}
                          className="p-4 rounded-xl bg-slate-900/70 border border-slate-800/80 flex flex-col md:flex-row md:items-center justify-between gap-4"
                        >
                          <div>
                            <div className="flex items-center gap-2">
                              <h4 className="text-xs font-semibold text-slate-200">{live.title}</h4>
                              <Badge variant="neutral">Completed</Badge>
                            </div>
                            <div className="text-[11px] text-slate-400 mt-1 flex items-center gap-3">
                              <span>
                                Conducted on:{' '}
                                {new Date(live.scheduledAt).toLocaleString('en-IN', {
                                  timeZone: 'Asia/Kolkata',
                                  dateStyle: 'medium',
                                  timeStyle: 'short',
                                })}{' '}
                                IST
                              </span>
                              <span>•</span>
                              <span>{live.durationMin} mins</span>
                            </div>
                          </div>

                          <div>
                            {live.recordingUrl ? (
                              <div className="flex items-center gap-2">
                                <a
                                  href={live.recordingUrl}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="px-3.5 py-1.5 rounded-lg bg-purple-950/60 hover:bg-purple-900/60 border border-purple-800 text-xs font-semibold text-purple-200 flex items-center gap-1.5 transition-colors"
                                >
                                  <PlayCircle className="w-3.5 h-3.5 text-purple-400" />
                                  <span>Watch Recording</span>
                                  <ExternalLink className="w-3 h-3 text-purple-300 ml-0.5" />
                                </a>
                                {live.recordingPass && (
                                  <span className="text-[11px] text-slate-400 font-mono bg-slate-800 px-2 py-1 rounded border border-slate-700">
                                    Pass: {live.recordingPass}
                                  </span>
                                )}
                              </div>
                            ) : (
                              <span className="text-xs text-slate-500 italic">
                                Recording being processed by mentor
                              </span>
                            )}
                          </div>
                        </div>
                      ))}

                    {liveClasses.filter((l) => l.status === 'COMPLETED' || l.recordingUrl).length === 0 && (
                      <div className="p-6 text-center text-xs text-slate-500 italic rounded-xl bg-slate-900/20 border border-dashed border-slate-800/60">
                        No past live session recordings archived yet.
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* ==================================================== */}
            {/* 6. DRIVE MATERIALS & STUDY RESOURCES */}
            {/* ==================================================== */}
            {activeTab === 'resources' && (
              <div className="space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-800">
                  <div>
                    <h3 className="text-base font-bold text-slate-100">Internship Study Materials & Lab Guides</h3>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Authorized PDFs, presentations, starter code, and installation instructions via Google Drive.
                    </p>
                  </div>

                  {classroom?.googleDriveUrl && (
                    <a
                      href={classroom.googleDriveUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-950/60 border border-emerald-800 text-xs text-emerald-300 hover:bg-emerald-900/60 transition-colors shrink-0"
                    >
                      <FileText className="w-3.5 h-3.5" />
                      <span>Open Drive Root Folder</span>
                      <ExternalLink className="w-3 h-3 ml-0.5 opacity-80" />
                    </a>
                  )}
                </div>

                {/* Filters Bar */}
                <div className="flex flex-col sm:flex-row gap-3 bg-slate-900 p-3 rounded-xl border border-slate-800">
                  <div className="flex-1">
                    <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                      Filter by Format / Category:
                    </label>
                    <select
                      value={resourceCategoryFilter}
                      onChange={(e) => setResourceCategoryFilter(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-slate-200 focus:outline-hidden focus:border-blue-500"
                    >
                      <option value="ALL">All Categories & Formats</option>
                      <option value="PDF">PDF Documents</option>
                      <option value="PPT">Presentations (PPT/PPTX)</option>
                      <option value="DOC">Word Docs (DOC/DOCX)</option>
                      <option value="ZIP">ZIP / Starter Code</option>
                      <option value="INSTALLATION_GUIDE">Installation Guides</option>
                      <option value="LAB_GUIDE">Lab Guides & Exercises</option>
                      <option value="REFERENCE_LINK">Reference Links</option>
                    </select>
                  </div>

                  <div className="flex-1">
                    <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                      Filter by Curriculum Module:
                    </label>
                    <select
                      value={resourceModuleFilter}
                      onChange={(e) => setResourceModuleFilter(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-slate-200 focus:outline-hidden focus:border-blue-500"
                    >
                      <option value="ALL">All Curriculum Modules</option>
                      {modules.map((m: any) => (
                        <option key={m.id} value={m.id}>{m.title}</option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Filtered Resource List */}
                <div className="space-y-3">
                  {(() => {
                    const filtered = resources.filter((res: any) => {
                      if (resourceCategoryFilter !== 'ALL' && res.category !== resourceCategoryFilter) return false;
                      if (resourceModuleFilter !== 'ALL' && res.moduleId !== resourceModuleFilter) return false;
                      return true;
                    });

                    if (filtered.length === 0) {
                      return (
                        <div className="p-12 text-center text-slate-500 text-xs bg-slate-900/40 rounded-xl border border-slate-800">
                          No study materials match the selected filters.
                        </div>
                      );
                    }

                    return filtered.map((res: any) => {
                      const associatedMod = modules.find((m: any) => m.id === res.moduleId);
                      return (
                        <div
                          key={res.id}
                          className="p-4 rounded-xl bg-slate-900 border border-slate-800 hover:border-slate-700 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                        >
                          <div className="flex items-start gap-3">
                            <div className="p-2.5 rounded-lg bg-slate-800 text-blue-400 border border-slate-700/60 shrink-0">
                              <FileText className="w-5 h-5" />
                            </div>
                            <div className="space-y-1">
                              <div className="flex items-center gap-2 flex-wrap">
                                <h4 className="text-sm font-semibold text-slate-100">{res.title}</h4>
                                <Badge variant="neutral">{res.category || 'PDF'}</Badge>
                                {associatedMod && (
                                  <span className="text-[10px] text-slate-400 bg-slate-800 px-2 py-0.5 rounded">
                                    {associatedMod.title}
                                  </span>
                                )}
                              </div>
                              {res.description && (
                                <p className="text-xs text-slate-400 line-clamp-2">{res.description}</p>
                              )}
                              <div className="text-[10px] text-slate-500 flex items-center gap-2">
                                <span>Drive File ID: <span className="font-mono text-slate-400">{res.driveFileId ? res.driveFileId.slice(0, 16) + '...' : 'Authorized'}</span></span>
                                <span>•</span>
                                <span>Added {new Date(res.createdAt || Date.now()).toLocaleDateString()}</span>
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
                            {res.downloadUrl && (
                              <a
                                href={res.downloadUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 border border-slate-700 flex items-center gap-1.5 transition-colors"
                              >
                                <Download className="w-3.5 h-3.5" />
                                <span>Download</span>
                              </a>
                            )}
                            <a
                              href={res.fileUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-xs font-semibold text-white flex items-center gap-1.5 transition-colors"
                            >
                              <span>Open in Drive</span>
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          </div>
                        </div>
                      );
                    });
                  })()}
                </div>
              </div>
            )}
          </div>

          {/* Quick Classroom Bottom Bar */}
          <footer className="h-12 bg-slate-900 border-t border-slate-800 px-4 flex items-center justify-between text-xs text-slate-400">
            <div className="flex items-center gap-3">
              <span className="flex items-center gap-1 text-emerald-400">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Classroom Synced
              </span>
              <span className="text-slate-700">|</span>
              <span>Batch: {data?.batches[0]?.name || 'Alpha Cohort'}</span>
            </div>
            <div className="flex items-center gap-2">
              {classroom?.zoomMeetingUrl && (
                <a
                  href={classroom.zoomMeetingUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center gap-1 px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
                >
                  <Video className="w-3 h-3 text-blue-400" />
                  <span>Zoom Session</span>
                </a>
              )}
              {classroom?.googleDriveUrl && (
                <a
                  href={classroom.googleDriveUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center gap-1 px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
                >
                  <FileText className="w-3 h-3 text-emerald-400" />
                  <span>Drive Folder</span>
                </a>
              )}
            </div>
          </footer>
        </main>

        {/* AI Tutor Drawer */}
        {aiTutorOpen && (
          <aside className="fixed inset-y-0 right-0 top-12 z-40 md:static md:top-auto w-80 max-w-full bg-slate-900 border-l border-slate-800 flex flex-col shrink-0 shadow-xl md:shadow-none">
            <div className="p-3 border-b border-slate-800 space-y-1.5">
              <div className="flex justify-between items-center">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-purple-300">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Classroom AI Assistant</span>
                </div>
                <button
                  onClick={() => setAiTutorOpen(false)}
                  className="text-xs text-slate-400 hover:text-white cursor-pointer"
                >
                  ✕
                </button>
              </div>
              <div className="flex items-center justify-between text-[10px] text-slate-400">
                <span className="flex items-center gap-1 text-emerald-400">
                  <ShieldCheck className="w-3 h-3" />
                  Scoped to {course?.title || 'this internship'}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setAiTicketDone(false);
                    setAiTicketSubject(`Question on ${course?.title || 'Internship'}`);
                    setAiTicketDesc('');
                    setAiTicketOpen(true);
                  }}
                  className="flex items-center gap-1 text-blue-400 hover:text-blue-300 cursor-pointer"
                >
                  <LifeBuoy className="w-3 h-3" />
                  Support Ticket
                </button>
              </div>
            </div>

            <div className="flex-1 p-3 overflow-y-auto space-y-3 text-xs">
              {aiMessages.map((msg, i) => (
                <div
                  key={i}
                  className={`p-2.5 rounded-lg leading-relaxed space-y-1.5 ${
                    msg.role === 'assistant'
                      ? msg.fallback
                        ? 'bg-amber-950/40 border border-amber-800/60 text-amber-100'
                        : 'bg-purple-950/40 border border-purple-900/50 text-purple-200'
                      : 'bg-slate-800 text-slate-200 ml-4'
                  }`}
                >
                  {msg.fallback && (
                    <div className="flex items-center gap-1 text-[10px] font-semibold text-amber-300">
                      <AlertTriangle className="w-3 h-3" />
                      <span>Safe Fallback</span>
                    </div>
                  )}
                  <p className="whitespace-pre-wrap">{msg.text}</p>
                  {msg.sourcesUsed && msg.sourcesUsed.length > 0 && (
                    <div className="pt-1 border-t border-white/10 flex flex-wrap gap-1">
                      {msg.sourcesUsed.map((s) => (
                        <span key={s.title} className="text-[9px] px-1.5 py-0.5 rounded bg-slate-950/60 text-slate-300">
                          {s.title}
                        </span>
                      ))}
                    </div>
                  )}
                  {msg.suggestSupportTicket && (
                    <button
                      type="button"
                      onClick={() => {
                        setAiTicketDone(false);
                        setAiTicketSubject(`Classroom Assistance: ${course?.title || ''}`);
                        setAiTicketDesc('');
                        setAiTicketOpen(true);
                      }}
                      className="inline-flex items-center gap-1 text-[10px] font-semibold text-blue-400 hover:underline cursor-pointer"
                    >
                      <LifeBuoy className="w-3 h-3" />
                      Create Support Ticket
                    </button>
                  )}
                </div>
              ))}
              {isAiReplying && (
                <div className="text-xs text-purple-400 flex items-center gap-1.5">
                  <LoadingSpinner size="sm" />
                  <span>Gemini thinking...</span>
                </div>
              )}
            </div>

            <form onSubmit={handleSendAiMessage} className="p-2 border-t border-slate-800 flex gap-2">
              <input
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder="Ask about syllabus, notes, assignments..."
                className="flex-1 bg-slate-950 border border-slate-800 rounded px-2.5 py-1.5 text-xs text-slate-200 focus:outline-hidden focus:border-purple-500"
              />
              <button
                type="submit"
                disabled={!chatInput.trim() || isAiReplying}
                className="p-1.5 rounded bg-purple-600 text-white hover:bg-purple-700 disabled:opacity-50"
              >
                <Send className="w-3.5 h-3.5" />
              </button>
            </form>
          </aside>
        )}

        <Modal
          isOpen={aiTicketOpen}
          onClose={() => setAiTicketOpen(false)}
          title="Raise Classroom Support Ticket"
          size="md"
        >
          {aiTicketDone ? (
            <div className="py-6 text-center space-y-3">
              <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto" />
              <p className="text-sm font-semibold text-slate-900">Support Ticket Submitted</p>
              <p className="text-xs text-slate-500">
                Your mentor will review your question and recent AI conversation context.
              </p>
              <Button variant="primary" size="sm" onClick={() => setAiTicketOpen(false)}>
                Close
              </Button>
            </div>
          ) : (
            <form onSubmit={handleSubmitAiTicket} className="space-y-4">
              <Input
                label="Subject"
                required
                value={aiTicketSubject}
                onChange={(e) => setAiTicketSubject(e.target.value)}
              />
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Describe your question or issue
                </label>
                <textarea
                  required
                  rows={4}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-blue-500"
                  placeholder="Share details so your internship mentor can assist..."
                  value={aiTicketDesc}
                  onChange={(e) => setAiTicketDesc(e.target.value)}
                />
              </div>
              <div className="flex justify-end gap-2">
                <Button type="button" variant="ghost" size="sm" onClick={() => setAiTicketOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" variant="primary" size="sm" isLoading={aiTicketSubmitting}>
                  Submit Ticket
                </Button>
              </div>
            </form>
          )}
        </Modal>

        {/* Right Curriculum / Module List Drawer */}
        {curriculumOpen && (
          <aside className="fixed inset-y-0 right-0 top-12 z-30 md:static md:top-auto w-72 max-w-full bg-slate-900 border-l border-slate-800 flex flex-col shrink-0 overflow-y-auto shadow-xl md:shadow-none">
            <div className="p-3 border-b border-slate-800 text-xs font-semibold uppercase tracking-wider text-slate-400">
              Curriculum Modules
            </div>
            <div className="p-2 space-y-3 text-xs">
              {modules.length > 0 ? (
                modules.map((mod: any, mIdx: number) => (
                  <div key={mod.id || mIdx} className="space-y-1">
                    <div className="px-2 py-1 text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                      {mod.title}
                    </div>
                    {mod.lessons?.map((les: any) => {
                      const isSelected = selectedLesson?.id === les.id;
                      const isComplete = completedLessons[les.id];
                      return (
                        <div
                          key={les.id}
                          onClick={() => {
                            setSelectedLesson(les);
                            setActiveTab('theater');
                          }}
                          className={`p-2.5 rounded-lg font-medium flex items-center justify-between cursor-pointer transition-colors ${
                            isSelected
                              ? 'bg-blue-600 text-white'
                              : 'hover:bg-slate-800/60 text-slate-300'
                          }`}
                        >
                          <div className="flex items-center gap-2 truncate">
                            {isComplete ? (
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                            ) : (
                              <Video className={`w-3.5 h-3.5 shrink-0 ${isSelected ? 'text-white' : 'text-blue-400'}`} />
                            )}
                            <span className="truncate">{les.title}</span>
                          </div>
                          <span className={`text-[10px] shrink-0 ml-1 ${isSelected ? 'text-blue-200' : 'text-slate-500'}`}>
                            {les.duration || 30}m
                          </span>
                        </div>
                      );
                    })}
                  </div>
                ))
              ) : (
                <div className="p-4 text-center text-slate-500 text-xs">
                  No modules published yet.
                </div>
              )}
            </div>
          </aside>
        )}
      </div>

      {/* STUDENT ASSIGNMENT SUBMISSION & HISTORY MODAL */}
      <Modal
        isOpen={isSubmitModalOpen}
        onClose={() => setIsSubmitModalOpen(false)}
        title={`Assignment: ${selectedAsgForSubmit?.title || ''}`}
      >
        <div className="space-y-4 max-h-[80vh] overflow-y-auto pr-1">
          {/* Instructions Summary */}
          <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg space-y-1 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-slate-800">Max Score: {selectedAsgForSubmit?.maxMarks || 100} pts</span>
              <span className="text-amber-800 font-medium">
                Due Date: {selectedAsgForSubmit?.dueDate ? new Date(selectedAsgForSubmit.dueDate).toLocaleDateString() : 'N/A'}
              </span>
            </div>
            <p className="text-slate-600 leading-relaxed text-[11px] whitespace-pre-wrap">
              {selectedAsgForSubmit?.description}
            </p>
          </div>

          {/* Submission History Section */}
          <div className="space-y-2">
            <h4 className="text-xs font-semibold text-slate-800 flex items-center gap-1.5">
              <History className="w-3.5 h-3.5 text-blue-600" />
              <span>Your Submission History ({asgSubmissions.length})</span>
            </h4>

            {loadingAsgSubs ? (
              <div className="p-4 flex justify-center">
                <LoadingSpinner size="sm" />
              </div>
            ) : asgSubmissions.length > 0 ? (
              <div className="space-y-2">
                {asgSubmissions.map((sub) => (
                  <div key={sub.id} className="p-3 rounded-lg border border-slate-200 bg-white space-y-2 text-xs">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Badge variant="neutral">Attempt #{sub.attemptNumber || 1}</Badge>
                        <span className="text-[11px] text-slate-400">
                          {new Date(sub.submittedAt).toLocaleString()}
                        </span>
                      </div>
                      <span className={`text-[11px] font-semibold px-2 py-0.5 rounded ${
                        sub.status === 'ACCEPTED'
                          ? 'bg-emerald-100 text-emerald-800'
                          : sub.status === 'REJECTED'
                          ? 'bg-rose-100 text-rose-800'
                          : sub.status === 'NEEDS_REVISION'
                          ? 'bg-amber-100 text-amber-800'
                          : sub.status === 'LATE'
                          ? 'bg-purple-100 text-purple-800'
                          : 'bg-blue-100 text-blue-800'
                      }`}>
                        {sub.status}
                      </span>
                    </div>

                    <div className="text-[11px] space-y-1 pt-1">
                      {sub.githubUrl && (
                        <div className="flex items-center gap-1.5 font-mono text-blue-600">
                          <GitBranch className="w-3.5 h-3.5 shrink-0" />
                          <a href={sub.githubUrl} target="_blank" rel="noreferrer" className="hover:underline truncate">
                            {sub.githubUrl}
                          </a>
                        </div>
                      )}
                      {sub.fileName && (
                        <div className="flex items-center gap-1.5 text-slate-700">
                          <FileText className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                          <span>{sub.fileName} ({sub.fileSize || 'Uploaded File'})</span>
                        </div>
                      )}
                    </div>

                    {/* Evaluator Feedback */}
                    {sub.feedback && (
                      <div className="p-2 bg-blue-50/70 border border-blue-200 rounded text-[11px] space-y-0.5">
                        <div className="font-semibold text-blue-900">
                          Evaluator Score: {sub.score} / {selectedAsgForSubmit?.maxMarks} pts
                        </div>
                        <p className="text-slate-700">{sub.feedback}</p>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-3 text-xs text-slate-400 italic bg-slate-50 border border-dashed border-slate-200 rounded-lg">
                You have not submitted any solutions for this assignment yet.
              </div>
            )}
          </div>

          {/* Submission Form */}
          <form onSubmit={handleSubmitAssignmentForm} className="space-y-3 pt-3 border-t border-slate-200">
            <h4 className="text-xs font-semibold text-slate-900 flex items-center gap-1.5">
              <Upload className="w-3.5 h-3.5 text-blue-600" />
              <span>{asgSubmissions.length > 0 ? 'Submit Resubmission / Updated Work' : 'New Submission'}</span>
            </h4>

            <Input
              label="GitHub Repository Link"
              value={submitForm.githubUrl}
              onChange={(e) => setSubmitForm({ ...submitForm, githubUrl: e.target.value })}
              placeholder="https://github.com/your-username/repo-name"
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Input
                label="File Name / Upload Reference"
                value={submitForm.fileName}
                onChange={(e) => setSubmitForm({ ...submitForm, fileName: e.target.value })}
                placeholder="e.g. solution_archive.zip or capstone_report.pdf"
              />
              <Input
                label="File Cloud URL (Drive, S3, or CDN)"
                value={submitForm.fileUrl}
                onChange={(e) => setSubmitForm({ ...submitForm, fileUrl: e.target.value })}
                placeholder="https://drive.google.com/file/d/..."
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Written Solution / Technical Documentation (Text Entry)
              </label>
              <textarea
                className="w-full text-xs rounded-lg border border-slate-300 p-2.5 focus:ring-1 focus:ring-blue-500 font-mono"
                rows={3}
                value={submitForm.textEntry}
                onChange={(e) => setSubmitForm({ ...submitForm, textEntry: e.target.value })}
                placeholder="Paste code snippet, architecture explanations, or test execution output..."
              />
            </div>

            <Input
              label="Notes for Reviewer (Optional)"
              value={submitForm.notes}
              onChange={(e) => setSubmitForm({ ...submitForm, notes: e.target.value })}
              placeholder="e.g. Tested on Node 22, Docker setup included in README"
            />

            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" size="sm" type="button" onClick={() => setIsSubmitModalOpen(false)}>
                Cancel
              </Button>
              <Button variant="primary" size="sm" type="submit" disabled={submittingAsg}>
                {submittingAsg ? 'Submitting...' : 'Confirm & Submit'}
              </Button>
            </div>
          </form>
        </div>
      </Modal>

      {/* CAPSTONE PROJECT SUBMISSION & REVIEW MODAL */}
      <Modal
        isOpen={isProjSubmitModalOpen}
        onClose={() => setIsProjSubmitModalOpen(false)}
        title={`Capstone Deliverables: ${selectedProjForSubmit?.title || ''}`}
        size="lg"
      >
        <div className="space-y-4 text-slate-800">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <Badge variant="primary">{selectedProjForSubmit?.maxMarks} Max Marks</Badge>
              {selectedProjForSubmit?.deadline && (
                <span className="text-xs text-slate-500">
                  Due: {new Date(selectedProjForSubmit.deadline).toLocaleDateString('en-IN', { dateStyle: 'medium' })}
                </span>
              )}
            </div>
            <p className="text-xs text-slate-600 line-clamp-3 leading-relaxed">
              {selectedProjForSubmit?.description}
            </p>
          </div>

          {/* Submission History / Current Review Status */}
          <div className="pt-2 border-t border-slate-200">
            <h4 className="text-xs font-semibold text-slate-900 mb-2 flex items-center gap-1.5">
              <History className="w-3.5 h-3.5 text-blue-600" />
              <span>Submission Status & Mentor Evaluation</span>
            </h4>

            {loadingProjSubs ? (
              <div className="text-center py-4 text-xs text-slate-400">Loading submission records...</div>
            ) : projSubmissions.length > 0 ? (
              <div className="space-y-2">
                {projSubmissions.map((sub) => (
                  <div key={sub.id} className="p-3 rounded-lg border border-slate-200 bg-slate-50 space-y-2 text-xs">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Badge
                          variant={
                            sub.status === 'ACCEPTED'
                              ? 'success'
                              : sub.status === 'REJECTED'
                              ? 'danger'
                              : sub.status === 'UNDER_REVIEW'
                              ? 'warning'
                              : 'primary'
                          }
                        >
                          {sub.status.replace('_', ' ')}
                        </Badge>
                        <span className="text-[11px] text-slate-500">
                          Submitted: {new Date(sub.submittedAt).toLocaleString('en-IN')}
                        </span>
                      </div>
                      {sub.score !== undefined && sub.score !== null && (
                        <span className="font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                          Score: {sub.score} / {selectedProjForSubmit?.maxMarks || 100}
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap gap-3 pt-1 text-[11px]">
                      {sub.githubUrl && (
                        <a
                          href={sub.githubUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="flex items-center gap-1 text-blue-600 hover:underline"
                        >
                          <GitBranch className="w-3 h-3" />
                          <span>GitHub Repo</span>
                        </a>
                      )}
                      {sub.demoUrl && (
                        <a
                          href={sub.demoUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="flex items-center gap-1 text-blue-600 hover:underline"
                        >
                          <ExternalLink className="w-3 h-3" />
                          <span>Live Demo</span>
                        </a>
                      )}
                      {sub.reportFileUrl && (
                        <a
                          href={sub.reportFileUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="flex items-center gap-1 text-blue-600 hover:underline"
                        >
                          <Download className="w-3 h-3" />
                          <span>{sub.reportFileName || 'Project Report'}</span>
                        </a>
                      )}
                    </div>

                    {sub.feedback && (
                      <div className="mt-2 p-2 rounded bg-amber-50 border border-amber-200 text-amber-900 text-xs">
                        <strong>Mentor Feedback: </strong>
                        <span>{sub.feedback}</span>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-3 text-xs text-slate-400 italic bg-slate-50 border border-dashed border-slate-200 rounded-lg">
                No deliverables submitted for this capstone project yet.
              </div>
            )}
          </div>

          {/* Submission Form */}
          <form onSubmit={handleSubmitProjectForm} className="space-y-3 pt-3 border-t border-slate-200">
            <h4 className="text-xs font-semibold text-slate-900 flex items-center gap-1.5">
              <Upload className="w-3.5 h-3.5 text-blue-600" />
              <span>{projSubmissions.length > 0 ? 'Update / Re-submit Deliverables' : 'Submit Project Work'}</span>
            </h4>

            <Input
              label="GitHub Repository URL"
              value={projSubmitForm.githubUrl}
              onChange={(e) => setProjSubmitForm({ ...projSubmitForm, githubUrl: e.target.value })}
              placeholder="https://github.com/your-username/capstone-project"
            />

            <Input
              label="Live Interactive Demo URL (Vercel, Render, AWS, etc.)"
              value={projSubmitForm.demoUrl}
              onChange={(e) => setProjSubmitForm({ ...projSubmitForm, demoUrl: e.target.value })}
              placeholder="https://my-capstone.vercel.app"
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Input
                label="Report Document Name"
                value={projSubmitForm.reportFileName}
                onChange={(e) => setProjSubmitForm({ ...projSubmitForm, reportFileName: e.target.value })}
                placeholder="e.g. final_report_v1.pdf"
              />
              <Input
                label="Report Cloud Link (Google Drive / S3 / PDF)"
                value={projSubmitForm.reportFileUrl}
                onChange={(e) => setProjSubmitForm({ ...projSubmitForm, reportFileUrl: e.target.value })}
                placeholder="https://drive.google.com/file/d/..."
              />
            </div>

            <Input
              label="Implementation & Deployment Notes"
              value={projSubmitForm.notes}
              onChange={(e) => setProjSubmitForm({ ...projSubmitForm, notes: e.target.value })}
              placeholder="Environment details, test credentials, or architecture overview..."
            />

            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" size="sm" type="button" onClick={() => setIsProjSubmitModalOpen(false)}>
                Cancel
              </Button>
              <Button variant="primary" size="sm" type="submit" disabled={submittingProj}>
                {submittingProj ? 'Submitting...' : 'Submit Deliverables'}
              </Button>
            </div>
          </form>
        </div>
      </Modal>

      <OfferLetterModal
        isOpen={offerModalOpen}
        letter={offerLetter}
        isFirstTime={offerIsFirstTime}
        onClose={handleCloseOfferLetter}
      />
    </div>
  );
};
export default ClassroomLayout;
