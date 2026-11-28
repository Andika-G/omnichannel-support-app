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
): Promise<{ outgoingMessage: Message; autoReply: Message }> {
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
