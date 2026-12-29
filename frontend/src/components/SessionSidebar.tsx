import type { ChatSession } from '../types/chat';
import type { StatusFilter } from '../App';

interface SessionSidebarProps {
  sessions: ChatSession[];
  activeId: string;
  searchQuery: string;
  statusFilter: StatusFilter;
  counts: {
    all: number;
    bot_handling: number;
    needs_agent: number;
  };
  onSelectSession: (id: string) => void;
  onSearchChange: (query: string) => void;
  onStatusFilterChange: (filter: StatusFilter) => void;
}

const FILTER_TABS: { key: StatusFilter; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'bot_handling', label: 'AI Bot' },
  { key: 'needs_agent', label: 'Needs Agent' },
];

export function SessionSidebar({
  sessions,
  activeId,
  searchQuery,
  statusFilter,
  counts,
  onSelectSession,
  onSearchChange,
  onStatusFilterChange,
}: SessionSidebarProps) {
  return (
    <aside className="flex w-80 shrink-0 flex-col border-r border-slate-200 bg-slate-900 text-slate-100">
      <div className="border-b border-slate-800 p-5">
        <div className="flex items-center justify-between">
          <h1 className="text-lg font-bold tracking-tight text-white">
            Omnichannel Inbox
          </h1>
          <span className="rounded-full bg-indigo-500/20 px-2.5 py-0.5 text-xs font-semibold text-indigo-300">
            {sessions.length}
          </span>
        </div>

        <input
          type="text"
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Search customer..."
          className="mt-4 w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-white placeholder-slate-400 focus:border-indigo-500 focus:outline-none"
        />

        {/* Status Filter Bar */}
        <div className="mt-3 grid grid-cols-3 gap-1 rounded-lg bg-slate-800 p-1">
          {FILTER_TABS.map((tab) => {
            const isSelected = statusFilter === tab.key;
            return (
              <button
                key={tab.key}
                onClick={() => onStatusFilterChange(tab.key)}
                className={`cursor-pointer rounded-md px-2 py-1.5 text-xs font-medium transition ${
                  isSelected
                    ? 'bg-indigo-600 text-white shadow-2-xs'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {tab.label} ({counts[tab.key]})
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex-1 space-y-1.5 overflow-y-auto p-3">
        {sessions.length === 0 ? (
          <div className="px-3 py-8 text-center text-xs text-slate-400">
            No conversations match this filter.
          </div>
        ) : (
          sessions.map((session) => {
            const isActive = session.sessionId === activeId;
            const isBot = session.status === 'bot_handling';

            return (
              <button
                key={session.sessionId}
                onClick={() => onSelectSession(session.sessionId)}
                className={`w-full cursor-pointer rounded-xl p-3.5 text-left transition ${
                  isActive
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'text-slate-300 hover:bg-slate-800/80'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate font-semibold">
                    {session.customerName}
                  </span>
                  <span
                    className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${
                      isActive
                        ? 'bg-white/20 text-white'
                        : isBot
                          ? 'bg-emerald-500/15 text-emerald-300'
                          : 'bg-amber-500/15 text-amber-300'
                    }`}
                  >
                    {isBot ? 'AI Bot' : 'Needs Agent'}
                  </span>
                </div>

                <div
                  className={`mt-1.5 flex items-center justify-between text-xs ${
                    isActive ? 'text-indigo-100' : 'text-slate-400'
                  }`}
                >
                  <span>{session.channel}</span>
                  <span>{session.messages.length} msgs</span>
                </div>
              </button>
            );
          })
        )}
      </div>
    </aside>
  );
}
