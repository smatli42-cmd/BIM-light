// Pole vlastností 2D kresby (info box nástroje i vybrané kresby): pero, typ čáry, barva, šrafa a výplň.
// Hodnoty jsou jen čísla per a jména typů čar (základ 32); konečný vzhled dá funkce grafiky.
import { HATCH_LIBRARY, LINE_TYPE_LIBRARY, LINE_TYPES, type LineType } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { LineTypeSwatch } from '../LineTypeSwatch.tsx';

export interface LineProps {
  pen: number;
  lineType: LineType;
  color: string | null;
}

export interface HatchProps {
  hatchId: string | null;
  hatchPen: number;
  fillColor: string | null;
  outline: boolean;
}

/** Pero, typ čáry a vlastní barva. */
export function LineFields(p: {
  s: Session;
  v: LineProps;
  prefix: string;
  on: (patch: Partial<LineProps>) => void;
}) {
  const pens = p.s.model.display.penTable.pens.map((x) => x.pen);
  return (
    <>
      <label>
        Pero
        <select
          data-testid={`${p.prefix}-pen`}
          value={p.v.pen}
          onChange={(e) => p.on({ pen: Number(e.currentTarget.value) })}
        >
          {pens.map((n) => (
            <option key={n} value={n}>
              {n}
            </option>
          ))}
        </select>
      </label>
      <label>
        Typ čáry
        <select
          data-testid={`${p.prefix}-linetype`}
          value={p.v.lineType}
          onChange={(e) => p.on({ lineType: e.currentTarget.value as LineType })}
        >
          {LINE_TYPES.map((t) => (
            <option key={t} value={t} title={LINE_TYPE_LIBRARY[t].use}>
              {LINE_TYPE_LIBRARY[t].name} (ISO {LINE_TYPE_LIBRARY[t].iso})
            </option>
          ))}
        </select>
        <LineTypeSwatch lineType={p.v.lineType} />
      </label>
      <ColorCheck
        label="Vlastní barva"
        testid={`${p.prefix}-own-color`}
        value={p.v.color}
        initial="#000000"
        on={(color) => p.on({ color })}
      />
    </>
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
