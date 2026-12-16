// Kóty 2D kresby (ED4; AutoCAD DIMRADIUS / DIMDIAMETER / DIMANGULAR / DIMARC / DIMALIGNED): klik na oblouk,
// kružnici nebo čáry (u zarovnané dva body – úchyty kresby i bod vložení bloku se navážou samy), pak poloha
// kóty živě podle kurzoru a klik. Jeden příkaz jádra draft.dimension na každé ploše.
import { dimValue, type DraftDimKind, type Vec2 } from '@bim-light/core';
import type { EditOp, OpView } from './op-types.ts';

const pick = (hint: string) => ({ kind: 'pick' as const, hint });
const point = (hint: string) => ({ kind: 'point' as const, hint });
const xy = (p: Vec2) => ({ x: p.x, y: p.y });
/** Pero, typ čáry, barva a hladina z info boxu (vlastník kóty = vlastník kótované kresby). */
const OWNER_KEYS = new Set(['storeyId', 'sectionId', 'sheetId', 'titleBlockId', 'blockId']);
const look = (v: OpView) =>
  Object.fromEntries(Object.entries(v.create()).filter(([k]) => !OWNER_KEYS.has(k)));

function onArc(dim: DraftDimKind, what: string): EditOp {
  return {
    steps: () => [
      pick(`${what}: klikni na ${dim === 'arcLength' ? 'oblouk' : 'oblouk nebo kružnici'}`),
      point(`${what}: umísti kótu klikem`),
    ],
    command(v, next) {
      const i = v.inputs[0];
      if (!i?.id) return null;
      return {
        name: 'draft.dimension',
        params: { ...look(v), dim, of: [i.id], near: [xy(i.point)], at: xy(next.point) },
      };
    },
  };
}

export const DIM_RADIUS = onArc('radius', 'Kóta poloměru');
export const DIM_DIAMETER = onArc('diameter', 'Kóta průměru');
export const DIM_ARC = onArc('arcLength', 'Délka oblouku');

export const DIM_ANGLE: EditOp = {
  steps: () => [
    pick('Kóta úhlu: klikni na první čáru'),
    pick('Kóta úhlu: klikni na druhou čáru'),
    point('Kóta úhlu: umísti kótu do výseče, kterou chceš kótovat; klik'),
  ],
  command(v, next) {
    const [a, b] = v.inputs;
    if (!a?.id || !b?.id) return null;
    return {
      name: 'draft.dimension',
      params: {
        ...look(v),
        dim: 'angle',
        of: [a.id, b.id],
        near: [xy(a.point), xy(b.point)],
        at: xy(next.point),
      },
    };
  },
};

export const DIM_ALIGNED: EditOp = {
  steps: () => [
    point('Zarovnaná kóta: první bod (úchop konce, středu… nebo bodu vložení)'),
    point('Zarovnaná kóta: druhý bod'),
    point('Zarovnaná kóta: poloha kótovací čáry; klik'),
  ],
  command(v, next) {
    const [a, b] = v.inputs;
    if (!a || !b) return null;
    return {
      name: 'draft.dimension',
      params: { ...v.create(), dim: 'aligned', points: [xy(a.point), xy(b.point)], at: xy(next.point) },
    };
  },
};

/** Hodnota kóty 2D (AutoCAD úprava textu kóty, zde řídicí): klik na kótu, napiš hodnotu + Enter – tvar se změní. */
const dimOf = (v: OpView, id: string | null) => {
  const s = v.draft(id)?.shape;
  return s?.kind === 'dim' ? s : null;
};

export const DIM_VALUE: EditOp = {
  steps: () => [pick('Hodnota kóty: klikni na kótu'), point('Hodnota kóty: napiš novou hodnotu + Enter')],
  fields: (v) => (v.inputs.length ? ['Hodnota'] : null),
  live(v) {
    const d = dimOf(v, v.inputs[0]?.id ?? null);
    return [d ? Math.round(dimValue(d.dim, d.points) * 10) / 10 : null];
  },
  command(v) {
    const id = v.inputs[0]?.id;
    const value = v.typed(0) ? v.num(0) : null;
    if (!id || !dimOf(v, id) || value == null || !(value > 0)) return null;
    return { name: 'draft.setDimValue', params: { id, value } };
  },
};
