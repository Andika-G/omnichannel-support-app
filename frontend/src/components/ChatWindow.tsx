import type { ChatSession } from '../types/chat';

interface ChatWindowProps {
  session: ChatSession;
}

export function ChatWindow({ session }: ChatWindowProps) {
  return (
    <div className="flex-1 space-y-4 overflow-y-auto bg-slate-50 px-6 py-5">
      {session.messages.length === 0 ? (
        <div className="flex h-full items-center justify-center text-sm text-slate-400">
          No messages yet. Send a message below to test the AI or human flow.
        </div>
      ) : (
        session.messages.map((msg) => {
          const isAgent = msg.sender === 'agent';
          const isBot = msg.sender === 'bot';

          return (
            <div
              key={msg.id}
              className={`flex flex-col ${
                isAgent ? 'items-end' : 'items-start'
              }`}
            >
              <div
                className={`max-w-lg rounded-2xl px-4 py-3 text-sm shadow-2xs ${
                  isAgent
                    ? 'rounded-br-xs bg-indigo-600 text-white'
                    : isBot
                      ? 'rounded-bl-xs border border-emerald-200 bg-emerald-50 text-slate-800'
                      : 'rounded-bl-xs border border-slate-200 bg-white text-slate-800'
                }`}
              >
                <div
                  className={`mb-1 flex flex-wrap items-center gap-2 text-[11px] font-semibold ${
                    isAgent
                      ? 'text-indigo-200'
                      : isBot
                        ? 'text-emerald-700'
                        : 'text-slate-400'
                  }`}
                >
                  <span className="uppercase">{msg.sender}</span>
                  <span>• {msg.timestamp}</span>
                  {msg.intent && (
                    <span className="rounded-full bg-emerald-600/10 px-2 py-0.5 font-mono text-[10px] text-emerald-800">
                      {msg.intent}
                      {msg.confidenceScore !== undefined
                        ? ` (${Math.round(msg.confidenceScore * 100)}%)`
                        : ''}
                    </span>
                  )}
                </div>

                <p className="leading-relaxed">{msg.text}</p>
              </div>
            </div>
          );
        })
      )}
    </div>
  );
}
