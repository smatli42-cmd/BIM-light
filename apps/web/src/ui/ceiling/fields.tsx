// Společné díly panelu podhledu: dvojice výšek (jedna hodnota, dvě pole), dlaždice skladeb a přepínač voleb.
import {
  ceilingTypeOptions,
  MIN_CEILING_DROP,
  type CeilingHeight,
  type CeilingTypeOption,
} from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { Num } from '../cabinet-panel/fields.tsx';
import { Glyph, Grid, Section, Tile } from '../cabinet-menu/parts.tsx';
import { TypePic } from './pics.tsx';

export const dec = (v: number, d: number) =>
  v.toLocaleString('cs-CZ', { minimumFractionDigits: d, maximumFractionDigits: d });
export const m2 = (mm2: number) => `${dec(mm2 / 1e6, 2)}\u00a0m²`;
export const mm = (v: number) => Math.round(v).toLocaleString('cs-CZ');

/** Světlá výška od podlahy a snížení pod stropem: zapíše se to pole, do kterého se píše. */
export function HeightFields(p: {
  /** null = vybrané podhledy mají různé výšky. */
  clear: number | null;
  drop: number | null;
  of: string;
  on: (h: CeilingHeight) => void;
}) {
  const field = (from: CeilingHeight['from'], label: string, value: number | null) => (
    <Num
      label={label}
      testid={from === 'floor' ? 'ceiling-clear' : 'ceiling-drop'}
      value={Math.round(value ?? 0)}
      mixed={value === null}
      of={p.of}
      on={(v) => p.on({ from, value: v })}
    />
  );
  // Pod střechou nebo vikýřem může podhled ležet nad stropem místnosti, od kterého se snížení měří.
  const above = p.drop !== null && p.drop < MIN_CEILING_DROP - 0.5;
  return (
    <Section title="Výška">
      <div class="cp-row2">
        {field('floor', 'Světlá výška', p.clear)}
        {!above && field('slab', 'Pod stropem', p.drop)}
      </div>
    </Section>
  );
}

/** Skladby PO1–PO7 a vlastní typy projektu obrázkem. */
export function TypeTiles(p: {
  s: Session;
  title: string;
  value: string | null;
  on: (t: CeilingTypeOption) => void;
}) {
  return (
    <Section title={p.title}>
      <Grid>
        {ceilingTypeOptions(p.s.model).map((t) => (
          <Tile
            key={t.key ?? t.ref}
            testid={`ceiling-type-${t.mark}`}
            name={t.name}
            note={t.size}
            title={t.mark}
            pic={<TypePic id={t.key} />}
            on={t.ref === p.value}
            run={() => p.on(t)}
          />
        ))}
      </Grid>
    </Section>
  );
}

/** Tlačítko v záhlaví stránky: koš a křížek. */
/** Délka v metrech, jednotka se od čísla neodtrhne. */
export const metres = (v: number) => `${dec(v / 1000, 2)}\u00a0m`;

export const HeadAct = (p: { testid: string; label: string; icon: 'trash' | 'close'; run: () => void }) => (
  <button
    type="button"
    class="cp-b cm-x"
    data-testid={p.testid}
    aria-label={p.label}
    title={p.label}
    onClick={p.run}
  >
    <Glyph d={p.icon} />
  </button>
);
