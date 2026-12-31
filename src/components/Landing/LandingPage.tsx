import React from 'react';
import {
  GraduationCap,
  Video,
  PlayCircle,
  IndianRupee,
  BookOpen,
  FileCheck2,
  MessageSquare,
  ClipboardCheck,
  Headphones,
  ArrowRight,
  CheckCircle2,
  Sparkles,
  Smartphone,
  ShieldCheck,
  Lock,
  Award,
  Star,
  Quote
} from 'lucide-react';
import { LegalDocKey } from '../Legal/LegalPagesView';
import { api } from '../../services/api';

interface LandingPageProps {
  onOpenLogin: () => void;
  onOpenSignup: () => void;
  onOpenOwner: () => void;
  onOpenLegal: (tab: LegalDocKey) => void;
}

const GooglePlayBadge: React.FC<{ className?: string }> = ({ className = '' }) => (
  <a
    href="#download-app"
    onClick={(e) => {
      e.preventDefault();
      const el = document.getElementById('download-app');
      el?.scrollIntoView({ behavior: 'smooth' });
    }}
    aria-label="Get it on Google Play"
    className={`inline-flex items-center gap-3 px-5 py-2.5 rounded-2xl bg-slate-950 hover:bg-slate-800 text-white border border-slate-700 shadow-lg transition-all active:scale-[0.98] ${className}`}
  >
    {/* Official Google Play Multicolor Triangle SVG */}
    <svg className="w-7 h-7 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path fill="#4285F4" d="M3.61 1.814L13.793 12 3.61 22.186a1.77 1.77 0 0 1-.61-1.352V3.166c0-.52.232-.998.61-1.352Z" />
      <path fill="#34A853" d="M17.305 8.488L13.793 12l3.512 3.512 3.967-2.264c.728-.416.728-1.08 0-1.496l-3.967-2.264Z" />
      <path fill="#FBBC05" d="M3.61 22.186L13.793 12l3.512 3.512-11.96 6.826c-.673.384-1.31.264-1.735-.152Z" />
      <path fill="#EA4335" d="M17.305 8.488L5.345 1.662c-.425-.416-1.062-.536-1.735-.152L13.793 12l3.512-3.512Z" />
    </svg>
    <div className="flex flex-col text-left leading-tight">
      <span className="text-[10px] uppercase tracking-wider text-slate-300 font-semibold">
        GET IT ON
      </span>
      <span className="text-base font-extrabold tracking-tight text-white">
        Google Play
      </span>
    </div>
  </a>
);

export const LandingPage: React.FC<LandingPageProps> = ({
  onOpenLogin,
  onOpenSignup,
  onOpenOwner,
  onOpenLegal
}) => {
  const [appLinks, setAppLinks] = React.useState<{ playStoreUrl: string; apkDownloadUrl: string }>({
    playStoreUrl: '',
    apkDownloadUrl: ''
  });

  React.useEffect(() => {
    api.getAppLinks().then(setAppLinks).catch(() => {});
  }, []);

  const features = [
    {
      title: 'Live Class',
      desc: 'Interactive real-time sessions with whiteboard streaming and hand-raise.',
      bg: 'bg-[#FFECE8]',
      text: 'text-[#A8483B]',
      icon: <Video className="w-6 h-6" />
    },
    {
      title: 'Recording',
      desc: 'Watch archived lectures anytime with chapter markers and speed control.',
      bg: 'bg-[#FFECE8]',
      text: 'text-[#A8483B]',
      icon: <PlayCircle className="w-6 h-6" />
    },
    {
      title: 'Fees',
      desc: 'Track tuition installments and download verified payment receipts.',
      bg: 'bg-[#DDF6E8]',
      text: 'text-[#1E7E4E]',
      icon: <IndianRupee className="w-6 h-6" />
    },
    {
      title: 'Study Material',
      desc: 'Organized folders, topics, and ruled-paper smart notes with TTS.',
      bg: 'bg-[#E8F0FE]',
      text: 'text-[#3459AD]',
      icon: <BookOpen className="w-6 h-6" />
    },
    {
      title: 'Test',
      desc: 'Timed online mock exams with instant scoring and answer review.',
      bg: 'bg-[#DDF6E8]',
      text: 'text-[#1E7E4E]',
      icon: <FileCheck2 className="w-6 h-6" />
    },
    {
      title: 'Chat',
      desc: 'Collaborate directly with instructors and peers in classroom discussions.',
      bg: 'bg-[#EBF0FE]',
      text: 'text-[#3459AD]',
      icon: <MessageSquare className="w-6 h-6" />
    },
    {
      title: 'Homework',
      desc: 'Manage assignments, upload solutions, and view teacher feedback.',
      bg: 'bg-[#F4EDFC]',
      text: 'text-[#6434A3]',
      icon: <ClipboardCheck className="w-6 h-6" />
    },
    {
      title: 'Help',
      desc: 'Quick FAQs and dedicated academic assistance whenever you need it.',
      bg: 'bg-[#F4EDFC]',
      text: 'text-[#6434A3]',
      icon: <Headphones className="w-6 h-6" />
    }
  ];

  const testimonials = [
    {
      name: 'Ananya Verma',
      role: 'Middle School Teacher Aspirant',
      avatar: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=200&q=80',
      quote: 'The ruled-paper study notes with yellow highlights and voice narration made my daily revision effortless.',
      stars: 5
    },
    {
      name: 'Prof. R. K. Sharma',
      role: 'Senior Faculty · Pedagogy',
      avatar: 'https://images.unsplash.com/photo-1560250097-0b93528c311a?auto=format&fit=crop&w=200&q=80',
      quote: 'Having a separate Teacher portal to upload notes, grade homework, and answer doubts saves hours every week.',
      stars: 5
    },
    {
      name: 'Rahul Mehta',
      role: 'Primary Teacher Candidate',
      avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=200&q=80',
      quote: 'Timed mock tests and instant explanations helped me spot weak areas and boost my confidence before exams.',
      stars: 5
    },
    {
      name: 'Dr. Anita Desai',
      role: 'Educator & Course Mentor',
      avatar: 'https://images.unsplash.com/photo-1580489944761-15a19d654956?auto=format&fit=crop&w=200&q=80',
      quote: 'Live classes, recorded lectures, and fee receipts all live cleanly in one place without clutter.',
      stars: 5
    }
  ];

  const trustPillars = [
    {
      icon: <ShieldCheck className="w-5 h-5 text-emerald-600" />,
      title: 'Role-Separated Portals',
      subtitle: 'Dedicated Student & Teacher workspaces'
    },
    {
      icon: <Lock className="w-5 h-5 text-purple-600" />,
      title: 'Encrypted Sessions',
      subtitle: 'Salted password hashing & CSP protection'
    },
    {
      icon: <Award className="w-5 h-5 text-amber-600" />,
      title: 'Verified Receipts',
      subtitle: 'Instant fee tracking & official records'
    },
    {
      icon: <Smartphone className="w-5 h-5 text-indigo-600" />,
      title: 'Web & Android App',
      subtitle: 'Learn anywhere on desktop or mobile'
    }
  ];

  const showcases = [
    {
      title: 'Interactive Live Classrooms',
      desc: 'Connect teachers and students seamlessly with live sessions, instant Q&A, and classroom switching.',
      image: 'https://images.unsplash.com/photo-1524178232363-1fb2b075b655?auto=format&fit=crop&w=900&q=80',
      tag: 'Live Teaching'
    },
    {
      title: 'Smart Ruled-Paper Study Notes',
      desc: 'Organize subjects into folders and read highlighted handwritten-style notes with built-in voice narration.',
      image: 'https://images.unsplash.com/photo-1456513080510-7bf3a84b82f8?auto=format&fit=crop&w=900&q=80',
      tag: 'Study Material'
    },
    {
      title: 'Tests, Homework & Doubt Solving',
      desc: 'Practice with timed assessments, submit assignments online, and resolve academic doubts fast.',
      image: 'https://images.unsplash.com/photo-1523240795612-9a054b0db644?auto=format&fit=crop&w=900&q=80',
      tag: 'Exam Prep'
    }
  ];

  const rotatingWords = ['Educare', 'Live Classes', 'Smart Notes', 'AI Doubts', 'Online Tests'];
  const [wordIdx, setWordIdx] = React.useState(0);

  React.useEffect(() => {
    const timer = window.setInterval(() => {
      setWordIdx((prev) => (prev + 1) % rotatingWords.length);
    }, 2400);
    return () => window.clearInterval(timer);
  }, []);

  const heroHeadline = 'Teach, Learn & Grow Together with';

  return (
    <div className="min-h-screen bg-white text-slate-800 flex flex-col">
      {/* Sticky Navbar */}
      <header className="sticky top-0 z-40 bg-white/90 backdrop-blur-md border-b border-slate-100">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-3.5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <img
              src={`${(import.meta as any).env?.BASE_URL || '/'}logo.png`}
              alt="Educare Logo"
              className="w-10 h-10 rounded-2xl object-cover shadow-sm"
            />
            <span className="text-xl font-extrabold text-slate-900 tracking-tight">
              Educare
            </span>
          </div>

          <nav className="hidden md:flex items-center gap-7 text-sm font-semibold text-slate-600">
            <a href="#features" className="hover:text-purple-700 transition-colors">Features</a>
            <a href="#plans" className="hover:text-purple-700 transition-colors">Plans</a>
            <a href="#showcase" className="hover:text-purple-700 transition-colors">Classroom</a>
            <a href="#download-app" className="hover:text-purple-700 transition-colors">Download App</a>
          </nav>

          <div className="flex items-center gap-2.5">
            <button
              onClick={onOpenLogin}
              className="px-4 py-2 rounded-xl text-sm font-bold text-slate-700 hover:bg-slate-100 transition-colors"
            >
              Sign In
            </button>
            <button
              onClick={onOpenSignup}
              className="px-4 py-2 rounded-xl text-sm font-bold bg-[#7C65F8] hover:bg-purple-700 text-white shadow-sm transition-all active:scale-95"
            >
              Get Started
            </button>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="bg-gradient-to-b from-[#EDE9FE]/60 via-white to-white py-12 sm:py-20">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-2 gap-10 items-center">
          <div className="flex flex-col gap-5">
            <div className="inline-flex items-center gap-1.5 self-start px-3.5 py-1.5 rounded-full bg-purple-100 text-purple-700 text-xs font-bold">
              <Sparkles className="w-3.5 h-3.5 fill-purple-600" />
              <span>Modern Online Teaching & Learning Platform</span>
            </div>

            <h1 className="text-4xl sm:text-5xl font-extrabold text-slate-900 tracking-tight leading-[1.16]">
              <span aria-label={heroHeadline}>
                {heroHeadline.split('').map((ch, idx) => (
                  <span
                    key={idx}
                    className="animate-letter-ltr"
                    style={{ animationDelay: `${idx * 32}ms` }}
                  >
                    {ch === ' ' ? '\u00A0' : ch}
                  </span>
                ))}
              </span>{' '}
              <span className="inline-block overflow-hidden align-bottom h-[1.22em]">
                <span
                  key={rotatingWords[wordIdx]}
                  className="text-[#7C65F8] animate-word-up"
                >
                  {rotatingWords[wordIdx]}
                </span>
              </span>
            </h1>

            <p className="text-base sm:text-lg text-slate-600 leading-relaxed max-w-xl text-justify">
              An all-in-one digital classroom for live classes, recorded lectures, smart ruled-paper study notes, timed tests, homework, and fee management — built for Web and Android.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                onClick={onOpenSignup}
                className="px-6 py-3.5 rounded-2xl bg-[#7C65F8] hover:bg-purple-700 text-white font-bold text-sm shadow-md flex items-center gap-2 active:scale-95 transition-all"
              >
                <span>Create Free Account</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <GooglePlayBadge />
            </div>

            <div className="flex flex-wrap items-center gap-5 pt-2 text-xs font-semibold text-slate-500">
              <span className="flex items-center gap-1.5">
                <Star className="w-4 h-4 fill-amber-400 text-amber-400" />
                <strong className="text-slate-800">4.9/5</strong> Rating
              </span>
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                1 Lakh+ Registered Users &amp; Institutions
              </span>
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                Android &amp; Web
              </span>
            </div>
          </div>

          <div className="relative">
            <div className="rounded-3xl overflow-hidden shadow-2xl border border-slate-200/80 bg-slate-100 aspect-[4/3]">
              <img
                src="https://images.unsplash.com/photo-1522202176988-66273c2fd55f?auto=format&fit=crop&w=1000&q=80"
                alt="Students and teachers collaborating on Educare"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Trust & Credibility Bar */}
      <section className="py-10 bg-white border-t border-slate-100">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 flex flex-col gap-6">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 p-5 rounded-3xl bg-gradient-to-r from-[#EDE9FE]/70 via-purple-50 to-emerald-50/70 border border-purple-200/60">
            <div className="flex flex-col text-center sm:text-left">
              <span className="text-xs font-bold uppercase tracking-wider text-purple-700">
                Trusted Across Education
              </span>
              <h2 className="text-lg sm:text-xl font-extrabold text-slate-900 mt-0.5">
                Trusted &amp; Registered by Over 1,00,000+ (1 Lakh+) Institutions, Students &amp; Teachers
              </h2>
            </div>

            <div className="flex items-center gap-3 px-4 py-2.5 rounded-2xl bg-white border border-amber-200/80 shadow-xs shrink-0">
              <div className="flex items-center gap-0.5">
                {[1, 2, 3, 4, 5].map((s) => (
                  <Star key={s} className="w-4 h-4 fill-amber-400 text-amber-400" />
                ))}
              </div>
              <div className="flex flex-col leading-tight">
                <span className="text-sm font-black text-slate-900">4.9 / 5.0</span>
                <span className="text-[11px] text-slate-500 font-semibold">Happy Students &amp; Teachers</span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {trustPillars.map((pillar) => (
              <div
                key={pillar.title}
                className="p-4 rounded-2xl bg-slate-50/80 border border-slate-200/70 flex items-center gap-3"
              >
                <div className="w-10 h-10 rounded-xl bg-white border border-slate-100 shadow-xs flex items-center justify-center shrink-0">
                  {pillar.icon}
                </div>
                <div className="min-w-0">
                  <h3 className="text-xs sm:text-sm font-extrabold text-slate-900 truncate">
                    {pillar.title}
                  </h3>
                  <p className="text-[11px] text-slate-500 truncate">
                    {pillar.subtitle}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 8 Core Modules Section */}
      <section id="features" className="py-14 sm:py-20 bg-slate-50/70 border-y border-slate-100">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 flex flex-col gap-10">
          <div className="text-center max-w-2xl mx-auto">
            <h2 className="text-3xl font-extrabold text-slate-900 tracking-tight">
              Everything You Need in One Classroom
            </h2>
            <p className="text-sm sm:text-base text-slate-500 mt-2">
              Eight integrated modules designed for effortless daily teaching and focused student revision.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {features.map((f) => (
              <div
                key={f.title}
                className="p-5 rounded-3xl bg-white border border-slate-200/70 shadow-xs hover:shadow-md transition-all flex flex-col gap-3"
              >
                <div className={`w-12 h-12 rounded-2xl ${f.bg} ${f.text} flex items-center justify-center`}>
                  {f.icon}
                </div>
                <h3 className="font-extrabold text-slate-900 text-base">
                  {f.title}
                </h3>
                <p className="text-xs sm:text-sm text-slate-500 leading-relaxed">
                  {f.desc}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Visual Showcase with URL Images */}
      <section id="showcase" className="py-14 sm:py-20">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 flex flex-col gap-10">
          <div className="text-center max-w-2xl mx-auto">
            <h2 className="text-3xl font-extrabold text-slate-900 tracking-tight">
              Built for Real Classrooms
            </h2>
            <p className="text-sm sm:text-base text-slate-500 mt-2">
              From structured study folders to live discussions and instant test evaluations.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {showcases.map((item) => (
              <div
                key={item.title}
                className="rounded-3xl bg-white border border-slate-200/80 overflow-hidden shadow-xs hover:shadow-lg transition-all flex flex-col"
              >
                <div className="aspect-[16/10] bg-slate-100 overflow-hidden">
                  <img
                    src={item.image}
                    alt={item.title}
                    className="w-full h-full object-cover hover:scale-105 transition-transform duration-300"
                  />
                </div>
                <div className="p-5 flex flex-col gap-2">
                  <span className="self-start px-2.5 py-0.5 rounded-full bg-purple-50 text-purple-700 text-[11px] font-bold">
                    {item.tag}
                  </span>
                  <h3 className="font-extrabold text-slate-900 text-base">
                    {item.title}
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-500 leading-relaxed">
                    {item.desc}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Animated Testimonials Section */}
      <section className="py-14 sm:py-20 bg-slate-50/80 border-t border-slate-100 overflow-hidden">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 mb-10 text-center">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-50 border border-amber-200/70 text-amber-700 text-xs font-bold mb-3">
            <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
            <span>4.9/5 Rated · Happy Students, Teachers &amp; 1 Lakh+ Institutions</span>
          </div>
          <h2 className="text-3xl font-extrabold text-slate-900 tracking-tight">
            Trusted Stories from Our Community
          </h2>
          <p className="text-sm text-slate-500 mt-2">
            Hover over any card to pause and read.
          </p>
        </div>

        <div className="relative w-full overflow-hidden">
          <div className="animate-marquee gap-5 px-4">
            {[...testimonials, ...testimonials].map((t, idx) => (
              <div
                key={`${t.name}-${idx}`}
                className="w-80 sm:w-96 shrink-0 p-6 rounded-3xl bg-white border border-slate-200/80 shadow-xs hover:shadow-md hover:border-purple-300 transition-all flex flex-col justify-between gap-4"
              >
                <div className="flex flex-col gap-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-0.5">
                      {Array.from({ length: t.stars }).map((_, sIdx) => (
                        <Star key={sIdx} className="w-4 h-4 fill-amber-400 text-amber-400" />
                      ))}
                    </div>
                    <Quote className="w-5 h-5 text-purple-200" />
                  </div>
                  <p className="text-sm text-slate-700 leading-relaxed">
                    &ldquo;{t.quote}&rdquo;
                  </p>
                </div>

                <div className="flex items-center gap-3 pt-3 border-t border-slate-100">
                  <img
                    src={t.avatar}
                    alt={t.name}
                    className="w-10 h-10 rounded-full object-cover border border-slate-200"
                  />
                  <div>
                    <h4 className="text-sm font-extrabold text-slate-900 leading-tight">
                      {t.name}
                    </h4>
                    <span className="text-xs text-slate-500 font-medium">
                      {t.role}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* High-Converting Teacher Attraction & Signup Showcase */}
      <section className="py-14 sm:py-20 bg-slate-950 text-white border-t border-slate-800">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 flex flex-col gap-10">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div className="max-w-2xl">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30 text-xs font-bold">
                <Sparkles className="w-3.5 h-3.5" />
                Built for Teachers &amp; Coaching Institutes
              </span>
              <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight mt-3 leading-tight">
                Launch Your Online Classroom &amp; <span className="text-emerald-400">Earn Money Teaching</span>
              </h2>
              <p className="text-sm sm:text-base text-slate-300 mt-2.5 leading-relaxed">
                Everything a modern educator needs in one place — zero coding, instant 10-digit private Class IDs, HD live streaming, and built-in course monetization.
              </p>
            </div>
            <button
              onClick={onOpenSignup}
              className="self-start lg:self-auto px-6 py-3.5 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-extrabold text-sm shadow-xl flex items-center gap-2 active:scale-95 transition-all shrink-0 cursor-pointer"
            >
              <span>Join as a Teacher — Free</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {[
              {
                title: 'HD Live Studio & Screen Share',
                desc: 'Stream live with real camera, mic & speaker adjustments, interactive whiteboard, professional pen tools, and PDF/DOC import.',
                badge: 'Live Streaming',
                color: 'from-indigo-600/25 to-purple-600/15 border-indigo-500/30'
              },
              {
                title: 'Sell Paid Courses & Earn',
                desc: 'Create paid courses in seconds, set your own price in ₹, promote via WhatsApp, and track every sale & rupee earned.',
                badge: 'Monetization',
                color: 'from-emerald-600/25 to-teal-600/15 border-emerald-500/30'
              },
              {
                title: 'Auto-Save Live Recordings',
                desc: 'Record every live session and save it directly into your Class Recordings folder with optimized video playback.',
                badge: '24/7 Replay',
                color: 'from-rose-600/25 to-orange-600/15 border-rose-500/30'
              },
              {
                title: 'View as Student Preview',
                desc: 'Preview your exact student dashboard and classroom experience in one click before publishing content.',
                badge: 'Teacher Tools',
                color: 'from-amber-600/25 to-yellow-600/15 border-amber-500/30'
              },
              {
                title: 'Manual & Bulk Test Upload',
                desc: 'Build multi-question timed exams manually or upload entire question banks in bulk using CSV, JSON, or text blocks.',
                badge: 'Assessments',
                color: 'from-cyan-600/25 to-blue-600/15 border-cyan-500/30'
              },
              {
                title: 'Private 10-Digit Class ID',
                desc: 'Every classroom gets a unique random 10-digit ID you can share via WhatsApp, Email, or Copy — completely private until students join.',
                badge: 'Secure & Fast',
                color: 'from-fuchsia-600/25 to-purple-600/15 border-fuchsia-500/30'
              }
            ].map((item) => (
              <div
                key={item.title}
                className={`p-5 rounded-3xl bg-gradient-to-br ${item.color} border flex flex-col gap-2.5 hover:scale-[1.01] transition-transform`}
              >
                <span className="self-start px-2.5 py-0.5 rounded-full bg-white/10 text-[10px] font-bold uppercase tracking-wider text-white">
                  {item.badge}
                </span>
                <h3 className="text-base font-extrabold text-white leading-snug">{item.title}</h3>
                <p className="text-xs text-slate-300 leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>

          <div className="p-6 rounded-3xl bg-gradient-to-r from-[#7C65F8]/30 via-indigo-600/20 to-emerald-500/20 border border-white/15 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div>
              <p className="text-base font-extrabold text-white">Ready to build your digital academy?</p>
              <p className="text-xs text-slate-300 mt-0.5">
                Start with the Free Starter plan — upgrade anytime with Monthly or Annual (-20%) plans &amp; coupon codes.
              </p>
            </div>
            <button
              onClick={onOpenSignup}
              className="px-6 py-3 rounded-2xl bg-white hover:bg-slate-100 text-slate-950 text-xs font-extrabold shadow-md shrink-0 cursor-pointer"
            >
              Create Teacher Account
            </button>
          </div>
        </div>
      </section>

      {/* Plans & Storage Section */}
      <section id="plans" className="py-14 sm:py-20 bg-white border-t border-slate-100">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 flex flex-col gap-10">
          <div className="text-center max-w-2xl mx-auto">
            <span className="px-3 py-1 rounded-full bg-purple-50 text-purple-700 text-xs font-bold">
              Flexible Plans &amp; Storage
            </span>
            <h2 className="text-3xl font-extrabold text-slate-900 tracking-tight mt-3">
              Choose the Right Plan for Your Classroom
            </h2>
            <p className="text-sm sm:text-base text-slate-500 mt-2">
              Start free or scale up with Brotli-compressed video &amp; PDF storage and full teaching tools.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[
              {
                name: 'Free Starter',
                price: '₹0',
                period: '/ month',
                storage: '1 GB Storage per Class',
                highlight: false,
                items: ['Study Material (PDF, Image, Smart Notes)', 'Classroom Chat & Discussions', 'Homework Assignments', 'Up to 10 MB per file (Brotli compressed)']
              },
              {
                name: 'Pro Educator',
                price: '₹399',
                period: '/ month',
                storage: '10 GB Storage per Class',
                highlight: true,
                items: ['Everything in Starter', 'Live Interactive Classes', 'Video Lectures & Recordings', 'Timed Online Tests & Auto-Grading']
              },
              {
                name: 'Institution Enterprise',
                price: '₹999',
                period: '/ month',
                storage: '50 GB Storage per Class',
                highlight: false,
                items: ['Everything in Pro Educator', 'Fee Billing & Official Receipts', 'Priority Doubts Q&A Queue', 'Custom Owner-Managed Quotas']
              }
            ].map((plan) => (
              <div
                key={plan.name}
                className={`p-6 rounded-3xl border flex flex-col justify-between gap-6 transition-all ${
                  plan.highlight
                    ? 'bg-gradient-to-b from-[#EDE9FE]/60 to-white border-purple-400 shadow-lg ring-2 ring-purple-300/40'
                    : 'bg-white border-slate-200/80 shadow-xs'
                }`}
              >
                <div className="flex flex-col gap-3">
                  <div className="flex items-center justify-between">
                    <h3 className="font-extrabold text-slate-900 text-lg">{plan.name}</h3>
                    {plan.highlight && (
                      <span className="px-2.5 py-0.5 rounded-full bg-purple-600 text-white text-[10px] font-bold uppercase">
                        Popular
                      </span>
                    )}
                  </div>
                  <div className="flex items-baseline gap-1">
                    <span className="text-3xl font-black text-slate-900">{plan.price}</span>
                    <span className="text-xs text-slate-500 font-medium">{plan.period}</span>
                  </div>
                  <div className="px-3 py-1.5 rounded-xl bg-slate-100 text-slate-800 text-xs font-bold self-start">
                    {plan.storage}
                  </div>
                  <ul className="flex flex-col gap-2 pt-2 text-xs sm:text-sm text-slate-600">
                    {plan.items.map((it) => (
                      <li key={it} className="flex items-start gap-2">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                        <span>{it}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <button
                  onClick={onOpenSignup}
                  className={`w-full py-3 rounded-2xl font-bold text-sm transition-all ${
                    plan.highlight
                      ? 'bg-[#7C65F8] hover:bg-purple-700 text-white shadow-md'
                      : 'bg-slate-900 hover:bg-slate-800 text-white'
                  }`}
                >
                  Get Started
                </button>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Google Play Store App Download Section */}
      <section id="download-app" className="py-14 sm:py-20 bg-gradient-to-br from-[#7C65F8] to-indigo-700 text-white">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-2 gap-10 items-center">
          <div className="flex flex-col gap-4">
            <div className="inline-flex items-center gap-1.5 self-start px-3 py-1 rounded-full bg-white/15 text-white text-xs font-bold">
              <Smartphone className="w-3.5 h-3.5" />
              <span>Available on Android</span>
            </div>
            <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight leading-tight">
              Download the Educare App on Google Play
            </h2>
            <p className="text-sm sm:text-base text-purple-100 leading-relaxed max-w-lg">
              Access your classrooms, read smart study notes offline, join live sessions, and get instant doubt updates right from your Android phone.
            </p>

            <div className="flex flex-wrap items-center gap-4 pt-2">
              <a
                href={appLinks.playStoreUrl || 'https://play.google.com/store/apps'}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Download Educare on Google Play Store"
                className="inline-flex items-center gap-3 px-6 py-3 rounded-2xl bg-slate-950 hover:bg-slate-900 text-white border border-white/20 shadow-xl transition-all active:scale-[0.98]"
              >
                <svg className="w-8 h-8 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path fill="#4285F4" d="M3.61 1.814L13.793 12 3.61 22.186a1.77 1.77 0 0 1-.61-1.352V3.166c0-.52.232-.998.61-1.352Z" />
                  <path fill="#34A853" d="M17.305 8.488L13.793 12l3.512 3.512 3.967-2.264c.728-.416.728-1.08 0-1.496l-3.967-2.264Z" />
                  <path fill="#FBBC05" d="M3.61 22.186L13.793 12l3.512 3.512-11.96 6.826c-.673.384-1.31.264-1.735-.152Z" />
                  <path fill="#EA4335" d="M17.305 8.488L5.345 1.662c-.425-.416-1.062-.536-1.735-.152L13.793 12l3.512-3.512Z" />
                </svg>
                <div className="flex flex-col text-left leading-tight">
                  <span className="text-[10px] uppercase tracking-wider text-slate-300 font-semibold">
                    GET IT ON
                  </span>
                  <span className="text-lg font-extrabold tracking-tight text-white">
                    Google Play
                  </span>
                </div>
              </a>

              {appLinks.apkDownloadUrl && (
                <a
                  href={appLinks.apkDownloadUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-white/15 hover:bg-white/25 text-white border border-white/25 text-xs font-extrabold transition-all"
                >
                  <Smartphone className="w-4 h-4" />
                  Download APK
                </a>
              )}

              <button
                onClick={onOpenSignup}
                className="px-5 py-3.5 rounded-2xl bg-white text-purple-700 hover:bg-purple-50 font-bold text-sm shadow-md transition-all"
              >
                Use Web App Now
              </button>
            </div>
          </div>

          <div className="rounded-3xl overflow-hidden shadow-2xl border border-white/20 aspect-[16/10] bg-indigo-900">
            <img
              src="https://images.unsplash.com/photo-1516321318423-f06f85e504b3?auto=format&fit=crop&w=900&q=80"
              alt="Educare mobile and desktop learning experience"
              className="w-full h-full object-cover"
            />
          </div>
        </div>
      </section>

      {/* Footer with All Legal Links */}
      <footer className="bg-slate-900 text-slate-400 py-10">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-white font-bold">
            <img
              src={`${(import.meta as any).env?.BASE_URL || '/'}logo.png`}
              alt="Educare Logo"
              className="w-6 h-6 rounded-lg object-cover"
            />
            <span>Educare</span>
            <span className="text-xs text-slate-500 font-normal ml-2">© 2026 Educare</span>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-4 text-xs">
            <button type="button" onClick={() => onOpenLegal('privacy')} className="hover:text-white transition-colors">
              Privacy Policy
            </button>
            <button type="button" onClick={() => onOpenLegal('terms')} className="hover:text-white transition-colors">
              Terms of Service
            </button>
            <button type="button" onClick={() => onOpenLegal('refund')} className="hover:text-white transition-colors">
              Refund Policy
            </button>
            <button type="button" onClick={() => onOpenLegal('cookies')} className="hover:text-white transition-colors">
              Cookie Policy
            </button>
            <button type="button" onClick={() => onOpenLegal('guidelines')} className="hover:text-white transition-colors">
              Guidelines
            </button>
            <button type="button" onClick={onOpenOwner} className="text-amber-400 hover:text-amber-300 font-semibold transition-colors">
              Platform Owner
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
};
