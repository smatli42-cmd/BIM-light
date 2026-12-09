// Info box nástroje Deska – geometrická metoda (koncepce rozhraní 2 D): ikony metod; u metody „podle stěn“
// čára stěny, po které obrys vede, a odsazení od ní (návrh deska-sleduje-stěny 3.3 bod 2).
import { SLAB_EDGE_REFERENCES, type SlabEdgeReference } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import type { SlabMethod } from '../../session/slab-defaults.ts';
import { IconButton } from '../icons/Icon.tsx';
import type { IconName } from '../icons/paths.ts';
import { NumberInput } from '../NumberInput.tsx';
import { SLAB_REFERENCE_LABELS } from '../slab-reference.ts';
import { Section } from './Section.tsx';

const METHODS: readonly [SlabMethod, IconName, string][] = [
  ['polygon', 'slab-polygon', 'Mnohoúhelník'],
  ['rect', 'slab-rect', 'Obdélník'],
  ['rotated', 'slab-rotated', 'Natočený obdélník'],
  ['walls', 'slab-walls', 'Podle stěn (klik na stěny, Shift = celý obvod)'],
  ['room', 'slab-room', 'Podle místnosti (klik do místnosti)'],
];

function WallLine({ s }: { s: Session }) {
  const d = s.slab;
  const set = (fn: () => void) => (fn(), s.changed());
  return (
    <>
      <label>
        Obrys vede po
        <select
          data-testid="slab-reference"
          value={d.reference}
          onChange={(e) => set(() => (d.reference = e.currentTarget.value as SlabEdgeReference))}
        >
          {SLAB_EDGE_REFERENCES.map((r) => (
            <option key={r} value={r}>
              {SLAB_REFERENCE_LABELS[r]}
            </option>
          ))}
        </select>
      </label>
      <label>
        Odsazení do desky (mm)
        <NumberInput testid="slab-offset" value={d.offset} onSet={(v) => set(() => (d.offset = v))} />
      </label>
      <p class="muted">Shift+klik na stěnu = deska po celém obvodu prostoru.</p>
    </>
  );
}

export function SlabMethodSection({ s }: { s: Session }) {
  const d = s.slab;
  return (
    <Section
      title="Geometrická metoda"
      info="Metoda určuje jen tvar. Hrana desky, která se dotýká stěny, se na ni naváže vždy a jde s ní."
    >
      <div class="ib-buttons" data-testid="slab-method">
        {METHODS.map(([v, icon, label]) => (
          <IconButton
            key={v}
            icon={icon}
            label={label}
            testid={`slab-method-${v}`}
            pressed={d.method === v}
            onClick={() => ((d.method = v), s.setTool('slab'))}
          />
        ))}
      </div>
      {d.method === 'walls' && <WallLine s={s} />}
    </Section>
  );
}
