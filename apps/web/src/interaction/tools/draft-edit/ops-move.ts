// Přesunout, Kopírovat a Zrcadlit 2D kresbu (ED3; AutoCAD MOVE / COPY / MIRROR, zkratky M, CO, MI): výběr
// kliky nebo oknem, Enter, základní bod → cílový bod klikem nebo vzdálenost ve směru kurzoru + Enter.
// Kopírovat pokračuje od stejného základního bodu (vícenásobná kopie, Esc končí). Zrcadlit nechá originál
// (AutoCAD „Vymazat zdrojové objekty? Ne“), volba S ho smaže.
import type { Vec2 } from '@bim-light/core';
import type { EditInput, EditOp, OpView } from './op-types.ts';

const point = (hint: string) => ({ kind: 'point' as const, hint });
const xy = (p: Vec2) => ({ x: p.x, y: p.y });
const base = (v: OpView) => (v.inputs[0] as EditInput).point;

/** Vektor posunu: k cílovému bodu, nebo napsaná vzdálenost ve směru kurzoru. */
function vector(v: OpView, next: EditInput): Vec2 | null {
  if (!v.inputs.length) return null;
  const b = base(v);
  const d = { x: next.point.x - b.x, y: next.point.y - b.y };
  const l = Math.hypot(d.x, d.y);
  if (!v.typed(0)) return l > 1e-9 ? d : null;
  const n = v.num(0) ?? 0;
  return l > 1e-9 ? { x: (d.x / l) * n, y: (d.y / l) * n } : null;
}

const moveSteps = (what: string) => () => [
  point(`${what}: klikni na základní bod`),
  point(`${what}: cílový bod klikem, nebo vzdálenost ve směru kurzoru + Enter`),
];
const distance = (v: OpView, next: EditInput) =>
  v.inputs.length ? [Math.hypot(next.point.x - base(v).x, next.point.y - base(v).y)] : [null];

export const MOVE: EditOp = {
  selection: 'before',
  steps: moveSteps('Přesunout'),
  fields: (v) => (v.inputs.length ? ['Vzdálenost'] : null),
  rules: ['any'],
  live: distance,
  command(v, next) {
    const vec = vector(v, next);
    return vec ? { name: 'selection.move', params: { draftIds: [...v.sel], vector: xy(vec) } } : null;
  },
};

export const COPY: EditOp = {
  selection: 'before',
  keep: 1,
  steps: moveSteps('Kopírovat'),
  fields: (v) => (v.inputs.length ? ['Vzdálenost'] : null),
  rules: ['any'],
  live: distance,
  command(v, next) {
    const vec = vector(v, next);
    return vec ? { name: 'selection.copy', params: { draftIds: [...v.sel], vectors: [xy(vec)] } } : null;
  },
};

export const MIRROR: EditOp = {
  selection: 'before',
  options: { S: 'smazat originál' },
  steps: () => [
    point('Zrcadlit: první bod osy'),
    point('Zrcadlit: druhý bod osy; klik (S = smazat originál)'),
  ],
  command(v, next) {
    if (!v.inputs.length) return null;
    const a = base(v);
    if (Math.hypot(next.point.x - a.x, next.point.y - a.y) < 1e-6) return null;
    return {
      name: 'selection.transform',
      params: { draftIds: [...v.sel], mirror: { a: xy(a), b: xy(next.point) }, copy: !v.opt.has('S') },
    };
  },
};
