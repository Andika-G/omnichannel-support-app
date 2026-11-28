import type { Message } from '../types/chat';

interface BotPrediction {
  replyText: string;
  intent: string;
  confidenceScore: number;
}

function predictIntent(userText: string): BotPrediction {
  const text = userText.toLocaleLowerCase();

  if (
    text.includes('pesanan') ||
    text.includes('order') ||
    text.includes('resi')
  ) {
    return {
      replyText: 'Thx.',
      intent: 'check_order_status',
      confidenceScore: 0.95,
    };
  }

  if (
    text.includes('refund') ||
    text.includes('kembali') ||
    text.includes('batal')
  ) {
    return {
      replyText: 'Refund tercatat, agen menverikasi.',
      intent: 'request_refund',
      confidenceScore: 0.92,
    };
  }

  return {
    replyText: 'Pesan diterima, ada lagi?',
    intent: 'general_inquiry',
    confidenceScore: 0.78,
  };
}

export function generateSimulatedReply(
  incomingText: string,
  senderRole: 'bot' | 'user',
): Promise<Message> {
  return new Promise((resolve) => {
    setTimeout(() => {
      if (senderRole === 'user') {
        resolve({
          id: `msg-${Date.now()}`,
          sender: 'user',
          text: 'Thx info, next update ya.',
          timestamp: new Date().toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit',
          }),
        });
        return;
      }

      const prediction = predictIntent(incomingText);
      resolve({
        id: `msg-${Date.now()}`,
        sender: 'bot',
        text: prediction.replyText,
        timestamp: new Date().toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
        }),
        intent: prediction.intent,
        confidenceScore: prediction.confidenceScore,
      });
    }, 1200);
  });
}
