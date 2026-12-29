// Pole vlastností 2D kresby (info box nástroje i vybrané kresby): pero, typ čáry, barva, šrafa a výplň.
// Hodnoty jsou jen čísla per a jména typů čar (základ 32); konečný vzhled dá funkce grafiky. Tloušťka
// v mm s náhledem a barva z palety (LineLook.tsx, návrh Editor 2D -2, 4.5), pod tím typ čáry.
import { HATCH_LIBRARY, type LineType } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { LinePropRows, type LinePatch } from '../line-pick/LineProps.tsx';
import { MIXED, MixedOption, Tick } from '../kit/mixed.tsx';

export interface LineProps {
  /** Číslo pera; null = Dle hladiny (ED2b; bez hladiny podle stylu), undefined = vybraná kresba se liší. */
  pen: number | null | undefined;
  /** null = Dle hladiny (ED2b). */
  lineType: LineType | null | undefined;
  color: string | null | undefined;
}

/** Hladina v poli vlastností (ED2b): hodnota, popisek bez hladiny a změna. */
export interface LayerField {
  value: string | null | undefined;
  empty?: string;
  on: (id: string | null) => void;
}

export interface HatchProps {
  hatchId: string | null | undefined;
  fillColor: string | null | undefined;
  outline: boolean | undefined;
}

/** Změna šrafy: zapisuje se jen zadaná hodnota. */
export type HatchPatch = { [K in keyof HatchProps]?: Exclude<HatchProps[K], undefined> };

/** Barva, Hladina, Typ čáry a Tloušťka s náhledem, každé s volbou Dle hladiny (ED2b). */
export function LineFields(p: {
  s: Session;
  v: LineProps;
  prefix: string;
  layer?: LayerField;
  on: (patch: LinePatch) => void;
}) {
  return <LinePropRows s={p.s} v={p.v} prefix={p.prefix} {...(p.layer && { layer: p.layer })} on={p.on} />;
}

/** Zaškrtávátko s barvou: vypnuto = null (barva z grafiky / bez výplně). */
function ColorCheck(p: {
  label: string;
  testid: string;
  /** undefined = vybraná kresba má různé barvy nebo ji má jen část. */
  value: string | null | undefined;
  initial: string;
  on: (v: string | null) => void;
}) {
  return (
    <label class="check">
      <Tick
        testid={p.testid}
        checked={p.value === undefined ? undefined : p.value !== null}
        on={(v) => p.on(v ? p.initial : null)}
      />
      {p.label}
      {!!p.value && <input type="color" value={p.value} onChange={(e) => p.on(e.currentTarget.value)} />}
    </label>
  );
}

/** Šrafa z knihovny (nebo jen výplň), pero šrafy, výplň a obrys. */
export function HatchFields(p: { v: HatchProps; prefix: string; on: (patch: HatchPatch) => void }) {
  return (
    <>
      <label>
        Šrafa
        <select
          data-testid={`${p.prefix}-hatch`}
          value={p.v.hatchId === undefined ? MIXED : (p.v.hatchId ?? '')}
          onChange={(e) => p.on({ hatchId: e.currentTarget.value || null })}
        >
          <MixedOption on={p.v.hatchId === undefined} />
          <option value="">jen výplň</option>
          {HATCH_LIBRARY.filter((h) => h.units !== 'model').map((h) => (
            <option key={h.id} value={h.id}>
              {h.name}
            </option>
          ))}
        </select>
      </label>
      <ColorCheck
        label="Výplň pod šrafou"
        testid={`${p.prefix}-fill`}
        value={p.v.fillColor}
        initial="#e8e8e8"
        on={(fillColor) => p.on({ fillColor })}
      />
      <label class="check">
        <Tick testid={`${p.prefix}-outline`} checked={p.v.outline} on={(outline) => p.on({ outline })} />
        Obrys šrafy
      </label>
    </>
  );
}
