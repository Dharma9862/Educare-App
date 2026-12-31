import React from 'react';
import { Menu, ChevronDown, PlusCircle, ArrowLeftRight } from 'lucide-react';
import { Classroom } from '../types';

interface HeaderProps {
  currentClassroom: Classroom | null;
  isTeacher?: boolean;
  onOpenClassrooms: () => void;
  onOpenMenu: () => void;
  onJoinClassroom: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  currentClassroom,
  isTeacher = false,
  onOpenClassrooms,
  onOpenMenu,
  onJoinClassroom
}) => {
  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md px-4 py-3 border-b border-slate-100 flex items-center justify-between shadow-xs">
      {/* Left: Hamburger menu */}
      <button
        onClick={onOpenMenu}
        aria-label="Open navigation menu"
        className="p-2 -ml-2 rounded-xl text-slate-700 hover:bg-slate-100 active:scale-95 transition-all"
      >
        <Menu className="w-6 h-6 stroke-[2.2]" />
      </button>

      {/* Center: Classroom selector pill */}
      <button
        onClick={onOpenClassrooms}
        className="flex items-center gap-1.5 px-3 py-1.5 rounded-full hover:bg-slate-50 border border-transparent hover:border-slate-200 transition-all text-left max-w-[200px] sm:max-w-xs"
      >
        <div className="flex flex-col truncate">
          <div className="flex items-center gap-1">
            <span className="font-bold text-slate-900 text-[15px] truncate">
              {currentClassroom?.shortName || 'Select Classroom'}
            </span>
            <ChevronDown className="w-4 h-4 text-slate-500 shrink-0" />
          </div>
          <span className="text-xs text-slate-500 truncate flex items-center gap-1.5">
            <span className={`px-1.5 py-0.2 rounded-md text-[10px] font-bold ${isTeacher ? 'bg-indigo-100 text-indigo-700' : 'bg-purple-100 text-purple-700'}`}>
              {isTeacher ? 'Teacher' : 'Student'}
            </span>
            <span className="truncate">{currentClassroom?.role || (isTeacher ? 'Faculty Portal' : 'Join a class')}</span>
          </span>
        </div>
      </button>

      {/* Right: Plus and Switch actions */}
      <div className="flex items-center gap-2">
        <button
          onClick={onJoinClassroom}
          title="Join or Create Classroom"
          className="p-1.5 text-slate-700 hover:text-purple-600 hover:bg-purple-50 rounded-xl active:scale-95 transition-all"
        >
          <PlusCircle className="w-6 h-6 stroke-[1.8]" />
        </button>

        <button
          onClick={onOpenClassrooms}
          title="Switch Classroom"
          className="p-1.5 text-slate-700 hover:text-purple-600 hover:bg-purple-50 rounded-xl active:scale-95 transition-all"
        >
          <ArrowLeftRight className="w-5 h-5 stroke-[2]" />
        </button>
      </div>
    </header>
  );
};
