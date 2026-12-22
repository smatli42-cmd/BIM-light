// Kopírovat v rozteči (S4a; Archicad Násobit, Revit Pole): vybrané prvky (celá vazba krovu – trámy, i stěny,
// desky a střechy) se zkopírují N× po směru s roztečí. Směr = osa X / Y půdorysu nebo kolmo na vybraný trám
// (vazba je příčná, další vazba leží kolmo na ni). Jeden příkaz selection.copyArray, jedno Undo.
import { useState } from 'preact/hooks';
import type { Session } from '../../session/session.ts';
import { NumberInput } from '../NumberInput.tsx';
import { ARRAY_DIRS, copyInArray, type ArrayDir } from './beam-array.ts';
import { Select } from './beam-fields.tsx';
import { Section } from './Section.tsx';

export function BeamArraySection({ s }: { s: Session }) {
  const [dir, setDir] = useState<ArrayDir>('normal');
  const [spacing, setSpacing] = useState(1000);
  const [count, setCount] = useState(1);
  const run = () => copyInArray(s, { dir, spacing, count });
  return (
    <Section
      title="Kopírovat v rozteči"
      info="Vyber celou vazbu (rámečkem zprava přes vazbu) a zkopíruj ji N× po rozteči vazeb."
      testid="beam-array"
    >
      <Select
        label="Směr"
        testid="beam-array-dir"
        value={dir}
        options={ARRAY_DIRS}
        on={(v) => setDir(v as ArrayDir)}
      />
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
