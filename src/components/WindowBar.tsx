import { useEffect, useState, type MouseEvent } from 'react';
import { getCurrentWindow } from '@tauri-apps/api/window';
import { QuestionIcon } from '@phosphor-icons/react/dist/icons/Question';
import { GearSixIcon } from '@phosphor-icons/react/dist/icons/GearSix';
import { MinusIcon } from '@phosphor-icons/react/dist/icons/Minus';
import { SquareIcon } from '@phosphor-icons/react/dist/icons/Square';
import { CopySimpleIcon } from '@phosphor-icons/react/dist/icons/CopySimple';
import { XIcon } from '@phosphor-icons/react/dist/icons/X';
import { native } from '../lib/tauri';
import { Mark } from './Brand';

const win = native ? getCurrentWindow() : null;
type Props = { settings: () => void; help: () => void; close: () => void };
export function WindowBar({ settings, help, close }: Props) {
  const [maximized, setMaximized] = useState(false);
  const [error, setError] = useState(false);

  useEffect(() => {
    if (!win) return;
    const refresh = () => {
      void win
        .isMaximized()
        .then(setMaximized)
        .catch(() => setError(true));
    };
    refresh();
    const unsub = win.onResized(refresh);
    return () => {
      void unsub.then((unlisten) => unlisten());
    };
  }, []);

  function act(action: Promise<void>) {
    setError(false);
    void action.catch(() => setError(true));
  }
  function handleMouseDown(event: MouseEvent<HTMLElement>) {
    if (!win || event.button !== 0 || !(event.target instanceof Element)) return;
    if (event.target.closest('button, .window-error')) return;

    // Start the native move while the primary button is still held.
    event.preventDefault();
    act(event.detail === 2 ? win.toggleMaximize() : win.startDragging());
  }

  return (
    <header className="window-bar" onMouseDown={handleMouseDown}>
      <div className="brand">
        <Mark />
        RawTalk
      </div>
      <div className="drag-space" />
      {error && (
        <span className="window-error" role="alert">
          Window control unavailable
        </span>
      )}
      <button
        type="button"
        className="icon"
        title="How it works (F1)"
        aria-label="How it works"
        onClick={help}
      >
        <QuestionIcon />
      </button>
      <button
        type="button"
        className="icon"
        title="Settings (Ctrl+,)"
        aria-label="Settings"
        onClick={settings}
      >
        <GearSixIcon />
      </button>
      {win && (
        <div className="window-buttons">
          <button
            type="button"
            title="Minimize"
            aria-label="Minimize"
            onClick={() => act(win.minimize())}
          >
            <MinusIcon />
          </button>
          <button
            type="button"
            title={maximized ? 'Restore' : 'Maximize'}
            aria-label={maximized ? 'Restore' : 'Maximize'}
            onClick={() => act(win.toggleMaximize())}
          >
            {maximized ? <CopySimpleIcon /> : <SquareIcon />}
          </button>
          <button
            type="button"
            className="close-window"
            aria-label="Close window"
            title="Close window"
            onClick={close}
          >
            <XIcon />
          </button>
        </div>
      )}
    </header>
  );
}
