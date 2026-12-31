import React, { useState } from 'react';
import { ArrowLeft, Headphones, Phone, Mail, MessageCircle, ChevronDown, ChevronUp, Search } from 'lucide-react';

interface HelpViewProps {
  onBack: () => void;
}

export const HelpView: React.FC<HelpViewProps> = ({ onBack }) => {
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [searchQuery, setSearchQuery] = useState('');

  const faqs = [
    {
      q: 'How do I download study materials for offline revision?',
      a: 'Open any folder under Study Material and select the document. Tap the Download icon in the top right to save the notes as a PDF on your device.'
    },
    {
      q: 'What should I do if a live class video does not load?',
      a: 'Check your internet connection, refresh the screen, or switch video quality to Standard. All live classes are also auto-saved under "Recording" within 2 hours.'
    },
    {
      q: 'How are online tests graded?',
      a: 'Assessment questions are evaluated automatically upon clicking "Submit Test". You get instant score breakdown and comprehensive pedagogical rationales.'
    },
    {
      q: 'Can I pay fees using UPI apps (GPay, PhonePe, Paytm)?',
      a: 'Yes, Teachback supports 100% verified instant UPI payments with instant official downloadable receipts.'
    }
  ];

  const filteredFaqs = faqs.filter(
    (f) =>
      f.q.toLowerCase().includes(searchQuery.toLowerCase()) ||
      f.a.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="flex flex-col min-h-screen bg-white">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md px-4 py-3.5 border-b border-slate-100 flex items-center gap-3">
        <button
          onClick={onBack}
          aria-label="Go back"
          className="w-10 h-10 rounded-full bg-slate-100/80 hover:bg-slate-200/80 flex items-center justify-center text-slate-700 active:scale-95 transition-all"
        >
          <ArrowLeft className="w-5 h-5 stroke-[2.2]" />
        </button>

        <div className="flex flex-col">
          <h1 className="text-xl font-extrabold text-slate-900 tracking-tight leading-tight">
            Help & Student Support
          </h1>
          <span className="text-xs text-slate-400 font-medium">
            24/7 Dedicated Academic Assistance
          </span>
        </div>
      </header>

      {/* Main Container */}
      <div className="p-4 flex flex-col gap-5 max-w-lg mx-auto w-full pb-20">
        {/* Support Banner (Lilac theme) */}
        <div className="p-5 rounded-3xl bg-[#F4EDFC] border border-purple-200/70 shadow-xs flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-purple-600 text-white flex items-center justify-center shadow-xs shrink-0">
            <Headphones className="w-6 h-6 stroke-[2]" />
          </div>
          <div>
            <h3 className="font-bold text-purple-950 text-base leading-snug">
              Need immediate help?
            </h3>
            <p className="text-xs text-purple-800 font-medium mt-0.5">
              Our academic advisors are available Monday to Saturday (9 AM - 8 PM).
            </p>
          </div>
        </div>

        {/* Quick Contact Options */}
        <div className="grid grid-cols-3 gap-2.5">
          <a
            href="tel:+91800123456"
            className="p-3.5 rounded-2xl bg-slate-50 hover:bg-slate-100 border border-slate-200/80 flex flex-col items-center text-center gap-1.5 transition-all"
          >
            <Phone className="w-5 h-5 text-purple-600" />
            <span className="text-xs font-bold text-slate-800">Toll Free</span>
          </a>
          <a
            href="mailto:support@teachback.org"
            className="p-3.5 rounded-2xl bg-slate-50 hover:bg-slate-100 border border-slate-200/80 flex flex-col items-center text-center gap-1.5 transition-all"
          >
            <Mail className="w-5 h-5 text-purple-600" />
            <span className="text-xs font-bold text-slate-800">Email Us</span>
          </a>
          <button
            onClick={() => alert('Teachback WhatsApp Student Helpdesk: +91 98765 43210')}
            className="p-3.5 rounded-2xl bg-slate-50 hover:bg-slate-100 border border-slate-200/80 flex flex-col items-center text-center gap-1.5 transition-all"
          >
            <MessageCircle className="w-5 h-5 text-emerald-600" />
            <span className="text-xs font-bold text-slate-800">WhatsApp</span>
          </button>
        </div>

        {/* FAQs */}
        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <h3 className="font-extrabold text-slate-900 text-base">
              Frequently Asked Questions
            </h3>
          </div>

          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search help articles..."
              className="w-full pl-10 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-2xl text-xs focus:outline-none focus:ring-2 focus:ring-purple-400 focus:bg-white"
            />
          </div>

          <div className="flex flex-col gap-2.5 mt-1">
            {filteredFaqs.map((faq, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div
                  key={idx}
                  className="rounded-2xl border border-slate-200 overflow-hidden bg-white shadow-xs"
                >
                  <button
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="w-full p-3.5 text-left flex items-center justify-between gap-2 hover:bg-slate-50 transition-colors"
                  >
                    <span className="font-bold text-slate-800 text-xs sm:text-sm">
                      {faq.q}
                    </span>
                    {isOpen ? (
                      <ChevronUp className="w-4 h-4 text-purple-600 shrink-0" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
                    )}
                  </button>

                  {isOpen && (
                    <div className="px-3.5 pb-3.5 text-xs text-slate-600 leading-relaxed border-t border-slate-100 pt-2.5 bg-slate-50/50">
                      {faq.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
