// Pole vlastností 2D kresby (info box nástroje i vybrané kresby): pero, typ čáry, barva, šrafa a výplň.
// Hodnoty jsou jen čísla per a jména typů čar (základ 32); konečný vzhled dá funkce grafiky. Tloušťka
// v mm s náhledem a barva z palety (LineLook.tsx, návrh Editor 2D -2, 4.5), pod tím typ čáry.
import { HATCH_LIBRARY, LINE_TYPE_LIBRARY, LINE_TYPES, type LineType } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { LineTypeSwatch } from '../LineTypeSwatch.tsx';
import { LineLookFields } from './LineLook.tsx';
import { flag } from '../../flags.ts';
import { LinePropRows } from '../line-pick/LineProps.tsx';

export interface LineProps {
  /** Číslo pera; null = Dle hladiny (ED2b; bez hladiny podle stylu). */
  pen: number | null;
  /** null = Dle hladiny (ED2b). */
  lineType: LineType | null;
  color: string | null;
}

/** Hladina v poli vlastností (ED2b): hodnota, popisek bez hladiny a změna. */
export interface LayerField {
  value: string | null;
  empty?: string;
  on: (id: string | null) => void;
}

export interface HatchProps {
  hatchId: string | null;
  hatchPen: number;
  fillColor: string | null;
  outline: boolean;
}

/** Pero, typ čáry a vlastní barva; s ed2b Barva, Hladina, Typ čáry, Tloušťka s náhledem a Dle hladiny. */
export function LineFields(p: {
  s: Session;
  v: LineProps;
  prefix: string;
  layer?: LayerField;
  on: (patch: Partial<LineProps>) => void;
}) {
  if (flag('ed2b'))
    return <LinePropRows s={p.s} v={p.v} prefix={p.prefix} {...(p.layer && { layer: p.layer })} on={p.on} />;
  return (
    <>
      <LineLookFields s={p.s} pen={p.v.pen} color={p.v.color} prefix={p.prefix} on={p.on} />
      <LineTypeField v={p.v} prefix={p.prefix} on={p.on} />
    </>
  );
}

/** Typ čáry z knihovny (ISO 128-20) s náhledem. */
function LineTypeField(p: { v: LineProps; prefix: string; on: (patch: Partial<LineProps>) => void }) {
  return (
    <label>
      Typ čáry
      <select
        data-testid={`${p.prefix}-linetype`}
        value={p.v.lineType ?? ''}
        onChange={(e) => p.on({ lineType: (e.currentTarget.value || null) as LineType | null })}
      >
        <option value="">Dle hladiny</option>
        {LINE_TYPES.map((t) => (
          <option key={t} value={t} title={LINE_TYPE_LIBRARY[t].use}>
            {LINE_TYPE_LIBRARY[t].name} (ISO {LINE_TYPE_LIBRARY[t].iso})
          </option>
        ))}
      </select>
      <LineTypeSwatch lineType={p.v.lineType ?? 'solid'} />
    </label>
  );
}

/** Zaškrtávátko s barvou: vypnuto = null (barva z grafiky / bez výplně). */
function ColorCheck(p: {
  label: string;
  testid: string;
  value: string | null;
  initial: string;
  on: (v: string | null) => void;
}) {
  return (
    <label class="check">
      <input
        type="checkbox"
        data-testid={p.testid}
        checked={p.value !== null}
        onChange={(e) => p.on(e.currentTarget.checked ? p.initial : null)}
      />
      {p.label}
      {p.value !== null && (
        <input type="color" value={p.value} onChange={(e) => p.on(e.currentTarget.value)} />
      )}
    </label>
  );
}

/** Šrafa z knihovny (nebo jen výplň), pero šrafy, výplň a obrys. */
export function HatchFields(p: { v: HatchProps; prefix: string; on: (patch: Partial<HatchProps>) => void }) {
  return (
    <>
      <label>
        Šrafa
        <select
          data-testid={`${p.prefix}-hatch`}
          value={p.v.hatchId ?? ''}
          onChange={(e) => p.on({ hatchId: e.currentTarget.value || null })}
        >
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
        <input
          type="checkbox"
          data-testid={`${p.prefix}-outline`}
          checked={p.v.outline}
          onChange={(e) => p.on({ outline: e.currentTarget.checked })}
        />
        Obrys šrafy
      </label>
    </>
  );
}
