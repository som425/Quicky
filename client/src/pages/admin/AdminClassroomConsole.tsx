import { useEffect, useState, FormEvent } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  ArrowLeft,
  Tv,
  Layers,
  Megaphone,
  Video,
  FileCheck2,
  FolderOpen,
  Bot,
  Plus,
  ExternalLink,
  Save,
  CheckCircle2,
  Clock,
  Sparkles,
  BookOpen,
  Pin,
  Edit2,
  Trash2,
  Paperclip,
  FileText,
  Calendar,
  Users,
  PlayCircle,
  Key,
  Download,
  Award,
} from 'lucide-react';
import {
  Card,
  Badge,
  Button,
  Input,
  Select,
  Table,
  TableHeader,
  TableRow,
  TableHead,
  TableBody,
  TableCell,
  Modal,
  LoadingSpinner,
  ErrorMessage,
} from '../../components/ui';
import {
  adminService,
  FullClassroomData,
  AdminCourse,
  AnnouncementCategory,
  AnnouncementStatus,
  ClassroomAnnouncement,
  ClassroomLiveClass,
  ClassroomLiveAttendance,
  ClassroomAssignment,
  ClassroomSubmission,
  SubmissionStatus,
  ResubmissionPolicy,
  ClassroomProject,
  ClassroomProjectSubmission,
  CompletionCriteria,
  ProgressBreakdown,
} from '../../services/admin.service';

export default function AdminClassroomConsole() {
  const { courseId } = useParams<{ courseId: string }>();
  const [data, setData] = useState<FullClassroomData | null>(null);
  const [allCourses, setAllCourses] = useState<AdminCourse[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<
    'overview' | 'batches' | 'curriculum' | 'announcements' | 'live' | 'assignments' | 'projects' | 'progress' | 'resources' | 'ai' | 'settings'
  >('overview');

  // Modals state
  const [isBatchModalOpen, setIsBatchModalOpen] = useState(false);
  const [batchForm, setBatchForm] = useState({
    name: '',
    code: '',
    startDate: '',
    endDate: '',
    capacity: 50,
    status: 'REGISTRATION_OPEN',
  });

  // Announcement Modal State (Create & Edit)
  const [isAnnModalOpen, setIsAnnModalOpen] = useState(false);
  const [editingAnnId, setEditingAnnId] = useState<string | null>(null);
  const [annForm, setAnnForm] = useState({
    title: '',
    description: '',
    category: 'GENERAL' as AnnouncementCategory,
    attachmentsInput: '', // Name | URL newline formatted
    isPinned: false,
    status: 'PUBLISHED' as AnnouncementStatus,
    publishDate: '',
    priority: 'NORMAL',
    authorName: 'Cohort Director',
    targetCourseIds: [] as string[], // Multi-internship publishing selection
  });

  const [isLiveModalOpen, setIsLiveModalOpen] = useState(false);
  const [editingLiveId, setEditingLiveId] = useState<string | null>(null);
  const [enrolledStudents, setEnrolledStudents] = useState<{
    id: string;
    name: string;
    email: string;
    batchId: string | null;
    batchName: string | null;
  }[]>([]);
  const [zoomIntegrationStatus, setZoomIntegrationStatus] = useState<{ configured: boolean; message: string } | null>(null);
  const [gcalIntegrationStatus, setGcalIntegrationStatus] = useState<{ configured: boolean; message: string } | null>(null);
  const [liveForm, setLiveForm] = useState({
    title: '',
    description: '',
    scheduledAt: '',
    durationMin: 60,
    meetingUrl: '',
    zoomPassword: '',
    recordingUrl: '',
    recordingPass: '',
    batchId: '',
    status: 'SCHEDULED',
    visibilityScope: 'COURSE' as 'COURSE' | 'BATCH' | 'STUDENTS',
    targetStudentIds: [] as string[],
  });

  // Recording Modal State
  const [isRecModalOpen, setIsRecModalOpen] = useState(false);
  const [recTargetLive, setRecTargetLive] = useState<ClassroomLiveClass | null>(null);
  const [recForm, setRecForm] = useState({
    recordingUrl: '',
    recordingPass: '',
  });

  // Live Attendance Report Modal State
  const [isReportModalOpen, setIsReportModalOpen] = useState(false);
  const [reportTargetLive, setReportTargetLive] = useState<ClassroomLiveClass | null>(null);
  const [reportAttendances, setReportAttendances] = useState<ClassroomLiveAttendance[]>([]);
  const [loadingReport, setLoadingReport] = useState(false);
  const [importReportText, setImportReportText] = useState('');
  const [isImportingReport, setIsImportingReport] = useState(false);

  const [isAsgModalOpen, setIsAsgModalOpen] = useState(false);
  const [editingAsgId, setEditingAsgId] = useState<string | null>(null);
  const [asgForm, setAsgForm] = useState({
    title: '',
    description: '',
    dueDate: '',
    maxMarks: 100,
    moduleId: '',
    attachmentsInput: '',
    allowedFormats: 'GITHUB_LINK,FILE_UPLOAD,TEXT_ENTRY',
    resubmissionPolicy: 'ALLOWED_AFTER_REVIEW' as ResubmissionPolicy,
    maxAttempts: 3,
    isPublished: true,
  });

  // Submission Inspection & Evaluation Modal State
  const [isSubmissionsModalOpen, setIsSubmissionsModalOpen] = useState(false);
  const [currentAsgForReview, setCurrentAsgForReview] = useState<ClassroomAssignment | null>(null);
  const [submissionsList, setSubmissionsList] = useState<ClassroomSubmission[]>([]);
  const [loadingSubmissions, setLoadingSubmissions] = useState(false);
  const [gradingSubmissionId, setGradingSubmissionId] = useState<string | null>(null);
  const [gradeForm, setGradeForm] = useState<{
    score: number;
    feedback: string;
    status: SubmissionStatus;
  }>({
    score: 85,
    feedback: '',
    status: 'ACCEPTED',
  });

  // Project Modal & State
  const [isProjModalOpen, setIsProjModalOpen] = useState(false);
  const [editingProjId, setEditingProjId] = useState<string | null>(null);
  const [projForm, setProjForm] = useState({
    title: '',
    description: '',
    requirements: '',
    instructions: '',
    milestonesInput: '',
    deadline: '',
    maxMarks: 100,
    resourcesInput: '',
    status: 'PUBLISHED' as 'DRAFT' | 'PUBLISHED' | 'ARCHIVED',
  });

  // Project Submissions Inspection Modal State
  const [isProjSubmissionsModalOpen, setIsProjSubmissionsModalOpen] = useState(false);
  const [currentProjForReview, setCurrentProjForReview] = useState<ClassroomProject | null>(null);
  const [projSubmissionsList, setProjSubmissionsList] = useState<ClassroomProjectSubmission[]>([]);
  const [loadingProjSubmissions, setLoadingProjSubmissions] = useState(false);
  const [gradingProjSubId, setGradingProjSubId] = useState<string | null>(null);
  const [projGradeForm, setProjGradeForm] = useState<{
    score: number;
    feedback: string;
    status: SubmissionStatus;
  }>({
    score: 90,
    feedback: '',
    status: 'ACCEPTED',
  });

  // Completion Criteria & Progress Overview State
  const [completionCriteriaForm, setCompletionCriteriaForm] = useState<CompletionCriteria>({
    courseId: courseId || '',
    minLecturePercent: 80,
    minAssignmentPass: 70,
    minAttendancePercent: 60,
    requireProjectPass: true,
    weightLecture: 20,
    weightAssignment: 35,
    weightAttendance: 15,
    weightProject: 30,
  });
  const [savingCriteria, setSavingCriteria] = useState(false);
  const [sampleProgress, setSampleProgress] = useState<ProgressBreakdown | null>(null);
  const [loadingSampleProgress, setLoadingSampleProgress] = useState(false);

  const [isResModalOpen, setIsResModalOpen] = useState(false);
  const [resForm, setResForm] = useState({
    title: '',
    category: 'Document',
    fileUrl: '',
  });

  const [isModModalOpen, setIsModModalOpen] = useState(false);
  const [modForm, setModForm] = useState({
    title: '',
    description: '',
    order: 1,
  });

  // Recorded Lecture Modal State
  const [isLessonModalOpen, setIsLessonModalOpen] = useState(false);
  const [selectedModuleId, setSelectedModuleId] = useState<string | null>(null);
  const [editingLessonId, setEditingLessonId] = useState<string | null>(null);
  const [lessonForm, setLessonForm] = useState({
    title: '',
    description: '',
    youtubeUrl: '',
    thumbnail: '',
    duration: 45,
    order: 1,
    documentUrl: '',
    notes: '',
    resourcesInput: '',
    isPublished: true,
    batchId: '',
  });

  // Settings & AI Forms
  const [settingsForm, setSettingsForm] = useState({
    zoomMeetingUrl: '',
    zoomPassword: '',
    googleDriveUrl: '',
    telegramUrl: '',
    githubOrgUrl: '',
    defaultTab: 'lectures',
  });

  const [aiForm, setAiForm] = useState({
    systemPrompt: '',
    knowledgeBase: '',
    modelName: 'gemini-1.5-pro',
    temperature: 0.4,
    isActive: true,
  });

  const [savingSettings, setSavingSettings] = useState(false);

  const fetchClassroom = () => {
    if (!courseId) return;
    setLoading(true);
    Promise.all([
      adminService.getClassroom(courseId),
      adminService.getCourses(),
      adminService.getIntegrationStatus().catch(() => null),
    ])
      .then(([resClassroom, resCourses, resIntegrations]) => {
        setData(resClassroom);
        setAllCourses(resCourses);
        if (resIntegrations) {
          setZoomIntegrationStatus(resIntegrations.zoom);
          setGcalIntegrationStatus(resIntegrations.googleCalendar);
        }
        if (resClassroom.classroom) {
          setSettingsForm({
            zoomMeetingUrl: resClassroom.classroom.zoomMeetingUrl || '',
            zoomPassword: resClassroom.classroom.zoomPassword || '',
            googleDriveUrl: resClassroom.classroom.googleDriveUrl || '',
            telegramUrl: resClassroom.classroom.telegramUrl || '',
            githubOrgUrl: resClassroom.classroom.githubOrgUrl || '',
            defaultTab: resClassroom.classroom.defaultTab || 'lectures',
          });
        }
        if (resClassroom.aiConfig) {
          setAiForm({
            systemPrompt: resClassroom.aiConfig.systemPrompt || '',
            knowledgeBase: resClassroom.aiConfig.knowledgeBase || '',
            modelName: resClassroom.aiConfig.modelName || 'gemini-1.5-pro',
            temperature: resClassroom.aiConfig.temperature || 0.4,
            isActive: resClassroom.aiConfig.isActive ?? true,
          });
        }
        if (resClassroom.completionCriteria) {
          setCompletionCriteriaForm(resClassroom.completionCriteria);
        }
        // Fetch sample real activity progress overview
        setLoadingSampleProgress(true);
        adminService.getCourseProgressOverview(courseId).then((prog) => {
          setSampleProgress(prog);
        }).catch(() => {}).finally(() => setLoadingSampleProgress(false));
      })
      .catch((err) => setError(err.response?.data?.message || 'Failed to load classroom details'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchClassroom();
  }, [courseId]);

  const handleOpenCreateLesson = (moduleId: string) => {
    setSelectedModuleId(moduleId);
    setEditingLessonId(null);
    setLessonForm({
      title: '',
      description: '',
      youtubeUrl: '',
      thumbnail: '',
      duration: 45,
      order: 1,
      documentUrl: '',
      notes: '',
      resourcesInput: '',
      isPublished: true,
      batchId: '',
    });
    setIsLessonModalOpen(true);
  };

  const handleOpenEditLesson = (moduleId: string, lesson: any) => {
    setSelectedModuleId(moduleId);
    setEditingLessonId(lesson.id);
    let resText = '';
    if (lesson.resources) {
      if (typeof lesson.resources === 'string') {
        try {
          const parsed = JSON.parse(lesson.resources);
          if (Array.isArray(parsed)) resText = parsed.map((r: any) => `${r.name} | ${r.url}`).join('\n');
        } catch {
          resText = lesson.resources;
        }
      } else if (Array.isArray(lesson.resources)) {
        resText = lesson.resources.map((r: any) => `${r.name} | ${r.url}`).join('\n');
      }
    }

    setLessonForm({
      title: lesson.title,
      description: lesson.description || '',
      youtubeUrl: lesson.youtubeId || lesson.videoUrl || '',
      thumbnail: lesson.thumbnail || '',
      duration: lesson.duration || 45,
      order: lesson.order || 1,
      documentUrl: lesson.documentUrl || '',
      notes: lesson.notes || '',
      resourcesInput: resText,
      isPublished: lesson.isPublished !== undefined ? lesson.isPublished : true,
      batchId: lesson.batchId || '',
    });
    setIsLessonModalOpen(true);
  };

  const handleSaveLesson = async (e: FormEvent) => {
    e.preventDefault();
    if (!courseId || !selectedModuleId) return;

    const parsedResources = lessonForm.resourcesInput
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l.length > 0)
      .map((l) => {
        const parts = l.split('|').map((p) => p.trim());
        return { name: parts[0] || 'Resource', url: parts[1] || parts[0] };
      });

    const payload = {
      title: lessonForm.title,
      description: lessonForm.description,
      youtubeId: lessonForm.youtubeUrl,
      thumbnail: lessonForm.thumbnail,
      duration: Number(lessonForm.duration),
      order: Number(lessonForm.order),
      documentUrl: lessonForm.documentUrl,
      notes: lessonForm.notes,
      resources: parsedResources.length > 0 ? parsedResources : null,
      isPublished: lessonForm.isPublished,
      batchId: lessonForm.batchId || null,
    };

    try {
      if (editingLessonId) {
        await adminService.updateLesson(courseId, selectedModuleId, editingLessonId, payload);
      } else {
        await adminService.createLesson(courseId, selectedModuleId, payload);
      }
      setIsLessonModalOpen(false);
      fetchClassroom();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to save recorded lecture');
    }
  };

  const handleDeleteLesson = async (moduleId: string, lessonId: string) => {
    if (!courseId) return;
    if (!confirm('Are you sure you want to delete this recorded lecture?')) return;
    try {
      await adminService.deleteLesson(courseId, moduleId, lessonId);
      fetchClassroom();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to delete lecture');
    }
  };

  const handleOpenCreateAnn = () => {
    setEditingAnnId(null);
    setAnnForm({
      title: '',
      description: '',
      category: 'GENERAL',
      attachmentsInput: '',
      isPinned: false,
      status: 'PUBLISHED',
      publishDate: new Date().toISOString().slice(0, 16),
      priority: 'NORMAL',
      authorName: 'Cohort Director',
      targetCourseIds: courseId ? [courseId] : [],
    });
    setIsAnnModalOpen(true);
  };

  const handleOpenEditAnn = (ann: ClassroomAnnouncement) => {
    setEditingAnnId(ann.id);
    let attText = '';
    if (ann.attachments) {
      if (typeof ann.attachments === 'string') {
        try {
          const parsed = JSON.parse(ann.attachments);
          if (Array.isArray(parsed)) {
            attText = parsed.map((a: any) => `${a.name} | ${a.url}`).join('\n');
          }
        } catch {
          attText = ann.attachments;
        }
      } else if (Array.isArray(ann.attachments)) {
        attText = ann.attachments.map((a: any) => `${a.name} | ${a.url}`).join('\n');
      }
    }

    setAnnForm({
      title: ann.title,
      description: ann.description || ann.content || '',
      category: ann.category || 'GENERAL',
      attachmentsInput: attText,
      isPinned: ann.isPinned ?? false,
      status: ann.status || 'PUBLISHED',
      publishDate: ann.publishDate ? new Date(ann.publishDate).toISOString().slice(0, 16) : '',
      priority: ann.priority || 'NORMAL',
      authorName: ann.authorName || 'Cohort Director',
      targetCourseIds: [ann.courseId],
    });
    setIsAnnModalOpen(true);
  };

  const handleSaveAnn = async (e: FormEvent) => {
    e.preventDefault();
    if (!courseId) return;

    // Parse attachments from text lines
    const parsedAttachments = annForm.attachmentsInput
      .split('\n')
      .map((line) => line.trim())
      .filter((line) => line.length > 0)
      .map((line) => {
        const parts = line.split('|').map((p) => p.trim());
        return {
          name: parts[0] || 'Attachment',
          url: parts[1] || parts[0],
          type: parts[1]?.endsWith('.pdf') ? 'application/pdf' : 'link',
        };
      });

    const payload = {
      title: annForm.title,
      description: annForm.description,
      category: annForm.category,
      attachments: parsedAttachments.length > 0 ? parsedAttachments : null,
      isPinned: annForm.isPinned,
      status: annForm.status,
      publishDate: annForm.publishDate ? new Date(annForm.publishDate).toISOString() : new Date().toISOString(),
      priority: annForm.priority,
      authorName: annForm.authorName,
      targetCourseIds: annForm.targetCourseIds,
    };

    try {
      if (editingAnnId) {
        await adminService.updateAnnouncement(courseId, editingAnnId, payload);
      } else {
        await adminService.createAnnouncement(courseId, payload);
      }
      setIsAnnModalOpen(false);
      fetchClassroom();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to save announcement');
    }
  };

  const handleDeleteAnn = async (annId: string) => {
    if (!courseId) return;
    if (!confirm('Are you sure you want to delete this announcement?')) return;
    try {
      await adminService.deleteAnnouncement(courseId, annId);
      fetchClassroom();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to delete announcement');
    }
  };

  const handleTogglePin = async (ann: ClassroomAnnouncement) => {
    if (!courseId) return;
    try {
      await adminService.updateAnnouncement(courseId, ann.id, { isPinned: !ann.isPinned });
      fetchClassroom();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to update pin status');
    }
  };

  const handleCreateBatch = async (e: FormEvent) => {
    e.preventDefault();
    if (!courseId) return;
    try {
      await adminService.createBatch(courseId, batchForm);
      setIsBatchModalOpen(false);
      fetchClassroom();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to create batch');
    }
  };

  const handleOpenScheduleLive = () => {
    setEditingLiveId(null);
    if (courseId && enrolledStudents.length === 0) {
      adminService.getCourseEnrolledStudents(courseId).then(setEnrolledStudents).catch(() => {});
    }
    setLiveForm({
      title: '',
      description: '',
      scheduledAt: new Date(Date.now() + 86400000).toISOString().slice(0, 16),
      durationMin: 60,
      meetingUrl: '',
      zoomPassword: '',
      recordingUrl: '',
      recordingPass: '',
      batchId: '',
      status: 'SCHEDULED',
      visibilityScope: 'COURSE',
      targetStudentIds: [],
    });
    setIsLiveModalOpen(true);
  };

  const handleOpenEditLive = (live: ClassroomLiveClass) => {
    setEditingLiveId(live.id);
    if (courseId && enrolledStudents.length === 0) {
      adminService.getCourseEnrolledStudents(courseId).then(setEnrolledStudents).catch(() => {});
    }
    let schedDate = '';
    try {
      schedDate = new Date(live.scheduledAt).toISOString().slice(0, 16);
    } catch {
      schedDate = live.scheduledAt;
    }
    setLiveForm({
      title: live.title,
      description: live.description || '',
      scheduledAt: schedDate,
      durationMin: live.durationMin || 60,
      meetingUrl: live.meetingUrl || '',
      zoomPassword: live.zoomPassword || '',
      recordingUrl: live.recordingUrl || '',
      recordingPass: live.recordingPass || '',
      batchId: live.batchId || '',
      status: live.status || 'SCHEDULED',
      visibilityScope: live.batchId ? 'BATCH' : 'COURSE',
      targetStudentIds: [],
    });
    setIsLiveModalOpen(true);
  };

  const handleSaveLive = async (e: FormEvent) => {
    e.preventDefault();
    if (!courseId) return;
    try {
      const payload = {
        ...liveForm,
        batchId: liveForm.visibilityScope === 'BATCH' ? liveForm.batchId : '',
        targetStudentIds: liveForm.visibilityScope === 'STUDENTS' ? liveForm.targetStudentIds : [],
      };
      if (editingLiveId) {
        await adminService.updateLiveClass(courseId, editingLiveId, payload);
      } else {
        await adminService.scheduleLiveClass(courseId, payload);
      }
      setIsLiveModalOpen(false);
      fetchClassroom();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to save live class');
    }
  };

  const handleDeleteLive = async (liveId: string) => {
    if (!courseId) return;
    if (!confirm('Are you sure you want to cancel and delete this live session? Calendar events will be unlinked.')) return;
    try {
      await adminService.deleteLiveClass(courseId, liveId);
      fetchClassroom();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to delete live class');
    }
  };

  const handleOpenRecordingModal = (live: ClassroomLiveClass) => {
    setRecTargetLive(live);
    setRecForm({
      recordingUrl: live.recordingUrl || '',
      recordingPass: live.recordingPass || '',
    });
    setIsRecModalOpen(true);
  };

  const handleSaveRecording = async (e: FormEvent) => {
    e.preventDefault();
    if (!courseId || !recTargetLive) return;
    try {
      await adminService.updateLiveClass(courseId, recTargetLive.id, {
        recordingUrl: recForm.recordingUrl,
        recordingPass: recForm.recordingPass,
        status: recForm.recordingUrl ? 'COMPLETED' : recTargetLive.status,
      });
      setIsRecModalOpen(false);
      fetchClassroom();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to update recording');
    }
  };

  const handleOpenReportModal = async (live: ClassroomLiveClass) => {
    if (!courseId) return;
    setReportTargetLive(live);
    setIsReportModalOpen(true);
    setLoadingReport(true);
    setImportReportText('');
    try {
      const res = await adminService.getLiveAttendanceReport(courseId, live.id);
      setReportAttendances(res.attendances || []);
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to load attendance report');
    } finally {
      setLoadingReport(false);
    }
  };

  const handleImportAttendanceReport = async () => {
    if (!courseId || !reportTargetLive || !importReportText.trim()) return;
    setIsImportingReport(true);
    try {
      // Lines format: email, durationMin (or email only which defaults to 0)
      const lines = importReportText.split('\n').map((l) => l.trim()).filter((l) => l.length > 0);
      const participants = lines.map((line) => {
        const parts = line.split(/[,\t|]/).map((p) => p.trim());
        const email = parts[0];
        const durationMin = parts[1] ? Number(parts[1]) : 45;
        return { email, durationMin };
      });

      const res = await adminService.uploadZoomAttendanceReport(courseId, reportTargetLive.id, participants);
      alert(`Report processed! Verified ${res.updatedCount} attendee records (Rule: Duration >= 15 min).`);
      setImportReportText('');
      // Refresh report
      const refreshed = await adminService.getLiveAttendanceReport(courseId, reportTargetLive.id);
      setReportAttendances(refreshed.attendances || []);
      fetchClassroom();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to ingest Zoom attendance report');
    } finally {
      setIsImportingReport(false);
    }
  };

  const handleOpenCreateAsg = () => {
    setEditingAsgId(null);
    setAsgForm({
      title: '',
      description: '',
      dueDate: new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10),
      maxMarks: 100,
      moduleId: '',
      attachmentsInput: '',
      allowedFormats: 'GITHUB_LINK,FILE_UPLOAD,TEXT_ENTRY',
      resubmissionPolicy: 'ALLOWED_AFTER_REVIEW',
      maxAttempts: 3,
      isPublished: true,
    });
    setIsAsgModalOpen(true);
  };

  const handleOpenEditAsg = (asg: ClassroomAssignment) => {
    setEditingAsgId(asg.id);
    let attText = '';
    if (asg.attachments) {
      if (typeof asg.attachments === 'string') {
        try {
          const parsed = JSON.parse(asg.attachments);
          if (Array.isArray(parsed)) attText = parsed.map((a: any) => `${a.name} | ${a.url}`).join('\n');
          else attText = asg.attachments;
        } catch {
          attText = asg.attachments;
        }
      }
    }
    setAsgForm({
      title: asg.title,
      description: asg.description,
      dueDate: asg.dueDate ? asg.dueDate.slice(0, 10) : '',
      maxMarks: asg.maxMarks || 100,
      moduleId: asg.moduleId || '',
      attachmentsInput: attText,
      allowedFormats: asg.allowedFormats || 'GITHUB_LINK,FILE_UPLOAD,TEXT_ENTRY',
      resubmissionPolicy: (asg.resubmissionPolicy as any) || 'ALLOWED_AFTER_REVIEW',
      maxAttempts: asg.maxAttempts || 3,
      isPublished: asg.isPublished !== undefined ? asg.isPublished : true,
    });
    setIsAsgModalOpen(true);
  };

  const handleSaveAsg = async (e: FormEvent) => {
    e.preventDefault();
    if (!courseId) return;

    const parsedAtts = asgForm.attachmentsInput
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l.length > 0)
      .map((l) => {
        const parts = l.split('|').map((p) => p.trim());
        return { name: parts[0] || 'Attachment', url: parts[1] || parts[0] };
      });

    const payload = {
      title: asgForm.title,
      description: asgForm.description,
      dueDate: asgForm.dueDate,
      maxMarks: Number(asgForm.maxMarks),
      moduleId: asgForm.moduleId || null,
      attachments: parsedAtts.length > 0 ? parsedAtts : null,
      allowedFormats: asgForm.allowedFormats,
      resubmissionPolicy: asgForm.resubmissionPolicy,
      maxAttempts: Number(asgForm.maxAttempts),
      isPublished: asgForm.isPublished,
    };

    try {
      if (editingAsgId) {
        await adminService.updateAssignment(courseId, editingAsgId, payload);
      } else {
        await adminService.createAssignment(courseId, payload);
      }
      setIsAsgModalOpen(false);
      fetchClassroom();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to save assignment');
    }
  };

  const handleDeleteAsg = async (asgId: string) => {
    if (!courseId) return;
    if (!confirm('Are you sure you want to delete this assignment and all student submissions?')) return;
    try {
      await adminService.deleteAssignment(courseId, asgId);
      fetchClassroom();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to delete assignment');
    }
  };

  const handleOpenSubmissionsModal = async (asg: ClassroomAssignment) => {
    if (!courseId) return;
    setCurrentAsgForReview(asg);
    setIsSubmissionsModalOpen(true);
    setLoadingSubmissions(true);
    setGradingSubmissionId(null);
    try {
      const subs = await adminService.getAssignmentSubmissions(courseId, asg.id);
      setSubmissionsList(subs || []);
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to load assignment submissions');
    } finally {
      setLoadingSubmissions(false);
    }
  };

  const handleStartGrade = (sub: ClassroomSubmission) => {
    setGradingSubmissionId(sub.id);
    setGradeForm({
      score: sub.score !== null && sub.score !== undefined ? sub.score : (currentAsgForReview?.maxMarks || 100),
      feedback: sub.feedback || '',
      status: (sub.status as any) || 'ACCEPTED',
    });
  };

  const handleSaveGrade = async (subId: string) => {
    if (!courseId) return;
    try {
      await adminService.gradeSubmission(courseId, subId, gradeForm);
      setGradingSubmissionId(null);
      if (currentAsgForReview) {
        const refreshed = await adminService.getAssignmentSubmissions(courseId, currentAsgForReview.id);
        setSubmissionsList(refreshed || []);
      }
      fetchClassroom();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to record grading and feedback');
    }
  };

  // Project Management Handlers
  const handleOpenCreateProj = () => {
    setEditingProjId(null);
    setProjForm({
      title: '',
      description: '',
      requirements: '',
      instructions: '',
      milestonesInput: '',
      deadline: new Date(Date.now() + 21 * 86400000).toISOString().slice(0, 10),
      maxMarks: 100,
      resourcesInput: '',
      status: 'PUBLISHED',
    });
    setIsProjModalOpen(true);
  };

  const handleOpenEditProj = (proj: ClassroomProject) => {
    setEditingProjId(proj.id);
    let msText = '';
    if (proj.milestones) {
      if (typeof proj.milestones === 'string') {
        try {
          const parsed = JSON.parse(proj.milestones);
          if (Array.isArray(parsed)) msText = parsed.map((m: any) => `${m.title} | ${m.description || ''}`).join('\n');
          else msText = proj.milestones;
        } catch {
          msText = proj.milestones;
        }
      }
    }
    let resText = '';
    if (proj.resources) {
      if (typeof proj.resources === 'string') {
        try {
          const parsed = JSON.parse(proj.resources);
          if (Array.isArray(parsed)) resText = parsed.map((r: any) => `${r.name} | ${r.url}`).join('\n');
          else resText = proj.resources;
        } catch {
          resText = proj.resources;
        }
      }
    }
    setProjForm({
      title: proj.title,
      description: proj.description,
      requirements: proj.requirements || '',
      instructions: proj.instructions || '',
      milestonesInput: msText,
      deadline: proj.deadline ? proj.deadline.slice(0, 10) : '',
      maxMarks: proj.maxMarks || 100,
      resourcesInput: resText,
      status: proj.status || 'PUBLISHED',
    });
    setIsProjModalOpen(true);
  };

  const handleSaveProj = async (e: FormEvent) => {
    e.preventDefault();
    if (!courseId) return;

    const parsedMilestones = projForm.milestonesInput
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l.length > 0)
      .map((l) => {
        const parts = l.split('|').map((p) => p.trim());
        return { title: parts[0] || 'Milestone', description: parts[1] || '' };
      });

    const parsedResources = projForm.resourcesInput
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l.length > 0)
      .map((l) => {
        const parts = l.split('|').map((p) => p.trim());
        return { name: parts[0] || 'Resource', url: parts[1] || parts[0] };
      });

    const payload = {
      title: projForm.title,
      description: projForm.description,
      requirements: projForm.requirements,
      instructions: projForm.instructions,
      milestones: parsedMilestones.length > 0 ? parsedMilestones : null,
      deadline: projForm.deadline || null,
      maxMarks: Number(projForm.maxMarks),
      resources: parsedResources.length > 0 ? parsedResources : null,
      status: projForm.status,
    };

    try {
      if (editingProjId) {
        await adminService.updateProject(courseId, editingProjId, payload);
      } else {
        await adminService.createProject(courseId, payload);
      }
      setIsProjModalOpen(false);
      fetchClassroom();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to save project');
    }
  };

  const handleDeleteProj = async (projectId: string) => {
    if (!courseId) return;
    if (!confirm('Are you sure you want to delete this project and all associated student submissions?')) return;
    try {
      await adminService.deleteProject(courseId, projectId);
      fetchClassroom();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to delete project');
    }
  };

  const handleOpenProjSubmissionsModal = async (proj: ClassroomProject) => {
    if (!courseId) return;
    setCurrentProjForReview(proj);
    setIsProjSubmissionsModalOpen(true);
    setLoadingProjSubmissions(true);
    setGradingProjSubId(null);
    try {
      const subs = await adminService.getProjectSubmissions(courseId, proj.id);
      setProjSubmissionsList(subs || []);
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to load project submissions');
    } finally {
      setLoadingProjSubmissions(false);
    }
  };

  const handleStartGradeProj = (sub: ClassroomProjectSubmission) => {
    setGradingProjSubId(sub.id);
    setProjGradeForm({
      score: sub.score !== null && sub.score !== undefined ? sub.score : (currentProjForReview?.maxMarks || 100),
      feedback: sub.feedback || '',
      status: sub.status || 'ACCEPTED',
    });
  };

  const handleSaveProjGrade = async (subId: string) => {
    if (!courseId || !currentProjForReview) return;
    try {
      await adminService.gradeProjectSubmission(courseId, currentProjForReview.id, subId, projGradeForm);
      setGradingProjSubId(null);
      const refreshed = await adminService.getProjectSubmissions(courseId, currentProjForReview.id);
      setProjSubmissionsList(refreshed || []);
      fetchClassroom();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to save project grade');
    }
  };

  const handleSaveCriteria = async (e: FormEvent) => {
    e.preventDefault();
    if (!courseId) return;
    setSavingCriteria(true);
    try {
      await adminService.updateCompletionCriteria(courseId, completionCriteriaForm);
      alert('Completion requirements and progress weights saved.');
      fetchClassroom();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to save criteria');
    } finally {
      setSavingCriteria(false);
    }
  };

  const handleCreateRes = async (e: FormEvent) => {
    e.preventDefault();
    if (!courseId) return;
    try {
      await adminService.createResource(courseId, resForm);
      setIsResModalOpen(false);
      fetchClassroom();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to add resource');
    }
  };

  const handleCreateMod = async (e: FormEvent) => {
    e.preventDefault();
    if (!courseId) return;
    try {
      await adminService.createModule(courseId, modForm);
      setIsModModalOpen(false);
      fetchClassroom();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to add curriculum module');
    }
  };

  const handleSaveSettings = async (e: FormEvent) => {
    e.preventDefault();
    if (!courseId) return;
    setSavingSettings(true);
    try {
      await adminService.updateClassroomSettings(courseId, settingsForm);
      alert('Classroom integrations & settings saved.');
      fetchClassroom();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to save settings');
    } finally {
      setSavingSettings(false);
    }
  };

  const handleSaveAIConfig = async (e: FormEvent) => {
    e.preventDefault();
    if (!courseId) return;
    setSavingSettings(true);
    try {
      await adminService.updateAIConfig(courseId, aiForm);
      alert('Classroom AI Assistant configuration saved.');
      fetchClassroom();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to save AI config');
    } finally {
      setSavingSettings(false);
    }
  };

  if (loading) {
    return (
      <div className="p-16 flex justify-center">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  if (error || !data) {
    return <ErrorMessage message={error || 'Classroom not found'} />;
  }

  const { course, classroom, batches, announcements, liveClasses, assignments, resources, modules } = data;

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
    <div className="space-y-6">
      {/* Top Banner Navigation */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div className="flex items-center gap-3">
          <Link
            to="/admin/courses"
            className="p-2 rounded-lg border border-slate-200 text-slate-500 hover:text-slate-800 hover:bg-slate-50 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-bold text-slate-900 tracking-tight">
                {course.title}
              </h1>
              <Badge variant="primary">Classroom Console</Badge>
            </div>
            <div className="text-xs text-slate-500 flex items-center gap-2 mt-0.5">
              <span>Program ID: <span className="font-mono text-slate-700">{course.id}</span></span>
              <span>•</span>
              <span>Duration: {course.durationWeeks} Weeks</span>
              <span>•</span>
              <span>Status: <strong className="text-slate-800">{course.status || 'PUBLISHED'}</strong></span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Link
            to={`/admin/certificates?courseId=${course.id}`}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-amber-50 text-amber-700 border border-amber-200 hover:bg-amber-100 transition-colors"
          >
            <Award className="w-3.5 h-3.5" />
            <span>Certificates</span>
          </Link>
          <Link
            to={`/classroom/${course.id}`}
            target="_blank"
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-700 transition-colors"
          >
            <Tv className="w-3.5 h-3.5" />
            <span>Launch Student View</span>
            <ExternalLink className="w-3 h-3 ml-0.5 opacity-80" />
          </Link>
        </div>
      </div>

      {/* Classroom Sub-Navigation Tabs */}
      <div className="flex border-b border-slate-200 overflow-x-auto gap-1 text-xs font-medium text-slate-600">
        {[
          { key: 'overview', label: 'Overview & Metrics', icon: Tv },
          { key: 'batches', label: `Batches (${batches.length})`, icon: Layers },
          { key: 'curriculum', label: `Curriculum (${modules.length})`, icon: BookOpen },
          { key: 'announcements', label: `Announcements (${announcements.length})`, icon: Megaphone },
          { key: 'live', label: `Live Classes (${liveClasses.length})`, icon: Video },
          { key: 'assignments', label: `Assignments (${assignments.length})`, icon: FileCheck2 },
          { key: 'projects', label: `Projects (${(data as any).projects?.length || 0})`, icon: Sparkles },
          { key: 'progress', label: 'Progress & Criteria', icon: CheckCircle2 },
          { key: 'resources', label: `Resources (${resources.length})`, icon: FolderOpen },
          { key: 'ai', label: 'AI Knowledge Config', icon: Bot },
          { key: 'settings', label: 'Integrations & URLs', icon: Save },
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key as any)}
              className={`flex items-center gap-1.5 px-3 py-2.5 border-b-2 font-medium transition-colors whitespace-nowrap cursor-pointer ${
                isActive
                  ? 'border-blue-600 text-blue-600 font-semibold'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* ==================================================== */}
      {/* 1. OVERVIEW TAB */}
      {/* ==================================================== */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <Card className="p-4 border-slate-200">
              <div className="text-xs text-slate-500 font-medium">Active Cohort Batches</div>
              <div className="text-2xl font-bold text-slate-900 mt-1">{batches.length}</div>
              <div className="text-[11px] text-blue-600 font-medium mt-1">Multi-cohort isolated</div>
            </Card>

            <Card className="p-4 border-slate-200">
              <div className="text-xs text-slate-500 font-medium">Curriculum Modules</div>
              <div className="text-2xl font-bold text-slate-900 mt-1">{modules.length}</div>
              <div className="text-[11px] text-emerald-600 font-medium mt-1">YouTube & Drive linked</div>
            </Card>

            <Card className="p-4 border-slate-200">
              <div className="text-xs text-slate-500 font-medium">Upcoming Live Classes</div>
              <div className="text-2xl font-bold text-slate-900 mt-1">{liveClasses.length}</div>
              <div className="text-[11px] text-purple-600 font-medium mt-1">Zoom synchronized</div>
            </Card>

            <Card className="p-4 border-slate-200">
              <div className="text-xs text-slate-500 font-medium">Graded Assignments</div>
              <div className="text-2xl font-bold text-slate-900 mt-1">{assignments.length}</div>
              <div className="text-[11px] text-amber-600 font-medium mt-1">GitHub & Live URL reviews</div>
            </Card>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card className="p-5 border-slate-200 space-y-3">
              <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                <Tv className="w-4 h-4 text-blue-600" />
                Classroom Infrastructure Status
              </h3>
              <div className="divide-y divide-slate-100 text-xs">
                <div className="py-2.5 flex justify-between items-center">
                  <span className="text-slate-600">Zoom Live Classroom</span>
                  {classroom?.zoomMeetingUrl ? (
                    <span className="text-emerald-600 font-medium flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Configured
                    </span>
                  ) : (
                    <span className="text-amber-500">Not configured</span>
                  )}
                </div>
                <div className="py-2.5 flex justify-between items-center">
                  <span className="text-slate-600">Google Drive Document Store</span>
                  {classroom?.googleDriveUrl ? (
                    <span className="text-emerald-600 font-medium flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Configured
                    </span>
                  ) : (
                    <span className="text-amber-500">Not configured</span>
                  )}
                </div>
                <div className="py-2.5 flex justify-between items-center">
                  <span className="text-slate-600">Telegram / Community Channel</span>
                  {classroom?.telegramUrl ? (
                    <span className="text-emerald-600 font-medium flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Linked
                    </span>
                  ) : (
                    <span className="text-slate-400">Optional</span>
                  )}
                </div>
                <div className="py-2.5 flex justify-between items-center">
                  <span className="text-slate-600">Gemini AI Teaching Assistant</span>
                  <span className="text-purple-600 font-medium flex items-center gap-1">
                    <Sparkles className="w-3.5 h-3.5" /> Active (Gemini 1.5 Pro)
                  </span>
                </div>
              </div>
            </Card>

            <Card className="p-5 border-slate-200 space-y-3">
              <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                <Layers className="w-4 h-4 text-blue-600" />
                Internship Program Specs
              </h3>
              <div className="text-xs text-slate-600 space-y-2">
                <div>
                  <strong className="text-slate-800">Eligibility:</strong> {course.eligibility || 'Open enrollment'}
                </div>
                <div>
                  <strong className="text-slate-800">Learning Outcomes:</strong> {course.outcomes || 'Practical industry delivery'}
                </div>
                <div>
                  <strong className="text-slate-800">Total Enrollment Seat Cap:</strong> {course.capacity || 100} students
                </div>
                <div>
                  <strong className="text-slate-800">Registration Window:</strong>{' '}
                  {course.regStartDate ? new Date(course.regStartDate).toLocaleDateString() : 'Active'} to{' '}
                  {course.regEndDate ? new Date(course.regEndDate).toLocaleDateString() : 'TBD'}
                </div>
              </div>
            </Card>
          </div>
        </div>
      )}

      {/* ==================================================== */}
      {/* 2. BATCHES TAB */}
      {/* ==================================================== */}
      {activeTab === 'batches' && (
        <div className="space-y-4">
          <div className="flex justify-between items-center">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">Cohort Batches</h3>
              <p className="text-xs text-slate-500">Run the same internship program multiple times across separate batches.</p>
            </div>
            <Button size="sm" variant="primary" onClick={() => setIsBatchModalOpen(true)} className="gap-1.5">
              <Plus className="w-3.5 h-3.5" />
              <span>Create New Batch</span>
            </Button>
          </div>

          <Card className="overflow-hidden border-slate-200">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Batch Name</TableHead>
                  <TableHead>Batch Code</TableHead>
                  <TableHead>Start Date</TableHead>
                  <TableHead>End Date</TableHead>
                  <TableHead>Capacity</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {batches.map((b) => (
                  <TableRow key={b.id}>
                    <TableCell className="font-semibold text-slate-900">{b.name}</TableCell>
                    <TableCell className="font-mono text-xs text-slate-600">{b.code}</TableCell>
                    <TableCell className="text-xs text-slate-600">{new Date(b.startDate).toLocaleDateString()}</TableCell>
                    <TableCell className="text-xs text-slate-600">{new Date(b.endDate).toLocaleDateString()}</TableCell>
                    <TableCell className="text-xs text-slate-700">{b.enrolledCount || 0} / {b.capacity} seats</TableCell>
                    <TableCell>
                      <Badge variant="success">{b.status}</Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>
        </div>
      )}

      {/* ==================================================== */}
      {/* 3. CURRICULUM & MODULES TAB */}
      {/* ==================================================== */}
      {activeTab === 'curriculum' && (
        <div className="space-y-4">
          <div className="flex justify-between items-center">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">Curriculum Structure & Recorded Lectures</h3>
              <p className="text-xs text-slate-500">
                Organize weekly modules and YouTube Unlisted recorded lecture videos with notes and resources.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Button size="sm" variant="primary" onClick={() => setIsModModalOpen(true)} className="gap-1.5">
                <Plus className="w-3.5 h-3.5" />
                <span>Add Module / Week</span>
              </Button>
            </div>
          </div>

          <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-800 flex items-start gap-2">
            <span className="font-bold shrink-0">⚠️ Note:</span>
            <span>
              Recorded lectures are hosted via <strong>YouTube Unlisted</strong> embeds. Anyone with the direct link can view or share the lecture URL. They do not provide DRM-level copy protection or access restriction outside the platform.
            </span>
          </div>

          <div className="space-y-4">
            {modules.map((mod: any, index: number) => (
              <Card key={mod.id || index} className="p-4 border-slate-200 space-y-3">
                <div className="flex justify-between items-center font-semibold text-slate-900 text-sm pb-2 border-b border-slate-100">
                  <div className="flex items-center gap-2">
                    <span className="w-6 h-6 rounded-full bg-blue-100 text-blue-700 flex items-center justify-center text-xs font-bold">
                      {mod.order || index + 1}
                    </span>
                    <span>{mod.title}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleOpenCreateLesson(mod.id)}
                      className="text-xs gap-1 border-blue-200 text-blue-700 hover:bg-blue-50"
                    >
                      <Plus className="w-3 h-3" />
                      <span>Add Lecture</span>
                    </Button>
                  </div>
                </div>

                <div className="divide-y divide-slate-100">
                  {mod.lessons?.map((les: any) => (
                    <div key={les.id} className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-3">
                        <img
                          src={les.thumbnail || `https://img.youtube.com/vi/${les.youtubeId || 'dQw4w9WgXcQ'}/hqdefault.jpg`}
                          alt=""
                          className="w-12 h-8 rounded object-cover border border-slate-200 shrink-0"
                        />
                        <div>
                          <div className="font-semibold text-slate-900 flex items-center gap-2">
                            <span>{les.title}</span>
                            {!les.isPublished && <Badge variant="neutral">Draft</Badge>}
                          </div>
                          <div className="text-[11px] text-slate-500 flex items-center gap-2 mt-0.5">
                            <span>YouTube ID: <span className="font-mono text-slate-700">{les.youtubeId || 'Unlisted'}</span></span>
                            <span>•</span>
                            <span>{les.duration || 30} mins</span>
                            {les.documentUrl && <span>• Notes attached</span>}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 self-end sm:self-center">
                        <button
                          onClick={() => handleOpenEditLesson(mod.id, les)}
                          className="p-1.5 text-slate-400 hover:text-slate-700 rounded hover:bg-slate-100"
                          title="Edit lecture"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleDeleteLesson(mod.id, les.id)}
                          className="p-1.5 text-slate-400 hover:text-red-600 rounded hover:bg-slate-100"
                          title="Delete lecture"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                  {(!mod.lessons || mod.lessons.length === 0) && (
                    <div className="py-3 text-xs text-slate-400 italic text-center">
                      No lectures added to this module yet. Click "Add Lecture" to embed a YouTube Unlisted video.
                    </div>
                  )}
                </div>
              </Card>
            ))}
          </div>
        </div>
      )}

      {/* ==================================================== */}
      {/* 4. ANNOUNCEMENTS TAB (Admin Management) */}
      {/* ==================================================== */}
      {activeTab === 'announcements' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">Classroom Announcements Management</h3>
              <p className="text-xs text-slate-500">
                Create, edit, pin, schedule, and optionally broadcast across multiple internships.
              </p>
            </div>
            <Button size="sm" variant="primary" onClick={handleOpenCreateAnn} className="gap-1.5">
              <Plus className="w-3.5 h-3.5" />
              <span>Create Announcement</span>
            </Button>
          </div>

          <div className="space-y-3">
            {announcements.map((ann) => (
              <Card key={ann.id} className="p-4 border-slate-200 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleTogglePin(ann)}
                      className={`p-1 rounded hover:bg-slate-100 transition-colors ${
                        ann.isPinned ? 'text-amber-500' : 'text-slate-300 hover:text-slate-600'
                      }`}
                      title={ann.isPinned ? 'Unpin announcement' : 'Pin announcement to top'}
                    >
                      <Pin className="w-4 h-4 rotate-45" />
                    </button>
                    <h4 className="text-sm font-semibold text-slate-900">{ann.title}</h4>
                    {ann.isPinned && <Badge variant="warning">Pinned</Badge>}
                  </div>

                  <div className="flex items-center gap-2">
                    {getCategoryBadge(ann.category)}
                    <Badge variant={ann.status === 'PUBLISHED' ? 'success' : 'neutral'}>
                      {ann.status}
                    </Badge>
                    <div className="flex items-center gap-1 ml-2">
                      <button
                        onClick={() => handleOpenEditAnn(ann)}
                        className="p-1 text-slate-400 hover:text-slate-700 rounded hover:bg-slate-100"
                        title="Edit announcement"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => handleDeleteAnn(ann.id)}
                        className="p-1 text-slate-400 hover:text-red-600 rounded hover:bg-slate-100"
                        title="Delete announcement"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>

                <div className="text-xs text-slate-400 flex items-center gap-2">
                  <span>Author: {ann.authorName}</span>
                  <span>•</span>
                  <span>
                    Schedule / Publish:{' '}
                    {new Date(ann.publishDate || ann.createdAt).toLocaleString()}
                  </span>
                </div>

                <p className="text-xs text-slate-600 leading-relaxed whitespace-pre-line">
                  {ann.description || ann.content}
                </p>

                {/* Attachments preview */}
                {ann.attachments && (
                  <div className="text-xs text-slate-500 flex items-center gap-1.5 pt-1">
                    <Paperclip className="w-3.5 h-3.5 text-slate-400" />
                    <span>Attachments attached</span>
                  </div>
                )}
              </Card>
            ))}

            {announcements.length === 0 && (
              <div className="p-8 text-center text-slate-500 text-xs">
                No announcements created yet. Click "Create Announcement" to post your first broadcast.
              </div>
            )}
          </div>
        </div>
      )}

      {/* ==================================================== */}
      {/* 5. LIVE CLASSES TAB */}
      {/* ==================================================== */}
      {activeTab === 'live' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">Live Mentorship Sessions & Attendance</h3>
              <p className="text-xs text-slate-500">
                Schedule Zoom interactive broadcasts, sync to Google Calendar, manage recordings, and audit verified attendance reports.
              </p>
            </div>
            <Button size="sm" variant="primary" onClick={handleOpenScheduleLive} className="gap-1.5">
              <Plus className="w-3.5 h-3.5" />
              <span>Schedule Live Class</span>
            </Button>
          </div>

          <div className="bg-blue-50/60 border border-blue-200/60 rounded-lg p-3 text-xs text-blue-900 flex items-start gap-2.5">
            <Calendar className="w-4 h-4 text-blue-600 mt-0.5 shrink-0" />
            <div className="space-y-0.5">
              <div className="flex items-center gap-2">
                <span className="font-semibold text-blue-950">Zoom & Google Calendar Integration Active</span>
                <span className="text-[10px] px-1.5 py-0.5 rounded font-mono font-medium bg-blue-100 text-blue-800 border border-blue-200">
                  IST (Asia/Kolkata)
                </span>
                {zoomIntegrationStatus && (
                  <span className={`text-[10px] px-1.5 py-0.5 rounded font-medium ${
                    zoomIntegrationStatus.configured ? 'bg-emerald-100 text-emerald-800 border border-emerald-200' : 'bg-amber-100 text-amber-800 border border-amber-200'
                  }`}>
                    {zoomIntegrationStatus.configured ? 'Zoom OAuth Connected' : 'Zoom Account (Manual / Fallback)'}
                  </span>
                )}
                {gcalIntegrationStatus && (
                  <span className={`text-[10px] px-1.5 py-0.5 rounded font-medium ${
                    gcalIntegrationStatus.configured ? 'bg-emerald-100 text-emerald-800 border border-emerald-200' : 'bg-slate-100 text-slate-700 border border-slate-200'
                  }`}>
                    {gcalIntegrationStatus.configured ? 'Google Cal API Active' : 'Web Calendar Sync Active'}
                  </span>
                )}
              </div>
              <p className="text-slate-600 text-[11px]">
                Sessions automatically format with India Standard Time (IST - Asia/Kolkata). Google Calendar sync links are provided for admin & students. Attendance is strictly verified based on actual meeting duration reports or webhook events (duration &ge; 15 mins), not merely clicking "Join".
              </p>
              {zoomIntegrationStatus && !zoomIntegrationStatus.configured && (
                <p className="text-amber-800 text-[11px] pt-0.5">
                  <strong>Notice:</strong> {zoomIntegrationStatus.message}
                </p>
              )}
            </div>
          </div>

          <Card className="overflow-hidden border-slate-200">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Session & Target</TableHead>
                  <TableHead>Schedule (IST)</TableHead>
                  <TableHead>Duration</TableHead>
                  <TableHead>Zoom Meeting & Pass</TableHead>
                  <TableHead>Calendar Sync</TableHead>
                  <TableHead>Recording</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {liveClasses.map((live) => (
                  <TableRow key={live.id}>
                    <TableCell>
                      <div>
                        <div className="font-semibold text-slate-900 text-xs">{live.title}</div>
                        {live.description && (
                          <div className="text-[11px] text-slate-500 truncate max-w-xs">{live.description}</div>
                        )}
                        <div className="text-[10px] text-slate-400 mt-0.5">
                          Cohort: <span className="font-medium text-slate-600">{live.batch?.name || 'All Batches'}</span>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="text-xs text-slate-600">
                      <div className="flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span>{new Date(live.scheduledAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' })}</span>
                      </div>
                      <span className="text-[10px] text-slate-400 block ml-5">IST (Asia/Kolkata)</span>
                    </TableCell>
                    <TableCell className="text-xs text-slate-600">{live.durationMin} mins</TableCell>
                    <TableCell>
                      <div className="space-y-1">
                        <a
                          href={live.meetingUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="text-xs text-blue-600 hover:underline inline-flex items-center gap-1 font-medium"
                        >
                          <span>Zoom Link</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                        {live.zoomMeetingId && (
                          <div className="text-[10px] text-slate-500">
                            ID: <span className="font-mono text-slate-700">{live.zoomMeetingId}</span>
                          </div>
                        )}
                        {live.zoomPassword && (
                          <div className="text-[10px] text-slate-500 flex items-center gap-1">
                            <Key className="w-2.5 h-2.5 text-slate-400" />
                            <span>Pass: <strong className="font-mono text-slate-700">{live.zoomPassword}</strong></span>
                          </div>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      {live.calendarHtmlLink ? (
                        <a
                          href={live.calendarHtmlLink}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 bg-emerald-50 px-2 py-1 rounded border border-emerald-200 hover:bg-emerald-100"
                        >
                          <Calendar className="w-3 h-3 text-emerald-600" />
                          <span>Google Cal</span>
                        </a>
                      ) : (
                        <span className="text-[11px] text-slate-400">Not synced</span>
                      )}
                    </TableCell>
                    <TableCell>
                      {live.recordingUrl ? (
                        <div className="space-y-1">
                          <a
                            href={live.recordingUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-[11px] font-medium text-purple-700 bg-purple-50 px-2 py-1 rounded border border-purple-200 hover:bg-purple-100"
                          >
                            <PlayCircle className="w-3 h-3 text-purple-600" />
                            <span>Watch</span>
                          </a>
                          {live.recordingPass && (
                            <div className="text-[10px] text-slate-500 font-mono">Pass: {live.recordingPass}</div>
                          )}
                        </div>
                      ) : (
                        <button
                          onClick={() => handleOpenRecordingModal(live)}
                          className="text-[11px] text-slate-500 hover:text-blue-600 underline"
                        >
                          + Add Recording
                        </button>
                      )}
                    </TableCell>
                    <TableCell>
                      <Badge variant={live.status === 'COMPLETED' ? 'success' : live.status === 'LIVE' ? 'danger' : 'primary'}>
                        {live.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          onClick={() => handleOpenReportModal(live)}
                          className="p-1.5 text-slate-500 hover:text-blue-600 rounded hover:bg-slate-100"
                          title="Attendance Report & Zoom Ingestion"
                        >
                          <Users className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleOpenRecordingModal(live)}
                          className="p-1.5 text-slate-500 hover:text-purple-600 rounded hover:bg-slate-100"
                          title="Manage Recording URL & Passcode"
                        >
                          <PlayCircle className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleOpenEditLive(live)}
                          className="p-1.5 text-slate-500 hover:text-slate-800 rounded hover:bg-slate-100"
                          title="Edit Session"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleDeleteLive(live.id)}
                          className="p-1.5 text-slate-400 hover:text-red-600 rounded hover:bg-slate-100"
                          title="Cancel & Delete Session"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
                {liveClasses.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={8} className="text-center py-8 text-xs text-slate-400 italic">
                      No live sessions scheduled for this internship yet. Click "Schedule Live Class" to configure a Zoom meeting.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </Card>
        </div>
      )}

      {/* ==================================================== */}
      {/* 6. ASSIGNMENTS TAB */}
      {/* ==================================================== */}
      {activeTab === 'assignments' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">Assignments & Capstone Milestones</h3>
              <p className="text-xs text-slate-500">
                Module-associated assignments, submission guidelines, resubmission policies, and student code review.
              </p>
            </div>
            <Button size="sm" variant="primary" onClick={handleOpenCreateAsg} className="gap-1.5">
              <Plus className="w-3.5 h-3.5" />
              <span>Create Assignment</span>
            </Button>
          </div>

          <Card className="overflow-hidden border-slate-200">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Assignment & Module</TableHead>
                  <TableHead>Deadline</TableHead>
                  <TableHead>Max Marks</TableHead>
                  <TableHead>Formats & Policy</TableHead>
                  <TableHead>Submissions</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {assignments.map((asg) => (
                  <TableRow key={asg.id}>
                    <TableCell>
                      <div>
                        <div className="font-semibold text-slate-900 text-xs">{asg.title}</div>
                        <div className="text-[11px] text-slate-500 line-clamp-1 max-w-sm mt-0.5">{asg.description}</div>
                        <div className="flex items-center gap-2 mt-1 text-[10px] text-slate-400">
                          {asg.moduleId ? (
                            <span className="bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded font-medium">
                              Module: {modules.find((m) => m.id === asg.moduleId)?.title || 'Linked Module'}
                            </span>
                          ) : (
                            <span className="text-slate-400">Capstone / General</span>
                          )}
                          {asg.attachments && <span>• Has Attachments</span>}
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="text-xs text-slate-600">
                      <div className="flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 text-slate-400" />
                        <span>{new Date(asg.dueDate).toLocaleDateString('en-IN', { dateStyle: 'medium' })}</span>
                      </div>
                    </TableCell>
                    <TableCell className="text-xs font-semibold text-slate-800">{asg.maxMarks} pts</TableCell>
                    <TableCell>
                      <div className="space-y-0.5 text-[11px]">
                        <div className="text-slate-700 font-mono text-[10px]">
                          {asg.allowedFormats?.split(',').join(', ') || 'GitHub, Files, Text'}
                        </div>
                        <span className="inline-block text-[10px] text-blue-700 bg-blue-50 px-1.5 py-0.5 rounded border border-blue-200">
                          {asg.resubmissionPolicy === 'ALLOWED_AFTER_REVIEW'
                            ? 'Revision on Request'
                            : asg.resubmissionPolicy === 'ALLOWED_UNTIL_DEADLINE'
                            ? 'Until Deadline'
                            : asg.resubmissionPolicy === 'UNLIMITED'
                            ? 'Unlimited'
                            : 'Single Attempt'}
                        </span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleOpenSubmissionsModal(asg)}
                        className="text-xs gap-1.5 border-slate-300 hover:bg-slate-50 text-slate-700"
                      >
                        <FileCheck2 className="w-3.5 h-3.5 text-blue-600" />
                        <span>Review Submissions</span>
                      </Button>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          onClick={() => handleOpenSubmissionsModal(asg)}
                          className="p-1.5 text-slate-500 hover:text-blue-600 rounded hover:bg-slate-100"
                          title="Evaluate Submissions"
                        >
                          <FileCheck2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleOpenEditAsg(asg)}
                          className="p-1.5 text-slate-500 hover:text-slate-800 rounded hover:bg-slate-100"
                          title="Edit Assignment"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleDeleteAsg(asg.id)}
                          className="p-1.5 text-slate-400 hover:text-red-600 rounded hover:bg-slate-100"
                          title="Delete Assignment"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
                {assignments.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center py-8 text-xs text-slate-400 italic">
                      No assignments created yet. Click "Create Assignment" to add a coursework milestone.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </Card>
        </div>
      )}

      {/* ==================================================== */}
      {/* 7. PROJECTS TAB (Capstone Projects & Milestones) */}
      {/* ==================================================== */}
      {activeTab === 'projects' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">Industry Capstone Projects</h3>
              <p className="text-xs text-slate-500">
                End-to-end practical deliverables with milestones, requirements, rubrics, and student code review.
              </p>
            </div>
            <Button size="sm" variant="primary" onClick={handleOpenCreateProj} className="gap-1.5">
              <Plus className="w-3.5 h-3.5" />
              <span>Create Project</span>
            </Button>
          </div>

          <Card className="overflow-hidden border-slate-200">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Project Title</TableHead>
                  <TableHead>Deadline</TableHead>
                  <TableHead>Max Marks</TableHead>
                  <TableHead>Requirements & Rubric</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {((data as any).projects || []).map((proj: ClassroomProject) => (
                  <TableRow key={proj.id}>
                    <TableCell>
                      <div>
                        <div className="font-semibold text-slate-900 text-xs">{proj.title}</div>
                        <div className="text-[11px] text-slate-500 line-clamp-1 max-w-sm mt-0.5">{proj.description}</div>
                      </div>
                    </TableCell>
                    <TableCell className="text-xs text-slate-600">
                      {proj.deadline ? (
                        <div className="flex items-center gap-1.5">
                          <Clock className="w-3.5 h-3.5 text-slate-400" />
                          <span>{new Date(proj.deadline).toLocaleDateString('en-IN', { dateStyle: 'medium' })}</span>
                        </div>
                      ) : (
                        <span className="text-slate-400">Continuous / Final</span>
                      )}
                    </TableCell>
                    <TableCell className="text-xs font-semibold text-slate-800">{proj.maxMarks} pts</TableCell>
                    <TableCell>
                      <div className="text-[11px] text-slate-600 space-y-0.5">
                        {proj.requirements && <div className="truncate max-w-xs">• {proj.requirements}</div>}
                        {proj.instructions && <div className="text-slate-400 truncate max-w-xs">• {proj.instructions}</div>}
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant={proj.status === 'PUBLISHED' ? 'success' : 'neutral'}>
                        {proj.status || 'PUBLISHED'}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleOpenProjSubmissionsModal(proj)}
                          className="text-xs gap-1.5 border-slate-300 hover:bg-slate-50 text-slate-700"
                        >
                          <FileCheck2 className="w-3.5 h-3.5 text-blue-600" />
                          <span>Submissions</span>
                        </Button>
                        <button
                          onClick={() => handleOpenEditProj(proj)}
                          className="p-1.5 text-slate-500 hover:text-slate-800 rounded hover:bg-slate-100"
                          title="Edit Project"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleDeleteProj(proj.id)}
                          className="p-1.5 text-slate-400 hover:text-red-600 rounded hover:bg-slate-100"
                          title="Delete Project"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
                {(!((data as any).projects) || ((data as any).projects.length === 0)) && (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center py-8 text-xs text-slate-400 italic">
                      No industry capstone projects created yet. Click "Create Project" to setup a hands-on milestone.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </Card>
        </div>
      )}

      {/* ==================================================== */}
      {/* 8. PROGRESS & COMPLETION CRITERIA CONFIGURATION TAB */}
      {/* ==================================================== */}
      {activeTab === 'progress' && (
        <div className="space-y-6 max-w-4xl">
          <div>
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              Completion Requirements & Real Activity Progress Rules
            </h3>
            <p className="text-xs text-slate-500 mt-1">
              Configure strict multi-factor criteria required for internship completion. Progress is dynamically computed across lecture engagement, assignment marks, verified live class attendance, and project deliverables.
            </p>
          </div>

          <div className="p-3.5 bg-blue-50/70 border border-blue-200 rounded-lg text-xs text-blue-900 flex items-start gap-2.5">
            <Sparkles className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
            <div>
              <span className="font-semibold text-blue-950">Learning Integrity Rule:</span> Watching a video alone does not prove learning. Quicky requires demonstration of mastery across practical code submissions, verified live attendance, and project acceptance before certifying completion.
            </div>
          </div>

          {/* Real Activity Progress Metrics Sample Overview */}
          {loadingSampleProgress ? (
            <div className="py-6 text-center text-xs text-slate-500 flex items-center justify-center gap-2">
              <LoadingSpinner size="sm" />
              <span>Computing multi-factor activity metrics...</span>
            </div>
          ) : sampleProgress && (
            <Card className="p-5 border-slate-200 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-800">Classroom Multi-Factor Activity Index</span>
                <Badge variant={sampleProgress.completionStatus === 'COMPLETED' ? 'success' : 'primary'}>
                  {sampleProgress.completionStatus}
                </Badge>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
                <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 text-xs">
                  <div className="text-slate-500 text-[11px]">1. Lectures</div>
                  <div className="text-lg font-bold text-slate-800">{sampleProgress.lectures.percent}%</div>
                  <div className="text-[10px] text-slate-400 mt-0.5">
                    {sampleProgress.lectures.completed}/{sampleProgress.lectures.total} watched
                  </div>
                </div>

                <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 text-xs">
                  <div className="text-slate-500 text-[11px]">2. Assignments</div>
                  <div className="text-lg font-bold text-slate-800">
                    {sampleProgress.assignments.averageMarksPercent || sampleProgress.assignments.percentCompleted}%
                  </div>
                  <div className="text-[10px] text-slate-400 mt-0.5">
                    {sampleProgress.assignments.submitted}/{sampleProgress.assignments.total} submitted
                  </div>
                </div>

                <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 text-xs">
                  <div className="text-slate-500 text-[11px]">3. Attendance</div>
                  <div className="text-lg font-bold text-slate-800">{sampleProgress.attendance.attendancePercent}%</div>
                  <div className="text-[10px] text-slate-400 mt-0.5">
                    {sampleProgress.attendance.attendedSessions}/{sampleProgress.attendance.totalSessions} sessions
                  </div>
                </div>

                <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 text-xs">
                  <div className="text-slate-500 text-[11px]">4. Capstone Project</div>
                  <div className="text-lg font-bold text-slate-800">
                    {sampleProgress.projects.isPassed ? 'PASSED' : sampleProgress.projects.submitted > 0 ? 'SUBMITTED' : 'PENDING'}
                  </div>
                  <div className="text-[10px] text-slate-400 mt-0.5">
                    {sampleProgress.projects.accepted}/{sampleProgress.projects.total} accepted
                  </div>
                </div>
              </div>

              <div className="text-[11px] text-slate-500 italic pt-1">
                {sampleProgress.learningIntegrityNote}
              </div>
            </Card>
          )}

          {/* Configuration Form */}
          <Card className="p-6 border-slate-200 space-y-5">
            <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
              Set Completion Thresholds & Weighting
            </h4>

            <form onSubmit={handleSaveCriteria} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <Input
                  label="Minimum Lecture Completion (%)"
                  type="number"
                  min="0"
                  max="100"
                  value={completionCriteriaForm.minLecturePercent}
                  onChange={(e) => setCompletionCriteriaForm({ ...completionCriteriaForm, minLecturePercent: Number(e.target.value) })}
                  required
                />
                <Input
                  label="Min Assignment Average (%)"
                  type="number"
                  min="0"
                  max="100"
                  value={completionCriteriaForm.minAssignmentPass}
                  onChange={(e) => setCompletionCriteriaForm({ ...completionCriteriaForm, minAssignmentPass: Number(e.target.value) })}
                  required
                />
                <Input
                  label="Min Live Class Attendance (%)"
                  type="number"
                  min="0"
                  max="100"
                  value={completionCriteriaForm.minAttendancePercent}
                  onChange={(e) => setCompletionCriteriaForm({ ...completionCriteriaForm, minAttendancePercent: Number(e.target.value) })}
                  required
                />
              </div>

              <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg">
                <label className="flex items-center gap-2 cursor-pointer text-xs font-medium text-slate-800">
                  <input
                    type="checkbox"
                    checked={completionCriteriaForm.requireProjectPass}
                    onChange={(e) => setCompletionCriteriaForm({ ...completionCriteriaForm, requireProjectPass: e.target.checked })}
                    className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                  />
                  <span>Require Capstone Project to be Accepted for Internship Completion</span>
                </label>
              </div>

              <div className="pt-2 border-t border-slate-100">
                <label className="block text-xs font-semibold text-slate-800 mb-2">
                  Factor Weights in Overall Percentage (Total: {completionCriteriaForm.weightLecture + completionCriteriaForm.weightAssignment + completionCriteriaForm.weightAttendance + completionCriteriaForm.weightProject}%)
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <Input
                    label="Lectures Weight (%)"
                    type="number"
                    value={completionCriteriaForm.weightLecture}
                    onChange={(e) => setCompletionCriteriaForm({ ...completionCriteriaForm, weightLecture: Number(e.target.value) })}
                    required
                  />
                  <Input
                    label="Assignments Weight (%)"
                    type="number"
                    value={completionCriteriaForm.weightAssignment}
                    onChange={(e) => setCompletionCriteriaForm({ ...completionCriteriaForm, weightAssignment: Number(e.target.value) })}
                    required
                  />
                  <Input
                    label="Attendance Weight (%)"
                    type="number"
                    value={completionCriteriaForm.weightAttendance}
                    onChange={(e) => setCompletionCriteriaForm({ ...completionCriteriaForm, weightAttendance: Number(e.target.value) })}
                    required
                  />
                  <Input
                    label="Project Weight (%)"
                    type="number"
                    value={completionCriteriaForm.weightProject}
                    onChange={(e) => setCompletionCriteriaForm({ ...completionCriteriaForm, weightProject: Number(e.target.value) })}
                    required
                  />
                </div>
              </div>

              <div className="flex justify-end pt-3">
                <Button variant="primary" type="submit" disabled={savingCriteria}>
                  {savingCriteria ? 'Saving Requirements...' : 'Save Completion Requirements'}
                </Button>
              </div>
            </form>
          </Card>
        </div>
      )}

      {/* ==================================================== */}
      {/* 9. STUDY MATERIALS TAB (Google Drive API Integration) */}
      {/* ==================================================== */}
      {activeTab === 'resources' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">Study Materials & Google Drive Documents</h3>
              <p className="text-xs text-slate-500">
                Register authorized Google Drive PDFs, PPTs, DOCs, ZIP files, and lab guides.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Button size="sm" variant="primary" onClick={() => setIsResModalOpen(true)} className="gap-1.5">
                <Plus className="w-3.5 h-3.5" />
                <span>Add Study Material</span>
              </Button>
            </div>
          </div>

          <div className="p-3 bg-blue-50 border border-blue-200 rounded-lg text-xs text-blue-800 flex items-start gap-2">
            <Sparkles className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
            <div>
              <span className="font-semibold">Google Drive Access Control:</span> File references are validated to ensure only enrolled students in this internship can view or download materials. Duplicates sharing identical Drive file IDs are automatically resolved.
            </div>
          </div>

          <Card className="overflow-hidden border-slate-200">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Material Title</TableHead>
                  <TableHead>Format / Type</TableHead>
                  <TableHead>Associated Module</TableHead>
                  <TableHead>Drive File ID</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {resources.map((res: any) => {
                  const associatedMod = modules.find((m: any) => m.id === res.moduleId);
                  return (
                    <TableRow key={res.id}>
                      <TableCell className="font-semibold text-slate-900">
                        <div className="flex items-center gap-2.5">
                          <FileText className="w-4 h-4 text-blue-500 shrink-0" />
                          <div>
                            <div>{res.title}</div>
                            {res.description && (
                              <div className="text-xs text-slate-400 font-normal line-clamp-1">{res.description}</div>
                            )}
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant="neutral">{res.category || 'PDF'}</Badge>
                      </TableCell>
                      <TableCell className="text-xs text-slate-600">
                        {associatedMod ? associatedMod.title : 'All Modules'}
                      </TableCell>
                      <TableCell className="font-mono text-[11px] text-slate-500">
                        {res.driveFileId ? res.driveFileId.slice(0, 16) + '...' : 'Linked'}
                      </TableCell>
                      <TableCell>
                        <Badge variant={res.isPublished !== false ? 'success' : 'neutral'}>
                          {res.isPublished !== false ? 'Published' : 'Draft'}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <a
                            href={res.fileUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="p-1.5 text-blue-600 hover:text-blue-800 rounded hover:bg-slate-100 transition-colors"
                            title="Open in Google Drive"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                          <button
                            onClick={async () => {
                              if (!courseId) return;
                              if (!confirm('Remove this study material?')) return;
                              try {
                                await adminService.deleteResource(courseId, res.id);
                                fetchClassroom();
                              } catch (err: any) {
                                alert(err.response?.data?.message || 'Failed to delete resource');
                              }
                            }}
                            className="p-1.5 text-slate-400 hover:text-red-600 rounded hover:bg-slate-100"
                            title="Delete resource"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
                {resources.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center py-8 text-slate-500 text-xs">
                      No study materials registered yet. Click "Add Study Material" to register your first Drive document.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </Card>
        </div>
      )}

      {/* ==================================================== */}
      {/* 8. AI KNOWLEDGE CONFIG TAB */}
      {/* ==================================================== */}
      {activeTab === 'ai' && (
        <Card className="p-6 border-slate-200 max-w-3xl space-y-5">
          <div>
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Bot className="w-4 h-4 text-purple-600" />
              Classroom Gemini AI Assistant Configuration
            </h3>
            <p className="text-xs text-slate-500 mt-1">
              Customize the AI's system prompt and knowledge context specifically for students of this internship.
            </p>
          </div>

          <form onSubmit={handleSaveAIConfig} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                AI System Persona & Behavioral Rules
              </label>
              <textarea
                className="w-full text-xs rounded-lg border border-slate-300 p-2.5 focus:ring-1 focus:ring-blue-500 focus:outline-hidden"
                rows={4}
                value={aiForm.systemPrompt}
                onChange={(e) => setAiForm({ ...aiForm, systemPrompt: e.target.value })}
                placeholder="e.g. You are an expert AI teaching assistant for this internship..."
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Internship-Specific Knowledge Base & FAQ Context
              </label>
              <textarea
                className="w-full text-xs rounded-lg border border-slate-300 p-2.5 focus:ring-1 focus:ring-blue-500 focus:outline-hidden font-mono"
                rows={6}
                value={aiForm.knowledgeBase}
                onChange={(e) => setAiForm({ ...aiForm, knowledgeBase: e.target.value })}
                placeholder="Include syllabus rules, grading criteria, frequently asked doubts, and submission guidelines..."
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="Gemini Model"
                value={aiForm.modelName}
                onChange={(e) => setAiForm({ ...aiForm, modelName: e.target.value })}
              />
              <Input
                label="Temperature (0.0 to 1.0)"
                type="number"
                step="0.1"
                min="0"
                max="1"
                value={aiForm.temperature}
                onChange={(e) => setAiForm({ ...aiForm, temperature: Number(e.target.value) })}
              />
            </div>

            <div className="flex justify-end pt-3">
              <Button variant="primary" type="submit" disabled={savingSettings}>
                {savingSettings ? <LoadingSpinner size="sm" /> : 'Save AI Configuration'}
              </Button>
            </div>
          </form>
        </Card>
      )}

      {/* ==================================================== */}
      {/* 9. SETTINGS & INTEGRATIONS TAB */}
      {/* ==================================================== */}
      {activeTab === 'settings' && (
        <Card className="p-6 border-slate-200 max-w-3xl space-y-5">
          <div>
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Save className="w-4 h-4 text-blue-600" />
              Classroom Integrations & External Endpoints
            </h3>
            <p className="text-xs text-slate-500 mt-1">
              Configure Zoom class meetings, Google Drive storage folders, and student cohort community groups.
            </p>
          </div>

          <form onSubmit={handleSaveSettings} className="space-y-4">
            <Input
              label="Zoom Meeting URL"
              value={settingsForm.zoomMeetingUrl}
              onChange={(e) => setSettingsForm({ ...settingsForm, zoomMeetingUrl: e.target.value })}
              placeholder="https://zoom.us/j/..."
            />

            <Input
              label="Zoom Passcode"
              value={settingsForm.zoomPassword}
              onChange={(e) => setSettingsForm({ ...settingsForm, zoomPassword: e.target.value })}
              placeholder="e.g. Pass-Quicky-2026"
            />

            <Input
              label="Google Drive Materials Folder URL"
              value={settingsForm.googleDriveUrl}
              onChange={(e) => setSettingsForm({ ...settingsForm, googleDriveUrl: e.target.value })}
              placeholder="https://drive.google.com/drive/folders/..."
            />

            <Input
              label="GitHub Organization / Cohort URL"
              value={settingsForm.githubOrgUrl}
              onChange={(e) => setSettingsForm({ ...settingsForm, githubOrgUrl: e.target.value })}
              placeholder="https://github.com/techx-cohorts/..."
            />

            <Input
              label="Community Telegram / Slack URL"
              value={settingsForm.telegramUrl}
              onChange={(e) => setSettingsForm({ ...settingsForm, telegramUrl: e.target.value })}
              placeholder="https://t.me/..."
            />

            <div className="flex justify-end pt-3">
              <Button variant="primary" type="submit" disabled={savingSettings}>
                {savingSettings ? <LoadingSpinner size="sm" /> : 'Save Classroom Settings'}
              </Button>
            </div>
          </form>
        </Card>
      )}

      {/* CREATE / EDIT ANNOUNCEMENT MODAL */}
      <Modal
        isOpen={isAnnModalOpen}
        onClose={() => setIsAnnModalOpen(false)}
        title={editingAnnId ? 'Edit Announcement' : 'Post Announcement'}
      >
        <form onSubmit={handleSaveAnn} className="space-y-4">
          <Input
            label="Title / Headline"
            value={annForm.title}
            onChange={(e) => setAnnForm({ ...annForm, title: e.target.value })}
            placeholder="e.g. Milestone 2 Deadline Extended"
            required
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Select
              label="Category"
              value={annForm.category}
              onChange={(e) => setAnnForm({ ...annForm, category: e.target.value as AnnouncementCategory })}
              options={[
                { value: 'GENERAL', label: 'General' },
                { value: 'NEW_LECTURE', label: 'New Lecture' },
                { value: 'LIVE_CLASS', label: 'Live Class' },
                { value: 'ASSIGNMENT', label: 'Assignment' },
                { value: 'DEADLINE', label: 'Deadline' },
                { value: 'SCHEDULE_CHANGE', label: 'Schedule Change' },
                { value: 'PROJECT', label: 'Project' },
                { value: 'CERTIFICATE', label: 'Certificate' },
              ]}
            />

            <Select
              label="Publication Status"
              value={annForm.status}
              onChange={(e) => setAnnForm({ ...annForm, status: e.target.value as AnnouncementStatus })}
              options={[
                { value: 'PUBLISHED', label: 'Published' },
                { value: 'SCHEDULED', label: 'Scheduled' },
                { value: 'DRAFT', label: 'Draft' },
                { value: 'ARCHIVED', label: 'Archived' },
              ]}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label="Publish / Schedule Date"
              type="datetime-local"
              value={annForm.publishDate}
              onChange={(e) => setAnnForm({ ...annForm, publishDate: e.target.value })}
            />

            <Select
              label="Priority Level"
              value={annForm.priority}
              onChange={(e) => setAnnForm({ ...annForm, priority: e.target.value })}
              options={[
                { value: 'LOW', label: 'Low' },
                { value: 'NORMAL', label: 'Normal' },
                { value: 'HIGH', label: 'High' },
                { value: 'URGENT', label: 'Urgent' },
              ]}
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Description & Detailed Message
            </label>
            <textarea
              className="w-full text-xs rounded-lg border border-slate-300 p-2.5 focus:ring-1 focus:ring-blue-500 focus:outline-hidden"
              rows={4}
              value={annForm.description}
              onChange={(e) => setAnnForm({ ...annForm, description: e.target.value })}
              placeholder="Write the full announcement text here..."
              required
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Attachments (Format: File Name | Download URL, one per line)
            </label>
            <textarea
              className="w-full text-xs font-mono rounded-lg border border-slate-300 p-2.5 focus:ring-1 focus:ring-blue-500 focus:outline-hidden"
              rows={2}
              value={annForm.attachmentsInput}
              onChange={(e) => setAnnForm({ ...annForm, attachmentsInput: e.target.value })}
              placeholder="Architecture Spec.pdf | https://drive.google.com/file/..."
            />
          </div>

          <div className="flex items-center gap-2 pt-1">
            <input
              type="checkbox"
              id="isPinned"
              checked={annForm.isPinned}
              onChange={(e) => setAnnForm({ ...annForm, isPinned: e.target.checked })}
              className="rounded text-blue-600 focus:ring-blue-500"
            />
            <label htmlFor="isPinned" className="text-xs text-slate-700 font-medium cursor-pointer">
              Pin to top of student classroom
            </label>
          </div>

          {/* Multi-internship broadcasting selection */}
          {!editingAnnId && allCourses.length > 1 && (
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg space-y-2">
              <div className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                <Megaphone className="w-3.5 h-3.5 text-blue-600" />
                <span>Multi-Internship Publishing (Optional)</span>
              </div>
              <p className="text-[11px] text-slate-500">
                Select additional internship programs to broadcast this announcement to:
              </p>
              <div className="space-y-1 max-h-32 overflow-y-auto">
                {allCourses.map((c) => (
                  <label key={c.id} className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={annForm.targetCourseIds.includes(c.id)}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setAnnForm((prev) => ({
                          ...prev,
                          targetCourseIds: checked
                            ? [...prev.targetCourseIds, c.id]
                            : prev.targetCourseIds.filter((id) => id !== c.id),
                        }));
                      }}
                      className="rounded text-blue-600"
                    />
                    <span className="truncate">{c.title}</span>
                  </label>
                ))}
              </div>
            </div>
          )}

          <div className="flex justify-end gap-3 pt-3 border-t border-slate-100">
            <Button variant="outline" type="button" onClick={() => setIsAnnModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" type="submit">
              {editingAnnId ? 'Update Announcement' : 'Publish Announcement'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* CREATE BATCH MODAL */}
      <Modal isOpen={isBatchModalOpen} onClose={() => setIsBatchModalOpen(false)} title="Create Cohort Batch">
        <form onSubmit={handleCreateBatch} className="space-y-4">
          <Input
            label="Batch Name"
            value={batchForm.name}
            onChange={(e) => setBatchForm({ ...batchForm, name: e.target.value })}
            placeholder="e.g. Summer 2026 Batch Alpha"
            required
          />
          <Input
            label="Unique Batch Code"
            value={batchForm.code}
            onChange={(e) => setBatchForm({ ...batchForm, code: e.target.value })}
            placeholder="e.g. FSD-2026-SUMMER-A"
            required
          />
          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Start Date"
              type="date"
              value={batchForm.startDate}
              onChange={(e) => setBatchForm({ ...batchForm, startDate: e.target.value })}
              required
            />
            <Input
              label="End Date"
              type="date"
              value={batchForm.endDate}
              onChange={(e) => setBatchForm({ ...batchForm, endDate: e.target.value })}
              required
            />
          </div>
          <Input
            label="Batch Capacity"
            type="number"
            value={batchForm.capacity}
            onChange={(e) => setBatchForm({ ...batchForm, capacity: Number(e.target.value) })}
            required
          />
          <div className="flex justify-end gap-3 pt-3">
            <Button variant="outline" type="button" onClick={() => setIsBatchModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" type="submit">
              Create Batch
            </Button>
          </div>
        </form>
      </Modal>

      {/* SCHEDULE / EDIT LIVE MODAL */}
      <Modal
        isOpen={isLiveModalOpen}
        onClose={() => setIsLiveModalOpen(false)}
        title={editingLiveId ? 'Edit Live Mentorship Session' : 'Schedule Live Zoom Session'}
      >
        <form onSubmit={handleSaveLive} className="space-y-4">
          <Input
            label="Session Title"
            value={liveForm.title}
            onChange={(e) => setLiveForm({ ...liveForm, title: e.target.value })}
            placeholder="e.g. System Design Deep Dive & Mock Interview"
            required
          />

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Session Description / Agenda</label>
            <textarea
              className="w-full text-xs rounded-lg border border-slate-300 p-2.5 focus:ring-1 focus:ring-blue-500"
              rows={2}
              value={liveForm.description}
              onChange={(e) => setLiveForm({ ...liveForm, description: e.target.value })}
              placeholder="Outline topics covered, prerequisites, or preparation guidelines."
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label="Date & Time (IST)"
              type="datetime-local"
              value={liveForm.scheduledAt}
              onChange={(e) => setLiveForm({ ...liveForm, scheduledAt: e.target.value })}
              required
            />
            <Input
              label="Duration (minutes)"
              type="number"
              value={liveForm.durationMin}
              onChange={(e) => setLiveForm({ ...liveForm, durationMin: Number(e.target.value) })}
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label="Zoom Meeting Link or ID"
              value={liveForm.meetingUrl}
              onChange={(e) => setLiveForm({ ...liveForm, meetingUrl: e.target.value })}
              placeholder="https://zoom.us/j/1234567890"
              required
            />
            <Input
              label="Passcode (Optional)"
              value={liveForm.zoomPassword}
              onChange={(e) => setLiveForm({ ...liveForm, zoomPassword: e.target.value })}
              placeholder="e.g. 849201"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Select
              label="Event Visibility"
              value={liveForm.visibilityScope}
              onChange={(e) =>
                setLiveForm({
                  ...liveForm,
                  visibilityScope: e.target.value as 'COURSE' | 'BATCH' | 'STUDENTS',
                })
              }
              options={[
                { value: 'COURSE', label: 'Entire Internship (All Enrolled)' },
                { value: 'BATCH', label: 'Specific Batch' },
                { value: 'STUDENTS', label: 'Individual Students' },
              ]}
            />
            <Select
              label="Status"
              value={liveForm.status}
              onChange={(e) => setLiveForm({ ...liveForm, status: e.target.value })}
              options={[
                { value: 'SCHEDULED', label: 'Scheduled' },
                { value: 'LIVE', label: 'Live Now' },
                { value: 'COMPLETED', label: 'Completed' },
                { value: 'CANCELLED', label: 'Cancelled' },
              ]}
            />
          </div>

          {liveForm.visibilityScope === 'BATCH' && (
            <Select
              label="Target Batch"
              value={liveForm.batchId}
              onChange={(e) => setLiveForm({ ...liveForm, batchId: e.target.value })}
              options={[
                { value: '', label: 'Select a batch...' },
                ...batches.map((b) => ({ value: b.id, label: `${b.name} (${b.code || 'Cohort'})` })),
              ]}
            />
          )}

          {liveForm.visibilityScope === 'STUDENTS' && (
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg space-y-2">
              <div className="text-xs font-semibold text-slate-800">
                Select Enrolled Students ({liveForm.targetStudentIds.length} selected)
              </div>
              {enrolledStudents.length === 0 ? (
                <p className="text-[11px] text-slate-500">No enrolled students found in this internship yet.</p>
              ) : (
                <div className="max-h-36 overflow-y-auto space-y-1.5 pr-1">
                  {enrolledStudents.map((st) => {
                    const checked = liveForm.targetStudentIds.includes(st.id);
                    return (
                      <label
                        key={st.id}
                        className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer hover:bg-white p-1 rounded"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) => {
                            const nextIds = e.target.checked
                              ? [...liveForm.targetStudentIds, st.id]
                              : liveForm.targetStudentIds.filter((id) => id !== st.id);
                            setLiveForm({ ...liveForm, targetStudentIds: nextIds });
                          }}
                          className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                        />
                        <span className="font-medium">{st.name}</span>
                        <span className="text-[11px] text-slate-400 truncate">({st.email})</span>
                      </label>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          <div className="flex justify-end gap-3 pt-3">
            <Button variant="outline" type="button" onClick={() => setIsLiveModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" type="submit">
              {editingLiveId ? 'Save Changes' : 'Schedule Session'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* RECORDING MANAGER MODAL */}
      <Modal
        isOpen={isRecModalOpen}
        onClose={() => setIsRecModalOpen(false)}
        title="Manage Session Recording"
      >
        <form onSubmit={handleSaveRecording} className="space-y-4">
          <div className="text-xs text-slate-600">
            Publish or update cloud recording for <strong className="text-slate-900">{recTargetLive?.title}</strong>.
          </div>
          <Input
            label="Recording URL"
            value={recForm.recordingUrl}
            onChange={(e) => setRecForm({ ...recForm, recordingUrl: e.target.value })}
            placeholder="https://zoom.us/rec/share/... or YouTube / Drive link"
            required
          />
          <Input
            label="Recording Passcode (if required)"
            value={recForm.recordingPass}
            onChange={(e) => setRecForm({ ...recForm, recordingPass: e.target.value })}
            placeholder="e.g. %6a#bXyz"
          />
          <div className="text-[11px] text-slate-500">
            Once saved, this recording will be immediately visible to authorized students enrolled in this internship.
          </div>
          <div className="flex justify-end gap-3 pt-3">
            <Button variant="outline" type="button" onClick={() => setIsRecModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" type="submit">
              Save Recording
            </Button>
          </div>
        </form>
      </Modal>

      {/* ATTENDANCE REPORT & INGESTION MODAL */}
      <Modal
        isOpen={isReportModalOpen}
        onClose={() => setIsReportModalOpen(false)}
        title={`Attendance Report: ${reportTargetLive?.title || ''}`}
      >
        <div className="space-y-4 max-h-[75vh] overflow-y-auto pr-1">
          {/* Zoom Ingestion Box */}
          <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-900 flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-blue-600" />
                Ingest Zoom Meeting Report
              </span>
              <Badge variant="warning">Strict Rule: Duration &ge; 15 min</Badge>
            </div>
            <p className="text-[11px] text-slate-500 leading-relaxed">
              Paste Zoom attendee report or CSV export below. Format per line: <code className="bg-slate-200 px-1 rounded">student@email.com, 45</code> (email, duration in minutes). Merely clicking "Join" does not count towards verified attendance.
            </p>
            <textarea
              className="w-full text-xs font-mono rounded-lg border border-slate-300 p-2.5 focus:ring-1 focus:ring-blue-500"
              rows={3}
              value={importReportText}
              onChange={(e) => setImportReportText(e.target.value)}
              placeholder="student1@college.edu, 60&#10;student2@college.edu, 12&#10;student3@college.edu, 45"
            />
            <div className="flex justify-end">
              <Button
                size="sm"
                variant="primary"
                type="button"
                disabled={isImportingReport || !importReportText.trim()}
                onClick={handleImportAttendanceReport}
              >
                {isImportingReport ? 'Processing...' : 'Process & Verify Report'}
              </Button>
            </div>
          </div>

          {/* Attendee List Table */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <h4 className="text-xs font-semibold text-slate-800">
                Verified Attendees ({reportAttendances.filter((a) => a.verified).length} / {reportAttendances.length})
              </h4>
              <span className="text-[11px] text-slate-400">Filtered by Enrolled Students</span>
            </div>

            {loadingReport ? (
              <div className="p-8 flex justify-center">
                <LoadingSpinner size="md" />
              </div>
            ) : reportAttendances.length > 0 ? (
              <div className="border border-slate-200 rounded-lg overflow-hidden">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Student</TableHead>
                      <TableHead>Email</TableHead>
                      <TableHead>Duration</TableHead>
                      <TableHead>Verification</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {reportAttendances.map((att) => (
                      <TableRow key={att.id}>
                        <TableCell className="font-medium text-slate-900 text-xs">
                          {att.user?.fullName || att.zoomUserEmail || 'Student'}
                        </TableCell>
                        <TableCell className="text-xs text-slate-500 font-mono">
                          {att.user?.email || att.zoomUserEmail}
                        </TableCell>
                        <TableCell className="text-xs text-slate-700">
                          {att.durationMin} mins
                        </TableCell>
                        <TableCell>
                          {att.verified ? (
                            <Badge variant="success">Verified (Attended)</Badge>
                          ) : (
                            <Badge variant="danger">Under 15 mins (Invalid)</Badge>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            ) : (
              <div className="text-center py-6 text-xs text-slate-400 italic border border-dashed border-slate-200 rounded-lg">
                No Zoom attendance data ingested for this session yet.
              </div>
            )}
          </div>

          <div className="flex justify-end pt-2">
            <Button variant="outline" size="sm" onClick={() => setIsReportModalOpen(false)}>
              Close
            </Button>
          </div>
        </div>
      </Modal>

      {/* CREATE / EDIT ASSIGNMENT MODAL */}
      <Modal
        isOpen={isAsgModalOpen}
        onClose={() => setIsAsgModalOpen(false)}
        title={editingAsgId ? 'Edit Assignment' : 'Create Graded Assignment'}
      >
        <form onSubmit={handleSaveAsg} className="space-y-4">
          <Input
            label="Assignment Title"
            value={asgForm.title}
            onChange={(e) => setAsgForm({ ...asgForm, title: e.target.value })}
            placeholder="e.g. Microservices Auth & Database Migration"
            required
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Select
              label="Associated Module"
              value={asgForm.moduleId}
              onChange={(e) => setAsgForm({ ...asgForm, moduleId: e.target.value })}
              options={[
                { value: '', label: 'General / Capstone Milestone' },
                ...modules.map((m) => ({ value: m.id, label: m.title })),
              ]}
            />
            <Input
              label="Due Date"
              type="date"
              value={asgForm.dueDate}
              onChange={(e) => setAsgForm({ ...asgForm, dueDate: e.target.value })}
              required
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Instructions & Rubric</label>
            <textarea
              className="w-full text-xs rounded-lg border border-slate-300 p-2.5 focus:ring-1 focus:ring-blue-500"
              rows={3}
              value={asgForm.description}
              onChange={(e) => setAsgForm({ ...asgForm, description: e.target.value })}
              placeholder="Outline task requirements, architecture guidelines, test coverage criteria..."
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label="Maximum Marks"
              type="number"
              value={asgForm.maxMarks}
              onChange={(e) => setAsgForm({ ...asgForm, maxMarks: Number(e.target.value) })}
              required
            />
            <Select
              label="Resubmission Policy"
              value={asgForm.resubmissionPolicy}
              onChange={(e) => setAsgForm({ ...asgForm, resubmissionPolicy: e.target.value as ResubmissionPolicy })}
              options={[
                { value: 'ALLOWED_AFTER_REVIEW', label: 'Allowed When Requested by Reviewer' },
                { value: 'ALLOWED_UNTIL_DEADLINE', label: 'Allowed Freely Until Deadline' },
                { value: 'UNLIMITED', label: 'Unlimited Resubmissions' },
                { value: 'NOT_ALLOWED', label: 'Single Submission Only (No Resubmit)' },
              ]}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label="Allowed Formats (Comma-separated)"
              value={asgForm.allowedFormats}
              onChange={(e) => setAsgForm({ ...asgForm, allowedFormats: e.target.value })}
              placeholder="GITHUB_LINK,FILE_UPLOAD,TEXT_ENTRY"
              required
            />
            <Input
              label="Max Attempt Count"
              type="number"
              value={asgForm.maxAttempts}
              onChange={(e) => setAsgForm({ ...asgForm, maxAttempts: Number(e.target.value) })}
              required
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Starter Files or Starter Repositories (Optional)
            </label>
            <textarea
              className="w-full text-xs font-mono rounded-lg border border-slate-300 p-2.5 focus:ring-1 focus:ring-blue-500"
              rows={2}
              value={asgForm.attachmentsInput}
              onChange={(e) => setAsgForm({ ...asgForm, attachmentsInput: e.target.value })}
              placeholder="Starter Code Repo | https://github.com/techx-templates/starter&#10;Architecture Cheatsheet | https://drive.google.com/..."
            />
            <span className="text-[10px] text-slate-400">Format: Name | URL (one per line)</span>
          </div>

          <div className="flex justify-end gap-3 pt-3 border-t border-slate-100">
            <Button variant="outline" type="button" onClick={() => setIsAsgModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" type="submit">
              {editingAsgId ? 'Update Assignment' : 'Create & Publish Assignment'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* SUBMISSION REVIEW & EVALUATION MODAL */}
      <Modal
        isOpen={isSubmissionsModalOpen}
        onClose={() => setIsSubmissionsModalOpen(false)}
        title={`Submissions: ${currentAsgForReview?.title || ''}`}
      >
        <div className="space-y-4 max-h-[78vh] overflow-y-auto pr-1">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3 bg-slate-50 border border-slate-200 rounded-lg text-xs">
            <div>
              <span className="font-semibold text-slate-800">Max Marks: {currentAsgForReview?.maxMarks} pts</span>
              <span className="text-slate-400 mx-2">•</span>
              <span className="text-slate-600">
                Deadline: {currentAsgForReview?.dueDate ? new Date(currentAsgForReview.dueDate).toLocaleDateString() : 'N/A'}
              </span>
            </div>
            <div className="text-slate-500 text-[11px]">
              Total Submissions: <strong className="text-slate-800">{submissionsList.length}</strong>
            </div>
          </div>

          {loadingSubmissions ? (
            <div className="p-8 flex justify-center">
              <LoadingSpinner size="md" />
            </div>
          ) : submissionsList.length > 0 ? (
            <div className="space-y-3">
              {submissionsList.map((sub) => (
                <div key={sub.id} className="p-4 rounded-xl border border-slate-200 space-y-3 bg-white shadow-xs">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <div className="font-semibold text-slate-900 text-xs flex items-center gap-2">
                        <span>{sub.user?.fullName || 'Student'}</span>
                        <span className="text-[11px] text-slate-500 font-mono font-normal">({sub.user?.email})</span>
                        <Badge variant="neutral">Attempt #{sub.attemptNumber || 1}</Badge>
                      </div>
                      {sub.user?.college && (
                        <div className="text-[10px] text-slate-400 mt-0.5">{sub.user.college}</div>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      <span className={`text-[11px] font-medium px-2 py-0.5 rounded ${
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
                      {sub.score !== null && sub.score !== undefined && (
                        <span className="font-bold text-xs text-slate-800 bg-slate-100 px-2 py-0.5 rounded">
                          {sub.score} / {currentAsgForReview?.maxMarks || 100}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Submission Content Review */}
                  <div className="p-3 bg-slate-50 rounded-lg space-y-2 text-xs border border-slate-200/80">
                    {sub.githubUrl && (
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-slate-600 text-[11px] w-24">GitHub Link:</span>
                        <a
                          href={sub.githubUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="text-blue-600 hover:underline flex items-center gap-1 font-mono text-[11px]"
                        >
                          <span>{sub.githubUrl}</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      </div>
                    )}
                    {sub.liveUrl && (
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-slate-600 text-[11px] w-24">Live URL:</span>
                        <a
                          href={sub.liveUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="text-blue-600 hover:underline flex items-center gap-1 font-mono text-[11px]"
                        >
                          <span>{sub.liveUrl}</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      </div>
                    )}
                    {sub.fileName && (
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-slate-600 text-[11px] w-24">Uploaded File:</span>
                        <a
                          href={sub.fileUrl || '#'}
                          target="_blank"
                          rel="noreferrer"
                          className="text-emerald-700 bg-emerald-50 px-2 py-1 rounded border border-emerald-200 hover:bg-emerald-100 flex items-center gap-1.5 font-medium text-[11px]"
                        >
                          <FileText className="w-3.5 h-3.5 text-emerald-600" />
                          <span>{sub.fileName} ({sub.fileSize || 'Validated File'})</span>
                          <Download className="w-3 h-3" />
                        </a>
                      </div>
                    )}
                    {sub.textEntry && (
                      <div className="pt-1 border-t border-slate-200">
                        <span className="font-semibold text-slate-600 text-[11px] block mb-1">Written Answer / Solution:</span>
                        <div className="p-2 bg-white rounded border border-slate-200 text-slate-700 text-xs whitespace-pre-wrap">
                          {sub.textEntry}
                        </div>
                      </div>
                    )}
                    {sub.notes && (
                      <div className="text-[11px] text-slate-500 italic">
                        Student Note: "{sub.notes}"
                      </div>
                    )}
                  </div>

                  {/* Existing Feedback Display */}
                  {sub.feedback && gradingSubmissionId !== sub.id && (
                    <div className="p-2.5 bg-blue-50/50 rounded-lg border border-blue-200 text-xs space-y-1">
                      <div className="font-semibold text-blue-900 text-[11px]">Evaluator Feedback:</div>
                      <p className="text-slate-700">{sub.feedback}</p>
                    </div>
                  )}

                  {/* Grading Panel */}
                  {gradingSubmissionId === sub.id ? (
                    <div className="p-3 bg-slate-50 border border-blue-300 rounded-lg space-y-3">
                      <div className="font-semibold text-xs text-slate-900 flex items-center gap-1.5">
                        <FileCheck2 className="w-4 h-4 text-blue-600" />
                        <span>Evaluate & Score Submission</span>
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <Input
                          label={`Marks (out of ${currentAsgForReview?.maxMarks || 100})`}
                          type="number"
                          value={gradeForm.score}
                          onChange={(e) => setGradeForm({ ...gradeForm, score: Number(e.target.value) })}
                          required
                        />
                        <Select
                          label="Decision Status"
                          value={gradeForm.status}
                          onChange={(e) => setGradeForm({ ...gradeForm, status: e.target.value as SubmissionStatus })}
                          options={[
                            { value: 'ACCEPTED', label: 'Accept & Approve' },
                            { value: 'NEEDS_REVISION', label: 'Request Revision / Resubmission' },
                            { value: 'REJECTED', label: 'Reject Submission' },
                            { value: 'UNDER_REVIEW', label: 'Mark Under Review' },
                          ]}
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">Evaluator Feedback</label>
                        <textarea
                          className="w-full text-xs rounded-lg border border-slate-300 p-2.5 focus:ring-1 focus:ring-blue-500"
                          rows={2}
                          value={gradeForm.feedback}
                          onChange={(e) => setGradeForm({ ...gradeForm, feedback: e.target.value })}
                          placeholder="Provide constructive feedback, notes on edge cases, or code improvements..."
                          required
                        />
                      </div>
                      <div className="flex justify-end gap-2">
                        <Button size="sm" variant="outline" onClick={() => setGradingSubmissionId(null)}>
                          Cancel
                        </Button>
                        <Button size="sm" variant="primary" onClick={() => handleSaveGrade(sub.id)}>
                          Submit Evaluation
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex justify-end pt-1">
                      <Button size="sm" variant="outline" onClick={() => handleStartGrade(sub)} className="text-xs">
                        {sub.score !== null && sub.score !== undefined ? 'Update Score & Feedback' : 'Grade Submission'}
                      </Button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-8 text-xs text-slate-400 italic border border-dashed border-slate-200 rounded-lg">
              No student submissions uploaded for this assignment yet.
            </div>
          )}

          <div className="flex justify-end pt-2">
            <Button variant="outline" size="sm" onClick={() => setIsSubmissionsModalOpen(false)}>
              Close
            </Button>
          </div>
        </div>
      </Modal>

      {/* CREATE / REGISTER STUDY MATERIAL MODAL (Google Drive) */}
      <Modal isOpen={isResModalOpen} onClose={() => setIsResModalOpen(false)} title="Register Google Drive Study Material">
        <form onSubmit={handleCreateRes} className="space-y-4">
          <Input
            label="Material Title"
            value={resForm.title}
            onChange={(e) => setResForm({ ...resForm, title: e.target.value })}
            placeholder="e.g. Distributed Architecture Cheatsheet & Lab Guide"
            required
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Select
              label="Format / Category"
              value={resForm.category}
              onChange={(e) => setResForm({ ...resForm, category: e.target.value })}
              options={[
                { value: 'PDF', label: 'PDF Document' },
                { value: 'PPT', label: 'Presentation (PPT / PPTX)' },
                { value: 'DOC', label: 'Word Document (DOC / DOCX)' },
                { value: 'ZIP', label: 'ZIP Archive / Starter Code' },
                { value: 'INSTALLATION_GUIDE', label: 'Installation Instructions' },
                { value: 'LAB_GUIDE', label: 'Lab Guide / Exercises' },
                { value: 'REFERENCE_LINK', label: 'Reference / Documentation Link' },
              ]}
            />

            <Select
              label="Associate with Curriculum Module"
              value={(resForm as any).moduleId || 'ALL'}
              onChange={(e) => setResForm({ ...resForm, moduleId: e.target.value === 'ALL' ? null : e.target.value } as any)}
              options={[
                { value: 'ALL', label: 'General / All Modules' },
                ...modules.map((m: any) => ({ value: m.id, label: m.title })),
              ]}
            />
          </div>

          <Input
            label="Google Drive File / Folder / Preview Link"
            value={resForm.fileUrl}
            onChange={(e) => setResForm({ ...resForm, fileUrl: e.target.value })}
            placeholder="https://drive.google.com/file/d/.../view or folder link"
            required
          />

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Material Summary / Instructions (Optional)
            </label>
            <textarea
              className="w-full text-xs rounded-lg border border-slate-300 p-2.5 focus:ring-1 focus:ring-blue-500 focus:outline-hidden"
              rows={2}
              value={(resForm as any).description || ''}
              onChange={(e) => setResForm({ ...resForm, description: e.target.value } as any)}
              placeholder="What students will learn from this document..."
            />
          </div>

          <div className="flex justify-end gap-3 pt-3">
            <Button variant="outline" type="button" onClick={() => setIsResModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" type="submit">
              Register Study Material
            </Button>
          </div>
        </form>
      </Modal>

      {/* CREATE MODULE MODAL */}
      <Modal isOpen={isModModalOpen} onClose={() => setIsModModalOpen(false)} title="Add Curriculum Module / Week">
        <form onSubmit={handleCreateMod} className="space-y-4">
          <Input
            label="Module Title"
            value={modForm.title}
            onChange={(e) => setModForm({ ...modForm, title: e.target.value })}
            placeholder="e.g. Week 3: Distributed Microservices & Docker"
            required
          />
          <Input
            label="Module Order (Week number)"
            type="number"
            value={modForm.order}
            onChange={(e) => setModForm({ ...modForm, order: Number(e.target.value) })}
            required
          />
          <div className="flex justify-end gap-3 pt-3">
            <Button variant="outline" type="button" onClick={() => setIsModModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" type="submit">
              Add Module
            </Button>
          </div>
        </form>
      </Modal>

      {/* CREATE / EDIT RECORDED LECTURE MODAL (YouTube Unlisted) */}
      <Modal
        isOpen={isLessonModalOpen}
        onClose={() => setIsLessonModalOpen(false)}
        title={editingLessonId ? 'Edit Recorded Lecture' : 'Add Recorded Lecture (YouTube Unlisted)'}
      >
        <form onSubmit={handleSaveLesson} className="space-y-4">
          <div className="p-3 bg-blue-50 border border-blue-200 rounded-lg text-xs text-blue-800">
            <strong>YouTube Unlisted Integration:</strong> Paste your unlisted video URL or 11-character video ID. Quicky automatically formats it into an embedded student player.
          </div>

          <Input
            label="Lecture Title"
            value={lessonForm.title}
            onChange={(e) => setLessonForm({ ...lessonForm, title: e.target.value })}
            placeholder="e.g. System Design Patterns & Scalable Monorepo Architecture"
            required
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label="YouTube Video URL or ID"
              value={lessonForm.youtubeUrl}
              onChange={(e) => setLessonForm({ ...lessonForm, youtubeUrl: e.target.value })}
              placeholder="e.g. dQw4w9WgXcQ or https://youtu.be/..."
              required
            />
            <Input
              label="Duration (Minutes)"
              type="number"
              value={lessonForm.duration}
              onChange={(e) => setLessonForm({ ...lessonForm, duration: Number(e.target.value) })}
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label="Lecture Order"
              type="number"
              value={lessonForm.order}
              onChange={(e) => setLessonForm({ ...lessonForm, order: Number(e.target.value) })}
              required
            />
            <Select
              label="Publication State"
              value={lessonForm.isPublished ? 'published' : 'draft'}
              onChange={(e) => setLessonForm({ ...lessonForm, isPublished: e.target.value === 'published' })}
              options={[
                { value: 'published', label: 'Published (Students can watch)' },
                { value: 'draft', label: 'Draft (Hidden from students)' },
              ]}
            />
          </div>

          <Input
            label="Custom Thumbnail URL (Optional)"
            value={lessonForm.thumbnail}
            onChange={(e) => setLessonForm({ ...lessonForm, thumbnail: e.target.value })}
            placeholder="Auto-generated from YouTube if left empty"
          />

          <Input
            label="Google Drive Lecture Notes / Slide Embed URL"
            value={lessonForm.documentUrl}
            onChange={(e) => setLessonForm({ ...lessonForm, documentUrl: e.target.value })}
            placeholder="https://drive.google.com/file/d/.../view"
          />

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Lecture Description & Overview
            </label>
            <textarea
              className="w-full text-xs rounded-lg border border-slate-300 p-2.5 focus:ring-1 focus:ring-blue-500 focus:outline-hidden"
              rows={2}
              value={lessonForm.description}
              onChange={(e) => setLessonForm({ ...lessonForm, description: e.target.value })}
              placeholder="Summary of concepts covered in this video..."
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Lecture Notes / Key Takeaways (Markdown supported)
            </label>
            <textarea
              className="w-full text-xs font-mono rounded-lg border border-slate-300 p-2.5 focus:ring-1 focus:ring-blue-500 focus:outline-hidden"
              rows={3}
              value={lessonForm.notes}
              onChange={(e) => setLessonForm({ ...lessonForm, notes: e.target.value })}
              placeholder="### Key Architectural Takeaways&#10;- Monorepo packages structure&#10;- Zod validation at gateway..."
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Related Resources (Format: Resource Name | URL, one per line)
            </label>
            <textarea
              className="w-full text-xs font-mono rounded-lg border border-slate-300 p-2.5 focus:ring-1 focus:ring-blue-500 focus:outline-hidden"
              rows={2}
              value={lessonForm.resourcesInput}
              onChange={(e) => setLessonForm({ ...lessonForm, resourcesInput: e.target.value })}
              placeholder="PostgreSQL Best Practices PDF | https://drive.google.com/file/..."
            />
          </div>

          <div className="flex justify-end gap-3 pt-3 border-t border-slate-100">
            <Button variant="outline" type="button" onClick={() => setIsLessonModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" type="submit">
              {editingLessonId ? 'Save Lecture Changes' : 'Embed Recorded Lecture'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* CREATE / EDIT PROJECT MODAL */}
      <Modal
        isOpen={isProjModalOpen}
        onClose={() => setIsProjModalOpen(false)}
        title={editingProjId ? 'Edit Capstone Project' : 'Create Industry Capstone Project'}
      >
        <form onSubmit={handleSaveProj} className="space-y-4">
          <Input
            label="Project Title"
            value={projForm.title}
            onChange={(e) => setProjForm({ ...projForm, title: e.target.value })}
            placeholder="e.g. Distributed Order Processing & Payment Orchestrator"
            required
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label="Final Submission Deadline"
              type="date"
              value={projForm.deadline}
              onChange={(e) => setProjForm({ ...projForm, deadline: e.target.value })}
            />
            <Input
              label="Max Marks"
              type="number"
              value={projForm.maxMarks}
              onChange={(e) => setProjForm({ ...projForm, maxMarks: Number(e.target.value) })}
              required
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Project Summary & Scope
            </label>
            <textarea
              className="w-full text-xs rounded-lg border border-slate-300 p-2.5 focus:ring-1 focus:ring-blue-500"
              rows={2}
              value={projForm.description}
              onChange={(e) => setProjForm({ ...projForm, description: e.target.value })}
              placeholder="Outline business scenario, system requirements, and expected production capabilities..."
              required
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Technical Requirements & Checklist
            </label>
            <textarea
              className="w-full text-xs rounded-lg border border-slate-300 p-2.5 focus:ring-1 focus:ring-blue-500"
              rows={2}
              value={projForm.requirements}
              onChange={(e) => setProjForm({ ...projForm, requirements: e.target.value })}
              placeholder="e.g. 1. Microservices pattern 2. Database migrations with Prisma 3. Unit & integration test coverage"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Instructions & Deliverables Rubric
            </label>
            <textarea
              className="w-full text-xs rounded-lg border border-slate-300 p-2.5 focus:ring-1 focus:ring-blue-500"
              rows={2}
              value={projForm.instructions}
              onChange={(e) => setProjForm({ ...projForm, instructions: e.target.value })}
              placeholder="Instructions on README structure, Docker deployment, and architectural report format..."
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Milestones (Format: Title | Description, one per line)
              </label>
              <textarea
                className="w-full text-xs font-mono rounded-lg border border-slate-300 p-2.5 focus:ring-1 focus:ring-blue-500"
                rows={2}
                value={projForm.milestonesInput}
                onChange={(e) => setProjForm({ ...projForm, milestonesInput: e.target.value })}
                placeholder="Milestone 1: Database Schema & API Setup&#10;Milestone 2: Frontend & Deployment"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Supporting Resources (Format: Name | URL, one per line)
              </label>
              <textarea
                className="w-full text-xs font-mono rounded-lg border border-slate-300 p-2.5 focus:ring-1 focus:ring-blue-500"
                rows={2}
                value={projForm.resourcesInput}
                onChange={(e) => setProjForm({ ...projForm, resourcesInput: e.target.value })}
                placeholder="Starter Repo | https://github.com/techx-templates/capstone&#10;Architecture Specs | https://drive.google.com/..."
              />
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-3 border-t border-slate-100">
            <Button variant="outline" type="button" onClick={() => setIsProjModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" type="submit">
              {editingProjId ? 'Save Changes' : 'Create & Publish Project'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* PROJECT SUBMISSIONS REVIEW MODAL */}
      <Modal
        isOpen={isProjSubmissionsModalOpen}
        onClose={() => setIsProjSubmissionsModalOpen(false)}
        title={`Project Submissions: ${currentProjForReview?.title || ''}`}
      >
        <div className="space-y-4 max-h-[78vh] overflow-y-auto pr-1">
          <div className="flex items-center justify-between p-3 bg-slate-50 border border-slate-200 rounded-lg text-xs">
            <span className="font-semibold text-slate-800">Max Marks: {currentProjForReview?.maxMarks} pts</span>
            <span className="text-slate-500">
              Total Submissions: <strong className="text-slate-800">{projSubmissionsList.length}</strong>
            </span>
          </div>

          {loadingProjSubmissions ? (
            <div className="p-8 flex justify-center">
              <LoadingSpinner size="md" />
            </div>
          ) : projSubmissionsList.length > 0 ? (
            <div className="space-y-3">
              {projSubmissionsList.map((sub) => (
                <div key={sub.id} className="p-4 rounded-xl border border-slate-200 bg-white space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="font-semibold text-xs text-slate-900">{sub.user?.fullName || 'Student'}</div>
                      <div className="text-[10px] text-slate-400 font-mono">{sub.user?.email}</div>
                    </div>
                    <Badge variant={sub.status === 'ACCEPTED' ? 'success' : sub.status === 'REJECTED' ? 'danger' : 'primary'}>
                      {sub.status}
                    </Badge>
                  </div>

                  <div className="p-2.5 bg-slate-50 rounded-lg text-xs space-y-1.5 border border-slate-200">
                    {sub.githubUrl && (
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-slate-600 text-[11px] w-20">GitHub:</span>
                        <a href={sub.githubUrl} target="_blank" rel="noreferrer" className="text-blue-600 hover:underline flex items-center gap-1 font-mono text-[11px]">
                          <span>{sub.githubUrl}</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      </div>
                    )}
                    {sub.demoUrl && (
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-slate-600 text-[11px] w-20">Live Demo:</span>
                        <a href={sub.demoUrl} target="_blank" rel="noreferrer" className="text-blue-600 hover:underline flex items-center gap-1 font-mono text-[11px]">
                          <span>{sub.demoUrl}</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      </div>
                    )}
                    {sub.reportFileName && (
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-slate-600 text-[11px] w-20">Report:</span>
                        <a href={sub.reportFileUrl || '#'} target="_blank" rel="noreferrer" className="text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200 text-[11px] flex items-center gap-1">
                          <FileText className="w-3 h-3" />
                          <span>{sub.reportFileName}</span>
                          <Download className="w-3 h-3 ml-1" />
                        </a>
                      </div>
                    )}
                    {sub.notes && (
                      <div className="text-[11px] text-slate-500 italic pt-1 border-t border-slate-200">
                        Notes: "{sub.notes}"
                      </div>
                    )}
                  </div>

                  {sub.feedback && gradingProjSubId !== sub.id && (
                    <div className="p-2 bg-blue-50/50 rounded border border-blue-200 text-xs">
                      <div className="font-semibold text-blue-900 text-[11px]">Score: {sub.score} / {currentProjForReview?.maxMarks}</div>
                      <p className="text-slate-700 mt-0.5">{sub.feedback}</p>
                    </div>
                  )}

                  {gradingProjSubId === sub.id ? (
                    <div className="p-3 bg-slate-50 border border-blue-300 rounded-lg space-y-3">
                      <div className="grid grid-cols-2 gap-3">
                        <Input
                          label={`Score (out of ${currentProjForReview?.maxMarks || 100})`}
                          type="number"
                          value={projGradeForm.score}
                          onChange={(e) => setProjGradeForm({ ...projGradeForm, score: Number(e.target.value) })}
                          required
                        />
                        <Select
                          label="Decision"
                          value={projGradeForm.status}
                          onChange={(e) => setProjGradeForm({ ...projGradeForm, status: e.target.value as SubmissionStatus })}
                          options={[
                            { value: 'ACCEPTED', label: 'Accept Project' },
                            { value: 'NEEDS_REVISION', label: 'Request Revision' },
                            { value: 'REJECTED', label: 'Reject' },
                            { value: 'UNDER_REVIEW', label: 'Under Review' },
                          ]}
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">Feedback</label>
                        <textarea
                          className="w-full text-xs rounded-lg border border-slate-300 p-2.5 focus:ring-1 focus:ring-blue-500"
                          rows={2}
                          value={projGradeForm.feedback}
                          onChange={(e) => setProjGradeForm({ ...projGradeForm, feedback: e.target.value })}
                          placeholder="Comprehensive review feedback on project quality..."
                          required
                        />
                      </div>
                      <div className="flex justify-end gap-2">
                        <Button size="sm" variant="outline" onClick={() => setGradingProjSubId(null)}>
                          Cancel
                        </Button>
                        <Button size="sm" variant="primary" onClick={() => handleSaveProjGrade(sub.id)}>
                          Save Grade
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex justify-end">
                      <Button size="sm" variant="outline" onClick={() => handleStartGradeProj(sub)} className="text-xs">
                        {sub.score !== null && sub.score !== undefined ? 'Update Evaluation' : 'Evaluate Project'}
                      </Button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-6 text-xs text-slate-400 italic border border-dashed border-slate-200 rounded-lg">
              No capstone project submissions uploaded yet.
            </div>
          )}

          <div className="flex justify-end pt-2">
            <Button variant="outline" size="sm" onClick={() => setIsProjSubmissionsModalOpen(false)}>
              Close
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
