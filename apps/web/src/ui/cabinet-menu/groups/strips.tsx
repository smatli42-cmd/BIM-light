// Lišty a šikmina podle makety: lišta vlevo, vpravo a nahoře klikem na obrázek, šířky pod ním, profil kolem korpusu,
// šikmina podle střechy nebo ruční a její zaklopení.
import { slopeFromRoof, slopeOf, type ManualSlope } from '@bim-light/core';
import { Num } from '../../cabinet-panel/fields.tsx';
import { GROUPS } from '../catalog.ts';
import type { MenuCtx } from '../ctx.ts';
import { Fns, Note, Section, Tabs } from '../parts.tsx';
import { AroundParts } from './profile-around.tsx';

const LOWS = [
  ['back', 'Vzadu'],
  ['front', 'Vpředu'],
  ['left', 'Vlevo'],
  ['right', 'Vpravo'],
] as const;
const SIDES = [
  ['left', 'Lišta vlevo'],
  ['right', 'Lišta vpravo'],
  ['top', 'Lišta nahoře'],
] as const;

function Widths({ x: { s, c } }: { x: MenuCtx }) {
  const f = c.corpus?.fillers ?? {};
  return (
    <Section title="Šířky lišt">
      <div class="cp-row3">
        {SIDES.map(([k, label]) => (
          <Num
            key={k}
            label={label}
            testid={`cm-filler-${k}`}
            of={c.id}
            value={f[k] ?? 0}
            on={(v) => s.run('cabinet.setCorpus', { cabinetId: c.id, fillers: { [k]: Math.max(0, v) } })}
          />
        ))}
      </div>
      <Note>Lišta zakryje mezeru mezi skříní a stěnou. 0 znamená bez lišty.</Note>
    </Section>
  );
}

/** Ruční šikmina: nízká strana, sklon a výška; podle střechy jen odstup od ní. */
function Slope({ x: { s, c } }: { x: MenuCtx }) {
  const now = slopeOf(c);
  const set = (p: Record<string, unknown>) => s.run('cabinet.setSlope', { cabinetId: c.id, ...p });
  if (!now.manual)
    return slopeFromRoof(s.model, c) || now.offset ? (
      <Section title="Odstup od střechy">
        <div class="cp-row3">
          <Num
            label="Od střechy"
            testid="cm-slope-offset"
            of={c.id}
            value={now.offset}
            on={(offset) => set({ offset })}
          />
        </div>
      </Section>
    ) : null;
  const m: ManualSlope = now.manual;
  return (
    <Section title="Ruční šikmina">
      <div class="cm-dnes">
        <Tabs
          testid="cm-slope-low"
          label="Nízká strana"
          value={m.low}
          items={LOWS}
          on={(low) => set({ low })}
        />
        <div class="cp-row3">
          <Num
            label="Sklon"
            unit="°"
            testid="cm-slope-angle"
            of={c.id}
            value={Math.round(m.angle * 10) / 10}
            on={(angle) => set({ angle })}
          />
          <Num
            label="Nízká výška"
            testid="cm-slope-height"
            of={c.id}
            value={Math.round(m.height)}
            on={(height) => set({ height })}
          />
        </div>
      </div>
    </Section>
  );
}

export function StripsPage({ x }: { x: MenuCtx }) {
  if (!x.c.corpus) return <Note>Lišty a šikmina jdou jen ke skříni s korpusem.</Note>;
  return (
    <>
      {GROUPS.listy.parts.map(([title, ids]) => (
        <Fns key={title} x={x} title={title} ids={ids} />
      ))}
      <Widths x={x} />
      <Slope x={x} />
      <AroundParts x={x} />
    </>
  );
}
