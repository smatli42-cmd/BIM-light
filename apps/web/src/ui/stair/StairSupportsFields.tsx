// Podpory ocelového schodiště v info boxu (S5a, katalog-schodiste 9b): sloupky pod podestou (profil z ocelových
// typů trámů, spodek pod nástupem, patka, délka spočítaná ke spodku podesty), Přidat / Smazat sloupek a patka
// pod nástupem. Vše přes příkazy stair.addSupport / updateSupport / deleteSupport a stair.update (Undo).
import {
  isSteelProfile,
  stairGeometry,
  stairSolids,
  supportParts,
  type Model,
  type Stair,
  type StairFooting,
} from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { Section } from '../infobox/Section.tsx';
import { Num, Pick } from './StairFields.tsx';

/** Výchozí patka pod nástupem: o 100 mm širší než rameno na každou stranu, 500 ve směru výstupu, 150 vysoká. */
const footingFor = (st: Stair): StairFooting => ({ length: st.width + 200, width: 500, height: 150 });

/** Délka sloupku ke spodku schodiště (null = sloupek neleží pod schodištěm). */
function lengths(m: Model, st: Stair): (number | null)[] {
  const g = stairGeometry(m, st);
  if (typeof g === 'string') return st.supports.map(() => null);
  return supportParts(m, st, g, stairSolids(g, st.width)).map((x) =>
    x.top === null ? null : Math.round(x.top - x.bottom),
  );
}

/** Jeden sloupek: délka, profil, spodek, patka, Smazat. */
function SupportRow(props: {
  s: Session;
  st: Stair;
  i: number;
  length: number | null | undefined;
  profiles: readonly (readonly [string, string])[];
}) {
  const { s, st, i } = props;
  const x = st.supports[i];
  if (!x) return null;
  const upd = (p: Record<string, unknown>) =>
    s.run('stair.updateSupport', { stairId: st.id, index: i, ...p });
  const len = props.length;
  return (
    <div class="ib-group" data-testid={`stair-support-${i}`}>
      <p>
        Sloupek {i + 1}: {len === null || len === undefined ? '⚠ neleží pod schodištěm' : `délka ${len} mm`}
      </p>
      <Pick
        label="Profil"
        testid={`stair-support-${i}-profile`}
        value={x.beamTypeId ?? ''}
        items={props.profiles}
        on={(v) => upd({ beamTypeId: v || null })}
      />
      <Num
        label="Spodek pod nástupem"
        testid={`stair-support-${i}-bottom`}
        value={x.bottomOffset}
        on={(v) => upd({ bottomOffset: v })}
      />
      <label>
        Patka 500 × 500
        <input
          type="checkbox"
          data-testid={`stair-support-${i}-footing`}
          checked={x.footing}
          onChange={(e) => upd({ footing: e.currentTarget.checked })}
        />
      </label>
      <button
        data-testid={`stair-support-${i}-delete`}
        onClick={() => s.run('stair.deleteSupport', { stairId: st.id, index: i })}
      >
        Smazat sloupek
      </button>
    </div>
  );
}

/** Patka pod nástupem: zapnutí a rozměry. */
function StartFooting({ s, st }: { s: Session; st: Stair }) {
  const f = st.startFooting;
  const set = (v: StairFooting | null) => s.run('stair.update', { stairId: st.id, startFooting: v });
  const num = (k: keyof StairFooting, label: string) =>
    f && <Num label={label} testid={`stair-footing-${k}`} value={f[k]} on={(v) => set({ ...f, [k]: v })} />;
  return (
    <>
      <label>
        Patka pod nástupem
        <input
          type="checkbox"
          data-testid="stair-footing"
          checked={!!f}
          onChange={(e) => set(e.currentTarget.checked ? footingFor(st) : null)}
        />
      </label>
      {num('length', 'Délka (napříč)')}
      {num('width', 'Šířka (ve směru)')}
      {num('height', 'Výška')}
    </>
  );
}

export function StairSupportsSection({ s, st }: { s: Session; st: Stair }) {
  const profiles: [string, string][] = [
    ['', 'Jekl 100/100/5 (výchozí)'],
    ...Object.values(s.model.beamTypes)
      .filter((t) => isSteelProfile(t.profile))
      .map((t): [string, string] => [t.id, t.name]),
  ];
  const len = lengths(s.model, st);
  return (
    <Section
      title="Podpory a patky"
      testid="stair-supports"
      info="Sloupek pod podestou je díl schodiště: jde s ním, vršek sahá vždy ke spodku podesty. Polohu táhni úchopem v půdorysu."
    >
      {st.supports.map((_, i) => (
        <SupportRow key={i} s={s} st={st} i={i} length={len[i]} profiles={profiles} />
      ))}
      <button
        data-testid="stair-support-add"
        onClick={() => s.run('stair.addSupport', { stairId: st.id, footing: true })}
      >
        Přidat sloupek pod podestu
      </button>
      <StartFooting s={s} st={st} />
    </Section>
  );
}
