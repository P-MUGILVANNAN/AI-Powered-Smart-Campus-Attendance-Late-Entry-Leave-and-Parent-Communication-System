import { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  BellRing,
  Bot,
  CheckCircle2,
  Clock,
  FileCheck2,
  QrCode,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react';
import { PublicLayout } from './PublicLayout';
import { api } from '../../services/api';
import { useToastStore } from '../../components/ui/Toast';

export function HomePage() {
  const addToast = useToastStore((s) => s.addToast);
  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    institutionName: '',
    subject: '',
    message: '',
  });
  const [submitting, setSubmitting] = useState(false);

  const handleContact = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await api.post('/enquiries', form);
      addToast('success', 'Enquiry submitted successfully!');
      setForm({ name: '', email: '', phone: '', institutionName: '', subject: '', message: '' });
    } catch {
      addToast('error', 'Failed to submit enquiry. Please check required fields.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <PublicLayout>
      {/* Hero Section */}
      <section className="relative overflow-hidden bg-gradient-to-b from-[#0F172A] via-[#1E293B] to-[#0F172A] text-white py-20 lg:py-28">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
          >
            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#2563EB]/20 border border-[#2563EB]/40 text-xs font-semibold text-[#06B6D4]">
              <Sparkles className="w-3.5 h-3.5" /> Smarter Attendance. Connected Campus.
            </span>
            <h1 className="mt-5 text-4xl sm:text-5xl font-extrabold tracking-tight leading-tight">
              Intelligent Attendance, Gate Tracking & Parent Communication
            </h1>
            <p className="mt-5 text-base sm:text-lg text-slate-300 max-w-xl">
              Unify dynamic QR attendance, campus late-entry monitoring, multi-stage leave approvals,
              digital gate passes, and Scikit-learn shortage predictions in one role-based ERP.
            </p>
            <div className="mt-8 flex flex-wrap gap-4">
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
                Explore Workflows
              </Link>
            </div>
          </motion.div>

          {/* Dashboard Preview Card */}
          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.5, delay: 0.1 }}
            className="bg-slate-900/90 border border-slate-700 rounded-2xl p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between pb-4 border-b border-slate-800">
              <span className="text-xs font-semibold text-slate-300">Live Campus Operations Preview</span>
              <span className="px-2 py-0.5 rounded-full text-[11px] bg-emerald-500/20 text-emerald-400">
                Real-Time Sync
              </span>
            </div>
            <div className="grid grid-cols-2 gap-4 mt-4">
              <div className="p-4 rounded-xl bg-slate-800/70 border border-slate-700">
                <p className="text-xs text-slate-400">QR Session Attendance</p>
                <p className="text-xl font-bold text-white mt-1">Rotating Tokens</p>
                <p className="text-[11px] text-[#06B6D4] mt-1">Server-verified timestamps</p>
              </div>
              <div className="p-4 rounded-xl bg-slate-800/70 border border-slate-700">
                <p className="text-xs text-slate-400">AI Risk Engine</p>
                <p className="text-xl font-bold text-white mt-1">4 Risk Tiers</p>
                <p className="text-[11px] text-amber-400 mt-1">Calibrated shortage alerts</p>
              </div>
              <div className="p-4 rounded-xl bg-slate-800/70 border border-slate-700">
                <p className="text-xs text-slate-400">Late Entry & Gate Pass</p>
                <p className="text-xl font-bold text-white mt-1">One-Time QR</p>
                <p className="text-[11px] text-emerald-400 mt-1">Instant parent alerts</p>
              </div>
              <div className="p-4 rounded-xl bg-slate-800/70 border border-slate-700">
                <p className="text-xs text-slate-400">Role-Based Portals</p>
                <p className="text-xl font-bold text-white mt-1">8 Distinct Roles</p>
                <p className="text-[11px] text-indigo-400 mt-1">Strict tenant isolation</p>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Core Features */}
      <section className="py-16 lg:py-20 max-w-7xl mx-auto px-4 sm:px-6">
        <div className="text-center max-w-2xl mx-auto">
          <h2 className="text-3xl font-bold text-[#0F172A]">Complete Campus Attendance Ecosystem</h2>
          <p className="mt-3 text-[#64748B]">
            Designed for engineering colleges and universities to eliminate manual registers and keep
            parents informed in real time.
          </p>
        </div>

        <div className="mt-12 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[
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
          ].map((feat) => {
            const Icon = feat.icon;
            return (
              <div key={feat.title} className="card-surface p-6 hover:shadow-md transition-shadow">
                <div className="w-10 h-10 rounded-lg bg-blue-50 text-[#2563EB] flex items-center justify-center">
                  <Icon className="w-5 h-5" />
                </div>
                <h3 className="mt-4 text-lg font-semibold text-[#0F172A]">{feat.title}</h3>
                <p className="mt-2 text-sm text-[#64748B] leading-relaxed">{feat.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Role-Based Overview */}
      <section className="py-16 bg-white border-y border-[#E2E8F0]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <h2 className="text-2xl font-bold text-center text-[#0F172A]">
            Tailored Dashboards for Every Stakeholder
          </h2>
          <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {[
              { role: 'College Admin & Super Admin', desc: 'Institution setup, policies, timetables, bulk student import, and campus-wide analytics.' },
              { role: 'HOD & Class Advisor', desc: 'Department attendance monitoring, escalated leave approvals, and student counselling records.' },
              { role: 'Faculty & Security', desc: 'Fast QR/manual classroom attendance, gate entry scanning, and one-time gate pass verification.' },
              { role: 'Students & Parents', desc: 'Live attendance recovery calculator, AI insights, leave applications, and real-time parent alerts.' },
            ].map((item) => (
              <div key={item.role} className="p-5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
                <Users className="w-5 h-5 text-[#4F46E5]" />
                <h3 className="mt-3 font-semibold text-sm text-[#0F172A]">{item.role}</h3>
                <p className="mt-1.5 text-xs text-[#64748B] leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="py-16 max-w-4xl mx-auto px-4 sm:px-6">
        <h2 className="text-2xl font-bold text-center text-[#0F172A]">Frequently Asked Questions</h2>
        <div className="mt-8 space-y-4">
          {[
            {
              q: 'Does CampusSync AI work without paid external AI APIs?',
              a: 'Yes. The ML service runs locally on Python FastAPI using Scikit-learn models and TF-IDF intent classification.',
            },
            {
              q: 'Are campus gate entries separate from classroom attendance?',
              a: 'Yes. Gate entries track campus arrival and late duration, while classroom attendance is recorded per scheduled period by faculty.',
            },
            {
              q: 'What happens if the AI service is temporarily offline?',
              a: 'Core attendance, leave approvals, gate passes, and deterministic attendance recovery calculations continue working normally.',
            },
          ].map((faq) => (
            <div key={faq.q} className="card-surface p-5">
              <h4 className="font-semibold text-sm text-[#0F172A] flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-[#16A34A] shrink-0" />
                {faq.q}
              </h4>
              <p className="mt-2 text-sm text-[#64748B] pl-6">{faq.a}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Contact & Enquiry Form */}
      <section className="py-16 bg-white border-t border-[#E2E8F0]">
        <div className="max-w-3xl mx-auto px-4 sm:px-6">
          <div className="text-center">
            <h2 className="text-2xl font-bold text-[#0F172A]">Contact & Institutional Enquiry</h2>
            <p className="mt-2 text-sm text-[#64748B]">
              Have questions about CampusSync AI? Send us a message and our team will review it.
            </p>
          </div>
          <form onSubmit={handleContact} className="mt-8 card-surface p-6 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <input
                required
                placeholder="Full Name *"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="px-3.5 py-2.5 text-sm rounded-lg border border-[#E2E8F0] focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
              />
              <input
                required
                type="email"
                placeholder="Email Address *"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="px-3.5 py-2.5 text-sm rounded-lg border border-[#E2E8F0] focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
              />
              <input
                placeholder="Phone Number"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="px-3.5 py-2.5 text-sm rounded-lg border border-[#E2E8F0] focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
              />
              <input
                placeholder="Institution / College Name"
                value={form.institutionName}
                onChange={(e) => setForm({ ...form, institutionName: e.target.value })}
                className="px-3.5 py-2.5 text-sm rounded-lg border border-[#E2E8F0] focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
              />
            </div>
            <input
              required
              placeholder="Subject *"
              value={form.subject}
              onChange={(e) => setForm({ ...form, subject: e.target.value })}
              className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#E2E8F0] focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
            />
            <textarea
              required
              rows={4}
              placeholder="Your message *"
              value={form.message}
              onChange={(e) => setForm({ ...form, message: e.target.value })}
              className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#E2E8F0] focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
            />
            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 rounded-lg bg-[#2563EB] hover:bg-blue-700 text-white font-semibold text-sm disabled:opacity-50"
            >
              {submitting ? 'Submitting...' : 'Submit Enquiry'}
            </button>
          </form>
        </div>
      </section>
    </PublicLayout>
  );
}
