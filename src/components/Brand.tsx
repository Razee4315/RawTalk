import { memo } from 'react';
import { LockKeyIcon } from '@phosphor-icons/react/dist/icons/LockKey';

export function Mark() {
  return (
    <svg className="mark" viewBox="0 0 32 32" fill="none" aria-hidden="true">
      <path
        fill="currentColor"
        d="M2 10Q2 3 9 3H23Q30 3 30 10V18Q30 25 23 25H14L7.5 30Q6 31 6 29V24.5Q2 23 2 18Z"
      />
      <path
        stroke="var(--ink)"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="2.85"
        d="m9 9.5 4.75 4.5L9 18.5m8 0h5.5"
      />
    </svg>
  );
}

// Each ribbon is a stack of ellipses with progressively tilted axes.
// Split the near ribbon into two passes to weave it over and under its peer.
const threadCount = 26;
function threads(part: 'back' | 'peer' | 'front') {
  const start = part === 'front' ? 3 : 0;
  const end = part === 'back' ? 3 : 4;
  const quarter = Math.PI / 2;
  const tangent = (4 / 3) * Math.tan(quarter / 4);
  return Array.from({ length: threadCount }, (_, i) => {
    const t = i / (threadCount - 1);
    const v = t - 0.5;
    function point(index: number, offset = 0) {
      const angle = index * quarter;
      const x = Math.cos(angle) - offset * Math.sin(angle);
      const y = Math.sin(angle) + offset * Math.cos(angle);
      const u = (107 + 36 * v) * x + 15 * v * y;
      const w = (67 - 25 * v) * y + 18 * v * x;
      return u.toFixed(2) + ' ' + w.toFixed(2);
    }
    let d = 'M' + point(start);
    for (let j = start; j < end; j++) {
      d += 'C' + point(j, tangent) + ' ' + point(j + 1, -tangent) + ' ' + point(j + 1);
    }
    return <path key={i} d={d} opacity={0.46 + 0.54 * t} />;
  });
}

const back = threads('back');
const peer = threads('peer');
const front = threads('front');
type LinkState = 'host' | 'join' | 'waiting' | 'starting' | 'connected' | 'ended';

export const ConnectionArt = memo(function ConnectionArt({ state }: { state: LinkState }) {
  return (
    <svg
      className={'connection-art ' + state}
      viewBox="0 0 380 304"
      fill="none"
      strokeWidth="1.15"
      aria-hidden="true"
    >
      <g transform="rotate(-19 190 152)">
        <g className="near" transform="translate(147 168) rotate(14.32)">
          {back}
        </g>
        <g className="far" transform="translate(233 136) rotate(-15.47)">
          {peer}
        </g>
        <g className="near" transform="translate(147 168) rotate(14.32)">
          {front}
        </g>
      </g>
    </svg>
  );
});

export function PrivacyNote() {
  return (
    <div className="privacy">
      <strong>
        <LockKeyIcon weight="duotone" />
        End-to-end encrypted
      </strong>
      <p>Messages clear when either of you leaves.</p>
    </div>
  );
}

export function ConnectionPanel({ state }: { state: LinkState }) {
  return (
    <div className="connection-panel">
      <ConnectionArt state={state} />
      <PrivacyNote />
    </div>
  );
}
