import { useCallback, useEffect, useRef, useState } from 'react';
import * as desktop from '../lib/tauri';
import type { Request, Session } from '../lib/types';
import { append, mark, transition } from '../lib/session';
import { messageError } from '../lib/validation';

type Attempt = {
  id: string;
  started: Promise<void>;
  queue: Promise<void>;
  closing: boolean;
  sent: number;
  received: number;
};

export function useConnection() {
  const [session, setSession] = useState<Session>({ phase: 'idle' });
  const [closing, setClosing] = useState(false);
  const [failure, setFailure] = useState('');
  const current = useRef<Attempt | null>(null);

  function start(request: Request, nickname: string) {
    if (current.current) return;
    const attempt: Attempt = {
      id: crypto.randomUUID(),
      started: Promise.resolve(),
      queue: Promise.resolve(),
      closing: false,
      sent: 0,
      received: 0,
    };
    current.current = attempt;
    setFailure('');
    setSession({ phase: 'starting', role: request.role });
    attempt.started = desktop
      .connect(attempt.id, request, nickname, (event) => {
        if (current.current !== attempt || attempt.closing) return;
        if (event.type === 'closed') current.current = null;
        const received = event.type === 'received' ? ++attempt.received : 0;
        const now = Date.now();
        setSession((prev) => transition(prev, event, nickname, now, received));
      })
      .catch((error) => {
        if (current.current !== attempt || attempt.closing) return;
        current.current = null;
        setSession({
          phase: 'idle',
          notice: {
            kind: 'error',
            text: typeof error === 'string' ? error : 'Couldn’t start a session. Try again.',
          },
        });
      });
  }

  async function stop(restart?: { address: string; nickname: string }) {
    const attempt = current.current;
    if (!attempt || attempt.closing) return;
    attempt.closing = true;
    setClosing(true);
    setFailure('');
    try {
      // A cancel can arrive before Rust has registered this particular attempt.
      await attempt.started;
      await desktop.disconnect(attempt.id);
      current.current = null;
      setSession({
        phase: 'idle',
        notice:
          session.phase === 'chat' ? { kind: 'info', text: 'Session ended. Chat cleared.' } : undefined,
      });
      if (restart) start({ role: 'host', address: restart.address }, restart.nickname);
    } catch {
      attempt.closing = false;
      setFailure('Couldn’t confirm disconnection. Try again or close RawTalk.');
    } finally {
      setClosing(false);
    }
  }

  const send = useCallback(
    (text: string, retryId?: number) => {
      const attempt = current.current;
      if (!attempt || attempt.closing || session.phase !== 'chat' || messageError(text)) return false;
      const id = ++attempt.sent;
      const at = Date.now();
      setSession((prev) => {
        if (prev.phase !== 'chat') return prev;
        const chat = retryId
          ? { ...prev, messages: prev.messages.filter((m) => m.id !== retryId) }
          : prev;
        return append(chat, { id, text, at, status: 'sending' });
      });
      // Serialize IPC submissions as well as socket writes. Rapid Enter presses
      // should preserve message order even if the webview schedules calls apart.
      attempt.queue = attempt.queue.then(async () => {
        if (current.current !== attempt || attempt.closing) return;
        try {
          await desktop.send(attempt.id, id, text);
        } catch {
          if (current.current === attempt) {
            setSession((prev) => (prev.phase === 'chat' ? mark(prev, id, 'failed') : prev));
          }
        }
      });
      return true;
    },
    [session.phase],
  );

  function typing(active: boolean) {
    const attempt = current.current;
    if (attempt && !attempt.closing && session.phase === 'chat') {
      // A typing signal is transient. It expires on the receiving client.
      void desktop.typing(attempt.id, active).catch(() => undefined);
    }
  }

  const typingAt = session.phase === 'chat' ? session.typingAt : null;
  useEffect(() => {
    if (typingAt === null) return;
    const timer = window.setTimeout(() => {
      setSession((prev) =>
        prev.phase === 'chat' && prev.typingAt === typingAt ? { ...prev, typingAt: null } : prev,
      );
    }, 3500);
    return () => clearTimeout(timer);
  }, [typingAt]);

  function clearNotice() {
    setSession((prev) => (prev.phase === 'idle' && prev.notice ? { phase: 'idle' } : prev));
  }
  return { session, start, stop, send, typing, closing, failure, clearNotice };
}
