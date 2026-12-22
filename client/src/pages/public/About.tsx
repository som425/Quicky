import { Target, ShieldCheck, ArrowRight } from 'lucide-react';
import { Card, CardContent, Button } from '../../components/ui';
import { Link } from 'react-router-dom';

export default function About() {
  return (
    <div className="space-y-12 py-4 max-w-5xl mx-auto">
      {/* Hero Intro */}
      <div className="text-center space-y-3">
        <span className="text-xs font-semibold uppercase tracking-wider text-blue-600 bg-blue-50 px-3 py-1 rounded-full">
          About Quicky
        </span>
        <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900">
          Transforming Academic Learning into Industry Excellence
        </h1>
        <p className="text-sm text-slate-600 max-w-2xl mx-auto leading-relaxed">
          Quicky is an outcome-driven Internship Learning Management Platform bridging the gap between collegiate theory and modern production-grade software engineering.
        </p>
      </div>

      {/* Mission & Vision Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Card className="border-slate-200">
          <CardContent className="p-6 space-y-3">
            <div className="w-9 h-9 rounded-lg bg-blue-100 text-blue-700 flex items-center justify-center">
              <Target className="w-5 h-5" />
            </div>
            <h2 className="text-base font-bold text-slate-900">Our Mission</h2>
            <p className="text-xs text-slate-600 leading-relaxed">
              To empower aspiring developers, designers, and cloud architects with structured, mentor-supervised, hands-on internships that yield real-world code, scalable architectures, and verified credentials.
            </p>
          </CardContent>
        </Card>

        <Card className="border-slate-200">
          <CardContent className="p-6 space-y-3">
            <div className="w-9 h-9 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <h2 className="text-base font-bold text-slate-900">Industry Quality Standard</h2>
            <p className="text-xs text-slate-600 leading-relaxed">
              We reject shallow video tutorials in favor of production rigor: git-driven PR workflows, schema design, unit tests, code reviews with industry seniors, and real cloud deployments.
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Core Values */}
      <div className="space-y-6">
        <h2 className="text-xl font-bold text-slate-900 text-center">Core Pillars of Quicky</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
          <div className="p-5 bg-white border border-slate-200 rounded-xl space-y-2">
            <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center font-bold text-sm">
              01
            </div>
            <h3 className="text-sm font-semibold text-slate-800">Production Stack</h3>
            <p className="text-xs text-slate-500">
              Zero toy projects. Work exclusively with React 19, TypeScript, Express, PostgreSQL, Prisma, and Docker.
            </p>
          </div>

          <div className="p-5 bg-white border border-slate-200 rounded-xl space-y-2">
            <div className="w-8 h-8 rounded-lg bg-purple-50 text-purple-600 flex items-center justify-center font-bold text-sm">
              02
            </div>
            <h3 className="text-sm font-semibold text-slate-800">AI-Augmented Learning</h3>
            <p className="text-xs text-slate-500">
              Integrated Google Gemini AI tutor available 24/7 inside the classroom to debug stack traces and explain logic.
            </p>
          </div>

          <div className="p-5 bg-white border border-slate-200 rounded-xl space-y-2">
            <div className="w-8 h-8 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center font-bold text-sm">
              03
            </div>
            <h3 className="text-sm font-semibold text-slate-800">Direct Mentorship</h3>
            <p className="text-xs text-slate-500">
              Weekly Zoom classroom syncs, calendar scheduling, and detailed code review notes from lead engineers.
            </p>
          </div>
        </div>
      </div>

      {/* Call to action */}
      <div className="bg-slate-50 border border-slate-200 rounded-xl p-8 text-center space-y-4">
        <h2 className="text-xl font-bold text-slate-900">Ready to build your career portfolio?</h2>
        <p className="text-xs text-slate-500 max-w-md mx-auto">
          Explore our available cohorts and join hundreds of students accelerating their engineering journey.
        </p>
        <Link to="/courses">
          <Button variant="primary" size="md">
            Browse All Internships <ArrowRight className="w-4 h-4 ml-1.5" />
          </Button>
        </Link>
      </div>
    </div>
  );
}
