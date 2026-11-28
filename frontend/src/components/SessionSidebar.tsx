import type { ChatSession } from '../types/chat';

interface SessionSidebarProps {
  sessions: ChatSession[];
  activeId: string;
  searchQuery: string;
  onSelectSession: (sessionId: string) => void;
  onSearchChange: (query: string) => void;
}

export function SessionSidebar({
  sessions,
  activeId,
  searchQuery,
  onSelectSession,
  onSearchChange,
}: SessionSidebarProps) {
  return (
    <div
      style={{ width: '300px', borderRight: '1px solid #ddd', padding: '16px' }}
    >
      <h3>Omnichannel Inbox</h3>
      <input
        type="text"
        placeholder="Search Customer..."
        value={searchQuery}
        onChange={(e) => onSearchChange(e.target.value)}
        style={{
          width: '100%',
          padding: '8px',
          marginBottom: '12px',
          boxSizing: 'border-box',
        }}
      />
      {sessions.map((session) => (
        <div
          key={session.sessionId}
          onClick={() => onSelectSession(session.sessionId)}
          style={{
            padding: '12px',
            marginBottom: '8px',
            borderRadius: '6px',
            cursor: 'pointer',
            backgroundColor:
              session.sessionId === activeId ? '#e6f0ff' : '#f9f9f9',
            border: '1px solid #e0e0e0',
          }}
        >
          <strong>{session.customerName}</strong>
          <div style={{ fontSize: '12px', color: '#555', marginTop: '4px' }}>
            {session.channel} • {session.status}
          </div>
        </div>
      ))}
    </div>
  );
}
