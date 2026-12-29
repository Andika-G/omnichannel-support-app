import { useEffect, useState } from 'react';
import type { ChatSession } from './types/chat';
import { SessionSidebar } from './components/SessionSidebar';
import { ChatWindow } from './components/ChatWindow';
import { MessageInput } from './components/MessageInput';
import {
  clearSessionMessages,
  fetchSessions,
  sendMessageToApi,
  updateSessionStatus,
} from './services/chatApi';

export type StatusFilter = 'all' | 'bot_handling' | 'needs_agent';

export default function App() {
  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [activeId, setActiveId] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isSending, setIsSending] = useState<boolean>(false);

  useEffect(() => {
    fetchSessions()
      .then((data) => {
        setSessions(data);
        if (data.length > 0) {
          setActiveId(data[0].sessionId);
        }
      })
      .catch((err) => console.error(err))
      .finally(() => setIsLoading(false));
  }, []);

  const activeSession = sessions.find((s) => s.sessionId === activeId);

  const filteredSessions = sessions.filter((s) => {
    const matchesSearch = s.customerName
      .toLowerCase()
      .includes(searchQuery.toLowerCase());
    const matchesStatus = statusFilter === 'all' || s.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const statusCounts = {
    all: sessions.length,
    bot_handling: sessions.filter((s) => s.status === 'bot_handling').length,
    needs_agent: sessions.filter((s) => s.status === 'needs_agent').length,
  };

  const handleSendMessage = async (text: string) => {
    if (!activeSession || isSending) return;

    const currentSessionId = activeSession.sessionId;
    setIsSending(true);

    try {
      const { outgoingMessage, autoReply, sessionStatus } =
        await sendMessageToApi(currentSessionId, text);

      setSessions((prev) =>
        prev.map((session) =>
          session.sessionId === currentSessionId
            ? {
                ...session,
                status: sessionStatus ?? session.status,
                messages: [...session.messages, outgoingMessage, autoReply],
              }
            : session,
        ),
      );
    } catch (error) {
      console.error('Error sending message:', error);
    } finally {
      setIsSending(false);
    }
  };

  const handleToggleStatus = async () => {
    if (!activeSession) return;
    const nextStatus =
      activeSession.status === 'bot_handling' ? 'needs_agent' : 'bot_handling';

    try {
      await updateSessionStatus(activeSession.sessionId, nextStatus);
      setSessions((prev) =>
        prev.map((s) =>
          s.sessionId === activeSession.sessionId
            ? { ...s, status: nextStatus }
            : s,
        ),
      );
    } catch (err) {
      console.error(err);
    }
  };

  const handleClearHistory = async () => {
    if (!activeSession) return;
    if (
      !window.confirm(`Clear all messages for ${activeSession.customerName}?`)
    ) {
      return;
    }

    try {
      await clearSessionMessages(activeSession.sessionId);
      setSessions((prev) =>
        prev.map((s) =>
          s.sessionId === activeSession.sessionId ? { ...s, messages: [] } : s,
        ),
      );
    } catch (err) {
      console.error(err);
    }
  };

  if (isLoading) {
    return (
      <div className="flex h-screen items-center justify-center bg-slate-50 text-sm font-medium text-slate-500">
        Loading omnichannel sessions...
      </div>
    );
  }

  return (
    <div className="flex h-screen overflow-hidden bg-slate-100 text-slate-900">
      <SessionSidebar
        sessions={filteredSessions}
        activeId={activeId}
        searchQuery={searchQuery}
        statusFilter={statusFilter}
        counts={statusCounts}
        onSelectSession={setActiveId}
        onSearchChange={setSearchQuery}
        onStatusFilterChange={setStatusFilter}
      />

      <main className="flex flex-1 flex-col bg-white">
        {activeSession ? (
          <>
            {/* Top Chat Header */}
            <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white px-6 py-4 shadow-2xs">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-indigo-100 font-bold text-indigo-700">
                  {activeSession.customerName.charAt(0).toUpperCase()}
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-base font-semibold text-slate-900">
                      {activeSession.customerName}
                    </h2>
                    <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">
                      {activeSession.channel}
                    </span>
                  </div>
                  <div className="mt-0.5 flex items-center gap-1.5 text-xs">
                    <span
                      className={`h-2 w-2 rounded-full ${
                        activeSession.status === 'bot_handling'
                          ? 'bg-emerald-500'
                          : 'bg-amber-500'
                      }`}
                    />
                    <span className="font-medium text-slate-500">
                      {activeSession.status === 'bot_handling'
                        ? 'AI bot Handling'
                        : 'Human Agent Active'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex items-center gap-2">
                <button
                  onClick={handleClearHistory}
                  className="cursor-pointer rounded-lg border border-rose-200 bg-rose-50 px-3 py1.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-100"
                >
                  Clear History
                </button>

                <button
                  onClick={handleToggleStatus}
                  className={`cursor-pointer rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                    activeSession.status === 'bot_handling'
                      ? 'bg-amber-500 text-white hover:bg-amber-600'
                      : 'bg-indigo-600 text-white hover:bg-indigo-700'
                  }`}
                >
                  {activeSession.status === 'bot_handling'
                    ? 'Take Over Chat (Human)'
                    : 'Hand Back to AI Bot'}
                </button>
              </div>
            </header>

            {/* Message Feed */}
            <ChatWindow session={activeSession} />

            {/* Sending Indicator */}
            {isSending && (
              <div className="bg-slate-50 px-6 py-1.5 text-xs italic text-slate-500">
                Analyzing intent & saving to PostgreSQL...
              </div>
            )}

            {/* Composer */}
            <MessageInput onSendMessage={handleSendMessage} />
          </>
        ) : (
          <div className="flex flex-1 items-center justify-center text-sm text-slate-400">
            Select a customer conversation from the sidebar to start.
          </div>
        )}
      </main>
    </div>
  );
}
