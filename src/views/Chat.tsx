import {
  memo,
  useCallback,
  useMemo,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type RefObject,
} from 'react';
import { ArrowUpIcon } from '@phosphor-icons/react/dist/icons/ArrowUp';
import { ArrowDownIcon } from '@phosphor-icons/react/dist/icons/ArrowDown';
import { CheckIcon } from '@phosphor-icons/react/dist/icons/Check';
import { ChecksIcon } from '@phosphor-icons/react/dist/icons/Checks';
import { InfoIcon } from '@phosphor-icons/react/dist/icons/Info';
import { SignOutIcon } from '@phosphor-icons/react/dist/icons/SignOut';
import { ArrowClockwiseIcon } from '@phosphor-icons/react/dist/icons/ArrowClockwise';
import { ClockIcon } from '@phosphor-icons/react/dist/icons/Clock';
import { ChatsCircleIcon } from '@phosphor-icons/react/dist/icons/ChatsCircle';
import { ArrowBendUpLeftIcon } from '@phosphor-icons/react/dist/icons/ArrowBendUpLeft';
import { XIcon } from '@phosphor-icons/react/dist/icons/X';
import { excerpt, groupedRows, quoteLine, withQuote } from '../lib/transcript';
import { ConnectionArt, PrivacyNote } from '../components/Brand';
import { Timer } from './Waiting';
import { historyLimit } from '../lib/session';
import { messageError, characterCount, messageLimit } from '../lib/validation';
import type { Chat, Message } from '../lib/types';

type ComposerRef = { field: RefObject<HTMLTextAreaElement | null> };
type Send = (text: string, retryId?: number) => boolean;
type Props = {
  chat: Chat;
  send: Send;
  typing: (active: boolean) => void;
  details: () => void;
  end: () => void;
  closing: boolean;
};

const formatTime = new Intl.DateTimeFormat(undefined, { hour: '2-digit', minute: '2-digit' });
const statusLabels = {
  sent: 'Sent',
  delivered: 'Delivered to peer’s app',
  sending: 'Sending',
  received: 'Received',
  failed: 'Send failed',
};

const MessageRow = memo(function MessageRow({
  message,
  peer,
  nickname,
  grouped,
  latest,
  reply,
  retry,
}: {
  message: Message;
  peer: string;
  nickname: string;
  grouped: boolean;
  latest: boolean;
  reply: (text: string) => void;
  retry: Send;
}) {
  const { id, text, at, status } = message;
  const incoming = status === 'received';
  const name = incoming ? peer : nickname;
  const time = formatTime.format(at);
  const quoted = quoteLine(text);
  return (
    <li className={(incoming ? 'incoming' : 'outgoing') + (grouped ? ' grouped' : '')}>
      <span className="sr-only">
        {incoming ? (
          <>
            From <bdi>{peer}</bdi>
          </>
        ) : (
          'Sent by you'
        )}
      </span>
      {!grouped && (
        <div className="avatar" aria-hidden="true">
          {Array.from(name)[0]?.toUpperCase()}
        </div>
      )}
      <div className="bubble">
        <div className="stamp">
          {!grouped && (
            <>
              <strong aria-hidden="true" title={name}>
                <bdi>{name}</bdi>
              </strong>
              {!incoming && (
                <span className="self" aria-hidden="true">
                  (you)
                </span>
              )}
              {incoming && peer.toLowerCase() === 'you' && <span>(peer)</span>}
            </>
          )}
          <time dateTime={new Date(at).toISOString()}>{time}</time>
          {!incoming && (
            <span
              className={'receipt ' + status}
              role="img"
              aria-label={statusLabels[status]}
              title={statusLabels[status] + ' · ' + time}
            >
              {status === 'delivered' ? (
                <ChecksIcon weight="bold" />
              ) : status === 'sent' ? (
                <CheckIcon weight="bold" />
              ) : status === 'sending' ? (
                <ClockIcon />
              ) : null}
            </span>
          )}
        </div>
        <p dir="auto" title={grouped ? time : undefined}>
          {quoted && (
            <span className="quoted-text" dir="auto">
              {quoted}
            </span>
          )}
          {text.slice(quoted.length)}
        </p>
        {status === 'failed' && (
          <button type="button" className="retry text-button" onClick={() => retry(text, id)}>
            <ArrowClockwiseIcon />
            Failed to send · Retry
          </button>
        )}
      </div>
      <button
        type="button"
        className="icon quote-action"
        title="Reply with quote"
        aria-label={`Reply to ${incoming ? peer + ', message' : 'your message'} ${Math.abs(id)}, “${excerpt(text, 40)}” at ${time}`}
        tabIndex={latest ? 0 : -1}
        onClick={() => reply(text)}
        onKeyDown={(event) => {
          if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
          event.preventDefault();
          const row = event.currentTarget.closest('li');
          const adjacent =
            event.key === 'ArrowUp' ? row?.previousElementSibling : row?.nextElementSibling;
          adjacent?.querySelector<HTMLButtonElement>('.quote-action')?.focus();
        }}
      >
        <ArrowBendUpLeftIcon weight="bold" />
      </button>
    </li>
  );
});

function Transcript({
  chat,
  send,
  field,
  reply,
}: { chat: Chat; send: Send; reply: (text: string) => void } & ComposerRef) {
  const grouped = useMemo(() => groupedRows(chat.messages), [chat.messages]);
  const box = useRef<HTMLDivElement>(null);
  const following = useRef(true);
  const [unseen, setUnseen] = useState(0);
  const latest = chat.messages[chat.messages.length - 1];

  function latestMessage() {
    const list = box.current;
    if (list) list.scrollTop = list.scrollHeight;
    following.current = true;
    setUnseen(0);
  }

  useLayoutEffect(() => {
    if (following.current || !latest || latest.id > 0) latestMessage();
    else setUnseen((n) => n + 1);
  }, [latest?.id]);

  useLayoutEffect(() => {
    const resize = new ResizeObserver(() => {
      if (following.current) latestMessage();
    });
    resize.observe(box.current!);
    return () => resize.disconnect();
  }, []);

  return (
    <div className="transcript-wrap">
      <div
        className="transcript"
        ref={box}
        role="log"
        aria-label="Messages"
        aria-relevant="additions"
        tabIndex={0}
        onScroll={(event) => {
          const el = event.currentTarget;
          following.current = el.scrollHeight - el.scrollTop - el.clientHeight < 48;
          if (following.current) setUnseen(0);
        }}
      >
        {!latest ? (
          <div className="empty">
            <ChatsCircleIcon weight="duotone" />
            <h2>You’re connected</h2>
            <p>
              Say hello to <bdi>{chat.peer}</bdi>. Only the two of you are here.
            </p>
          </div>
        ) : (
          <div className="chat-width transcript-inner">
            {chat.discarded && <p className="chat-note">Showing the last {historyLimit} messages</p>}
            <ol>
              {chat.messages.map((message, i) => {
                return (
                  <MessageRow
                    key={message.id}
                    message={message}
                    peer={chat.peer}
                    nickname={chat.nickname}
                    grouped={grouped[i]}
                    latest={message === latest}
                    reply={reply}
                    retry={send}
                  />
                );
              })}
            </ol>
          </div>
        )}
      </div>
      {unseen > 0 && (
        <button
          type="button"
          className="new-messages secondary"
          onClick={() => {
            latestMessage();
            field.current?.focus();
          }}
        >
          <ArrowDownIcon />
          {unseen} new {unseen === 1 ? 'message' : 'messages'}
        </button>
      )}
    </div>
  );
}

function Composer({
  chat,
  send,
  typing,
  closing,
  quote,
  clearQuote,
  field,
}: Pick<Props, 'chat' | 'send' | 'typing' | 'closing'> &
  ComposerRef & { quote: string; clearQuote: () => void }) {
  const [value, setValue] = useState('');
  const lastSignal = useRef(0);
  const timer = useRef<number | undefined>(undefined);
  const prepared = withQuote(value, quote);
  const length = characterCount(prepared);
  const remaining = messageLimit - length;
  const error =
    remaining < 0
      ? 'Remove ' +
        (-remaining).toLocaleString() +
        (remaining === -1 ? ' character' : ' characters') +
        ' to send.'
      : value.trim()
        ? messageError(prepared, length)
        : undefined;
  function removeQuote() {
    clearQuote();
    field.current?.focus();
  }
  useLayoutEffect(() => {
    const el = field.current!;
    el.style.height = 'auto';
    el.style.height = el.scrollHeight + 'px';
  }, [value]);
  useEffect(() => () => clearTimeout(timer.current), []);

  function stopTyping() {
    clearTimeout(timer.current);
    if (lastSignal.current) typing(false);
    lastSignal.current = 0;
  }
  function edit(text: string) {
    setValue(text);
    if (!text.trim()) return stopTyping();
    const now = Date.now();
    if (now - lastSignal.current > 1200) {
      lastSignal.current = now;
      typing(true);
    }
    clearTimeout(timer.current);
    timer.current = window.setTimeout(stopTyping, 1800);
  }
  function submit() {
    if (!value.trim() || error || closing) return;
    if (send(withQuote(value.trim(), quote))) {
      stopTyping();
      clearQuote();
      setValue('');
      field.current?.focus();
    }
  }

  return (
    <div className="chat-width compose-area">
      <div className="typing" role="status">
        {chat.typingAt !== null && (
          <>
            <span className="typing-dots" aria-hidden="true">
              <i />
              <i />
              <i />
            </span>
            <bdi>{chat.peer}</bdi> is typing…
          </>
        )}
      </div>
      <div className={'composer' + (error ? ' invalid' : '')}>
        {quote && (
          <div className="quote-preview">
            <div id="quote-preview" role="status">
              <ArrowBendUpLeftIcon weight="bold" />
              <span className="sr-only">Replying with quote</span>
              <bdi title={quote}>{quote}</bdi>
            </div>
            <button
              type="button"
              className="icon"
              aria-label="Remove quote"
              title="Remove quote (Esc)"
              onClick={removeQuote}
            >
              <XIcon />
            </button>
          </div>
        )}
        <textarea
          aria-label="Message"
          aria-describedby={quote ? 'quote-preview message-help' : 'message-help'}
          aria-invalid={!!error}
          placeholder="Write a message…"
          dir="auto"
          autoFocus
          ref={field}
          rows={1}
          autoComplete="off"
          autoCapitalize="sentences"
          spellCheck={false}
          value={value}
          disabled={closing}
          onChange={(e) => edit(e.target.value)}
          onBlur={stopTyping}
          onKeyDown={(e) => {
            if (e.key === 'Escape' && quote && !e.nativeEvent.isComposing) {
              e.preventDefault();
              removeQuote();
            }
            if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing && e.keyCode !== 229) {
              e.preventDefault();
              if (!e.repeat) submit();
            }
          }}
        />
        <button
          type="button"
          className="send"
          aria-label="Send message"
          title="Send message (Enter)"
          disabled={!value.trim() || !!error || closing}
          onClick={submit}
        >
          <ArrowUpIcon weight="bold" />
        </button>
      </div>
      <div className="compose-hint" id="message-help">
        {error ? (
          <span role="alert">{error}</span>
        ) : (
          <span className="shortcuts">
            <kbd>Enter</kbd> to send <span aria-hidden="true">·</span> <kbd>Shift+Enter</kbd> for a new
            line
          </span>
        )}
        {remaining <= 400 && <span className="count">{length.toLocaleString()} / 2,000</span>}
      </div>
    </div>
  );
}

export function ChatView({ chat, send, typing, details, end, closing }: Props) {
  const field = useRef<HTMLTextAreaElement>(null);
  const [quote, setQuote] = useState('');
  const reply = useCallback((text: string) => {
    setQuote(excerpt(text));
    field.current?.focus();
  }, []);
  return (
    <main className="chat">
      <div className="chat-width conversation-top">
        <span className="conversation-title">Conversation</span>
        <button
          type="button"
          className="session-details"
          title="Session details"
          aria-label="Session details"
          onClick={details}
        >
          <InfoIcon />
          <span>Session details</span>
        </button>
      </div>
      <header className="chat-header">
        <div className="peer">
          <ConnectionArt state="connected" />
          <div className="identity">
            <h1 dir="auto" title={chat.peer}>
              {chat.peer}
            </h1>
            <div className="connection-status">
              <span className="signal" />
              Connected <Timer start={chat.connectedAt} />
            </div>
          </div>
        </div>
        <PrivacyNote />
        <button
          type="button"
          className="end-session secondary"
          aria-label="End session"
          title="End session"
          onClick={end}
        >
          <SignOutIcon />
          <span>End session</span>
        </button>
      </header>
      <Transcript field={field} chat={chat} send={send} reply={reply} />
      <Composer
        field={field}
        chat={chat}
        send={send}
        typing={typing}
        closing={closing}
        quote={quote}
        clearQuote={() => setQuote('')}
      />
    </main>
  );
}
