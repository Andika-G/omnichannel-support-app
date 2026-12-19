import type { ChatSession, Message } from '../types/chat';

const API_BASE_URL = 'http://localhost:8080/api';

export async function fetchSessions(): Promise<ChatSession[]> {
  const response = await fetch(`${API_BASE_URL}/sessions`);
  if (!response.ok) {
    throw new Error('Failed to fetch chat sessions from Golang backend');
  }
  return response.json();
}

export async function sendMessageToApi(
  sessionId: string,
  text: string,
): Promise<{
  outgoingMessage: Message;
  autoReply: Message;
  sessionStatus: 'bot_handling' | 'needs_agent';
}> {
  const response = await fetch(`${API_BASE_URL}/messages`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ sessionId, text }),
  });

  if (!response.ok) {
    throw new Error('Failed to send message to Golang backend');
  }
  return response.json();
}

export async function updateSessionStatus(
  sessionId: string,
  status: 'bot_handling' | 'needs_agent',
): Promise<{ sessionId: string; status: 'bot_handling' | 'needs_agent' }> {
  const response = await fetch('http://localhost:8080/api/sessions', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ sessionId, status }),
  });

  if (!response.ok) {
    throw new Error('Failed to update session status');
  }

  return response.json();
}

export async function clearSessionMessages(sessionId: string): Promise<void> {
  const response = await fetch(
    `http://localhost:8080/api/messages?sessionId=${encodeURIComponent(sessionId)}`,
    { method: 'DELETE' },
  );

  if (!response.ok) {
    throw new Error('Failed to clear chat history');
  }
}
