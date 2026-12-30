import type { Chat, Message, Session, SessionEvent } from './types';

export const historyLimit = 500;

export function append(chat: Chat, message: Message): Chat {
  const discarded = chat.messages.length >= historyLimit;
  return {
    ...chat,
    discarded: discarded || chat.discarded,
    messages: [...(discarded ? chat.messages.slice(1) : chat.messages), message],
  };
}

export function mark(chat: Chat, id: number, status: Message['status']): Chat {
  return {
    ...chat,
    messages: chat.messages.map((m) => (m.id === id && m.status !== 'delivered' ? { ...m, status } : m)),
  };
}

// A terminal transition returns a fresh state. No key, nickname, transcript or
// pending receipt is carried from an ended session to the next one.
export function transition(
  state: Session,
  event: SessionEvent,
  nickname: string,
  now: number,
  receiveId: number,
): Session {
  if (state.phase === 'idle') return state;
  if (event.type === 'closed') {
    const active = state.phase === 'chat';
    return {
      phase: 'idle',
      notice: {
        kind: active ? 'info' : 'error',
        text: event.reason + (active ? ' Chat cleared.' : ''),
      },
    };
  }
  if (event.type === 'waiting' && state.phase === 'starting') {
    return {
      phase: 'waiting',
      nickname,
      address: event.address,
      secret: event.secret,
      expires: now + event.seconds * 1000,
      rejected: false,
    };
  }
  if (event.type === 'rejected' && state.phase === 'waiting') return { ...state, rejected: true };
  if (event.type === 'connected' && (state.phase === 'waiting' || state.phase === 'starting')) {
    return {
      phase: 'chat',
      role: state.phase === 'waiting' ? 'host' : state.role,
      peer: event.name,
      nickname,
      connectedAt: now,
      address: event.address,
      messages: [],
      typingAt: null,
      discarded: false,
    };
  }
  if (state.phase !== 'chat') return state;
  if (event.type === 'received') {
    return append(
      { ...state, typingAt: null },
      {
        id: -receiveId,
        text: event.text,
        at: now,
        status: 'received',
      },
    );
  }
  if (event.type === 'typing') return { ...state, typingAt: event.active ? now : null };
  if (event.type === 'sent' || event.type === 'delivered') return mark(state, event.id, event.type);
  return state;
}
