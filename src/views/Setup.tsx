import { useEffect, useLayoutEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { ArrowRightIcon } from '@phosphor-icons/react/dist/icons/ArrowRight';
import { CaretDownIcon } from '@phosphor-icons/react/dist/icons/CaretDown';
import { WarningCircleIcon } from '@phosphor-icons/react/dist/icons/WarningCircle';
import { SignInIcon } from '@phosphor-icons/react/dist/icons/SignIn';
import { EyeIcon } from '@phosphor-icons/react/dist/icons/Eye';
import { EyeSlashIcon } from '@phosphor-icons/react/dist/icons/EyeSlash';
import { SpinnerGapIcon } from '@phosphor-icons/react/dist/icons/SpinnerGap';
import { BroadcastIcon } from '@phosphor-icons/react/dist/icons/Broadcast';
import { ArrowsClockwiseIcon } from '@phosphor-icons/react/dist/icons/ArrowsClockwise';
import { UserIcon } from '@phosphor-icons/react/dist/icons/User';
import { XIcon } from '@phosphor-icons/react/dist/icons/X';
import { WifiHighIcon } from '@phosphor-icons/react/dist/icons/WifiHigh';
import { KeyIcon } from '@phosphor-icons/react/dist/icons/Key';
import { CheckCircleIcon } from '@phosphor-icons/react/dist/icons/CheckCircle';
import { LinkIcon } from '@phosphor-icons/react/dist/icons/Link';
import { ConnectionPanel } from '../components/Brand';
import { loadNetworks, native } from '../lib/tauri';
import { endpoint, nameError, parseAddress, parseInvite, portError } from '../lib/validation';
import type { Network, Notice, Request } from '../lib/types';

type Binding = { ip: string; port: string };
type Props = {
  binding: Binding;
  remember: (binding: Binding) => void;
  start: (req: Request, nickname: string) => void;
  cancel: () => void;
  pending: boolean;
  notice?: Notice;
  clearNotice: () => void;
};

type Field = 'nickname' | 'port' | 'invite' | 'address' | 'secret';
const roles = ['host', 'join'] as const;

export function Setup({ binding, remember, start, cancel, pending, notice, clearNotice }: Props) {
  const [role, setRole] = useState<Request['role']>('host');
  const [nickname, setNickname] = useState('');
  const [port, setPort] = useState(binding.port);
  const [addresses, setAddresses] = useState<Network[]>([]);
  const [ip, setIp] = useState(binding.ip);
  const [refresh, setRefresh] = useState(0);
  const [fetching, setFetching] = useState(native);
  const [networkError, setNetworkError] = useState(false);
  const [invite, setInvite] = useState('');
  const [manual, setManual] = useState(false);
  const [reveal, setReveal] = useState(false);
  const [error, setError] = useState<{ at: Field; text: string }>();
  const network = useRef<HTMLDetailsElement>(null);
  const host = role === 'host';

  useEffect(() => {
    if (!native) return;
    let alive = true;
    setFetching(true);
    setNetworkError(false);
    loadNetworks()
      .then((list) => {
        if (!alive) return;
        setAddresses(list);
        // Never silently widen a previous choice when an adapter disappears.
        setIp((old) =>
          !old ? (list[0]?.ip ?? '') : list.some((a) => a.ip === old) ? old : '127.0.0.1',
        );
      })
      .catch(() => {
        if (alive) setNetworkError(true);
      })
      .finally(() => {
        if (alive) setFetching(false);
      });
    return () => {
      alive = false;
    };
  }, [refresh]);

  useLayoutEffect(() => {
    if (error) {
      const input = document.getElementById(error.at);
      input?.focus();
      document.getElementById('field-error')?.scrollIntoView({ block: 'nearest' });
      // Keep the correction and its action together when both fit. At
      // larger text scales the focused input takes priority.
      const action = document.querySelector('.setup [type="submit"]');
      const available = window.innerHeight - (document.querySelector('.window-bar')?.clientHeight ?? 0);
      if (
        input &&
        action &&
        action.getBoundingClientRect().bottom - input.getBoundingClientRect().top <= available - 32
      )
        action.scrollIntoView({ block: 'nearest' });
    } else if (notice?.kind === 'error') {
      if (network.current) network.current.open = true;
      const target = host ? 'port' : manual ? 'secret' : 'invite';
      document.getElementById(target)?.focus({ preventScroll: true });
      document.querySelector('.setup [type="submit"]')?.scrollIntoView({ block: 'nearest' });
    } else if (notice) {
      document.getElementById('session-notice')?.scrollIntoView({ block: 'nearest' });
    }
  }, [error, notice, host, manual]);

  function clear() {
    setError(undefined);
    clearNotice();
  }

  function changeRole(next: Request['role']) {
    if (pending || next === role) return;
    clear();
    setRole(next);
    setReveal(false);
  }

  function tabKeys(event: KeyboardEvent<HTMLButtonElement>) {
    if (!['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    const next = event.key === 'Home' ? 'host' : event.key === 'End' ? 'join' : host ? 'join' : 'host';
    changeRole(next);
    document.getElementById(next)?.focus();
  }

  function invalid(at: Field, text: string) {
    setError({ at, text });
    if (at === 'port' && network.current) network.current.open = true;
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    if (pending || !native) return;
    clear();
    const nameProblem = nameError(nickname);
    if (nameProblem) return invalid('nickname', nameProblem);
    if (host) {
      const portProblem = portError(port);
      if (portProblem) return invalid('port', portProblem);
      if (!ip || fetching || networkError) return;
      remember({ ip, port });
      start({ role: 'host', address: endpoint(ip, port) }, nickname.trim());
    } else {
      const parsed = parseInvite(invite);
      if (typeof parsed === 'string') {
        const field = !manual
          ? 'invite'
          : typeof parseAddress(address) === 'string'
            ? 'address'
            : 'secret';
        return invalid(field, parsed);
      }
      setReveal(false);
      if (parsed.address.startsWith('127.') || parsed.address.startsWith('[::1]')) {
        remember({ ip: '127.0.0.1', port: binding.port });
      }
      start(parsed, nickname.trim());
    }
  }

  const separator = invite.indexOf('|');
  const address = (separator < 0 ? invite : invite.slice(0, separator)).trim();
  const secret = separator < 0 ? '' : invite.slice(separator + 1).trim();
  const feedback = (field: Field) =>
    error?.at === field ? ({ 'aria-invalid': true, 'aria-describedby': 'field-error' } as const) : {};
  const validation = (field: Field) =>
    error?.at === field && (
      <p className="field-error" role="alert" id="field-error">
        <WarningCircleIcon weight="fill" />
        {error.text}
      </p>
    );
  const eye = (
    <button
      className="icon eye"
      type="button"
      title={reveal ? 'Hide key' : 'Show key'}
      aria-label={reveal ? 'Hide key' : 'Show key'}
      onClick={() => setReveal(!reveal)}
    >
      {reveal ? <EyeSlashIcon /> : <EyeIcon />}
    </button>
  );
  const selectedNetwork = addresses.find((a) => a.ip === ip);
  const networkLabel = fetching
    ? 'Finding networks…'
    : networkError
      ? 'Unavailable'
      : ip === '127.0.0.1'
        ? 'This computer only'
        : (selectedNetwork?.label ?? 'Local network');

  return (
    <main className="establish">
      <ConnectionPanel state={pending ? 'starting' : notice?.kind === 'info' ? 'ended' : role} />
      <div className="scroll-area">
        <section className="setup">
          {!native && (
            <p role="alert" className="notice error">
              Open the RawTalk desktop app to host or join a chat.
            </p>
          )}
          {notice?.kind === 'info' && (
            <div id="session-notice" className="notice info" role="status">
              <CheckCircleIcon weight="duotone" />
              <span>{notice.text}</span>
              <button className="icon" type="button" aria-label="Dismiss" onClick={clearNotice}>
                <XIcon />
              </button>
            </div>
          )}

          <div className="role-switch" role="tablist" aria-label="Session">
            {roles.map((key) => (
              <button
                key={key}
                id={key}
                role="tab"
                type="button"
                disabled={pending}
                aria-selected={role === key}
                aria-controls="setup-form"
                tabIndex={role === key ? 0 : -1}
                onKeyDown={tabKeys}
                onClick={() => changeRole(key)}
              >
                {key === 'host' ? (
                  <>
                    <BroadcastIcon />
                    Host
                  </>
                ) : (
                  <>
                    <SignInIcon />
                    Join
                  </>
                )}
              </button>
            ))}
          </div>
          <div id="setup-form" role="tabpanel" aria-labelledby={role}>
            <div className="intro" key={role}>
              <h1>{host ? 'Host a chat' : 'Join a chat'}</h1>
              <p>
                {host
                  ? 'Invite one person on your network or VPN.'
                  : 'Use the invite your host shared with you.'}
              </p>
            </div>
            <form autoComplete="off" onSubmit={submit} noValidate>
              <fieldset disabled={pending}>
                <div className="field">
                  <label htmlFor="nickname">Your nickname</label>
                  <div className="input-wrap">
                    <UserIcon weight="duotone" />
                    <input
                      id="nickname"
                      dir="auto"
                      type="text"
                      value={nickname}
                      placeholder="Name for this chat"
                      spellCheck={false}
                      autoComplete="off"
                      autoCapitalize="words"
                      onChange={(e) => {
                        setNickname(e.target.value);
                        clear();
                      }}
                      {...feedback('nickname')}
                    />
                  </div>
                  {validation('nickname')}
                </div>

                {host ? (
                  <details ref={network} className="advanced" open={networkError || undefined}>
                    <summary>
                      <WifiHighIcon />
                      <span>Network settings</span>
                      <span className="current-network">{networkLabel}</span>
                      <CaretDownIcon />
                    </summary>
                    <div className="network-fields">
                      <div className="field">
                        <label htmlFor="network">Listen on</label>
                        <div className="select-wrap">
                          <select
                            id="network"
                            title={selectedNetwork ? selectedNetwork.label + ' · ' + ip : undefined}
                            value={ip}
                            onChange={(e) => {
                              setIp(e.target.value);
                              clear();
                            }}
                            disabled={fetching || networkError}
                          >
                            {addresses.map((a) => (
                              <option key={a.ip} value={a.ip}>
                                {a.ip} · {a.ip === '127.0.0.1' ? 'This PC' : a.label}
                              </option>
                            ))}
                          </select>
                          <CaretDownIcon />
                        </div>
                      </div>
                      <div className="field">
                        <label htmlFor="port">Port</label>
                        <input
                          id="port"
                          inputMode="numeric"
                          value={port}
                          onChange={(e) => {
                            setPort(e.target.value);
                            clear();
                          }}
                          {...feedback('port')}
                        />
                      </div>
                      <button
                        className="icon refresh"
                        type="button"
                        disabled={fetching}
                        title="Refresh networks"
                        aria-label="Refresh networks"
                        onClick={() => {
                          setRefresh((n) => n + 1);
                          clear();
                        }}
                      >
                        <ArrowsClockwiseIcon className={fetching ? 'spin' : ''} />
                      </button>
                    </div>
                    {validation('port')}
                    {notice?.kind !== 'error' && (
                      <p className="hint">
                        {networkError
                          ? 'Couldn’t load addresses. Refresh to try again.'
                          : ip === '127.0.0.1'
                            ? 'Open RawTalk twice to try a chat on this computer.'
                            : 'Choose the network you share with your guest.'}
                      </p>
                    )}
                  </details>
                ) : (
                  <div className="field">
                    <div className="split-label">
                      <label htmlFor={manual ? 'address' : 'invite'}>
                        {manual ? 'Host address' : 'Invitation'}
                      </label>
                      <button
                        type="button"
                        className="text-button"
                        onClick={() => {
                          setManual(!manual);
                          setReveal(false);
                          clear();
                        }}
                      >
                        {manual ? 'Use one invite' : 'Enter separately'}
                      </button>
                    </div>
                    {manual && (
                      <>
                        <input
                          id="address"
                          placeholder="192.168.1.8:7777"
                          spellCheck={false}
                          value={address}
                          onChange={(e) => {
                            const text = e.target.value;
                            setInvite(text.includes('|') ? text : text + ' | ' + secret);
                            clear();
                          }}
                          {...feedback('address')}
                        />
                        {validation('address')}
                        <label className="second-label" htmlFor="secret">
                          Shared key
                        </label>
                      </>
                    )}
                    <div className="input-wrap private">
                      {manual ? <KeyIcon weight="duotone" /> : <LinkIcon />}
                      <input
                        id={manual ? 'secret' : 'invite'}
                        value={manual ? secret : invite}
                        placeholder={manual ? '43-character key' : 'Paste the full invite here'}
                        type={reveal ? 'text' : 'password'}
                        autoComplete="off"
                        autoCapitalize="off"
                        spellCheck={false}
                        onChange={(e) => {
                          const text = e.target.value;
                          setInvite(manual && !text.includes('|') ? address + ' | ' + text : text);
                          clear();
                        }}
                        {...feedback(manual ? 'secret' : 'invite')}
                      />
                      {eye}
                    </div>
                    {validation(manual ? 'secret' : 'invite')}
                  </div>
                )}
              </fieldset>
              {notice?.kind === 'error' && (
                <div id="session-notice" className="notice error" role="alert">
                  <WarningCircleIcon />
                  <span>{notice.text}</span>
                  <button className="icon" type="button" aria-label="Dismiss" onClick={clearNotice}>
                    <XIcon />
                  </button>
                </div>
              )}
              {pending ? (
                <div className="progress">
                  <span role="status">
                    <SpinnerGapIcon className="spin" />
                    {host ? 'Opening port…' : 'Connecting…'}
                  </span>
                  <button type="button" className="secondary" onClick={cancel}>
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="submit"
                  className="primary"
                  disabled={!native || (host && (!ip || fetching || networkError))}
                >
                  {host ? 'Create invite' : 'Join chat'}
                  <ArrowRightIcon weight="bold" />
                </button>
              )}
            </form>
          </div>
        </section>
      </div>
    </main>
  );
}
