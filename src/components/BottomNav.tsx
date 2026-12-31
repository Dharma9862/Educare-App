import React from 'react';
import { Home, User, BookOpen, MessageSquare } from 'lucide-react';

interface BottomNavProps {
  currentTab: 'home' | 'study' | 'chat' | 'profile';
  onSelectTab: (tab: 'home' | 'study' | 'chat' | 'profile') => void;
}

export const BottomNav: React.FC<BottomNavProps> = ({ currentTab, onSelectTab }) => {
  return (
    <nav className="fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-100 px-6 py-2 shadow-lg">
      <div className="max-w-md mx-auto flex items-center justify-around">
        {/* Home Tab matching Image 1 */}
        <button
          onClick={() => onSelectTab('home')}
          className={`flex flex-col items-center gap-1 py-1 px-5 rounded-2xl transition-all ${
            currentTab === 'home'
              ? 'bg-[#EDE9FE] text-purple-700 font-bold'
              : 'text-slate-500 hover:text-slate-800 font-medium'
          }`}
        >
          <Home className={`w-5 h-5 ${currentTab === 'home' ? 'stroke-[2.5]' : 'stroke-[1.8]'}`} />
          <span className="text-xs">Home</span>
        </button>

        {/* Study Quick Link */}
        <button
          onClick={() => onSelectTab('study')}
          className={`flex flex-col items-center gap-1 py-1 px-5 rounded-2xl transition-all ${
            currentTab === 'study'
              ? 'bg-[#EDE9FE] text-purple-700 font-bold'
              : 'text-slate-500 hover:text-slate-800 font-medium'
          }`}
        >
          <BookOpen className={`w-5 h-5 ${currentTab === 'study' ? 'stroke-[2.5]' : 'stroke-[1.8]'}`} />
          <span className="text-xs">Study</span>
        </button>

        {/* Chat Quick Link */}
        <button
          onClick={() => onSelectTab('chat')}
          className={`flex flex-col items-center gap-1 py-1 px-5 rounded-2xl transition-all ${
            currentTab === 'chat'
              ? 'bg-[#EDE9FE] text-purple-700 font-bold'
              : 'text-slate-500 hover:text-slate-800 font-medium'
          }`}
        >
          <MessageSquare className={`w-5 h-5 ${currentTab === 'chat' ? 'stroke-[2.5]' : 'stroke-[1.8]'}`} />
          <span className="text-xs">Chat</span>
        </button>

        {/* Profile Tab matching Image 1 */}
        <button
          onClick={() => onSelectTab('profile')}
          className={`flex flex-col items-center gap-1 py-1 px-5 rounded-2xl transition-all ${
            currentTab === 'profile'
              ? 'bg-[#EDE9FE] text-purple-700 font-bold'
              : 'text-slate-500 hover:text-slate-800 font-medium'
          }`}
        >
          <User className={`w-5 h-5 ${currentTab === 'profile' ? 'stroke-[2.5]' : 'stroke-[1.8]'}`} />
          <span className="text-xs">Profile</span>
        </button>
      </div>
    </nav>
  );
};
