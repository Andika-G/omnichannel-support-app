import { useEffect, useState } from 'react';
import type { ChatSession, Message } from './types/chat';
import { SessionSidebar } from './components/SessionSidebar';
import { ChatWindow } from './components/ChatWindow';
import { MessageInput } from './components/MessageInput';
import { fetchSessions, sendMessageToApi } from './services/chatApi';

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

  const appendMessages = (sessionId: string, newMessages: Message[]) => {
    setSessions((prev) =>
      prev.map((session) =>
        session.sessionId === sessionId
          ? { ...session, messages: [...session.messages, ...newMessages] }
          : session,
      ),
    );
  };

  const handleSendMessage = async (text: string) => {
    if (!activeSession || isSending) return;

    const currentSessionId = activeSession.sessionId;
    setIsSending(true);

    try {
      const { outgoingMessage, autoReply } = await sendMessageToApi(
        currentSessionId,
        text,
      );
      appendMessages(currentSessionId, [outgoingMessage, autoReply]);
    } catch (error) {
      console.error('Error sending message:', error);
    } finally {
      setIsSending(false);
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
