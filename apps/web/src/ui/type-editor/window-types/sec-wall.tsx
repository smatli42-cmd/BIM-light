// Sekce okna a dveří ve stěně: Osazení a ostění, Parapety a zábradlí, Překlad.
import { DEFAULT_INSULATION_OVERLAP, DEFAULT_LINTEL, type Reveal } from '@bim-light/core';
import { NumField } from '../../field-picture/NumField.tsx';
import { Row, Seg, Sub } from '../../field-picture/parts.tsx';
import { MaterialPicker } from '../../materials/MaterialPicker.tsx';
import { placeTile, revealTile } from '../../window-picture/tiles.ts';
import { Check } from '../shell/inputs.tsx';
import type { TypeSection } from '../shell/types.ts';
import { Choice, Num, type TypeCtx } from './controls.tsx';
import { PLACES, REVEALS, REVEAL_WRAP_NAMES } from './options.ts';
import { lintelSum, placeSum, sillsSum } from './summary.ts';

const SIDES = [
  ['left', 'vlevo'],
  ['right', 'vpravo'],
  ['top', 'nahoře'],
] as const;

/** Ostění jednoho líce; míry ozubu jen u druhu, který je používá (šikmé jde vždy až k rámu). */
function RevealFields({ c, side }: { c: TypeCtx; side: 'exterior' | 'interior' }) {
  const r: Reveal = c.t.reveals[side];
  const out = side === 'exterior';
  const k = out ? 'revex' : 'revin';
  const set = (p: Partial<Reveal>) => c.set({ reveals: { [side]: p } });
  return (
    <>
      <Choice
        c={c}
        id={k}
        label={out ? 'Ostění vně' : 'Ostění uvnitř'}
        k={k}
        v="pl"
        cols={3}
        options={REVEALS}
        value={r.kind}
        draw={(kind) => revealTile(side, kind)}
        patch={(kind) => ({ reveals: { [side]: { kind } } })}
      />
      {r.kind !== 'straight' && <Num c={c} id={out ? 'revExW' : 'revInW'} />}
      {r.kind === 'rebate' && <Num c={c} id={out ? 'revExD' : 'revInD'} />}
      {r.kind !== 'straight' && (
        <Row label="Na stranách" k={k} v="pl" box>
          <span class="ts-checks">
            {SIDES.map(([key, label]) => (
              <Check
                key={key}
                testid={`tf-${k}-${key}`}
                label={label}
                on={r[key]}
                onSet={(on) => set({ [key]: on })}
              />
            ))}
          </span>
        </Row>
      )}
    </>
  );
}

const WRAP_SIDES = [
  ['exterior', 'Vrstvy stěny vně'],
  ['interior', 'Vrstvy stěny uvnitř'],
] as const;

/** Napojení vrstev stěny do ostění (O1): které vrstvy se zalamují, říká typ stěny. */
function WrapFields({ c }: { c: TypeCtx }) {
  const { t } = c;
  return (
    <>
      <Row label="Zateplení v ostění" k="overlap insreveal" v="pl">
        <NumField
          testid="tf-insulation-reveal"
          value={t.insulationReveal ?? 0}
          onSet={(insulationReveal) => c.set({ insulationReveal })}
        />
      </Row>
      {WRAP_SIDES.map(([side, label]) => (
        <Row key={side} label={label} k={side === 'exterior' ? 'revex' : 'revin'} v="pl" box>
          <Seg
            label={label}
            testid={`tf-wrap-${side}`}
            options={REVEAL_WRAP_NAMES}
            value={t.revealWrap?.[side] ?? 'wall'}
            onPick={(v) => c.set({ revealWrap: { [side]: v } })}
          />
        </Row>
      ))}
      <p class="fp-note">
        Zateplení v ostění platí, když je rám hlouběji než zateplení stěny; 0 = stejné jako přes rám. Které
        vrstvy se do ostění zalomí, nastavuje typ stěny u vrstvy.
      </p>
    </>
  );
}

function PlaceBody({ c }: { c: TypeCtx }) {
  const window = c.t.kind === 'window';
  return (
    <>
      <Choice
        c={c}
        id="place"
        label="Osazení od"
        k="place off"
        v="pl"
        cols={4}
        options={PLACES}
        value={c.t.placement.ref}
        draw={placeTile}
        patch={(ref) => ({ placement: { ref } })}
      />
      <Num c={c} id="offset" />
      {window ? (
        <Num c={c} id="overlap" />
      ) : (
        <Row label="Zateplení přes rám">
          <NumField
            testid="tf-overlap"
            value={c.t.insulationOverlap ?? DEFAULT_INSULATION_OVERLAP}
            onSet={(insulationOverlap) => c.set({ insulationOverlap })}
          />
        </Row>
      )}
      {window && (
        <Check
          testid="tf-frameless"
          label="Bezrámové (zateplení zakryje celý rám)"
          k="overlap"
          v="pl"
          on={!!c.t.frameless}
          onSet={(frameless) => c.set({ frameless })}
        />
      )}
      {c.t.frameless ? (
        <p class="fp-note">Bezrámové okno má ostění vně i uvnitř zalomené až k rámu, tvar se nevolí.</p>
      ) : (
        <>
          <RevealFields c={c} side="exterior" />
          <RevealFields c={c} side="interior" />
          <WrapFields c={c} />
        </>
      )}
    </>
  );
}

export const placeSection = (c: TypeCtx): TypeSection => ({
  id: 'place',
  icon: 'layers',
  title: 'Osazení a ostění',
  sum: placeSum(c.t),
  view: 'pl',
  keys: 'place off overlap insreveal revex revexw revexd revin revinw revind layers core',
  body: () => <PlaceBody c={c} />,
});

function SillsBody({ c }: { c: TypeCtx }) {
  const { inner, outer } = c.t.sills;
  return (
    <>
      <Sub>Vnitřní parapet</Sub>
      <Check
        testid="tf-sill-in"
        label="Vnitřní parapet"
        k="sin"
        v="sc"
        on={inner.on}
        onSet={(on) => c.set({ sills: { inner: { on } } })}
      />
      {inner.on && (
        <>
          <Num c={c} id="sillInOver" />
          <Num c={c} id="sillInTh" />
          <Num c={c} id="sillInSide" />
        </>
      )}
      <Sub>Vnější parapet</Sub>
      <Check
        testid="tf-sill-out"
        label="Vnější parapet"
        k="sout"
        v="sc"
        on={outer.on}
        onSet={(on) => c.set({ sills: { outer: { on } } })}
      />
      {outer.on && (
        <>
          <Num c={c} id="sillOutOver" />
          <Num c={c} id="sillOutSide" />
        </>
      )}
      <Sub>Zábradlí</Sub>
      <Num c={c} id="railing" />
      <p class="fp-note">0 = bez zábradlí (francouzské okno mívá 1 000 mm).</p>
    </>
  );
}

export const sillsSection = (c: TypeCtx): TypeSection => ({
  id: 'sills',
  icon: 'place-under',
  title: 'Parapety a zábradlí',
  sum: sillsSum(c.t),
  view: 'sc',
  keys: 'sin sinover sinth sinside sout soutover soutside rail',
  body: () => <SillsBody c={c} />,
});

function LintelBody({ c }: { c: TypeCtx }) {
  const l = c.t.lintel ?? { ...DEFAULT_LINTEL, on: false };
  return (
    <>
      <Check
        testid="tf-lintel"
        label="Překlad nad otvorem"
        k="lin"
        v="sc"
        on={l.on}
        onSet={(on) => c.set({ lintel: { on } })}
      />
      {l.on && (
        <>
          <Num c={c} id="lintelH" />
          <Num c={c} id="lintelBear" />
          <Row label="Materiál" k="lin linmat" v="sc" box>
            <MaterialPicker
              s={c.s}
              testid="tf-lintel-material"
              label="materiál překladu"
              value={l.materialId ?? ''}
              empty="Železobeton (výchozí)"
              onPick={(materialId) => c.set({ lintel: { materialId } })}
            />
          </Row>
        </>
      )}
    </>
  );
}

export const lintelSection = (c: TypeCtx): TypeSection => ({
  id: 'lintel',
  icon: 'place-ontop',
  title: 'Překlad',
  sum: lintelSum(c.s.model, c.t),
  view: 'sc',
  keys: 'lin linh linbear linmat',
  body: () => <LintelBody c={c} />,
});
