import type { ChatSession } from '../types/chat';

interface ChatWindowProps {
  session: ChatSession;
}

export function ChatWindow({ session }: ChatWindowProps) {
  return (
    <>
      <div style={{ borderBottom: '1px solid #ddd', paddingBottom: '12px' }}>
        <strong>{session.customerName}</strong> ({session.channel})
      </div>

      <div style={{ flex: 1, overflowY: 'auto', padding: '16px 0' }}>
        {session.messages.map((msg) => (
          <div
            key={msg.id}
            style={{
              marginBottom: '12px',
              textAlign: msg.sender === 'user' ? 'left' : 'right',
            }}
          >
            <div
              style={{
                display: 'inline-block',
                padding: '10px 14px',
                borderRadius: '10px',
                backgroundColor: msg.sender === 'user' ? '#f1f1f1' : '#0066cc',
                color: msg.sender === 'user' ? '#000' : '#fff',
                maxWidth: '70%',
                textAlign: 'left',
              }}
            >
              <div
                style={{ fontSize: '11px', opacity: 0.8, marginBottom: '4px' }}
              >
                {msg.sender.toUpperCase()} • {msg.timestamp}
                {msg.intent &&
                  ` • intent: ${msg.intent} (${msg.confidenceScore})`}
              </div>
              <div>{msg.text}</div>
            </div>
          </div>
        ))}
      </div>
    </>
  );
}
