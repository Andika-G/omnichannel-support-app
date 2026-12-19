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

export default function App() {
  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [activeId, setActiveId] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState<string>('');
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

  const filteredSessions = sessions.filter((s) =>
    s.customerName.toLowerCase().includes(searchQuery.toLowerCase()),
  );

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
      <div style={{ padding: '24px', fontFamily: 'sans-serif' }}>
        Loading sessions from Golang API...
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', height: '100vh', fontFamily: 'sans-serif' }}>
      <SessionSidebar
        sessions={filteredSessions}
        activeId={activeId}
        searchQuery={searchQuery}
        onSelectSession={setActiveId}
        onSearchChange={setSearchQuery}
      />

      <div
        style={{
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          padding: '16px',
        }}
      >
        {activeSession ? (
          <>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                paddingBottom: '12px',
                marginBottom: '12px',
                borderBottom: '1px solid #e5e7eb',
              }}
            >
              <div>
                <strong>{activeSession.customerName}</strong>{' '}
                <span style={{ fontSize: '12px', color: '#6b7280' }}>
                  ({activeSession.channel} • {activeSession.status})
                </span>
              </div>

              <div style={{ display: 'flex', gap: '8px' }}>
                <button
                  onClick={handleClearHistory}
                  style={{
                    padding: '6px 12px',
                    borderRadius: '6px',
                    border: '1px solid #fecaca',
                    cursor: 'pointer',
                    fontWeight: 600,
                    color: '#991b1b',
                    backgroundColor: '#fee2e2',
                  }}
                >
                  Clear History
                </button>

                <button
                  onClick={handleToggleStatus}
                  style={{
                    padding: '6px 12px',
                    borderRadius: '6px',
                    border: '1px solid #d1d5db',
                    cursor: 'pointer',
                    fontWeight: 600,
                    color:
                      activeSession.status === 'bot_handling'
                        ? '#92400e'
                        : '#1e40af',
                    backgroundColor:
                      activeSession.status === 'bot_handling'
                        ? '#fef3c7'
                        : '#dbeafe',
                  }}
                >
                  {activeSession.status === 'bot_handling'
                    ? 'Take Over Chat (Human)'
                    : 'Hand Back to AI Bot'}
                </button>
              </div>
            </div>

            <ChatWindow session={activeSession} />

            {isSending && (
              <div
                style={{
                  fontSize: '12px',
                  color: '#666',
                  marginBottom: '8px',
                  fontStyle: 'italic',
                }}
              >
                Sending to Golang backend...
              </div>
            )}
            <MessageInput onSendMessage={handleSendMessage} />
          </>
        ) : (
          <p>Select a conversation to start.</p>
        )}
      </div>
    </div>
  );
}
