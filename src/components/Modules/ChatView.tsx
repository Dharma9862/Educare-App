import React, { useState, useEffect } from 'react';
import { ArrowLeft, Send, Paperclip, MessageSquare, VolumeX, Volume2 } from 'lucide-react';
import { ChatMessage } from '../../types';

interface ChatViewProps {
  messages: ChatMessage[];
  classroomName?: string;
  isTeacher?: boolean;
  chatMuted?: boolean;
  onBack: () => void;
  onSendMessage: (text: string) => Promise<any>;
  onToggleChatMute?: (muted: boolean) => Promise<void>;
}

export const ChatView: React.FC<ChatViewProps> = ({
  messages,
  classroomName,
  isTeacher = false,
  chatMuted = false,
  onBack,
  onSendMessage,
  onToggleChatMute
}) => {
  const [inputText, setInputText] = useState('');
  const [chatList, setChatList] = useState<ChatMessage[]>(messages);
  const [togglingMute, setTogglingMute] = useState(false);

  useEffect(() => {
    setChatList(messages);
  }, [messages]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputText.trim() || (!isTeacher && chatMuted)) return;
    const textToSend = inputText.trim();
    setInputText('');

    try {
      await onSendMessage(textToSend);
    } catch {
      // restore input on failure
      setInputText(textToSend);
    }
  };

  return (
    <div className="flex flex-col min-h-screen bg-slate-50">
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md px-4 py-3.5 border-b border-slate-100 flex items-center justify-between gap-2">
        <div className="flex items-center gap-3 min-w-0">
          <button
            onClick={onBack}
            aria-label="Go back"
            className="w-10 h-10 rounded-full bg-slate-100/80 hover:bg-slate-200/80 flex items-center justify-center text-slate-700 active:scale-95 transition-all shrink-0"
          >
            <ArrowLeft className="w-5 h-5 stroke-[2.2]" />
          </button>
          <div className="flex flex-col min-w-0">
            <h1 className="text-base font-extrabold text-slate-900 tracking-tight leading-tight truncate">
              Classroom Discussion
            </h1>
            <span className="text-xs text-slate-500 font-medium truncate">
              {classroomName || 'Educare Chat'}
            </span>
          </div>
        </div>

        {isTeacher && onToggleChatMute && (
          <button
            type="button"
            disabled={togglingMute}
            onClick={async () => {
              setTogglingMute(true);
              try {
                await onToggleChatMute(!chatMuted);
              } finally {
                setTogglingMute(false);
              }
            }}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-2xl text-xs font-bold transition-colors shrink-0 ${
              chatMuted
                ? 'bg-amber-100 text-amber-800 border border-amber-300'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            {chatMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
            {chatMuted ? 'Unmute Students' : 'Mute Students'}
          </button>
        )}
      </header>

      {chatMuted && (
        <div className="bg-amber-50 border-b border-amber-200 px-4 py-2 text-center text-xs font-semibold text-amber-800">
          {isTeacher
            ? 'Student chat is currently muted. Only you can post messages.'
            : 'Chat has been muted by your teacher.'}
        </div>
      )}

      <div className="flex-1 p-4 flex flex-col gap-3 max-w-lg mx-auto w-full overflow-y-auto pb-24">
        {chatList.length === 0 ? (
          <div className="my-auto p-8 rounded-3xl bg-white border border-dashed border-slate-200 text-center flex flex-col items-center gap-2">
            <MessageSquare className="w-8 h-8 text-slate-300" />
            <p className="text-sm font-bold text-slate-600">No messages yet</p>
            <p className="text-xs text-slate-400">Start a conversation below.</p>
          </div>
        ) : (
          chatList.map((msg) => {
            const isSelf = msg.isSelf;
            const isTeacher = msg.senderRole === 'teacher';

            return (
              <div
                key={msg.id}
                className={`flex flex-col max-w-[82%] ${
                  isSelf ? 'self-end items-end' : 'self-start items-start'
                }`}
              >
                <div className="flex items-center gap-1.5 mb-1 px-1">
                  <span className={`text-[11px] font-bold ${
                    isTeacher ? 'text-purple-700' : isSelf ? 'text-slate-500' : 'text-slate-700'
                  }`}>
                    {msg.senderName}
                  </span>
                  <span className="text-[10px] text-slate-400">{msg.timestamp}</span>
                </div>

                <div
                  className={`p-3.5 rounded-2xl text-xs sm:text-sm leading-relaxed shadow-xs ${
                    isSelf
                      ? 'bg-purple-600 text-white rounded-tr-xs'
                      : isTeacher
                      ? 'bg-purple-50 text-purple-950 border border-purple-200/70 rounded-tl-xs'
                      : 'bg-white text-slate-800 border border-slate-200/80 rounded-tl-xs'
                  }`}
                >
                  {msg.text}
                </div>
              </div>
            );
          })
        )}
      </div>

      <div className="fixed bottom-0 left-0 right-0 z-30 bg-white border-t border-slate-200 p-3 shadow-lg">
        <form onSubmit={handleSend} className="max-w-lg mx-auto flex items-center gap-2">
          <button
            type="button"
            className="p-2 text-slate-400 hover:text-slate-600 rounded-xl"
          >
            <Paperclip className="w-5 h-5" />
          </button>
          <input
            type="text"
            value={inputText}
            disabled={!isTeacher && chatMuted}
            onChange={(e) => setInputText(e.target.value)}
            placeholder={
              !isTeacher && chatMuted
                ? 'Chat muted by teacher'
                : 'Type your message...'
            }
            className="flex-1 px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-2xl text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-purple-400 focus:bg-white transition-all disabled:opacity-50"
          />
          <button
            type="submit"
            disabled={!inputText.trim() || (!isTeacher && chatMuted)}
            className="w-10 h-10 rounded-2xl bg-purple-600 hover:bg-purple-700 disabled:opacity-40 text-white flex items-center justify-center shadow-xs transition-all shrink-0"
          >
            <Send className="w-4 h-4 ml-0.5" />
          </button>
        </form>
      </div>
    </div>
  );
};
