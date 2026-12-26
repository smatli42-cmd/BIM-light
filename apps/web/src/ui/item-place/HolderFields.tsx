// „Na čem drží“ (maketa menu nábytku): kus, deska a strana výběrem místo myši – stejné místo jako kliknutí v kresbě.
import { hostKey, type Cabinet, type Face } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { Section } from '../cabinet-menu/parts.tsx';
import { Select } from '../cabinet-panel/fields.tsx';
import {
  boardIdOf,
  boardOptions,
  faceBehind,
  faceOfBoard,
  firstFace,
  pieceOf,
  pieceOptions,
  sideOptions,
  WALL,
} from './face-names.ts';

/** Místo teprve ukáže myš. */
const BY_MOUSE = ['', 'ukážu myší'] as const;

export function HolderFields(p: {
  s: Session;
  c: Cabinet;
  face: Face | null;
  /** Místo smí ukázat i myš. */
  mouse?: boolean;
  on: (f: Face | null) => void;
}) {
  const { s, c, face } = p;
  const m = s.model;
  const piece = face ? pieceOf(face.host) : '';
  const pieces = pieceOptions(m, c);
  const board = (id: string) => {
    const k = m.cabinets[piece];
    const b = k?.boards.find((x) => x.id === id);
    p.on(k && b ? faceOfBoard(k, b) : faceBehind(id));
  };
  return (
    <Section title="Na čem drží">
      <Select
        label="Kus"
        testid="cm-hold-piece"
        value={piece}
        items={p.mouse ? [BY_MOUSE, ...pieces] : pieces}
        on={(v) => p.on(v ? firstFace(m, c, v) : null)}
      />
      {face && (
        <div class="cp-row2 cm-pod" key={hostKey(face.host)}>
          <Select
            label={piece === WALL ? 'Za kusem' : 'Deska'}
            testid="cm-hold-board"
            value={boardIdOf(face.host)}
            items={boardOptions(m, c, piece)}
            on={board}
          />
          <Select
            label="Strana"
            testid="cm-hold-side"
            value={face.side}
            items={sideOptions(m, face)}
            on={(side) => p.on({ host: face.host, side: side as Face['side'] })}
          />
        </div>
      )}
    </Section>
  );
}
