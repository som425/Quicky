import prisma from '../config/database';

export interface ProgressBreakdown {
  courseId: string;
  courseTitle: string;
  userId: string;
  
  // 1. Lecture metrics (Videos/lectures watched)
  lectures: {
    total: number;
    completed: number;
    percent: number;
  };

  // 2. Assignment metrics (Completed, submitted, marks average)
  assignments: {
    total: number;
    submitted: number;
    evaluated: number;
    accepted: number;
    maxPossibleMarks: number;
    earnedMarks: number;
    averageMarksPercent: number;
    percentCompleted: number;
  };

  // 3. Live Attendance metrics (Verified sessions >= 15 min)
  attendance: {
    totalSessions: number;
    attendedSessions: number;
    attendancePercent: number;
  };

  // 4. Project metrics
  projects: {
    total: number;
    submitted: number;
    accepted: number;
    projectScore: number | null;
    isPassed: boolean;
  };

  // 5. Configured Completion Requirements & Weights
  criteria: {
    minLecturePercent: number;
    minAssignmentPass: number;
    minAttendancePercent: number;
    requireProjectPass: boolean;
    weightLecture: number;
    weightAssignment: number;
    weightAttendance: number;
    weightProject: number;
  };

  // 6. Overall Internship Progress (Derived from real multi-factor weighted activity)
  overallPercentage: number;
  isEligibleForCertificate: boolean;
  completionStatus: 'NOT_STARTED' | 'IN_PROGRESS' | 'COMPLETED' | 'NEEDS_ATTENTION';
  learningIntegrityNote: string;
}

export async function calculateStudentCourseProgress(
  courseId: string,
  userId: string
): Promise<ProgressBreakdown> {
  // 1. Fetch course details, modules, lessons
  let course: any = null;
  try {
    course = await prisma.course.findUnique({
      where: { id: courseId },
      include: {
        modules: {
          include: {
            lessons: {
              select: { id: true, title: true },
            },
          },
        },
        assignments: {
          select: { id: true, title: true, maxMarks: true },
        },
        liveClasses: {
          select: { id: true, title: true },
        },
        projects: {
          select: { id: true, title: true, maxMarks: true },
        },
        completionCriteria: true,
      },
    });
  } catch (err) {
    console.warn('Prisma lookup failed in calculateStudentCourseProgress, using fallback:', err);
  }

  const allLessons = course?.modules?.flatMap((m: any) => m.lessons) || [];
  const totalLectures = allLessons.length;

  // Fetch completed lessons from Progress
  let completedLessonIds: string[] = [];
  try {
    const progRecords = await prisma.progress.findMany({
      where: {
        userId,
        lessonId: { in: allLessons.map((l: any) => l.id) },
        completed: true,
      },
      select: { lessonId: true },
    });
    completedLessonIds = progRecords.map((r) => r.lessonId);
  } catch {}

  const completedLectures = completedLessonIds.length;
  const lecturePercent = totalLectures > 0 ? Math.round((completedLectures / totalLectures) * 100) : 0;

  // 2. Fetch Assignments & Submissions
  const allAssignments = course?.assignments || [];
  const totalAssignments = allAssignments.length;
  let assignmentSubmissions: any[] = [];
  try {
    assignmentSubmissions = await prisma.submission.findMany({
      where: {
        userId,
        assignmentId: { in: allAssignments.map((a: any) => a.id) },
      },
    });
  } catch {}

  const submittedAssignments = assignmentSubmissions.length;
  const acceptedAssignments = assignmentSubmissions.filter((s) => s.status === 'ACCEPTED').length;
  const evaluatedAssignments = assignmentSubmissions.filter((s) => s.score !== null && s.score !== undefined);

  let earnedMarks = 0;
  let maxPossibleMarks = 0;
  for (const asg of allAssignments) {
    const sub = assignmentSubmissions.find((s) => s.assignmentId === asg.id);
    if (sub && sub.score !== null && sub.score !== undefined) {
      earnedMarks += sub.score;
      maxPossibleMarks += asg.maxMarks;
    }
  }

  const averageMarksPercent = maxPossibleMarks > 0 ? Math.round((earnedMarks / maxPossibleMarks) * 100) : 0;
  const assignmentPercentCompleted = totalAssignments > 0 ? Math.round((submittedAssignments / totalAssignments) * 100) : 0;

  // 3. Fetch Live Class Attendance (Verified only)
  const allLiveClasses = course?.liveClasses || [];
  const totalLiveClasses = allLiveClasses.length;
  let verifiedAttendanceCount = 0;
  try {
    const attendanceRecords = await prisma.liveAttendance.findMany({
      where: {
        userId,
        liveClassId: { in: allLiveClasses.map((l: any) => l.id) },
        verified: true, // Only count duration >= 15 min verified attendances
      },
    });
    verifiedAttendanceCount = attendanceRecords.length;
  } catch {}

  const attendancePercent = totalLiveClasses > 0 ? Math.round((verifiedAttendanceCount / totalLiveClasses) * 100) : 0;

  // 4. Fetch Projects & Project Submissions
  const allProjects = course?.projects || [];
  const totalProjects = allProjects.length;
  let projectSubmissions: any[] = [];
  try {
    projectSubmissions = await prisma.projectSubmission.findMany({
      where: {
        userId,
        projectId: { in: allProjects.map((p: any) => p.id) },
      },
    });
  } catch {}

  const submittedProjects = projectSubmissions.length;
  const acceptedProjects = projectSubmissions.filter((s) => s.status === 'ACCEPTED').length;
  const latestProjectSub = projectSubmissions[0];
  const projectScore = latestProjectSub?.score ?? null;
  const isProjectPassed = totalProjects > 0 && acceptedProjects > 0;
  const meetsProjectRequirement = totalProjects === 0 || acceptedProjects > 0;

  // 5. Configured Criteria & Weights
  const criteria = course?.completionCriteria || {
    minLecturePercent: 80,
    minAssignmentPass: 70,
    minAttendancePercent: 60,
    requireProjectPass: true,
    weightLecture: 20,
    weightAssignment: 35,
    weightAttendance: 15,
    weightProject: 30,
  };

  // 6. Weighted Activity Calculation
  // Overall progress is derived from real multi-factor metrics:
  // - Lecture completion (capped by weight)
  // - Assignment performance / completion (weight)
  // - Live session attendance (weight)
  // - Project submission / evaluation (weight)
  let overallScore = 0;
  let totalWeights = criteria.weightLecture + criteria.weightAssignment + criteria.weightAttendance + criteria.weightProject;
  if (totalWeights === 0) totalWeights = 100;

  const lecturePart = (lecturePercent * criteria.weightLecture) / 100;
  const assignmentPart = (((averageMarksPercent || assignmentPercentCompleted) * criteria.weightAssignment) / 100);
  const attendancePart = (attendancePercent * criteria.weightAttendance) / 100;
  const projectPart = isProjectPassed
    ? criteria.weightProject
    : submittedProjects > 0
    ? criteria.weightProject * 0.5
    : 0;

  overallScore = Math.min(100, Math.round(((lecturePart + assignmentPart + attendancePart + projectPart) / totalWeights) * 100));

  // Determine Eligibility (requires at least one completed activity so empty/new enrollments are never eligible at 0%)
  const hasAnyActivity =
    completedLectures > 0 ||
    acceptedAssignments > 0 ||
    verifiedAttendanceCount > 0 ||
    acceptedProjects > 0;
  const meetsLecture = totalLectures === 0 || lecturePercent >= criteria.minLecturePercent;
  const meetsAssignment = totalAssignments === 0 || averageMarksPercent >= criteria.minAssignmentPass;
  const meetsAttendance = totalLiveClasses === 0 || attendancePercent >= criteria.minAttendancePercent;
  const meetsProject = !criteria.requireProjectPass || meetsProjectRequirement;

  const isEligibleForCertificate = hasAnyActivity && meetsLecture && meetsAssignment && meetsAttendance && meetsProject;

  let completionStatus: 'NOT_STARTED' | 'IN_PROGRESS' | 'COMPLETED' | 'NEEDS_ATTENTION' = 'IN_PROGRESS';
  if (overallScore === 0) {
    completionStatus = 'NOT_STARTED';
  } else if (isEligibleForCertificate && overallScore >= 80) {
    completionStatus = 'COMPLETED';
  } else if (!meetsProject && totalProjects > 0) {
    completionStatus = 'NEEDS_ATTENTION';
  }

  return {
    courseId,
    courseTitle: course?.title || 'Internship Program',
    userId,
    lectures: {
      total: totalLectures,
      completed: completedLectures,
      percent: lecturePercent,
    },
    assignments: {
      total: totalAssignments,
      submitted: submittedAssignments,
      evaluated: evaluatedAssignments.length,
      accepted: acceptedAssignments,
      maxPossibleMarks,
      earnedMarks,
      averageMarksPercent,
      percentCompleted: assignmentPercentCompleted,
    },
    attendance: {
      totalSessions: totalLiveClasses,
      attendedSessions: verifiedAttendanceCount,
      attendancePercent,
    },
    projects: {
      total: totalProjects,
      submitted: submittedProjects,
      accepted: acceptedProjects,
      projectScore,
      isPassed: isProjectPassed,
    },
    criteria: {
      minLecturePercent: criteria.minLecturePercent,
      minAssignmentPass: criteria.minAssignmentPass,
      minAttendancePercent: criteria.minAttendancePercent,
      requireProjectPass: criteria.requireProjectPass,
      weightLecture: criteria.weightLecture,
      weightAssignment: criteria.weightAssignment,
      weightAttendance: criteria.weightAttendance,
      weightProject: criteria.weightProject,
    },
    overallPercentage: overallScore,
    isEligibleForCertificate,
    completionStatus,
    learningIntegrityNote:
      'Progress is computed across verified video engagement, graded homework submissions, live class attendance, and capstone project completion. Watching a video alone does not satisfy mastery requirements.',
  };
}
