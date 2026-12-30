import { Channel, invoke, isTauri } from '@tauri-apps/api/core';
import type { Network, Request, SessionEvent } from './types';

export const native = isTauri();
export const loadNetworks = () => invoke<Network[]>('networks');
export const openAuthor = () => invoke<void>('open_author');

export function connect(
  sessionId: string,
  request: Request,
  nickname: string,
  receive: (event: SessionEvent) => void,
) {
  const events = new Channel<SessionEvent>();
  events.onmessage = receive;
  return invoke<void>('start_session', { sessionId, request, nickname, events });
}

export const disconnect = (sessionId: string) => invoke<void>('disconnect', { sessionId });
export const send = (sessionId: string, id: number, text: string) =>
  invoke<void>('send_message', { sessionId, id, text });
export const typing = (sessionId: string, active: boolean) =>
  invoke<void>('set_typing', { sessionId, active });
