// Kóty 2D kresby (ED4; AutoCAD DIMRADIUS / DIMDIAMETER / DIMANGULAR / DIMARC / DIMALIGNED): klik na oblouk,
// kružnici nebo čáry (u zarovnané dva body – úchyty kresby i bod vložení bloku se navážou samy), pak poloha
// kóty živě podle kurzoru a klik. Jeden příkaz jádra draft.dimension na každé ploše.
import type { DraftDimKind, Vec2 } from '@bim-light/core';
import type { EditOp, OpView } from './op-types.ts';

const pick = (hint: string) => ({ kind: 'pick' as const, hint });
const point = (hint: string) => ({ kind: 'point' as const, hint });
const xy = (p: Vec2) => ({ x: p.x, y: p.y });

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
        params: { dim, of: [i.id], near: [xy(i.point)], at: xy(next.point) },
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
      params: { dim: 'angle', of: [a.id, b.id], near: [xy(a.point), xy(b.point)], at: xy(next.point) },
    };
  },
};

const ownerOnly = (v: OpView) => {
  const c = v.create();
  return Object.fromEntries(Object.entries(c).filter(([k]) => k.endsWith('Id')));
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
      params: { ...ownerOnly(v), dim: 'aligned', points: [xy(a.point), xy(b.point)], at: xy(next.point) },
    };
  },
};
