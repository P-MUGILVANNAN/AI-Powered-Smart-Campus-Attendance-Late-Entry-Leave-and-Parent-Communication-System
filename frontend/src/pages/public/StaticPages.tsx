import { PublicLayout } from './PublicLayout';
import { HomePage } from './HomePage';

export function AboutPage() {
  return (
    <PublicLayout>
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-16 space-y-6">
        <h1 className="text-3xl font-bold text-[#0F172A]">About CampusSync AI</h1>
        <p className="text-[#64748B] leading-relaxed">
          CampusSync AI is an end-to-end Smart Campus Attendance, Late Entry, Leave, and Parent
          Communication platform designed to modernize academic operations. By combining MERN
          architecture with a dedicated Python FastAPI machine learning microservice, institutions
          gain real-time visibility into attendance trends while keeping students and parents
          proactively connected.
        </p>
        <div className="card-surface p-6 space-y-3">
          <h2 className="text-lg font-semibold">Core Principles</h2>
          <ul className="list-disc pl-5 text-sm text-[#64748B] space-y-1.5">
            <li>Transparent attendance calculation policies with zero hidden adjustments.</li>
            <li>Strict role-based access control and institution-level data isolation.</li>
            <li>Ethical AI assistance that supports human advisors rather than imposing automated penalties.</li>
          </ul>
        </div>
      </div>
    </PublicLayout>
  );
}

export function FeaturesPage() {
  return <HomePage />;
}

export function HowItWorksPage() {
  return (
    <PublicLayout>
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-16">
        <h1 className="text-3xl font-bold text-[#0F172A]">How CampusSync AI Works</h1>
        <div className="mt-8 grid grid-cols-1 md:grid-cols-2 gap-6">
          {[
            {
              step: '1. Academic & Timetable Setup',
              desc: 'College Admins configure departments, programmes, semesters, sections, subjects, and conflict-free weekly timetables.',
            },
            {
              step: '2. Classroom & QR Attendance',
              desc: 'Faculty start manual or rotating QR sessions linked to scheduled periods. Finalized sessions trigger parent absence alerts.',
            },
            {
              step: '3. Gate Entry, Leave & Gate Passes',
              desc: 'Security records campus arrivals and late entries; students apply for leaves and early exits with multi-stage approvals.',
            },
            {
              step: '4. AI Risk Prediction & Reports',
              desc: 'Scikit-learn models evaluate attendance trajectories, flag shortages early, and export PDF/Excel/CSV reports.',
            },
          ].map((item) => (
            <div key={item.step} className="card-surface p-6">
              <h3 className="font-bold text-[#2563EB]">{item.step}</h3>
              <p className="mt-2 text-sm text-[#64748B]">{item.desc}</p>
            </div>
          ))}
        </div>
      </div>
    </PublicLayout>
  );
}

export function ContactPage() {
  return <HomePage />;
}

export function PrivacyPolicyPage() {
  return (
    <PublicLayout>
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-16 space-y-4">
        <h1 className="text-3xl font-bold text-[#0F172A]">Privacy Policy</h1>
        <p className="text-sm text-[#64748B] leading-relaxed">
          CampusSync AI processes student, faculty, and parent records strictly for academic
          attendance, leave administration, campus gate safety, and authorized parent communication.
          Raw biometric data is never stored, continuous student location tracking is never
          performed, and confidential counselling notes are restricted to authorized advisors and HODs.
        </p>
      </div>
    </PublicLayout>
  );
}

export function TermsPage() {
  return (
    <PublicLayout>
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-16 space-y-4">
        <h1 className="text-3xl font-bold text-[#0F172A]">Terms & Conditions</h1>
        <p className="text-sm text-[#64748B] leading-relaxed">
          Access to CampusSync AI is restricted to authorized institutional users. Accounts are
          provisioned by institution administrators, and all actions are subject to institutional
          attendance policies and audit logging.
        </p>
      </div>
    </PublicLayout>
  );
}
