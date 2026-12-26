// Sokl a nohy podle makety: spodek skříně obrázkem, pod ním míry toho, co stojí – výška a ustoupení soklu, nožky s krycí
// lištou, viditelné nožky nebo kolečka s odstupy.
import {
  autoLegCount,
  corpusFace,
  frontFace,
  LEG_SERIES,
  legClear,
  legCount,
  legFrontOf,
  legsOf,
  undersideOf,
} from '@bim-light/core';
import { Check, Num, Select } from '../../cabinet-panel/fields.tsx';
import type { MenuCtx } from '../ctx.ts';
import { GROUPS } from '../catalog.ts';
import { cabinetFeet } from '../feet.ts';
import { aiPart } from '../open.ts';
import { Act, Fns, Note, Section, Stepper } from '../parts.tsx';
import { AroundParts } from './profile-around.tsx';
import { MoreFeet, UndersideFields } from './underside.tsx';

type Set = (patch: Record<string, unknown>) => void;
const corpusSet =
  ({ s, c }: MenuCtx): Set =>
  (p) =>
    void s.run('cabinet.setCorpus', { cabinetId: c.id, ...p });

/** Výška a ustoupení soklu; lícující sokl neustupuje, na nožkách ustupuje krycí lišta. */
function Sizes({ x }: { x: MenuCtx }) {
  const { s, c } = x;
  const k = c.corpus;
  if (!k?.plinth) return null;
  const style = k.plinthStyle ?? 'recessed';
  const rail = c.boards.find((b) => b.role === 'plinth');
  const back =
    k.legs?.setback ?? (style === 'legs' ? legsOf(k).setback : (rail?.y ?? corpusFace(c)) - frontFace(c));
  const shared = !!c.plinthShared;
  return (
    <Section title="Rozměry">
      <div class="cp-row3">
        <Num
          label="Výška"
          testid="cm-plinth-h"
          of={c.id}
          value={k.plinth}
          on={(plinth) => corpusSet(x)({ plinth })}
        />
        {style !== 'flush' && !shared && (
          <Num
            label="Ustoupení"
            testid="cm-plinth-setback"
            of={c.id}
            value={Math.round(back)}
            on={(setback) => s.run('cabinet.setPlinth', { cabinetId: c.id, setback })}
          />
        )}
        {style === 'legs' && !shared && (
          <Num
            label="Tl. lišty"
            testid="cm-plinth-thickness"
            of={c.id}
            value={legsOf(k).thickness}
            on={(thickness) => s.run('cabinet.setPlinth', { cabinetId: c.id, thickness })}
          />
        )}
      </div>
      <Note>
        {shared
          ? 'Lištu má společný sokl sestavy, její ustoupení se mění u něj.'
          : style === 'flush'
            ? 'Lícující sokl drží líc čel.'
            : 'Ustoupení se měří od líce čel.'}
      </Note>
    </Section>
  );
}

const SIDES = [
  ['left', 'levého boku'],
  ['right', 'pravého boku'],
  ['rear', 'zad'],
] as const;

/** Kde nožky samy uhnuly soklu, který jde kolem skříně. */
function Clear({ x: { s, c } }: { x: MenuCtx }) {
  const clear = legClear(s.model, c);
  const at = SIDES.flatMap(([k, name]) => (clear[k] ? [`od ${name} ${Math.round(clear[k])}`] : []));
  return at.length ? <Note>{`Kolem jde sokl, nožky jsou ${at.join(', ')} mm.`}</Note> : null;
}

const CLIPS = [
  ['auto', 'Podle délky'],
  ['2', '2'],
  ['3', '3'],
  ['4', '4'],
] as const;

/** Klipy krycí lišty; lištu společného soklu drží sokl sestavy. */
function Clips({ x: { s, c } }: { x: MenuCtx }) {
  if (c.plinthShared) return null;
  const clips = c.corpus?.legs?.clips;
  const set = (v: string) =>
    s.run('cabinet.setPlinth', { cabinetId: c.id, clips: v === 'auto' ? 'auto' : Number(v) });
  return (
    <Select
      label="Klipy lišty"
      testid="cm-leg-clips"
      value={clips === undefined ? 'auto' : String(clips)}
      items={
        clips === undefined || CLIPS.some(([v]) => v === String(clips))
          ? CLIPS
          : [...CLIPS, [String(clips), String(clips)]]
      }
      on={set}
    />
  );
}

/** Nožky pod krycí lištou: počet, řada, zadní řada, odstupy, průměr a klipy. Má je i vybraná nožka. */
export function LegSettings({ x }: { x: MenuCtx }) {
  const { c } = x;
  const k = c.corpus;
  if (!k?.plinth || k.plinthStyle !== 'legs') return null;
  const l = legsOf(k);
  const set: Set = (legs) => corpusSet(x)({ legs });
  const mm = (key: string, label: string, value: number) => (
    <Num label={label} testid={`cm-leg-${key}`} of={c.id} value={value} on={(v) => set({ [key]: v })} />
  );
  return (
    <Section title="Nožky">
      <div class="cm-dnes">
        <div class="cp-row3">
          <Stepper
            label="Počet"
            testid="cm-leg-count"
            value={legCount(k)}
            min={2}
            max={12}
            on={(count) => set({ count })}
          />
          <Select
            label="Řada"
            testid="cm-leg-series"
            value={String(l.series ?? 'auto')}
            items={[
              ['auto', 'Podle výšky'],
              ...LEG_SERIES.map((q) => [String(q.nominal), `${q.nominal} (${q.min}–${q.max})`] as const),
            ]}
            on={(v) => set({ series: v === 'auto' ? 'auto' : Number(v) })}
          />
          <Clips x={x} />
        </div>
        {l.count !== undefined && (
          <div class="cm-tlac">
            <Act testid="cm-leg-count-auto" run={() => set({ count: 'auto' })}>
              {`Počet podle šířky (${l.back ? autoLegCount(k) : Math.ceil(autoLegCount(k) / 2)})`}
            </Act>
          </div>
        )}
        <div class="cp-row4">
          {mm('front', 'Od čela', Math.round(legFrontOf(c)))}
          {mm('rear', 'Od zad', l.rear)}
          {mm('side', 'Od boku', l.side)}
          {mm('diameter', 'Průměr', l.diameter)}
        </div>
        <Check label="Zadní nožky" testid="cm-leg-back" on={l.back} set={(back) => set({ back })} />
        <Clear x={x} />
      </div>
    </Section>
  );
}

export function PlinthPage({ x }: { x: MenuCtx }) {
  if (!x.c.corpus) return <Note>Sokl má skříň s korpusem. Tenhle kus stojí na svých dílcích.</Note>;
  return (
    <>
      {GROUPS.sokl.parts.map(([title, ids]) => (
        <Fns key={title} x={x} title={title} ids={ids} />
      ))}
      {!undersideOf(x.c) && <Sizes x={x} />}
      <LegSettings x={x} />
      <UndersideFields f={cabinetFeet(x.s, x.c)} />
      <MoreFeet f={cabinetFeet(x.s, x.c)} onAi={() => aiPart(x, 'noha')} />
      <AroundParts x={x} />
    </>
  );
}
