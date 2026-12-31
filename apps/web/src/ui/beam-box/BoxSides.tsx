// Strany kaslíku v panelu: odsazení od trámu, čela a konce.
import { MAX_BOX_GAP, type BeamBoxFace, type BeamBoxUpTo, type BoxSideKey } from '@bim-light/core';
import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { flag } from '../../flags.ts';
import { hotFocus, seenSides, setHotSide } from '../../session/box-side.ts';
import type { Session } from '../../session/session.ts';
import { NumberInput } from '../NumberInput.tsx';
import { Select } from '../infobox/beam-fields.tsx';
import { Section } from '../infobox/Section.tsx';
import { AutoNumber, same, type Part } from './box-fields.tsx';

const GAP_FIELD = { left: 'gapLeft', right: 'gapRight', bottom: 'gapBottom' } as const;
const FACE_FIELD = { left: 'faceLeft', right: 'faceRight' } as const;
const UP_TO_FIELD = { left: 'upToLeft', right: 'upToRight' } as const;

/** Popis stran: podle otevřeného řezu, jinak podle osy trámu. */
const meaning = (seen: unknown) =>
  seen ? 'Vlevo a vpravo je, jak je vidět v otevřeném řezu.' : 'Vlevo a vpravo je ve směru osy trámu.';

/** Pole jedné strany: pod myší a při úpravě se ta strana kaslíku na výkrese zvýrazní. */
function SideField(p: { s: Session; side: BoxSideKey; children: ComponentChildren }) {
  const { s, side } = p;
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => () => (['hover', 'focus'] as const).forEach((w) => setHotSide(s, w, null)), [side]);
  // Zapsaná hodnota pole vymění a prohlížeč odchod z něj neohlásí.
  useEffect(() => {
    if (hotFocus(s) === side && !box.current?.contains(document.activeElement)) setHotSide(s, 'focus', null);
  });
  return (
    <div
      ref={box}
      onMouseEnter={() => setHotSide(s, 'hover', side)}
      onMouseLeave={() => setHotSide(s, 'hover', null)}
      onFocusIn={() => setHotSide(s, 'focus', side)}
      onFocusOut={() => setHotSide(s, 'focus', null)}
    >
      {p.children}
    </div>
  );
}

/** Odsazení od trámu: jedno číslo pro všechny strany, dokud je uživatel nerozdělí. */
export function Gaps({ s, list, set }: Part) {
  const seen = seenSides(s, list);
  const [first, second] = seen ?? ['left', 'right'];
  const equal = list.every(({ box: { gaps: g } }) => g.left === g.right && g.left === g.bottom);
  const [split, setSplit] = useState(false);
  const rule = { min: 0, max: MAX_BOX_GAP };
  if (!list.every((b) => b.box.host.kind === 'beams')) return null;
  return (
    <Section title="Odsazení od trámu" info={`Mezera mezi trámem a obložením. ${meaning(seen)}`}>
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
        (
          [
            [first, 'left', 'Vlevo'],
            [second, 'right', 'Vpravo'],
            ['bottom', 'bottom', 'Dole'],
          ] as const
        ).map(([side, at, label]) => (
          <SideField key={side} s={s} side={side}>
            <label>
              {label} (mm)
              <NumberInput
                testid={`beambox-gap-${at}`}
                value={same(list.map((b) => b.box.gaps[side]))}
                rule={rule}
                onSet={(v) => set({ [GAP_FIELD[side]]: v })}
              />
            </label>
          </SideField>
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

const UP_TO: [BeamBoxUpTo, string][] = [
  ['ceiling', 'rovný strop'],
  ['slope', 'šikmina'],
];

/** Co dojde k čelu; jen u boku v šikmině, která od kaslíku stoupá. */
function UpTo(p: Part & { side: 'left' | 'right'; at: 'left' | 'right'; label: string }) {
  const { s, list, side } = p;
  const offered = list.every((b) => b.box.upTo?.[side] || b.spans.some((x) => x[side].choice));
  if (!flag('kaslik-sikmina') || !offered) return null;
  return (
    <SideField s={s} side={side}>
      <Select
        label={p.label}
        testid={`beambox-upto-${p.at}`}
        value={same(list.map((b) => b.box.upTo?.[side] ?? 'ceiling')) ?? ''}
        options={UP_TO}
        on={(v) => v && p.set({ [UP_TO_FIELD[side]]: v })}
      />
    </SideField>
  );
}

export function Ends({ s, list, set }: Part) {
  const seen = seenSides(s, list);
  const [first, second] = seen ?? ['left', 'right'];
  const face = (side: 'left' | 'right', at: 'left' | 'right', label: string) => (
    <SideField key={side} s={s} side={side}>
      <Select
        label={label}
        testid={`beambox-face-${at}`}
        value={same(list.map((b) => b.box.faces[side])) ?? ''}
        options={FACES}
        on={(v) => v && set({ [FACE_FIELD[side]]: v })}
      />
    </SideField>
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
    <Section title="Čela a konce" info={`${meaning(seen)} Kladné odsazení konce kaslík zkrátí.`}>
      {face(first, 'left', 'Čelo vlevo')}
      <UpTo {...{ s, list, set }} side={first} at="left" label="K čelu vlevo dojde" />
      {face(second, 'right', 'Čelo vpravo')}
      <UpTo {...{ s, list, set }} side={second} at="right" label="K čelu vpravo dojde" />
      {end('start', 'Od začátku trámu (mm)')}
      {end('end', 'Od konce trámu (mm)')}
    </Section>
  );
}
