export const themes = ['obsidian', 'phosphor', 'snowfall'] as const;
export type Theme = (typeof themes)[number];

export type Network = { ip: string; label: string };
export type Request =
  { role: 'host'; address: string } | { role: 'join'; address: string; secret: string };

export type SessionEvent =
  | { type: 'waiting'; address: string; secret: string; seconds: number }
  | { type: 'rejected' }
  | { type: 'connected'; name: string; address: string }
  | { type: 'received'; text: string }
  | { type: 'sent' | 'delivered'; id: number }
  | { type: 'typing'; active: boolean }
  | { type: 'closed'; reason: string };

export type Message = {
  id: number;
  text: string;
  at: number;
  status: 'sending' | 'sent' | 'delivered' | 'failed' | 'received';
};
export type Notice = { kind: 'error' | 'info'; text: string };
export type Session =
  | { phase: 'idle'; notice?: Notice }
  | { phase: 'starting'; role: Request['role'] }
  | {
      phase: 'waiting';
      nickname: string;
      address: string;
      secret: string;
      expires: number;
      rejected: boolean;
    }
  | Chat;

export type Chat = {
  phase: 'chat';
  role: Request['role'];
  nickname: string;
  peer: string;
  address: string;
  connectedAt: number;
  typingAt: number | null;
  messages: Message[];
  discarded: boolean;
};
