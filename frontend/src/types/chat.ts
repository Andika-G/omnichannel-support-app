export type SenderRole = 'user' | 'bot' | 'agent';

export interface Message {
  id: string;
  sender: SenderRole;
  text: string;
  timestamp: string;
  intent?: string;
  confidenceScore?: number;
}

export interface ChatSession {
  sessionId: string;
  customerName: string;
  channel: 'Web' | 'WhatsApp' | 'Instagram';
  status: 'bot_handling' | 'needs_agent' | 'resolved';
  messages: Message[];
}
