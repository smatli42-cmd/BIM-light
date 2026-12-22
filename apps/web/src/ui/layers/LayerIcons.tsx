// Ikony panelu Vrstvy podle makety (varianta A): plné oko, čárkované oko s plnou zornicí a přeškrtnuté oko se liší
// tvarem, ne jen odstínem; zámek zavřený / otevřený a šipky rozbalení. Barvu bere ikona z textu.
import type { LayerMode } from '@bim-light/core';
import type { ComponentChildren } from 'preact';

const EYE = 'M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12z';

const Svg = ({ children }: { children: ComponentChildren }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="1.8"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
  >
    {children}
  </svg>
);

/** Oko stavu: Normální, Šedá, Skrytá. */
export function StateIcon({ mode }: { mode: LayerMode }) {
  if (mode === 'halftone')
    return (
      <Svg>
        <path d={EYE} fill="currentColor" fill-opacity=".3" stroke-dasharray="2.4 2.7" />
        <circle cx="12" cy="12" r="3.2" fill="currentColor" stroke="none" />
      </Svg>
    );
  return (
    <Svg>
      <path d={EYE} />
      <circle cx="12" cy="12" r="3" />
      {mode === 'hidden' && <path d="M4.5 3.5l15 17" />}
    </Svg>
  );
}

export const PadlockIcon = ({ closed }: { closed: boolean }) => (
  <Svg>
    <rect x="5" y="11" width="14" height="10" rx="2" />
    <path d={closed ? 'M8 11V8a4 4 0 0 1 8 0v3' : 'M8 11V8a4 4 0 0 1 7.6-1.7'} />
  </Svg>
);

const ARROWS = {
  down: ['0 0 12 12', 'M2 4.2 6 8.2 10 4.2'],
  up: ['0 0 12 12', 'M2 7.8 6 3.8 10 7.8'],
  all: ['0 0 14 14', 'M3 2.5 7 6.5 11 2.5M3 7.5 7 11.5 11 7.5'],
  none: ['0 0 14 14', 'M3 6.5 7 2.5 11 6.5M3 11.5 7 7.5 11 11.5'],
} as const;

/** Šipka rozbalení (dolů = rozbalit, nahoru = sbalit) a dvojitá pro celý strom. */
export function ArrowIcon({ kind }: { kind: keyof typeof ARROWS }) {
  const [box, d] = ARROWS[kind];
  return (
    <svg viewBox={box} aria-hidden="true">
      <path d={d} />
    </svg>
  );
}
