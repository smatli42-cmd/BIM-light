// Stránka Výřezy desky: přidání klikem, každý výřez jako oddíl s tvarem, mírami, odstupy od hran, posunem a křížkem.
// Vše příkazy cutout.*; výřez podle předmětu (dřez, varná deska) jde s ním a jen se vypíše.
import { cutoutGaps, cutoutLabel, isDerivedCutout, type Cutout, type Worktop } from '@bim-light/core';
import { useState } from 'preact/hooks';
import { Num, Select } from '../../cabinet-panel/fields.tsx';
import { ShapePick } from '../../cutout/CutoutList.tsx';
import { IconAct } from '../MenuHead.tsx';
import { Note, Section } from '../parts.tsx';
import { AsmTiles, type AsmCtx } from './parts.tsx';

const r1 = (v: number) => Math.round(v * 10) / 10;

/** Posun o krok: šipka, popis, doprava, dozadu. */
const ARROWS = [
  ['←', 'Posunout doleva', -1, 0],
  ['→', 'Posunout doprava', 1, 0],
  ['↑', 'Posunout dozadu', 0, 1],
  ['↓', 'Posunout dopředu', 0, -1],
] as const;

interface P {
  x: AsmCtx;
  w: Worktop;
  c: Cutout;
}

function Sizes({ x: { s }, w, c }: P) {
  const num = (k: 'width' | 'depth' | 'radius' | 'angle', label: string, unit?: string) => (
    <Num
      label={label}
      testid={`cutout-${k}-${c.id}`}
      of={c.id}
      value={r1(c[k])}
      {...(unit ? { unit } : {})}
      on={(v) => s.run('cutout.update', { worktopId: w.id, cutoutId: c.id, [k]: v })}
    />
  );
  return (
    <>
      {c.shape !== 'polygon' && num('width', c.shape === 'circle' ? 'Průměr' : 'Délka')}
      {c.shape === 'rect' && num('depth', 'Šířka')}
      {c.shape === 'rect' && num('radius', 'Zaoblení')}
      {num('angle', 'Natočení', '°')}
    </>
  );
}

function Place({ x: { s }, w, c }: P) {
  const [step, setStep] = useState(10);
  const host = { worktopId: w.id, cutoutId: c.id };
  const gaps = Object.fromEntries(cutoutGaps(s.model, { worktopId: w.id }, c).map((g) => [g.side, g.value]));
  const gap = (k: 'left' | 'front', label: string) =>
    gaps[k] !== undefined && (
      <Num
        label={label}
        testid={`cutout-${k}-${c.id}`}
        of={c.id}
        value={r1(gaps[k])}
        on={(v) => s.run('cutout.place', { ...host, [k]: v })}
      />
    );
  return (
    <>
      <div class="cp-row2">
        {gap('left', 'Od levé hrany')}
        {gap('front', 'Od přední hrany')}
      </div>
      <div class="cm-tlac cm-sipky">
        {ARROWS.map(([t, title, dx, dy]) => (
          <button
            key={t}
            type="button"
            class="cp-b cm-b"
            title={title}
            aria-label={title}
            data-testid={`cutout-nudge-${t}-${c.id}`}
            onClick={() => s.run('cutout.move', { ...host, right: dx * step, back: dy * step })}
          >
            {t}
          </button>
        ))}
        <Num
          line
          label="po"
          testid={`cutout-step-${c.id}`}
          value={step}
          on={(v) => void (v > 0 && setStep(v))}
        />
      </div>
    </>
  );
}

function OneCutout(p: P) {
  const { s } = p.x;
  const { w, c } = p;
  const host = { worktopId: w.id, cutoutId: c.id };
  return (
    <Section>
      <div class="cm-vyrez" data-testid={`cutout-${c.id}`}>
        <h4>{cutoutLabel(c)}</h4>
        <IconAct
          testid={`cutout-remove-${c.id}`}
          icon="close"
          label="Odebrat výřez"
          run={() => s.run('cutout.remove', host)}
        />
      </div>
      {c.shape !== 'polygon' && (
        <Select
          label="Tvar"
          testid={`cutout-shape-${c.id}`}
          value={c.shape}
          items={[
            ['rect', 'Obdélník'],
            ['circle', 'Kruh'],
          ]}
          on={(shape) => s.run('cutout.update', { ...host, shape })}
        />
      )}
      <div class="cp-row2 cm-vic">
        <Sizes {...p} />
      </div>
      <Place {...p} />
    </Section>
  );
}

export function Cutouts({ x, w }: { x: AsmCtx; w: Worktop }) {
  const all = w.cutouts ?? [];
  const derived = all.filter(isDerivedCutout);
  return (
    <>
      <AsmTiles x={x} ids={['vyrez']} />
      {all
        .filter((c) => !isDerivedCutout(c))
        .map((c) => (
          <OneCutout key={c.id} x={x} w={w} c={c} />
        ))}
      {!!derived.length && (
        <Section title="Podle spotřebičů">
          {derived.map((c) => (
            <Note key={c.id}>{cutoutLabel(c)}</Note>
          ))}
          <Note>Posunou se spolu s dřezem nebo varnou deskou.</Note>
        </Section>
      )}
      <div class="cm-dnes">
        <ShapePick s={x.s} host={{ worktopId: w.id }} storeyId={w.storeyId} />
      </div>
    </>
  );
}
