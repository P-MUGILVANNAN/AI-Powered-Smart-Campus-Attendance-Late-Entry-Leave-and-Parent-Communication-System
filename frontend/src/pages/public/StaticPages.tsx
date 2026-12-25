import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BellRing,
  Bot,
  Building2,
  CheckCircle2,
  Clock,
  FileCheck2,
  Lock,
  Mail,
  QrCode,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { PublicLayout } from './PublicLayout';
import { EnquiryForm } from '../../components/public/EnquiryForm';

export function FeaturesPage() {
  const modules = [
    {
      icon: QrCode,
      title: 'Dynamic QR & Manual Attendance',
      desc: 'Faculty start timetable-linked attendance sessions with short-lived rotating QR tokens, duplicate scan prevention, and auditable correction workflows.',
      highlights: [
        'Time-bound rotating QR verification',
        'Manual fallback & bulk marking',
        'Immutable correction approval trail',
      ],
    },
    {
      icon: Clock,
      title: 'Campus Gate & Late Entry Monitoring',
      desc: 'Security personnel log campus arrivals at the gate with automatic grace-period evaluation in Asia/Kolkata time and instant advisor/parent alerts.',
      highlights: [
        'Real-time gate scan logging',
        'Configurable late grace periods',
        'Automated parent late-arrival alerts',
      ],
    },
    {
      icon: FileCheck2,
      title: 'Multi-Stage Leave & Gate Passes',
      desc: 'Streamlined student leave and early-exit applications routed through Parent, Class Advisor, and HOD approvals with one-time exit QR passes.',
      highlights: [
        'Parent → Advisor → HOD workflow',
        'Supporting document attachments',
        'One-time verifiable exit QR passes',
      ],
    },
    {
      icon: Bot,
      title: 'AI Shortage Prediction & Assistant',
      desc: 'Dedicated Python FastAPI Scikit-learn microservice forecasts end-of-semester attendance risk tiers and powers the role-aware Campus AI Assistant.',
      highlights: [
        '4 calibrated shortage risk tiers',
        'TF-IDF intent-based AI assistant',
        'Deterministic fallback if AI is offline',
      ],
    },
    {
      icon: BellRing,
      title: 'Real-Time Parent Communication',
      desc: 'Keep families informed with automated absence, late entry, and gate pass notifications delivered via Socket.IO and HTML email.',
      highlights: [
        'Instant absence & late arrival alerts',
        'In-app Socket.IO notification feed',
        'Direct parent–advisor messaging',
      ],
    },
    {
      icon: ShieldCheck,
      title: '8-Role Governance & Analytics',
      desc: 'Strict institutional data isolation and granular RBAC across Super Admin, College Admin, HOD, Faculty, Class Advisor, Security, Student, and Parent.',
      highlights: [
        'Institution-scoped multi-tenant data',
        'PDF, Excel, and CSV report exports',
        'Comprehensive system audit logs',
      ],
    },
  ];

  return (
    <PublicLayout>
      <section className="bg-gradient-to-b from-[#0F172A] to-[#1E293B] text-white py-16 sm:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 text-center max-w-3xl">
          <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#2563EB]/20 border border-[#2563EB]/40 text-xs font-semibold text-[#06B6D4]">
            <Sparkles className="w-3.5 h-3.5" /> Platform Features
          </span>
          <h1 className="mt-4 text-3xl sm:text-4xl font-extrabold tracking-tight">
            Built for Modern Academic Attendance &amp; Campus Safety
          </h1>
          <p className="mt-4 text-base text-slate-300 leading-relaxed">
            Explore every module powering CampusSync AI—from classroom QR sessions to gate pass
            verification and predictive shortage analytics.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-4">
            <Link
              to="/login"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-[#2563EB] hover:bg-blue-600 text-white font-semibold text-sm transition-colors"
            >
              Access Portal <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              to="/how-it-works"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-lg border border-slate-600 hover:bg-slate-800 text-white font-semibold text-sm transition-colors"
            >
              See How It Works
            </Link>
          </div>
        </div>
      </section>

      <section className="py-16 max-w-7xl mx-auto px-4 sm:px-6">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {modules.map((mod) => {
            const Icon = mod.icon;
            return (
              <div key={mod.title} className="card-surface p-6 flex flex-col">
                <div className="w-10 h-10 rounded-lg bg-blue-50 text-[#2563EB] flex items-center justify-center">
                  <Icon className="w-5 h-5" />
                </div>
                <h2 className="mt-4 text-lg font-semibold text-[#0F172A]">{mod.title}</h2>
                <p className="mt-2 text-sm text-[#64748B] leading-relaxed">{mod.desc}</p>
                <ul className="mt-4 pt-4 border-t border-slate-100 space-y-2 text-xs text-[#475569]">
                  {mod.highlights.map((item) => (
                    <li key={item} className="flex items-center gap-2">
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#16A34A] shrink-0" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      </section>
    </PublicLayout>
  );
}

export function HowItWorksPage() {
  const steps = [
    {
      step: '1. Academic & Timetable Setup',
      desc: 'College Admins configure departments, programmes, semesters, sections, subjects, and conflict-free weekly timetables.',
      detail: 'Supports bulk CSV/Excel student & faculty onboarding with automated role provisioning.',
    },
    {
      step: '2. Classroom & QR Attendance',
      desc: 'Faculty start manual or rotating QR sessions linked to scheduled periods. Finalized sessions trigger parent absence alerts.',
      detail: 'Students scan rotating time-bound QR tokens; faculty can review and finalize counts in seconds.',
    },
    {
      step: '3. Gate Entry, Leave & Gate Passes',
      desc: 'Security records campus arrivals and late entries; students apply for leaves and early exits with multi-stage approvals.',
      detail: 'Approved early exits generate one-time QR gate passes verified at campus exit.',
    },
    {
      step: '4. AI Risk Prediction & Reports',
      desc: 'Scikit-learn models evaluate attendance trajectories, flag shortages early, and export PDF/Excel/CSV reports.',
      detail: 'Advisors and HODs receive actionable counselling triggers before exam eligibility is impacted.',
    },
  ];

  return (
    <PublicLayout>
      <section className="bg-gradient-to-b from-[#0F172A] to-[#1E293B] text-white py-16 sm:py-20">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 text-center">
          <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#2563EB]/20 border border-[#2563EB]/40 text-xs font-semibold text-[#06B6D4]">
            End-to-End Campus Workflow
          </span>
          <h1 className="mt-4 text-3xl sm:text-4xl font-extrabold tracking-tight">
            How CampusSync AI Works
          </h1>
          <p className="mt-4 text-base text-slate-300 max-w-2xl mx-auto leading-relaxed">
            A connected four-stage operational lifecycle linking administrators, faculty, security,
            students, and parents.
          </p>
        </div>
      </section>

      <section className="max-w-5xl mx-auto px-4 sm:px-6 py-16">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {steps.map((item) => (
            <div key={item.step} className="card-surface p-6">
              <h2 className="font-bold text-lg text-[#2563EB]">{item.step}</h2>
              <p className="mt-2 text-sm text-[#0F172A] leading-relaxed">{item.desc}</p>
              <p className="mt-3 pt-3 border-t border-slate-100 text-xs text-[#64748B]">
                {item.detail}
              </p>
            </div>
          ))}
        </div>

        <div className="mt-12 card-surface p-6 sm:p-8 bg-white flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <h3 className="text-lg font-bold text-[#0F172A]">Ready to explore the live portal?</h3>
            <p className="mt-1 text-sm text-[#64748B]">
              Sign in with your institutional credentials or reach out to schedule a walkthrough.
            </p>
          </div>
          <div className="flex flex-wrap gap-3 shrink-0">
            <Link
              to="/login"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#2563EB] hover:bg-blue-700 text-white text-sm font-semibold transition-colors"
            >
              Access Portal <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              to="/contact"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg border border-[#E2E8F0] hover:bg-slate-50 text-[#0F172A] text-sm font-semibold transition-colors"
            >
              Contact Us
            </Link>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}

export function AboutPage() {
  return (
    <PublicLayout>
      <section className="bg-gradient-to-b from-[#0F172A] to-[#1E293B] text-white py-16 sm:py-20">
        <div className="max-w-4xl mx-auto px-4 sm:px-6">
          <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#2563EB]/20 border border-[#2563EB]/40 text-xs font-semibold text-[#06B6D4]">
            About the Platform
          </span>
          <h1 className="mt-4 text-3xl sm:text-4xl font-extrabold tracking-tight">
            About CampusSync AI
          </h1>
          <p className="mt-4 text-base text-slate-300 leading-relaxed">
            CampusSync AI is an end-to-end Smart Campus Attendance, Late Entry, Leave, and Parent
            Communication platform designed to modernize academic operations.
          </p>
        </div>
      </section>

      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-16 space-y-6">
        <div className="card-surface p-6 sm:p-8 space-y-4">
          <h2 className="text-xl font-bold text-[#0F172A]">Architecture &amp; Mission</h2>
          <p className="text-sm sm:text-base text-[#64748B] leading-relaxed">
            By combining a full-stack TypeScript MERN architecture with a dedicated Python FastAPI
            machine learning microservice, institutions gain real-time visibility into attendance
            trends while keeping students and parents proactively connected.
          </p>
        </div>

        <div className="card-surface p-6 sm:p-8 space-y-4">
          <h2 className="text-xl font-bold text-[#0F172A]">Core Principles</h2>
          <ul className="space-y-3 text-sm text-[#64748B]">
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-[#16A34A] shrink-0 mt-0.5" />
              <span>Transparent attendance calculation policies with zero hidden adjustments.</span>
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-[#16A34A] shrink-0 mt-0.5" />
              <span>Strict role-based access control and institution-level data isolation.</span>
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-[#16A34A] shrink-0 mt-0.5" />
              <span>
                Ethical AI assistance that supports human advisors rather than imposing automated
                penalties.
              </span>
            </li>
          </ul>
        </div>
      </div>
    </PublicLayout>
  );
}

export function ContactPage() {
  return (
    <PublicLayout>
      <section className="bg-gradient-to-b from-[#0F172A] to-[#1E293B] text-white py-16 sm:py-20">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 text-center">
          <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#2563EB]/20 border border-[#2563EB]/40 text-xs font-semibold text-[#06B6D4]">
            Institutional Support &amp; Enquiries
          </span>
          <h1 className="mt-4 text-3xl sm:text-4xl font-extrabold tracking-tight">
            Contact CampusSync AI
          </h1>
          <p className="mt-4 text-base text-slate-300 max-w-2xl mx-auto leading-relaxed">
            Interested in deploying CampusSync AI at your college or university? Send us your
            requirements and our team will respond promptly.
          </p>
        </div>
      </section>

      <section className="max-w-5xl mx-auto px-4 sm:px-6 py-16 grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="space-y-4">
          <div className="card-surface p-5">
            <div className="w-9 h-9 rounded-lg bg-blue-50 text-[#2563EB] flex items-center justify-center">
              <Building2 className="w-5 h-5" />
            </div>
            <h2 className="mt-3 font-semibold text-sm text-[#0F172A]">Institutional Onboarding</h2>
            <p className="mt-1 text-xs text-[#64748B] leading-relaxed">
              Department setup, timetable configuration, and role-based portal provisioning.
            </p>
          </div>
          <div className="card-surface p-5">
            <div className="w-9 h-9 rounded-lg bg-blue-50 text-[#2563EB] flex items-center justify-center">
              <Mail className="w-5 h-5" />
            </div>
            <h2 className="mt-3 font-semibold text-sm text-[#0F172A]">Direct Enquiry Review</h2>
            <p className="mt-1 text-xs text-[#64748B] leading-relaxed">
              All enquiries are stored securely in the institutional admin queue for follow-up.
            </p>
          </div>
          <div className="card-surface p-5">
            <div className="w-9 h-9 rounded-lg bg-blue-50 text-[#2563EB] flex items-center justify-center">
              <Lock className="w-5 h-5" />
            </div>
            <h2 className="mt-3 font-semibold text-sm text-[#0F172A]">Existing Campus Users</h2>
            <p className="mt-1 text-xs text-[#64748B] leading-relaxed">
              Already have an institutional account?{' '}
              <Link to="/login" className="text-[#2563EB] font-semibold hover:underline">
                Sign in to the portal
              </Link>
              .
            </p>
          </div>
        </div>

        <div className="lg:col-span-2">
          <EnquiryForm idPrefix="contact-enquiry" />
        </div>
      </section>
    </PublicLayout>
  );
}

export function PrivacyPolicyPage() {
  return (
    <PublicLayout>
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-16 space-y-6">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-[#2563EB]">
            Legal &amp; Governance
          </span>
          <h1 className="mt-2 text-3xl font-bold text-[#0F172A]">Privacy Policy</h1>
        </div>

        <div className="card-surface p-6 sm:p-8 space-y-5 text-sm text-[#64748B] leading-relaxed">
          <section>
            <h2 className="text-base font-semibold text-[#0F172A]">1. Purpose of Data Processing</h2>
            <p className="mt-1.5">
              CampusSync AI processes student, faculty, and parent records strictly for academic
              attendance, leave administration, campus gate safety, and authorized parent
              communication.
            </p>
          </section>
          <section>
            <h2 className="text-base font-semibold text-[#0F172A]">
              2. No Raw Biometrics or Continuous Tracking
            </h2>
            <p className="mt-1.5">
              Raw biometric data is never stored, and continuous student location tracking is never
              performed. Attendance and gate passes rely on time-bound QR tokens and authorized
              institutional scans.
            </p>
          </section>
          <section>
            <h2 className="text-base font-semibold text-[#0F172A]">
              3. Confidential Counselling &amp; Role Isolation
            </h2>
            <p className="mt-1.5">
              Confidential counselling notes are restricted to authorized advisors and HODs. Every
              query and record is scoped to the institution and governed by role-based access control.
            </p>
          </section>
        </div>
      </div>
    </PublicLayout>
  );
}

export function TermsPage() {
  return (
    <PublicLayout>
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-16 space-y-6">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-[#2563EB]">
            Legal &amp; Governance
          </span>
          <h1 className="mt-2 text-3xl font-bold text-[#0F172A]">Terms &amp; Conditions</h1>
        </div>

        <div className="card-surface p-6 sm:p-8 space-y-5 text-sm text-[#64748B] leading-relaxed">
          <section>
            <h2 className="text-base font-semibold text-[#0F172A]">1. Authorized Institutional Access</h2>
            <p className="mt-1.5">
              Access to CampusSync AI is restricted to authorized institutional users. Accounts are
              provisioned and managed by institution administrators.
            </p>
          </section>
          <section>
            <h2 className="text-base font-semibold text-[#0F172A]">2. Policies &amp; Audit Logging</h2>
            <p className="mt-1.5">
              All attendance sessions, corrections, leave approvals, and gate pass verifications are
              subject to institutional attendance policies and immutable audit logging.
            </p>
          </section>
          <section>
            <h2 className="text-base font-semibold text-[#0F172A]">3. Ethical AI Advisory</h2>
            <p className="mt-1.5">
              Predictive attendance risk tiers and AI assistant responses are advisory tools designed
              to support academic counselling and early intervention.
            </p>
          </section>
        </div>
      </div>
    </PublicLayout>
  );
}
