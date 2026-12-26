import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BellRing,
  Bot,
  BrainCircuit,
  Calculator,
  CheckCircle2,
  ChevronDown,
  Clock,
  FileCheck2,
  GraduationCap,
  HelpCircle,
  Layers,
  Lock,
  MessageSquareText,
  QrCode,
  ShieldCheck,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import { PublicLayout } from './PublicLayout';
import { EnquiryForm } from '../../components/public/EnquiryForm';
import { SectionHeading } from '../../components/public/SectionHeading';

const ARCHITECTURE_HIGHLIGHTS = [
  {
    value: '8 Roles',
    label: 'Dedicated Portals',
    detail: 'Super Admin, College Admin, HOD, Faculty, Class Advisor, Security, Student & Parent',
  },
  {
    value: '4 Tiers',
    label: 'AI Shortage Risk Engine',
    detail: 'Calibrated Scikit-learn risk classification with early advisor intervention',
  },
  {
    value: '3-Stage',
    label: 'Leave & Gate Pass Flow',
    detail: 'Configurable Parent → Class Advisor → HOD approvals with exit QR passes',
  },
  {
    value: 'Real-Time',
    label: 'Parent & Campus Sync',
    detail: 'Instant Socket.IO in-app notifications and automated HTML email alerts',
  },
];

const CORE_FEATURES = [
  {
    icon: QrCode,
    title: 'Dynamic QR & Manual Attendance',
    desc: 'Start timetable-linked sessions with rotating short-lived QR codes, duplicate prevention, and immutable correction workflows.',
  },
  {
    icon: Clock,
    title: 'Campus Gate & Late Entry Tracking',
    desc: 'Security scans student IDs at the gate, calculates grace-period delays in Asia/Kolkata time, and notifies advisors and parents.',
  },
  {
    icon: FileCheck2,
    title: 'Multi-Stage Leave & Gate Passes',
    desc: 'Configurable Parent → Class Advisor → HOD approval chains with supporting documents and one-time exit QR passes.',
  },
  {
    icon: Bot,
    title: 'AI Shortage & Trend Analytics',
    desc: 'Dedicated FastAPI ML service predicts end-of-semester shortage risk, future attendance, and powers the Campus AI Assistant.',
  },
  {
    icon: BellRing,
    title: 'Real-Time Parent Communication',
    desc: 'Automated absence, late arrival, and early exit alerts via Socket.IO in-app notifications and branded HTML emails.',
  },
  {
    icon: ShieldCheck,
    title: '8-Role Access Control & Reports',
    desc: 'Granular permissions for Super Admin, College Admin, HOD, Faculty, Class Advisor, Security, Student, and Parent with PDF/Excel/CSV exports.',
  },
];

const WORKFLOW_STEPS = [
  {
    step: '01',
    title: 'Academic & Timetable Setup',
    desc: 'College Admins configure departments, programmes, semesters, sections, subjects, and conflict-free weekly timetables.',
  },
  {
    step: '02',
    title: 'Classroom & QR Attendance',
    desc: 'Faculty launch manual or rotating QR sessions linked to scheduled periods. Finalized sessions trigger parent absence alerts.',
  },
  {
    step: '03',
    title: 'Gate Entry & Leave Passes',
    desc: 'Security logs campus arrivals and late entries; students submit leaves and early exits through multi-stage approvals.',
  },
  {
    step: '04',
    title: 'AI Risk Prediction & Reports',
    desc: 'Scikit-learn models evaluate attendance trajectories, flag shortages early, and export PDF, Excel, and CSV reports.',
  },
];

const ROLE_PORTALS = [
  {
    icon: Lock,
    role: 'College Admin & Super Admin',
    badge: 'Governance',
    desc: 'Institution setup, policies, timetables, bulk student import, and campus-wide analytics.',
  },
  {
    icon: UserCheck,
    role: 'HOD & Class Advisor',
    badge: 'Academic Oversight',
    desc: 'Department attendance monitoring, escalated leave approvals, and student counselling records.',
  },
  {
    icon: QrCode,
    role: 'Faculty & Security',
    badge: 'Daily Operations',
    desc: 'Fast QR/manual classroom attendance, gate entry scanning, and one-time gate pass verification.',
  },
  {
    icon: GraduationCap,
    role: 'Students & Parents',
    badge: 'Transparency',
    desc: 'Live attendance recovery calculator, AI insights, leave applications, and real-time parent alerts.',
  },
];

const AI_SERVICES = [
  {
    icon: BrainCircuit,
    title: 'Shortage Risk Prediction',
    desc: 'Python FastAPI Scikit-learn models analyze attendance trends and classify students into 4 calibrated risk tiers before exam eligibility is affected.',
  },
  {
    icon: MessageSquareText,
    title: 'Campus AI Assistant',
    desc: 'Local TF-IDF intent classification answers role-specific questions on attendance standing, shortage recovery, and leave status without paid external APIs.',
  },
  {
    icon: Calculator,
    title: 'Deterministic Recovery Fallback',
    desc: 'Even if the ML microservice is offline, core attendance workflows and exact classes-needed recovery calculations continue running seamlessly.',
  },
];

const FAQS = [
  {
    q: 'Does CampusSync AI work without paid external AI APIs?',
    a: 'Yes. The ML service runs locally on Python FastAPI using Scikit-learn models and TF-IDF intent classification, with zero dependency on paid external LLM APIs.',
  },
  {
    q: 'Are campus gate entries separate from classroom attendance?',
    a: 'Yes. Gate entries track campus arrival and late duration, while classroom attendance is recorded per scheduled period by faculty.',
  },
  {
    q: 'What happens if the AI service is temporarily offline?',
    a: 'Core attendance, leave approvals, gate passes, and deterministic attendance recovery calculations continue working normally without interruption.',
  },
  {
    q: 'How are parents notified about absences, late arrivals, or gate passes?',
    a: 'Parents receive real-time in-app Socket.IO alerts and automated email notifications whenever a finalized session marks an absence, a late gate entry is logged, or a leave/gate pass requires approval.',
  },
];

export function HomePage() {
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);

  return (
    <PublicLayout>
      {/* 1. Hero Section */}
      <section className="relative overflow-hidden bg-gradient-to-b from-[#0F172A] via-[#1E293B] to-[#0F172A] text-white py-16 sm:py-20 lg:py-24">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          <div className="lg:col-span-7">
            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#2563EB]/20 border border-[#2563EB]/40 text-xs font-semibold text-[#06B6D4]">
              <Sparkles className="w-3.5 h-3.5 shrink-0" /> Smarter Attendance. Connected Campus.
            </span>
            <h1 className="mt-5 text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight leading-tight">
              Intelligent Attendance, Gate Tracking &amp; Parent Communication
            </h1>
            <p className="mt-5 text-base sm:text-lg text-slate-300 max-w-2xl leading-relaxed">
              Unify dynamic QR attendance, campus late-entry monitoring, multi-stage leave approvals,
              digital gate passes, and Scikit-learn shortage predictions in one role-based ERP.
            </p>
            <div className="mt-8 flex flex-wrap gap-3 sm:gap-4">
              <Link
                to="/login"
                className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-lg bg-[#2563EB] hover:bg-blue-600 text-white font-semibold text-sm transition-colors shadow-sm"
              >
                Access Portal <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to="/how-it-works"
                className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-lg border border-slate-600 hover:bg-slate-800 text-white font-semibold text-sm transition-colors"
              >
                Explore Workflows
              </Link>
            </div>
          </div>

          {/* Live Operations Preview Card */}
          <div className="lg:col-span-5 bg-slate-900/90 border border-slate-700/80 rounded-2xl p-5 sm:p-6 shadow-2xl">
            <div className="flex items-center justify-between pb-4 border-b border-slate-800 gap-2">
              <span className="text-xs font-semibold text-slate-300">Live Campus Operations Preview</span>
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-emerald-500/20 text-emerald-400 shrink-0">
                Real-Time Sync
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-4">
              <div className="p-4 rounded-xl bg-slate-800/70 border border-slate-700">
                <p className="text-xs text-slate-400">QR Session Attendance</p>
                <p className="text-lg font-bold text-white mt-1">Rotating Tokens</p>
                <p className="text-[11px] text-[#06B6D4] mt-1">Server-verified timestamps</p>
              </div>
              <div className="p-4 rounded-xl bg-slate-800/70 border border-slate-700">
                <p className="text-xs text-slate-400">AI Risk Engine</p>
                <p className="text-lg font-bold text-white mt-1">4 Risk Tiers</p>
                <p className="text-[11px] text-amber-400 mt-1">Calibrated shortage alerts</p>
              </div>
              <div className="p-4 rounded-xl bg-slate-800/70 border border-slate-700">
                <p className="text-xs text-slate-400">Late Entry &amp; Gate Pass</p>
                <p className="text-lg font-bold text-white mt-1">One-Time QR</p>
                <p className="text-[11px] text-emerald-400 mt-1">Instant parent alerts</p>
              </div>
              <div className="p-4 rounded-xl bg-slate-800/70 border border-slate-700">
                <p className="text-xs text-slate-400">Role-Based Portals</p>
                <p className="text-lg font-bold text-white mt-1">8 Distinct Roles</p>
                <p className="text-[11px] text-indigo-400 mt-1">Strict tenant isolation</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Project Introduction & Campus Architecture Highlights */}
      <section className="py-16 lg:py-20 bg-[#F8FAFC]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <SectionHeading
            eyebrow="Platform Overview"
            title="Built for Transparent Academic Operations"
            description="CampusSync AI connects institutional governance, classroom attendance, campus security, and parent communication in one unified architecture."
          />

          <div className="mt-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {ARCHITECTURE_HIGHLIGHTS.map((stat) => (
              <div
                key={stat.label}
                className="bg-white rounded-2xl border border-[#E2E8F0] p-6 shadow-sm hover:shadow-md hover:border-blue-200 transition-all h-full flex flex-col"
              >
                <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#2563EB]">
                  <Layers className="w-4 h-4 shrink-0" />
                  <span>{stat.label}</span>
                </div>
                <p className="mt-3 text-2xl sm:text-3xl font-extrabold text-[#0F172A]">
                  {stat.value}
                </p>
                <p className="mt-2 text-xs sm:text-sm text-[#64748B] leading-relaxed">
                  {stat.detail}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 3. Core Features Section */}
      <section className="py-16 lg:py-24 bg-white border-y border-[#E2E8F0]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <SectionHeading
            eyebrow="Platform Capabilities"
            title="Complete Campus Attendance Ecosystem"
            description="Designed for engineering colleges and universities to eliminate manual registers and keep parents informed in real time."
          />

          <div className="mt-12 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {CORE_FEATURES.map((feat) => {
              const Icon = feat.icon;
              return (
                <div
                  key={feat.title}
                  className="bg-white rounded-2xl border border-[#E2E8F0] p-6 shadow-sm hover:shadow-md hover:border-blue-200 transition-all h-full flex flex-col"
                >
                  <div className="w-11 h-11 rounded-xl bg-blue-50 text-[#2563EB] flex items-center justify-center shrink-0">
                    <Icon className="w-5 h-5" />
                  </div>
                  <h3 className="mt-4 text-lg font-semibold text-[#0F172A]">{feat.title}</h3>
                  <p className="mt-2 text-sm text-[#64748B] leading-relaxed flex-1">
                    {feat.desc}
                  </p>
                </div>
              );
            })}
          </div>

          <div className="mt-10 text-center">
            <Link
              to="/features"
              className="inline-flex items-center gap-2 text-sm font-semibold text-[#2563EB] hover:text-blue-700 transition-colors"
            >
              Explore detailed feature specifications <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </section>

      {/* 4. How It Works Section */}
      <section className="py-16 lg:py-24 bg-[#F8FAFC]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <SectionHeading
            eyebrow="Operational Lifecycle"
            title="How CampusSync AI Works"
            description="A structured four-stage workflow connecting timetable administration, classroom sessions, campus gates, and predictive analytics."
          />

          <div className="mt-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {WORKFLOW_STEPS.map((item) => (
              <div
                key={item.step}
                className="bg-white rounded-2xl border border-[#E2E8F0] p-6 shadow-sm hover:shadow-md hover:border-blue-200 transition-all h-full flex flex-col"
              >
                <span className="inline-flex items-center justify-center w-10 h-10 rounded-xl bg-blue-50 text-[#2563EB] font-bold text-sm">
                  {item.step}
                </span>
                <h3 className="mt-4 text-base font-semibold text-[#0F172A]">{item.title}</h3>
                <p className="mt-2 text-sm text-[#64748B] leading-relaxed flex-1">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 5. Role-Based Portals Section */}
      <section className="py-16 lg:py-24 bg-white border-y border-[#E2E8F0]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <SectionHeading
            eyebrow="Role-Based Portals"
            title="Tailored Dashboards for Every Stakeholder"
            description="Dedicated workflows and strict permission boundaries across all eight campus roles."
          />

          <div className="mt-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {ROLE_PORTALS.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.role}
                  className="bg-[#F8FAFC] rounded-2xl border border-[#E2E8F0] p-6 shadow-sm hover:shadow-md hover:border-blue-200 transition-all h-full flex flex-col"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="w-10 h-10 rounded-xl bg-blue-50 text-[#2563EB] flex items-center justify-center shrink-0">
                      <Icon className="w-5 h-5" />
                    </div>
                    <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-white border border-[#E2E8F0] text-[#475569]">
                      {item.badge}
                    </span>
                  </div>
                  <h3 className="mt-4 font-semibold text-base text-[#0F172A]">{item.role}</h3>
                  <p className="mt-2 text-sm text-[#64748B] leading-relaxed flex-1">{item.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 6. AI-Powered Services Section */}
      <section className="py-16 lg:py-24 bg-[#F8FAFC]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <SectionHeading
            eyebrow="Intelligent Services"
            title="AI-Powered Analytics &amp; Academic Support"
            description="Ethical, explainable machine learning built to assist advisors and empower students—never to impose automated penalties."
          />

          <div className="mt-12 grid grid-cols-1 md:grid-cols-3 gap-6">
            {AI_SERVICES.map((service) => {
              const Icon = service.icon;
              return (
                <div
                  key={service.title}
                  className="bg-white rounded-2xl border border-[#E2E8F0] p-6 shadow-sm hover:shadow-md hover:border-blue-200 transition-all h-full flex flex-col"
                >
                  <div className="w-11 h-11 rounded-xl bg-blue-50 text-[#2563EB] flex items-center justify-center shrink-0">
                    <Icon className="w-5 h-5" />
                  </div>
                  <h3 className="mt-4 text-lg font-semibold text-[#0F172A]">{service.title}</h3>
                  <p className="mt-2 text-sm text-[#64748B] leading-relaxed flex-1">
                    {service.desc}
                  </p>
                  <div className="mt-4 pt-4 border-t border-slate-100 flex items-center gap-2 text-xs font-medium text-[#16A34A]">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>Zero external paid API dependency</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 7. FAQ Section */}
      <section className="py-16 lg:py-24 bg-[#F8FAFC] border-t border-[#E2E8F0]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <SectionHeading
            eyebrow="FAQ"
            title="Frequently Asked Questions"
            description="Clear answers on how CampusSync AI handles attendance, campus gates, AI reliability, and parent notifications."
          />

          <div className="mt-12 max-w-3xl mx-auto space-y-4">
            {FAQS.map((faq, index) => {
              const isOpen = openFaqIndex === index;
              return (
                <div
                  key={faq.q}
                  className="bg-white rounded-2xl border border-[#E2E8F0] shadow-sm hover:border-blue-200 transition-colors overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() => setOpenFaqIndex(isOpen ? null : index)}
                    aria-expanded={isOpen}
                    aria-controls={`faq-panel-${index}`}
                    className="w-full px-5 sm:px-6 py-4 sm:py-5 text-left flex items-center justify-between gap-4 hover:bg-slate-50/70 transition-colors"
                  >
                    <span className="flex items-center gap-3.5 min-w-0">
                      <span className="w-9 h-9 rounded-lg bg-blue-50 text-[#2563EB] flex items-center justify-center shrink-0">
                        <HelpCircle className="w-4 h-4" />
                      </span>
                      <span className="font-semibold text-sm sm:text-base text-[#0F172A] leading-snug">
                        {faq.q}
                      </span>
                    </span>
                    <ChevronDown
                      className={`w-5 h-5 text-[#64748B] shrink-0 transition-transform duration-200 ${
                        isOpen ? 'rotate-180 text-[#2563EB]' : ''
                      }`}
                    />
                  </button>

                  <div
                    id={`faq-panel-${index}`}
                    className={`grid transition-all duration-200 ease-out ${
                      isOpen ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
                    }`}
                  >
                    <div className="overflow-hidden">
                      <div className="px-5 sm:px-6 pb-5 pt-1 pl-[4.25rem] sm:pl-[4.75rem] text-sm text-[#64748B] leading-relaxed border-t border-slate-100">
                        {faq.a}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 8. Contact & Enquiry Section */}
      <section id="enquiry" className="py-16 lg:py-24 bg-white border-t border-[#E2E8F0]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <SectionHeading
            eyebrow="Get in Touch"
            title="Contact &amp; Institutional Enquiry"
            description="Have questions about CampusSync AI? Send us a message and our team will review it."
          />
          <div className="mt-10 max-w-3xl mx-auto">
            <EnquiryForm idPrefix="home-enquiry" />
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
