// Strany kaslíku v panelu: odsazení od trámu, čela a konce.
import { MAX_BOX_GAP, type BeamBoxFace } from '@bim-light/core';
import { useState } from 'preact/hooks';
import { NumberInput } from '../NumberInput.tsx';
import { Select } from '../infobox/beam-fields.tsx';
import { Section } from '../infobox/Section.tsx';
import { AutoNumber, same, type Part } from './box-fields.tsx';

const GAPS = [
  ['left', 'gapLeft', 'Vlevo'],
  ['right', 'gapRight', 'Vpravo'],
  ['bottom', 'gapBottom', 'Dole'],
] as const;

/** Odsazení od trámu: jedno číslo pro všechny strany, dokud je uživatel nerozdělí. */
export function Gaps({ list, set }: Part) {
  const equal = list.every(({ box: { gaps: g } }) => g.left === g.right && g.left === g.bottom);
  const [split, setSplit] = useState(false);
  const rule = { min: 0, max: MAX_BOX_GAP };
  if (!list.every((b) => b.box.host.kind === 'beams')) return null;
  return (
    <Section
      title="Odsazení od trámu"
      info="Mezera mezi trámem a obložením. Vlevo a vpravo je ve směru osy trámu."
    >
      {equal && !split ? (
        <label>
          Všechny strany (mm)
          <NumberInput
            testid="beambox-gap"
            value={same(list.map((b) => b.box.gaps.left))}
            rule={rule}
            onSet={(gap) => set({ gap })}
          />
        </label>
      ) : (
        GAPS.map(([key, field, label]) => (
          <label key={key}>
            {label} (mm)
            <NumberInput
              testid={`beambox-gap-${key}`}
              value={same(list.map((b) => b.box.gaps[key]))}
              rule={rule}
              onSet={(v) => set({ [field]: v })}
            />
          </label>
        ))
      )}
      {equal && (
        <button class="ib-small" data-testid="beambox-gap-split" onClick={() => setSplit(!split)}>
          {split ? 'Všechny strany stejně' : 'Každá strana zvlášť'}
        </button>
      )}
    </Section>
  );
}

const FACES: [BeamBoxFace, string][] = [
  ['auto', 'podle podhledu'],
  ['yes', 'ano'],
  ['no', 'ne'],
];

export function Ends({ list, set }: Part) {
  const face = (key: 'left' | 'right', label: string) => (
    <Select
      label={label}
      testid={`beambox-face-${key}`}
      value={same(list.map((b) => b.box.faces[key])) ?? ''}
      options={FACES}
      on={(v) => v && set({ [key === 'left' ? 'faceLeft' : 'faceRight']: v })}
    />
  );
  const end = (key: 'start' | 'end', label: string) => (
    <AutoNumber
      label={label}
      testid={`beambox-${key}`}
      value={same(list.map((b) => b.box.ends?.[key] ?? 0))}
      manual={list.some((b) => b.box.ends?.[key] !== undefined)}
      auto="podle trámu a stěn"
      on={(v) => set({ [`${key}Offset`]: v })}
    />
  );
  return (
    <Section
      title="Čela a konce"
      info="Vlevo a vpravo je ve směru osy trámu. Kladné odsazení konce kaslík zkrátí."
    >
      {face('left', 'Čelo vlevo')}
      {face('right', 'Čelo vpravo')}
      {end('start', 'Od začátku trámu (mm)')}
      {end('end', 'Od konce trámu (mm)')}
    </Section>
  );
}
