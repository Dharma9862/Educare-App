import React from 'react';
import { FeatureKey } from '../types';

export type ActiveModule = 
  | 'home' 
  | 'study-material' 
  | 'live-class' 
  | 'recording' 
  | 'fees' 
  | 'test' 
  | 'chat' 
  | 'homework' 
  | 'help'
  | 'legal'
  | 'teacher-doubts';

interface FeatureGridProps {
  isTeacher?: boolean;
  enabledFeatures?: FeatureKey[];
  onSelectModule: (module: ActiveModule) => void;
}

export const FeatureGrid: React.FC<FeatureGridProps> = ({
  isTeacher = false,
  enabledFeatures,
  onSelectModule
}) => {
  const isEnabled = (key: FeatureKey) =>
    !isTeacher || !enabledFeatures || enabledFeatures.includes(key);

  const handleClick = (key: FeatureKey, mod: ActiveModule) => {
    if (!isEnabled(key)) {
      alert('This feature is not enabled on your current plan. Contact the Platform Owner to upgrade.');
      return;
    }
    onSelectModule(mod);
  };
  return (
    <div className="grid grid-cols-3 gap-3.5 sm:gap-4 my-2">
      {/* 1. Live Class (Peach/Salmon) */}
      <button
        onClick={() => handleClick('live-class', 'live-class')}
        className={`relative flex flex-col items-center justify-center p-3.5 rounded-3xl bg-[#FFECE8] hover:bg-[#FFE3DD] active:scale-[0.97] transition-all shadow-xs border border-rose-100/60 aspect-square text-center group ${!isEnabled('live-class') ? 'opacity-50 grayscale' : ''}`}
      >
        <div className="relative w-14 h-14 flex items-center justify-center">
          {/* Concentric rings */}
          <div className="absolute inset-0 rounded-full border border-rose-300/60 border-dashed animate-spin-slow"></div>
          <div className="absolute inset-1.5 rounded-full bg-rose-100/80"></div>
          <div className="relative w-9 h-9 rounded-full bg-rose-500 text-white flex items-center justify-center shadow-xs group-hover:scale-105 transition-transform">
            <svg className="w-4 h-4 fill-current ml-0.5" viewBox="0 0 24 24">
              <polygon points="5 3 19 12 5 21 5 3" />
            </svg>
          </div>
          {/* Live indicator dot */}
          <span className="absolute top-1 right-1 w-2.5 h-2.5 rounded-full bg-rose-600 ring-2 ring-[#FFECE8] animate-pulse"></span>
        </div>
        <span className="mt-2 text-[14px] font-bold text-[#A8483B] tracking-tight">
          {isTeacher ? 'Start Live' : 'Live Class'}
        </span>
      </button>

      {/* 2. Recording (Peach/Salmon) */}
      <button
        onClick={() => handleClick('recording', 'recording')}
        className={`flex flex-col items-center justify-center p-3.5 rounded-3xl bg-[#FFECE8] hover:bg-[#FFE3DD] active:scale-[0.97] transition-all shadow-xs border border-rose-100/60 aspect-square text-center group ${!isEnabled('recording') ? 'opacity-50 grayscale' : ''}`}
      >
        <div className="w-14 h-14 flex items-center justify-center text-[#B54A3B]">
          <svg className="w-11 h-11 transition-transform group-hover:scale-105" viewBox="0 0 64 64" fill="none">
            {/* Projector/Camera body */}
            <rect x="14" y="22" width="28" height="20" rx="6" fill="#F07C6E" />
            <circle cx="28" cy="32" r="4.5" fill="#FFFFFF" />
            {/* Top film reels */}
            <circle cx="21" cy="15" r="4.5" fill="#B54A3B" />
            <circle cx="35" cy="15" r="4.5" fill="#B54A3B" />
            {/* Lens cone */}
            <path d="M42 27L53 20V44L42 37V27Z" fill="#B54A3B" />
          </svg>
        </div>
        <span className="mt-2 text-[14px] font-bold text-[#A8483B] tracking-tight">
          {isTeacher ? 'Upload Video' : 'Recording'}
        </span>
      </button>

      {/* 3. Fees (Mint Green) */}
      <button
        onClick={() => handleClick('fees', 'fees')}
        className={`flex flex-col items-center justify-center p-3.5 rounded-3xl bg-[#DDF6E8] hover:bg-[#D1F2DE] active:scale-[0.97] transition-all shadow-xs border border-emerald-100/60 aspect-square text-center group ${!isEnabled('fees') ? 'opacity-50 grayscale' : ''}`}
      >
        <div className="w-14 h-14 flex items-center justify-center">
          <div className="w-11 h-11 rounded-full bg-[#A5E3BE] text-[#1E7E4E] flex items-center justify-center shadow-xs group-hover:scale-105 transition-transform font-bold text-2xl">
            ₹
          </div>
        </div>
        <span className="mt-2 text-[14px] font-bold text-[#1E7E4E] tracking-tight">
          {isTeacher ? 'Fee Billing' : 'Fees'}
        </span>
      </button>

      {/* 4. Study Material (Soft Sky Blue) */}
      <button
        onClick={() => handleClick('study-material', 'study-material')}
        className={`flex flex-col items-center justify-center p-3.5 rounded-3xl bg-[#E8F0FE] hover:bg-[#DDE9FD] active:scale-[0.97] transition-all shadow-xs border border-blue-100/60 aspect-square text-center group ${!isEnabled('study-material') ? 'opacity-50 grayscale' : ''}`}
      >
        <div className="w-14 h-14 flex items-center justify-center text-[#3B66CC]">
          <svg className="w-11 h-11 transition-transform group-hover:scale-105" viewBox="0 0 64 64" fill="none">
            {/* Document sheet */}
            <rect x="18" y="14" width="26" height="36" rx="5" fill="#B9CEFA" />
            {/* Spiral binding rings at top */}
            <circle cx="24" cy="14" r="2.5" fill="#3B66CC" />
            <circle cx="31" cy="14" r="2.5" fill="#3B66CC" />
            <circle cx="38" cy="14" r="2.5" fill="#3B66CC" />
            {/* Content lines */}
            <line x1="24" y1="23" x2="38" y2="23" stroke="#5A85E6" strokeWidth="2.5" strokeLinecap="round" />
            <line x1="24" y1="29" x2="34" y2="29" stroke="#5A85E6" strokeWidth="2.5" strokeLinecap="round" />
            {/* Pencil drawing */}
            <path d="M37 39L44 26L48 29L40 43L35 44L37 39Z" fill="#3B66CC" />
          </svg>
        </div>
        <span className="mt-2 text-[14px] font-bold text-[#3459AD] tracking-tight leading-tight">
          {isTeacher ? 'Manage Notes' : 'Study Material'}
        </span>
      </button>

      {/* 5. Test (Mint Green) */}
      <button
        onClick={() => handleClick('test', 'test')}
        className={`flex flex-col items-center justify-center p-3.5 rounded-3xl bg-[#DDF6E8] hover:bg-[#D1F2DE] active:scale-[0.97] transition-all shadow-xs border border-emerald-100/60 aspect-square text-center group ${!isEnabled('test') ? 'opacity-50 grayscale' : ''}`}
      >
        <div className="relative w-14 h-14 flex items-center justify-center text-[#1E7E4E]">
          <svg className="w-11 h-11 transition-transform group-hover:scale-105" viewBox="0 0 64 64" fill="none">
            {/* Test Sheet */}
            <rect x="18" y="14" width="28" height="36" rx="5" fill="#B7E9CB" />
            {/* Check bullets */}
            <circle cx="25" cy="22" r="2" fill="#1E7E4E" />
            <line x1="30" y1="22" x2="40" y2="22" stroke="#1E7E4E" strokeWidth="2" strokeLinecap="round" />
            <circle cx="25" cy="28" r="2" fill="#1E7E4E" />
            <line x1="30" y1="28" x2="38" y2="28" stroke="#1E7E4E" strokeWidth="2" strokeLinecap="round" />
            <circle cx="25" cy="34" r="2" fill="#1E7E4E" />
            <line x1="30" y1="34" x2="36" y2="34" stroke="#1E7E4E" strokeWidth="2" strokeLinecap="round" />
          </svg>
          {/* A+ Badge */}
          <div className="absolute -bottom-0.5 -right-0.5 w-6 h-6 rounded-full border-2 border-[#1E7E4E] bg-white flex items-center justify-center text-[10px] font-black text-[#1E7E4E]">
            A+
          </div>
        </div>
        <span className="mt-2 text-[14px] font-bold text-[#1E7E4E] tracking-tight">
          {isTeacher ? 'Create Test' : 'Test'}
        </span>
      </button>

      {/* 6. Chat (Soft Periwinkle / Lavender) */}
      <button
        onClick={() => handleClick('chat', 'chat')}
        className={`flex flex-col items-center justify-center p-3.5 rounded-3xl bg-[#EBF0FE] hover:bg-[#E0E8FC] active:scale-[0.97] transition-all shadow-xs border border-blue-100/60 aspect-square text-center group ${!isEnabled('chat') ? 'opacity-50 grayscale' : ''}`}
      >
        <div className="relative w-14 h-14 flex items-center justify-center text-[#3B66CC]">
          <svg className="w-11 h-11 transition-transform group-hover:scale-105" viewBox="0 0 64 64" fill="none">
            {/* Chat Bubble */}
            <rect x="16" y="18" width="32" height="24" rx="6" fill="#B9CEFA" />
            <path d="M22 42L18 48L28 42H22Z" fill="#B9CEFA" />
            {/* Message lines */}
            <line x1="22" y1="26" x2="34" y2="26" stroke="#4472DB" strokeWidth="2.5" strokeLinecap="round" />
            <line x1="22" y1="32" x2="30" y2="32" stroke="#4472DB" strokeWidth="2.5" strokeLinecap="round" />
          </svg>
          {/* Unread badge with ! */}
          <div className="absolute top-1 right-1 w-4 h-4 rounded-full bg-[#1E3A8A] text-white flex items-center justify-center text-[9px] font-bold">
            !
          </div>
        </div>
        <span className="mt-2 text-[14px] font-bold text-[#3459AD] tracking-tight">
          {isTeacher ? 'Class Chat' : 'Chat'}
        </span>
      </button>

      {/* 7. Homework (Lilac/Lavender) */}
      <button
        onClick={() => handleClick('homework', 'homework')}
        className={`flex flex-col items-center justify-center p-3.5 rounded-3xl bg-[#F4EDFC] hover:bg-[#EBDDF9] active:scale-[0.97] transition-all shadow-xs border border-purple-100/60 aspect-square text-center group ${!isEnabled('homework') ? 'opacity-50 grayscale' : ''}`}
      >
        <div className="w-14 h-14 flex items-center justify-center text-[#743FB8]">
          <svg className="w-11 h-11 transition-transform group-hover:scale-105" viewBox="0 0 64 64" fill="none">
            {/* Clipboard */}
            <rect x="18" y="18" width="28" height="34" rx="5" fill="#DCC7F5" />
            {/* Clip at top */}
            <rect x="25" y="14" width="14" height="6" rx="2" fill="#743FB8" />
            {/* Clipboard lines */}
            <line x1="24" y1="27" x2="40" y2="27" stroke="#9A69D9" strokeWidth="2" strokeLinecap="round" />
            {/* Large checkmark */}
            <path d="M24 37L29 42L40 31" stroke="#743FB8" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </div>
        <span className="mt-2 text-[14px] font-bold text-[#6434A3] tracking-tight">
          {isTeacher ? 'Assign & Grade' : 'Homework'}
        </span>
      </button>

      {/* 8. Help / Student Doubts (Lilac/Lavender) */}
      <button
        onClick={() => handleClick('doubts', isTeacher ? 'teacher-doubts' : 'help')}
        className={`flex flex-col items-center justify-center p-3.5 rounded-3xl bg-[#F4EDFC] hover:bg-[#EBDDF9] active:scale-[0.97] transition-all shadow-xs border border-purple-100/60 aspect-square text-center group ${!isEnabled('doubts') ? 'opacity-50 grayscale' : ''}`}
      >
        <div className="w-14 h-14 flex items-center justify-center text-[#743FB8]">
          <svg className="w-11 h-11 transition-transform group-hover:scale-105" viewBox="0 0 64 64" fill="none">
            {/* Headset Arc */}
            <path d="M20 34C20 25.1634 25.3726 18 32 18C38.6274 18 44 25.1634 44 34" stroke="#743FB8" strokeWidth="3.5" strokeLinecap="round" />
            {/* Ear cups */}
            <rect x="17" y="32" width="6" height="12" rx="3" fill="#743FB8" />
            <rect x="41" y="32" width="6" height="12" rx="3" fill="#743FB8" />
            {/* Mic boom */}
            <path d="M43 40C43 45 37 47 34 47" stroke="#743FB8" strokeWidth="2.5" strokeLinecap="round" />
            <circle cx="33" cy="47" r="2" fill="#743FB8" />
          </svg>
        </div>
        <span className="mt-2 text-[14px] font-bold text-[#6434A3] tracking-tight">
          {isTeacher ? 'Doubts Q&A' : 'Help'}
        </span>
      </button>
    </div>
  );
};
