import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ArrowUpRightIcon } from '@phosphor-icons/react/dist/icons/ArrowUpRight';
import { CheckCircleIcon } from '@phosphor-icons/react/dist/icons/CheckCircle';
import { XIcon } from '@phosphor-icons/react/dist/icons/X';
import { SignOutIcon } from '@phosphor-icons/react/dist/icons/SignOut';
import { CaretDownIcon } from '@phosphor-icons/react/dist/icons/CaretDown';
import { BroadcastIcon } from '@phosphor-icons/react/dist/icons/Broadcast';
import { WifiHighIcon } from '@phosphor-icons/react/dist/icons/WifiHigh';
import { SignInIcon } from '@phosphor-icons/react/dist/icons/SignIn';
import { LockKeyIcon } from '@phosphor-icons/react/dist/icons/LockKey';
import { ChecksIcon } from '@phosphor-icons/react/dist/icons/Checks';
import { themes, type Chat, type Theme } from '../lib/types';
import { native, openAuthor } from '../lib/tauri';
import { version } from '../../package.json';
import { ConnectionArt } from '../components/Brand';
import { Timer } from './Waiting';

type DialogProps = { confirm?: boolean; title: string; children: ReactNode; close: () => void };
export function Dialog({ title, children, close, confirm }: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    const opener = document.activeElement;
    dialog.showModal();
    dialog.querySelector<HTMLElement>('[data-initial]')?.focus();
    return () => {
      dialog.close();
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus();
    };
  }, []);
  return (
    <dialog
      ref={ref}
      aria-labelledby="dialog-heading"
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div className={confirm ? 'dialog-body confirmation' : 'dialog-body'}>
        <div className="split-label">
          <h2 id="dialog-heading">
            {confirm && <SignOutIcon weight="duotone" />}
            {title}
          </h2>
          <button className="icon" aria-label="Close dialog" title="Close" type="button" onClick={close}>
            <XIcon />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}

export function Settings({ theme, setTheme }: { theme: Theme; setTheme: (t: Theme) => void }) {
  const [failed, setFailed] = useState(false);
  return (
    <>
      <fieldset className="theme-picker">
        <legend>Appearance</legend>
        {themes.map((t) => (
          <label key={t} className="theme-row">
            <input
              type="radio"
              name="theme"
              className="sr-only"
              checked={theme === t}
              onChange={() => setTheme(t)}
            />
            <span className={'swatch ' + t} aria-hidden="true">
              <ConnectionArt state="host" />
              <i />
              <i />
              <i />
            </span>
            <span>{t[0].toUpperCase() + t.slice(1)}</span>
            {t === theme && <CheckCircleIcon weight="fill" />}
          </label>
        ))}
      </fieldset>
      <p className="hint">RawTalk saves only your theme on this device.</p>
      <div className="about">
        <span>RawTalk {version}</span>
        {native ? (
          <button className="text-button" onClick={() => void openAuthor().catch(() => setFailed(true))}>
            Saqlain Abbas <ArrowUpRightIcon />
          </button>
        ) : (
          <a href="https://github.com/Razee4315" target="_blank" rel="noreferrer">
            Saqlain Abbas
          </a>
        )}
      </div>
      {failed && (
        <p role="alert" className="field-error">
          Couldn’t open the browser.
        </p>
      )}
    </>
  );
}

export function Help() {
  return (
    <div className="instructions">
      <section>
        <h3>
          <WifiHighIcon />
          Use the same network
        </h3>
        <p>
          Connect both devices to the same local network or a shared VPN. RawTalk connects them directly.
        </p>
      </section>
      <section>
        <h3>
          <BroadcastIcon />
          Create a private invite
        </h3>
        <p>
          Choose Host, enter a nickname and create an invite. Share it privately. Anyone with the key can
          join first.
        </p>
      </section>
      <section>
        <h3>
          <SignInIcon />
          Join the chat
        </h3>
        <p>
          On the other device, choose Join. Enter your nickname, paste the full invite and select Join
          chat.
        </p>
      </section>
      <details>
        <summary>
          Can’t connect?
          <CaretDownIcon />
        </summary>
        <p>
          Keep the host window open. Check the host’s network selection and that its firewall allows
          RawTalk on that trusted network. A guest Wi-Fi network may block direct connections.
        </p>
        <p>
          To try RawTalk on one PC, launch it twice. In the host’s Network settings, choose “127.0.0.1 ·
          This PC”.
        </p>
      </details>
      <details>
        <summary>
          How do I quote a message?
          <CaretDownIcon />
        </summary>
        <p>
          Hover over a message and choose the reply arrow. From the message list, press Tab to reach the
          latest reply arrow. Use ↑ or ↓ to choose a message, then press Enter.
        </p>
        <p>
          Press Escape to remove a quote. The excerpt is part of your encrypted message and counts toward
          the 2,000-character limit.
        </p>
      </details>
      <details>
        <summary>
          What stays private?
          <CaretDownIcon />
        </summary>
        <p>
          The invitation key protects your connection. Each peer sees the other’s IP address and chosen
          nickname. A nickname doesn’t verify identity.
        </p>
        <p>
          RawTalk keeps up to 500 recent messages in memory and clears them when the session ends. Other
          people can still copy or capture what they see. Clipboard history belongs to your operating
          system.
        </p>
      </details>
    </div>
  );
}

export function ChatInfo({ chat }: { chat: Chat }) {
  return (
    <>
      <dl className="session-info">
        <dt>Your nickname</dt>
        <dd dir="auto">{chat.nickname}</dd>
        <dt>{chat.role === 'host' ? 'Guest' : 'Host'}</dt>
        <dd dir="auto">{chat.peer}</dd>
        <dt>Peer address</dt>
        <dd>
          <code>{chat.address}</code>
        </dd>
        <dt>Connected for</dt>
        <dd>
          <Timer start={chat.connectedAt} />
        </dd>
      </dl>
      <p className="explanation">
        <LockKeyIcon weight="duotone" />
        This direct chat is end-to-end encrypted. Verify your partner’s identity separately.
      </p>
      <p className="explanation">
        <ChecksIcon weight="bold" />
        Two checks confirm delivery to the other app. RawTalk doesn’t track when messages are read.
      </p>
    </>
  );
}
