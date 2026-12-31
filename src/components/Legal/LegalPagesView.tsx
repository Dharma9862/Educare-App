import React, { useState } from 'react';
import { ArrowLeft, Shield, FileText, CreditCard, Cookie, Users, ExternalLink } from 'lucide-react';

export type LegalDocKey = 'privacy' | 'terms' | 'refund' | 'cookies' | 'guidelines';

interface LegalPagesViewProps {
  initialTab?: LegalDocKey;
  onBack: () => void;
}

const LEGAL_TABS: { key: LegalDocKey; label: string; href: string; icon: React.ReactNode }[] = [
  { key: 'privacy', label: 'Privacy Policy', href: '/privacy_policy.html', icon: <Shield className="w-3.5 h-3.5" /> },
  { key: 'terms', label: 'Terms of Service', href: '/terms.html', icon: <FileText className="w-3.5 h-3.5" /> },
  { key: 'refund', label: 'Refund Policy', href: '/refund_policy.html', icon: <CreditCard className="w-3.5 h-3.5" /> },
  { key: 'cookies', label: 'Cookie Policy', href: '/cookie_policy.html', icon: <Cookie className="w-3.5 h-3.5" /> },
  { key: 'guidelines', label: 'Guidelines', href: '/community_guidelines.html', icon: <Users className="w-3.5 h-3.5" /> }
];

export const LegalPagesView: React.FC<LegalPagesViewProps> = ({
  initialTab = 'privacy',
  onBack
}) => {
  const [activeTab, setActiveTab] = useState<LegalDocKey>(initialTab);
  const currentTab = LEGAL_TABS.find((t) => t.key === activeTab) || LEGAL_TABS[0];

  return (
    <div className="flex flex-col min-h-screen bg-slate-50">
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md px-4 py-3.5 border-b border-slate-100 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            onClick={onBack}
            aria-label="Go back"
            className="w-10 h-10 rounded-full bg-slate-100/80 hover:bg-slate-200/80 flex items-center justify-center text-slate-700 active:scale-95 transition-all"
          >
            <ArrowLeft className="w-5 h-5 stroke-[2.2]" />
          </button>
          <div className="flex flex-col">
            <h1 className="text-lg font-extrabold text-slate-900 tracking-tight leading-tight">
              Legal & Policies
            </h1>
            <span className="text-xs text-slate-400 font-medium">
              Educare Compliance & Terms
            </span>
          </div>
        </div>

        <a
          href={currentTab.href}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-purple-50 hover:bg-purple-100 text-purple-700 text-xs font-bold transition-colors"
        >
          <span>Open HTML</span>
          <ExternalLink className="w-3.5 h-3.5" />
        </a>
      </header>

      <div className="p-4 max-w-lg mx-auto w-full flex flex-col gap-4 pb-20">
        {/* Scrollable Legal Tabs */}
        <div className="flex gap-2 overflow-x-auto pb-1">
          {LEGAL_TABS.map((tab) => {
            const isActive = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                onClick={() => setActiveTab(tab.key)}
                className={`flex items-center gap-1.5 px-3.5 py-2 rounded-2xl text-xs font-bold shrink-0 transition-all border ${
                  isActive
                    ? 'bg-purple-600 text-white border-purple-600 shadow-xs'
                    : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                }`}
              >
                {tab.icon}
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Document Content */}
        <div className="bg-white rounded-3xl p-5 border border-slate-200/80 shadow-xs flex flex-col gap-4 text-xs sm:text-sm text-slate-600 leading-relaxed text-justify">
          {activeTab === 'privacy' && (
            <>
              <div>
                <h2 className="text-lg font-extrabold text-slate-900">Privacy Policy</h2>
                <p className="text-[11px] text-slate-400 mt-0.5">Last updated: December 30, 2026</p>
              </div>
              <p>
                Educare respects your privacy and is committed to protecting your personal information across our web and mobile platforms.
              </p>
              <div>
                <h3 className="font-bold text-slate-800 mb-1">1. Information We Collect</h3>
                <p>Account details you provide (name, email, role, roll number, target exam), classroom activity, test submissions, homework, and fee receipts.</p>
              </div>
              <div>
                <h3 className="font-bold text-slate-800 mb-1">2. How We Use Information</h3>
                <p>Used strictly to authenticate your account, deliver classes and study materials, grade assessments, and provide academic support.</p>
              </div>
              <div>
                <h3 className="font-bold text-slate-800 mb-1">3. Security & Retention</h3>
                <p>Passwords are protected with salted scrypt hashing, sessions expire automatically, and we never sell personal data to third parties.</p>
              </div>
              <div>
                <h3 className="font-bold text-slate-800 mb-1">4. Contact</h3>
                <p>For privacy requests or data deletion, contact <strong>support@educare.org</strong>.</p>
              </div>
            </>
          )}

          {activeTab === 'terms' && (
            <>
              <div>
                <h2 className="text-lg font-extrabold text-slate-900">Terms of Service</h2>
                <p className="text-[11px] text-slate-400 mt-0.5">Last updated: December 30, 2026</p>
              </div>
              <p>
                By accessing or using Educare, you agree to comply with these Terms of Service.
              </p>
              <div>
                <h3 className="font-bold text-slate-800 mb-1">1. User Accounts</h3>
                <p>You are responsible for safeguarding your login credentials and for all activity under your account.</p>
              </div>
              <div>
                <h3 className="font-bold text-slate-800 mb-1">2. Intellectual Property</h3>
                <p>Study notes, recordings, and tests are licensed for personal learning only and may not be commercially redistributed without permission.</p>
              </div>
              <div>
                <h3 className="font-bold text-slate-800 mb-1">3. Prohibited Conduct</h3>
                <p>Disrupting live sessions, unauthorized API scraping, or sharing abusive content may result in account suspension.</p>
              </div>
            </>
          )}

          {activeTab === 'refund' && (
            <>
              <div>
                <h2 className="text-lg font-extrabold text-slate-900">Refund & Cancellation Policy</h2>
                <p className="text-[11px] text-slate-400 mt-0.5">Last updated: December 30, 2026</p>
              </div>
              <div>
                <h3 className="font-bold text-slate-800 mb-1">1. Fee Receipts</h3>
                <p>Every completed fee installment issues a unique receipt number for tracking and verification.</p>
              </div>
              <div>
                <h3 className="font-bold text-slate-800 mb-1">2. Duplicate & Error Refunds</h3>
                <p>Duplicate charges or technical billing errors are eligible for a full refund within 7 business days when reported with your receipt number.</p>
              </div>
              <div>
                <h3 className="font-bold text-slate-800 mb-1">3. Processing Timeline</h3>
                <p>Approved refunds are returned to the original payment method within 5–10 business days.</p>
              </div>
            </>
          )}

          {activeTab === 'cookies' && (
            <>
              <div>
                <h2 className="text-lg font-extrabold text-slate-900">Cookie & Storage Policy</h2>
                <p className="text-[11px] text-slate-400 mt-0.5">Last updated: December 30, 2026</p>
              </div>
              <div>
                <h3 className="font-bold text-slate-800 mb-1">1. Essential Storage Only</h3>
                <p>Educare stores your session token in browser local storage solely to keep you signed in across page reloads.</p>
              </div>
              <div>
                <h3 className="font-bold text-slate-800 mb-1">2. No Ad Tracking</h3>
                <p>We do not use third-party advertising cookies or behavioral tracking networks.</p>
              </div>
            </>
          )}

          {activeTab === 'guidelines' && (
            <>
              <div>
                <h2 className="text-lg font-extrabold text-slate-900">Community & Academic Guidelines</h2>
                <p className="text-[11px] text-slate-400 mt-0.5">Last updated: December 30, 2026</p>
              </div>
              <div>
                <h3 className="font-bold text-slate-800 mb-1">1. Respectful Communication</h3>
                <p>Maintain respectful, constructive dialogue with teachers and fellow learners in chat and live classes.</p>
              </div>
              <div>
                <h3 className="font-bold text-slate-800 mb-1">2. Academic Honesty</h3>
                <p>Submit your own work for homework and assessments without cheating or impersonation.</p>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
