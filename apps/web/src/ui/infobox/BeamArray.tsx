// Kopírovat v rozteči (S4a; Archicad Násobit, Revit Pole): vybrané prvky (celá vazba krovu – trámy, i stěny,
// desky a střechy) se zkopírují N× po směru s roztečí. Směr = osa X / Y půdorysu nebo kolmo na vybraný trám
// (vazba je příčná, další vazba leží kolmo na ni). Jeden příkaz selection.copyArray, jedno Undo.
import { beamFrame, findBeam } from '@bim-light/core';
import { useState } from 'preact/hooks';
import type { Session } from '../../session/session.ts';
import { NumberInput } from '../NumberInput.tsx';
import { Select } from './beam-fields.tsx';
import { Section } from './Section.tsx';

type Dir = 'normal' | 'x' | 'y' | '-x' | '-y';

const DIRS: [Dir, string][] = [
  ['normal', 'kolmo na vybraný trám (další vazba)'],
  ['x', 'po ose X (doprava)'],
  ['-x', 'po ose X (doleva)'],
  ['y', 'po ose Y (nahoru)'],
  ['-y', 'po ose Y (dolů)'],
];

/** Jednotkový směr kopie v půdorysu. */
function direction(s: Session, d: Dir): { x: number; y: number } {
  if (d === 'x') return { x: 1, y: 0 };
  if (d === '-x') return { x: -1, y: 0 };
  if (d === 'y') return { x: 0, y: 1 };
  if (d === '-y') return { x: 0, y: -1 };
  const b = findBeam(s.model, s.selection.beams[0]);
  if (!b) return { x: 1, y: 0 };
  const f = beamFrame({ ...b.start }, { ...b.end }, 0);
  const n = Math.abs(f.a.z) > 0.9999 ? { x: 1, y: 0 } : { x: f.left.x, y: f.left.y };
  const l = Math.hypot(n.x, n.y) || 1;
  return { x: n.x / l, y: n.y / l };
}

export function BeamArraySection({ s }: { s: Session }) {
  const [dir, setDir] = useState<Dir>('normal');
  const [spacing, setSpacing] = useState(1000);
  const [count, setCount] = useState(1);
  const run = () => {
    const u = direction(s, dir);
    s.run('selection.copyArray', {
      beamIds: s.selection.beams,
      wallIds: s.selection.walls,
      slabIds: s.selection.slabs,
      roofIds: s.selection.roofs,
      vector: { x: Math.round(u.x * spacing * 10) / 10, y: Math.round(u.y * spacing * 10) / 10 },
      count,
    });
  };
  return (
    <Section
      title="Kopírovat v rozteči"
      info="Vyber celou vazbu (rámečkem zprava přes vazbu) a zkopíruj ji N× po rozteči vazeb."
      testid="beam-array"
    >
      <Select label="Směr" testid="beam-array-dir" value={dir} options={DIRS} on={(v) => setDir(v as Dir)} />
      <label>
        Rozteč (mm)
        <NumberInput testid="beam-array-spacing" value={spacing} onSet={setSpacing} />
      </label>
      <label>
        Počet kopií
        <NumberInput
          testid="beam-array-count"
          value={count}
          onSet={(v) => setCount(Math.max(1, Math.min(500, Math.round(v))))}
        />
      </label>
      <button data-testid="beam-array-run" onClick={run}>
        Kopírovat {count}× po {spacing} mm
      </button>
    </Section>
  );
}
