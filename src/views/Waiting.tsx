import { useEffect, useRef, useState } from 'react';
import { CheckIcon } from '@phosphor-icons/react/dist/icons/Check';
import { TimerIcon } from '@phosphor-icons/react/dist/icons/Timer';
import { CopyIcon } from '@phosphor-icons/react/dist/icons/Copy';
import { EyeIcon } from '@phosphor-icons/react/dist/icons/Eye';
import { EyeSlashIcon } from '@phosphor-icons/react/dist/icons/EyeSlash';
import { ArrowsClockwiseIcon } from '@phosphor-icons/react/dist/icons/ArrowsClockwise';
import { WarningCircleIcon } from '@phosphor-icons/react/dist/icons/WarningCircle';
import { SpinnerGapIcon } from '@phosphor-icons/react/dist/icons/SpinnerGap';
import { ConnectionPanel } from '../components/Brand';
import type { Session } from '../lib/types';

export function duration(seconds: number) {
  const s = Math.max(0, Math.floor(seconds));
  const parts = [Math.floor(s / 60) % 60, s % 60];
  if (s >= 3600) parts.unshift(Math.floor(s / 3600));
  return parts.map((n) => String(n).padStart(2, '0')).join(':');
}

export function Timer({ start, expiry }: { start?: number; expiry?: number }) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  return (
    <span
      className="timer"
      role="timer"
      aria-label={expiry ? 'Time left on invite' : 'Session duration'}
    >
      {expiry && <TimerIcon />}
      {duration(expiry ? Math.ceil((expiry - now) / 1000) : (now - (start ?? now)) / 1000)}
    </span>
  );
}

type Props = {
  waiting: Extract<Session, { phase: 'waiting' }>;
  stop: (restart?: { nickname: string; address: string }) => void;
  closing: boolean;
  replaced: boolean;
};

export function Waiting({ waiting, stop, closing, replaced }: Props) {
  const { nickname, address, secret, rejected, expires } = waiting;
  const invite = address + ' | ' + secret;
  const [reveal, setReveal] = useState(false);
  const [copy, setCopy] = useState<'idle' | 'busy' | 'done' | 'failed'>('idle');
  const text = useRef<HTMLTextAreaElement>(null);
  const sameComputer = address.startsWith('127.');
  useEffect(() => {
    if (copy !== 'done') return;
    const id = setTimeout(() => setCopy('idle'), 2800);
    return () => clearTimeout(id);
  }, [copy]);
  useEffect(() => {
    if (reveal && copy === 'failed') text.current?.select();
  }, [copy, reveal]);

  async function copyInvite() {
    setCopy('busy');
    try {
      await navigator.clipboard.writeText(invite);
      setCopy('done');
    } catch {
      setCopy('failed');
      setReveal(true);
    }
  }
  return (
    <main className="establish">
      <ConnectionPanel state="waiting" />
      <div className="scroll-area">
        <section className="setup waiting-view">
          <div className="hosting">
            <span className="signal pending" />
            Hosting as <bdi title={nickname}>{nickname}</bdi>
          </div>
          <div className="waiting-content">
            <div className="intro">
              <h1>Waiting for your guest</h1>
              <p role="status">
                {replaced ? (
                  <>
                    <strong>New invite ready.</strong> The previous invite no longer works.
                  </>
                ) : sameComputer ? (
                  'Open RawTalk again on this computer. Choose Join and paste this invite.'
                ) : (
                  'Share this invite privately. Only the first person to use it can join.'
                )}
              </p>
            </div>
            <div className="invitation">
              <div className="split-label">
                <strong>One-time invite</strong>
                <span className="expiry">
                  Expires in <Timer expiry={expires} />
                </span>
              </div>
              <div className="invite-key">
                {reveal ? (
                  <textarea
                    aria-label="Full invite"
                    rows={3}
                    ref={text}
                    value={invite}
                    readOnly
                    spellCheck={false}
                    onFocus={(event) => event.currentTarget.select()}
                  />
                ) : (
                  <code>
                    {address} <span aria-label="Key hidden">| ••••••••</span>
                  </code>
                )}
                <button
                  type="button"
                  className="icon"
                  aria-label={reveal ? 'Hide invite' : 'Show invite'}
                  title={reveal ? 'Hide invite' : 'Show invite'}
                  onClick={() => {
                    if (copy === 'failed') setCopy('idle');
                    setReveal(!reveal);
                  }}
                >
                  {reveal ? <EyeSlashIcon /> : <EyeIcon />}
                </button>
              </div>
              <div className="waiting-actions">
                <button
                  className="primary"
                  type="button"
                  onClick={copyInvite}
                  autoFocus
                  disabled={closing || copy === 'busy'}
                >
                  {copy === 'busy' ? (
                    <>
                      <SpinnerGapIcon className="spin" />
                      Copying…
                    </>
                  ) : copy === 'done' ? (
                    <>
                      <CheckIcon />
                      Invite copied
                    </>
                  ) : (
                    <>
                      <CopyIcon />
                      Copy invite
                    </>
                  )}
                </button>
                <button
                  className="text-button"
                  type="button"
                  disabled={closing || copy === 'busy'}
                  title="Replace this invite and invalidate the previous one"
                  onClick={() => stop({ nickname, address })}
                >
                  <ArrowsClockwiseIcon />
                  New invite
                </button>
              </div>
              <div aria-live="polite">
                {copy === 'failed' && (
                  <p className="field-error">
                    <WarningCircleIcon weight="fill" /> Clipboard unavailable. Select the invite and
                    press Ctrl+C.
                  </p>
                )}
                {copy === 'done' && <p className="sr-only">Invite copied to the clipboard.</p>}
              </div>
            </div>
            {rejected && (
              <p className="notice info" role="status">
                <WarningCircleIcon weight="duotone" />
                An attempt didn’t match. You’re still waiting for a guest.
              </p>
            )}
            <p className="hint">Copied invites may stay in clipboard history.</p>
            <div className="cancel-wait">
              <button className="secondary" type="button" disabled={closing} onClick={() => stop()}>
                Cancel
              </button>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
