import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Code,
  Award,
  Bot,
  Clock,
  Star,
  Sparkles,
} from 'lucide-react';
import {
  Button,
  Card,
  CardHeader,
  CardTitle,
  CardContent,
  CardFooter,
  Badge,
  LoadingSpinner,
} from '../components/ui';
import { FAQAccordion } from '../components/FAQAccordion';
import { courseService, Course } from '../services/public.service';
import { useTheme } from '../contexts/ThemeContext';

const HERO_WORDS = [
  'QUICKY',
  'INTERNSHIP',
  'STUDENT',
  'AI',
  'WEB3',
  'CODING',
  'PYTHON',
  'REACT',
  'DEVELOPER',
  'JAVASCRIPT',
  'CAREER',
  'SKILLS',
  'BLOCKCHAIN',
  'MACHINE LEARNING',
  'CYBERSECURITY',
  'DATABASE',
  'ROBOTICS',
  'PROJECT',
  'MENTORSHIP',
  'STARTUP',
  'PRODUCTIVITY',
  'BUILD',
  'IDEAS',
];

interface FallingWord {
  text: string;
  xRatio: number;
  y: number;
  speed: number;
  fontSize: number;
  angle: number;
  alpha: number;
  drift: number;
}

export default function Home() {
  const [featuredCourses, setFeaturedCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);
  const { theme } = useTheme();
  const themeRef = useRef(theme);
  themeRef.current = theme;
  const fullPageCanvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    courseService
      .getCourses({ featured: true })
      .then((data) => setFeaturedCourses(data.slice(0, 3)))
      .catch(() => setFeaturedCourses([]))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    const canvas = fullPageCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      if (!canvas) return;
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();

    const isMobile = width < 640;
    const wordCount = isMobile ? 18 : width < 1024 ? 26 : 34;
    const minSize = isMobile ? 15 : 20;
    const maxSize = isMobile ? 28 : 42;

    const makeWord = (randomY: boolean): FallingWord => ({
      text: HERO_WORDS[Math.floor(Math.random() * HERO_WORDS.length)],
      xRatio: 0.04 + Math.random() * 0.92,
      y: randomY ? Math.random() * height : -50 - Math.random() * 140,
      speed: 24 + Math.random() * 34,
      fontSize: minSize + Math.random() * (maxSize - minSize),
      angle: (Math.random() - 0.5) * 0.32,
      alpha: 0.09 + Math.random() * 0.1,
      drift: (Math.random() - 0.5) * 8,
    });

    const words: FallingWord[] = Array.from({ length: wordCount }, () => makeWord(true));

    const drawFrame = (dtSec: number) => {
      ctx.clearRect(0, 0, width, height);

      for (let i = 0; i < words.length; i++) {
        const w = words[i];
        if (!prefersReducedMotion) {
          w.y += w.speed * dtSec;
          w.xRatio += (w.drift * dtSec) / Math.max(width, 1);
          if (w.y > height + 60) {
            words[i] = makeWord(false);
          }
        }

        const x = w.xRatio * width;
        const isDark = themeRef.current === 'dark';
        ctx.save();
        ctx.translate(x, w.y);
        ctx.rotate(w.angle);
        ctx.font = `700 ${Math.round(w.fontSize)}px "Kalam", "Caveat", cursive`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        if (isDark) {
          ctx.shadowColor = `rgba(96, 165, 250, ${Math.min(0.55, w.alpha * 2.8).toFixed(3)})`;
          ctx.shadowBlur = 14;
          ctx.fillStyle = `rgba(255, 255, 255, ${Math.min(0.24, w.alpha * 1.25).toFixed(3)})`;
        } else {
          ctx.shadowColor = `rgba(100, 116, 139, ${(w.alpha * 1.7).toFixed(3)})`;
          ctx.shadowBlur = 10;
          ctx.fillStyle = `rgba(23, 21, 30, ${w.alpha.toFixed(3)})`;
        }
        ctx.fillText(w.text, 0, 0);
        ctx.restore();
      }
    };

    let rafId = 0;
    let lastTime = performance.now();

    const tick = (now: number) => {
      const dtSec = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      if (!document.hidden) {
        drawFrame(dtSec);
      }
      if (!prefersReducedMotion) {
        rafId = requestAnimationFrame(tick);
      }
    };

    drawFrame(0);
    if (!prefersReducedMotion) {
      rafId = requestAnimationFrame(tick);
    }

    window.addEventListener('resize', resize);

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return (
    <>
      <canvas
        ref={fullPageCanvasRef}
        aria-hidden="true"
        className="fixed inset-0 w-screen h-screen pointer-events-none select-none z-0"
      />

      <div className="relative z-10 space-y-16 sm:space-y-24 py-4">
        {/* 1. HERO SECTION */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center pt-6">
          {/* Left Column: Badge, Heading, Description & CTAs */}
          <div className="lg:col-span-7 text-left space-y-6">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-50 border border-blue-200 text-blue-700 text-xs font-semibold font-smallcaps">
              <Sparkles className="w-3.5 h-3.5 text-blue-600" />
              <span>New Cohort Admissions Now Open</span>
            </div>

            <h1 className="text-slate-900 leading-[1.1]">
              <span className="block text-xl sm:text-2xl font-medium text-slate-600 tracking-normal">
                Accelerate Your
              </span>
              <span className="relative inline-block text-4xl sm:text-6xl font-extrabold tracking-tight text-blue-600 dark:text-blue-400 my-1.5 px-1">
                Tech Career
                <svg
                  aria-hidden="true"
                  viewBox="0 0 260 68"
                  fill="none"
                  preserveAspectRatio="none"
                  className="pointer-events-none absolute -inset-x-3 -inset-y-1.5 w-[calc(100%+1.5rem)] h-[calc(100%+0.75rem)] text-blue-500/55 dark:text-blue-400/55"
                >
                  <path
                    d="M14 48 C 4 24, 34 8, 132 10 C 228 12, 254 22, 248 42 C 242 60, 198 62, 126 60 C 52 58, 18 56, 22 36"
                    stroke="currentColor"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                  />
                </svg>
              </span>
              <span className="block text-xl sm:text-2xl font-medium text-slate-600 tracking-normal mt-1">
                with Hands-On
              </span>
              <span className="block text-3xl sm:text-5xl font-extrabold tracking-tight text-slate-900 mt-0.5">
                Engineering Internships
              </span>
            </h1>

            <p className="text-sm sm:text-base text-slate-600 leading-relaxed max-w-2xl">
              Quicky delivers production-oriented internship programs for students and graduates. Build full-stack web applications, deploy AI pipelines, receive lead engineer code reviews, and earn verified completion credentials.
            </p>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-start gap-3 pt-2">
              <Link to="/courses" className="w-full sm:w-auto">
                <Button variant="primary" size="lg" className="w-full sm:w-auto">
                  Explore All Internships <ArrowRight className="w-4 h-4 ml-1.5" />
                </Button>
              </Link>
              <Link to="/about" className="w-full sm:w-auto">
                <Button variant="outline" size="lg" className="w-full sm:w-auto bg-white/80">
                  How Quicky Works
                </Button>
              </Link>
            </div>
          </div>

          {/* Right Column: Balanced Statistics Panel */}
          <div className="lg:col-span-5">
            <div className="p-5 sm:p-6 rounded-2xl bg-white/95 border border-slate-200/80 shadow-[0_1px_2px_rgba(15,23,42,0.03)] grid grid-cols-2 gap-4 text-left">
              <div className="p-4 rounded-xl bg-slate-50/75 border border-slate-200/80">
                <p className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 tabular-nums">100%</p>
                <p className="text-xs font-medium text-slate-500 mt-1">Live &amp; Hands-On</p>
              </div>
              <div className="p-4 rounded-xl bg-slate-50/75 border border-slate-200/80">
                <p className="text-xl sm:text-2xl font-extrabold tracking-tight text-slate-900">Reviewed</p>
                <p className="text-xs font-medium text-slate-500 mt-1">Code &amp; Projects</p>
              </div>
              <div className="p-4 rounded-xl bg-slate-50/75 border border-slate-200/80">
                <p className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 tabular-nums">24/7</p>
                <p className="text-xs font-medium text-slate-500 mt-1">Gemini AI Assistant</p>
              </div>
              <div className="p-4 rounded-xl bg-slate-50/75 border border-slate-200/80">
                <p className="text-xl sm:text-2xl font-extrabold tracking-tight text-slate-900">Manual</p>
                <p className="text-xs font-medium text-slate-500 mt-1">Issued Certificates</p>
              </div>
            </div>
          </div>
        </section>

      {/* 2. FEATURED INTERNSHIPS (FROM DATABASE) */}
      <section className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <span className="text-xs font-semibold font-smallcaps text-blue-600">Curated Cohorts</span>
            <h2 className="text-2xl font-bold text-slate-900 mt-1">Featured Internship Tracks</h2>
            <p className="text-xs text-slate-500 mt-0.5">Explore our most popular engineering programs.</p>
          </div>
          <Link to="/courses">
            <Button variant="outline" size="sm">
              View Catalog <ArrowRight className="w-3.5 h-3.5 ml-1" />
            </Button>
          </Link>
        </div>

        {loading ? (
          <div className="py-12 flex justify-center">
            <LoadingSpinner size="md" label="Loading featured tracks..." />
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {featuredCourses.map((course) => (
              <Card key={course.id} hoverable className="flex flex-col h-full">
                {course.thumbnail && (
                  <div className="h-40 w-full overflow-hidden bg-slate-100 relative border-b border-slate-100">
                    <img src={course.thumbnail} alt={course.title} className="w-full h-full object-cover" />
                    <div className="absolute top-2.5 right-2.5">
                      <Badge variant="secondary" size="sm" className="bg-white/95 font-semibold">
                        {course.category}
                      </Badge>
                    </div>
                  </div>
                )}
                <CardHeader className="pb-2">
                  <CardTitle className="line-clamp-1">{course.title}</CardTitle>
                </CardHeader>
                <CardContent className="flex-1 space-y-3">
                  <p className="text-xs text-slate-500 line-clamp-2 leading-relaxed">
                    {course.description}
                  </p>
                  <div className="flex items-center gap-4 text-xs text-slate-500 pt-2 border-t border-slate-100">
                    <span className="flex items-center gap-1"><Clock className="w-3.5 h-3.5" /> {course.durationWeeks} Weeks</span>
                    <span className="flex items-center gap-1 font-semibold text-slate-800">
                      {course.isFree ? 'Free' : `₹${course.price.toLocaleString('en-IN')}`}
                    </span>
                  </div>
                </CardContent>
                <CardFooter className="pt-2">
                  <Link to={`/courses/${course.id}`} className="w-full">
                    <Button variant="primary" size="sm" className="w-full">
                      View Curriculum
                    </Button>
                  </Link>
                </CardFooter>
              </Card>
            ))}
          </div>
        )}
      </section>

      {/* 3. HOW IT WORKS */}
      <section className="space-y-8 bg-slate-50/75 backdrop-blur-[1px] border border-slate-200 rounded-2xl p-6 sm:p-10">
        <div className="text-center space-y-2 max-w-xl mx-auto">
          <span className="text-xs font-semibold font-smallcaps text-blue-600">Step-by-Step</span>
          <h2 className="text-2xl font-bold text-slate-900">How Quicky Works</h2>
          <p className="text-xs text-slate-500">
            A structured path from day one onboarding to verified capstone project delivery.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-6">
          <div className="space-y-2 text-center sm:text-left">
            <div className="w-8 h-8 rounded-lg bg-blue-600 text-white font-bold text-sm flex items-center justify-center mx-auto sm:mx-0">
              1
            </div>
            <h3 className="text-sm font-semibold text-slate-900">Choose Track</h3>
            <p className="text-xs text-slate-500 leading-relaxed">
              Select your focus in Full-Stack, AI Engineering, Cloud DevOps, or Design.
            </p>
          </div>

          <div className="space-y-2 text-center sm:text-left">
            <div className="w-8 h-8 rounded-lg bg-blue-600 text-white font-bold text-sm flex items-center justify-center mx-auto sm:mx-0">
              2
            </div>
            <h3 className="text-sm font-semibold text-slate-900">Live Mentorship</h3>
            <p className="text-xs text-slate-500 leading-relaxed">
              Attend weekly Zoom classes, study docs on Drive, and get 24/7 AI assistance.
            </p>
          </div>

          <div className="space-y-2 text-center sm:text-left">
            <div className="w-8 h-8 rounded-lg bg-blue-600 text-white font-bold text-sm flex items-center justify-center mx-auto sm:mx-0">
              3
            </div>
            <h3 className="text-sm font-semibold text-slate-900">Build Milestones</h3>
            <p className="text-xs text-slate-500 leading-relaxed">
              Complete sprint projects with Git workflows and rigorous code reviews.
            </p>
          </div>

          <div className="space-y-2 text-center sm:text-left">
            <div className="w-8 h-8 rounded-lg bg-blue-600 text-white font-bold text-sm flex items-center justify-center mx-auto sm:mx-0">
              4
            </div>
            <h3 className="text-sm font-semibold text-slate-900">Get Certified</h3>
            <p className="text-xs text-slate-500 leading-relaxed">
              Receive a verifiable completion credential and resume referral support.
            </p>
          </div>
        </div>
      </section>

      {/* 4. LEARNING BENEFITS */}
      <section className="space-y-8">
        <div className="text-center space-y-2 max-w-xl mx-auto">
          <span className="text-xs font-semibold font-smallcaps text-blue-600">The Advantage</span>
          <h2 className="text-2xl font-bold text-slate-900">Why Learn with Quicky?</h2>
          <p className="text-xs text-slate-500">
            Engineered specifically to transform conceptual college knowledge into production-ready software capability.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <Card>
            <CardContent className="p-6 space-y-3">
              <div className="w-9 h-9 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
                <Code className="w-5 h-5" />
              </div>
              <h3 className="text-sm font-bold text-slate-900">Real Engineering Tech Stack</h3>
              <p className="text-xs text-slate-500 leading-relaxed">
                Work directly with React 19, TypeScript, PostgreSQL, Prisma ORM, Express, and Docker. Zero toy snippets.
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-6 space-y-3">
              <div className="w-9 h-9 rounded-lg bg-purple-50 text-purple-600 flex items-center justify-center">
                <Bot className="w-5 h-5" />
              </div>
              <h3 className="text-sm font-bold text-slate-900">Gemini AI Tutor</h3>
              <p className="text-xs text-slate-500 leading-relaxed">
                Built-in AI mentor right in your classroom view helps you debug runtime issues, analyze schema, and clarify concepts.
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-6 space-y-3">
              <div className="w-9 h-9 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
                <Award className="w-5 h-5" />
              </div>
              <h3 className="text-sm font-bold text-slate-900">Verified Credentials</h3>
              <p className="text-xs text-slate-500 leading-relaxed">
                Receive verifiable digital certificates with unique codes shareable directly to LinkedIn and portfolio sites.
              </p>
            </CardContent>
          </Card>
        </div>
      </section>

      {/* 5. STUDENT PROJECT SHOWCASE */}
      <section className="space-y-6">
        <div className="text-center space-y-2 max-w-xl mx-auto">
          <span className="text-xs font-semibold font-smallcaps text-blue-600">Showcase</span>
          <h2 className="text-2xl font-bold text-slate-900">Student Capstone Highlights</h2>
          <p className="text-xs text-slate-500">
            Real enterprise SaaS applications developed by previous cohort interns.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
            <Badge variant="primary" size="sm">Full-Stack SaaS</Badge>
            <h3 className="text-sm font-bold text-slate-900">CloudDesk ERP</h3>
            <p className="text-xs text-slate-500">
              Multi-tenant customer billing and invoicing engine with Razorpay webhook synchronization and role-based permissions.
            </p>
            <div className="text-[11px] text-slate-400 font-mono">React • Node.js • Prisma • PostgreSQL</div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
            <Badge variant="primary" size="sm">AI Engineering</Badge>
            <h3 className="text-sm font-bold text-slate-900">DocuSense AI</h3>
            <p className="text-xs text-slate-500">
              RAG pipeline querying technical documentation with Google Gemini API and pgvector semantic retrieval.
            </p>
            <div className="text-[11px] text-slate-400 font-mono">Gemini API • LangChain • pgvector</div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
            <Badge variant="primary" size="sm">DevOps</Badge>
            <h3 className="text-sm font-bold text-slate-900">AutoDeploy Fleet</h3>
            <p className="text-xs text-slate-500">
              Automated zero-downtime microservice deployer with GitHub Actions and Docker container registry health checks.
            </p>
            <div className="text-[11px] text-slate-400 font-mono">Docker • GitHub Actions • Nginx</div>
          </div>
        </div>
      </section>

      {/* 6. TESTIMONIALS */}
      <section className="space-y-6 bg-slate-50/75 backdrop-blur-[1px] border border-slate-200 rounded-2xl p-6 sm:p-10">
        <div className="text-center space-y-2 max-w-xl mx-auto">
          <span className="text-xs font-semibold font-smallcaps text-blue-600">Testimonials</span>
          <h2 className="text-2xl font-bold text-slate-900">Learner Reviews</h2>
          <p className="text-xs text-slate-500">
            Hear from students who transitioned into full-time developer roles.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
          <Card>
            <CardContent className="p-5 space-y-3">
              <div className="flex gap-1 text-amber-400">
                {[...Array(5)].map((_, i) => (
                  <Star key={i} className="w-3.5 h-3.5 fill-current" />
                ))}
              </div>
              <p className="text-xs text-slate-600 italic">
                "The focus on PostgreSQL schemas and Prisma ORM helped me clear my technical interviews. Quicky isn't just theory—it's real code."
              </p>
              <div className="pt-2 border-t border-slate-100">
                <p className="text-xs font-bold text-slate-900">Siddharth Rao</p>
                <p className="text-[11px] text-slate-400">Junior Full-Stack Developer</p>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-5 space-y-3">
              <div className="flex gap-1 text-amber-400">
                {[...Array(5)].map((_, i) => (
                  <Star key={i} className="w-3.5 h-3.5 fill-current" />
                ))}
              </div>
              <p className="text-xs text-slate-600 italic">
                "The weekly Zoom sessions and Gemini tutor feature saved hours of frustration when debugging Docker networking."
              </p>
              <div className="pt-2 border-t border-slate-100">
                <p className="text-xs font-bold text-slate-900">Neha Nair</p>
                <p className="text-[11px] text-slate-400">Cloud Associate at FinTech</p>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-5 space-y-3">
              <div className="flex gap-1 text-amber-400">
                {[...Array(5)].map((_, i) => (
                  <Star key={i} className="w-3.5 h-3.5 fill-current" />
                ))}
              </div>
              <p className="text-xs text-slate-600 italic">
                "Building with TypeScript from day one gave me massive confidence. My capstone project was the centerpiece of my resume."
              </p>
              <div className="pt-2 border-t border-slate-100">
                <p className="text-xs font-bold text-slate-900">Kavya Krishnan</p>
                <p className="text-[11px] text-slate-400">Frontend Engineer</p>
              </div>
            </CardContent>
          </Card>
        </div>
      </section>

      {/* 7. FAQS SECTION */}
      <section className="space-y-6">
        <div className="text-center space-y-2 max-w-xl mx-auto">
          <span className="text-xs font-semibold font-smallcaps text-blue-600">Got Questions?</span>
          <h2 className="text-2xl font-bold text-slate-900">Frequently Asked Questions</h2>
          <p className="text-xs text-slate-500">
            Quick answers regarding admissions, live sessions, and payments.
          </p>
        </div>

        <div className="max-w-3xl mx-auto">
          <FAQAccordion />
        </div>
      </section>

      {/* 8. FOOTER CTA */}
      <section className="bg-slate-900 text-white rounded-2xl p-8 sm:p-12 text-center space-y-4">
        <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
          Ready to Start Your Engineering Internship?
        </h2>
        <p className="text-xs sm:text-sm text-slate-400 max-w-xl mx-auto leading-relaxed">
          Join the next cohort, work on real production features, and earn your verified industry certificate.
        </p>
        <div className="pt-2">
          <Link to="/courses">
            <Button variant="primary" size="lg" className="bg-blue-600 hover:bg-blue-500">
              Browse Available Internships <ArrowRight className="w-4 h-4 ml-1.5" />
            </Button>
          </Link>
        </div>
      </section>
      </div>
    </>
  );
}
