import { useEffect, useRef, useState } from 'react';
import { getCurrentWindow } from '@tauri-apps/api/window';
import { WindowBar } from './components/WindowBar';
import { Setup } from './views/Setup';
import { Waiting } from './views/Waiting';
import { ChatView } from './views/Chat';
import { ChatInfo, Dialog, Help, Settings } from './views/Dialogs';
import { useTheme } from './hooks/useTheme';
import { useConnection } from './hooks/useConnection';
import { native } from './lib/tauri';
import './styles/globals.css';

type Panel = 'help' | 'settings' | 'details' | 'end' | 'quit' | null;

export default function App() {
  const theme = useTheme();
  const { session, start, stop, send, typing, closing, failure, clearNotice } = useConnection();
  const [binding, setBinding] = useState({ ip: '', port: '7777' });
  const [panel, setPanel] = useState<Panel>(null);
  const [replacing, setReplacing] = useState<number | null>(null);
  const [windowError, setWindowError] = useState('');
  const active = session.phase !== 'idle';
  const requestExit = useRef<() => void>(() => {});

  function quit() {
    if (!native) return;
    void getCurrentWindow()
      .destroy()
      .catch(() => setWindowError('Couldn’t close RawTalk. Try again.'));
  }
  requestExit.current = () => {
    if (active) setPanel('quit');
    else quit();
  };

  useEffect(() => {
    if (!native) return;
    const subscription = getCurrentWindow().onCloseRequested((event) => {
      event.preventDefault();
      requestExit.current();
    });
    return () => {
      void subscription.then((unlisten) => unlisten());
    };
  }, []);

  useEffect(() => {
    if (!active)
      setPanel((prev) => (prev === 'end' || prev === 'quit' || prev === 'details' ? null : prev));
  }, [active]);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      const mod = event.ctrlKey || event.metaKey;
      if (event.key === 'F1' || (mod && event.key === ',')) {
        event.preventDefault();
        if (!panel) setPanel(event.key === 'F1' ? 'help' : 'settings');
      }
      if (mod && event.key.toLowerCase() === 'w' && native) {
        event.preventDefault();
        requestExit.current();
      }
      if (active && (event.key === 'F5' || (mod && event.key.toLowerCase() === 'r'))) {
        event.preventDefault();
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [active, panel]);

  const dismiss = () => setPanel(null);
  const quitAfter = panel === 'quit';
  return (
    <>
      <WindowBar
        help={() => setPanel('help')}
        settings={() => setPanel('settings')}
        close={() => requestExit.current()}
      />
      {(windowError || failure) && (
        <p className="notice error" role="alert">
          {windowError || failure}
        </p>
      )}
      {session.phase === 'chat' ? (
        <ChatView
          chat={session}
          send={send}
          typing={typing}
          closing={closing}
          details={() => setPanel('details')}
          end={() => setPanel('end')}
        />
      ) : session.phase === 'waiting' ? (
        <Waiting
          key={session.expires}
          waiting={session}
          replaced={replacing !== null && session.expires !== replacing}
          stop={(restart) => {
            setReplacing(restart ? session.expires : null);
            void stop(restart);
          }}
          closing={closing}
        />
      ) : (
        <Setup
          binding={binding}
          remember={setBinding}
          start={(request, name) => {
            setReplacing(null);
            start(request, name);
          }}
          cancel={() => void stop()}
          pending={session.phase === 'starting'}
          notice={session.phase === 'idle' ? session.notice : undefined}
          clearNotice={clearNotice}
        />
      )}

      {panel === 'settings' && (
        <Dialog title="Settings" close={dismiss}>
          <Settings {...theme} />
        </Dialog>
      )}
      {panel === 'help' && (
        <Dialog title="How it works" close={dismiss}>
          <Help />
        </Dialog>
      )}
      {panel === 'details' && session.phase === 'chat' && (
        <Dialog title="Session details" close={dismiss}>
          <ChatInfo chat={session} />
        </Dialog>
      )}
      {(panel === 'end' || quitAfter) && (
        <Dialog confirm title={quitAfter ? 'Close RawTalk?' : 'End this session?'} close={dismiss}>
          <p>
            {session.phase === 'chat'
              ? 'This disconnects both of you and clears the chat. You can’t reopen it.'
              : 'Closing RawTalk cancels this connection and invalidates any active invite.'}
          </p>
          <div className="dialog-actions">
            <button className="secondary" type="button" onClick={dismiss} data-initial>
              Cancel
            </button>
            <button
              className="danger"
              disabled={closing}
              type="button"
              onClick={async () => {
                dismiss();
                await stop();
                if (quitAfter) quit();
              }}
            >
              {quitAfter ? 'Close RawTalk' : 'End session'}
            </button>
          </div>
        </Dialog>
      )}
    </>
  );
}
