// Úpravy výběru 2D kresby zadávané body (ED1; AutoCAD ROTATE / SCALE s Referencí, STRETCH, ARRAY polární
// a obdélníkové) a Měřit. Výběr jen z kresby se mění v souřadnicích plochy (jádro draft-only.ts).
import type { Vec2 } from '@bim-light/core';
import type { EditCmd, EditInput, EditOp, OpView } from './op-types.ts';

const point = (hint: string) => ({ kind: 'point' as const, hint });
const xy = (p: Vec2) => ({ x: p.x, y: p.y });
const pt = (v: OpView, i: number) => (v.inputs[i] as EditInput).point;
const deg = (a: Vec2, b: Vec2) => (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
const sel = (v: OpView) => ({ draftIds: [...v.sel] });

export const ROTATE: EditOp = {
  selection: 'before',
  options: { R: 'reference' },
  steps: (v) =>
    v.opt.has('R')
      ? [
          point('Otočit: klikni na střed otáčení'),
          point('Otočit › reference: první bod referenční čáry'),
          point('Otočit › reference: druhý bod (úhel, který se změní)'),
          point('Otočit › reference: nový úhel klikem nebo číslem + Enter'),
        ]
      : [
          point('Otočit: klikni na střed otáčení'),
          point('Otočit: táhni – úhel podle kurzoru; klik, nebo číslo + Enter (R = reference)'),
        ],
  fields: (v) => (v.inputs.length ? [v.opt.has('R') ? 'Nový úhel' : 'Úhel'] : null),
  rules: ['any'],
  live: (v, next) => (v.inputs.length ? [deg(pt(v, 0), next.point)] : [null]),
  command(v, next) {
    if (!v.inputs.length) return null;
    const c = pt(v, 0);
    const typed = v.typed(0) ? v.num(0) : null;
    let angleDeg = typed ?? deg(c, next.point);
    if (v.opt.has('R')) {
      if (v.inputs.length < 3) return null;
      angleDeg = (typed ?? deg(c, next.point)) - deg(pt(v, 1), pt(v, 2));
    }
    return { name: 'selection.transform', params: { ...sel(v), rotate: { center: xy(c), angleDeg } } };
  },
};

/** Poměr měřítka bez reference: napsaný, jinak vzdálenost kurzoru od základního bodu / referenční vzdálenost. */
function scaleFactor(v: OpView, next: EditInput): number | null {
  if (v.typed(0)) return v.num(0);
  if (v.inputs.length < 2) return null;
  const base = pt(v, 0);
  const ref = Math.hypot(pt(v, 1).x - base.x, pt(v, 1).y - base.y);
  return ref > 1e-9 ? Math.hypot(next.point.x - base.x, next.point.y - base.y) / ref : null;
}

export const SCALE: EditOp = {
  selection: 'before',
  options: { R: 'reference' },
  steps: (v) => {
    if (v.opt.has('R'))
      return [
        point('Měřítko: klikni na základní bod'),
        point('Měřítko › reference: první bod referenční délky'),
        point('Měřítko › reference: druhý bod'),
        point('Měřítko › reference: nová délka tažením; klik, nebo číslo + Enter'),
      ];
    const base = point('Měřítko: klikni na základní bod');
    // Poměr napsaný hned po základním bodu = zkratka (Enter / klik); jinak táhnout od referenčního bodu.
    if (v.typed(0) && v.inputs.length < 2) return [base, point('Měřítko: Enter nebo klik provede poměr')];
    return [
      base,
      point('Měřítko: klikni na referenční bod (jeho vzdálenost = poměr 1), nebo napiš poměr'),
      point('Měřítko: táhni – poměr podle kurzoru; klik, nebo číslo + Enter (R = reference)'),
    ];
  },
  fields: (v) => (v.inputs.length ? [v.opt.has('R') ? 'Nová délka' : 'Poměr'] : null),
  live: (v, next) => {
    if (!v.opt.has('R')) return [scaleFactor(v, next)];
    const a = v.inputs.length >= 3 ? pt(v, 1) : null;
    return [a ? Math.hypot(next.point.x - a.x, next.point.y - a.y) : null];
  },
  command(v, next): EditCmd | null {
    if (!v.inputs.length) return null;
    const center = xy(pt(v, 0));
    if (!v.opt.has('R')) {
      const factor = scaleFactor(v, next);
      return factor && factor > 0
        ? { name: 'selection.transform', params: { ...sel(v), scale: { center, factor } } }
        : null;
    }
    if (v.inputs.length < 3) return null;
    const a = pt(v, 1);
    const length = (v.typed(0) ? v.num(0) : null) ?? Math.hypot(next.point.x - a.x, next.point.y - a.y);
    if (!(length > 0)) return null;
    const reference = { a: xy(a), b: xy(pt(v, 2)), length };
    return { name: 'selection.transform', params: { ...sel(v), scale: { center, reference } } };
  },
};

export const STRETCH: EditOp = {
  steps: () => [
    point('Protáhnout: první roh okna (body uvnitř se posunou)'),
    point('Protáhnout: druhý roh okna'),
    point('Protáhnout: základní bod'),
    point('Protáhnout: cílový bod nebo vzdálenost + Enter'),
  ],
  fields: (v) => (v.inputs.length === 3 ? ['Vzdálenost'] : null),
  rules: ['any'],
  live: (v, next) => [
    v.inputs.length === 3 ? Math.hypot(next.point.x - pt(v, 2).x, next.point.y - pt(v, 2).y) : null,
  ],
  command(v, next) {
    if (v.inputs.length < 3) return null;
    const base = pt(v, 2);
    const ids = v.sel.length ? v.sel : v.owned();
    const d = v.typed(0) ? v.num(0) : null;
    let vec = { x: next.point.x - base.x, y: next.point.y - base.y };
    const l = Math.hypot(vec.x, vec.y);
    if (d !== null && l > 1e-9) vec = { x: (vec.x / l) * d, y: (vec.y / l) * d };
    if (!ids.length || Math.hypot(vec.x, vec.y) < 1e-9) return null;
    const box = { a: xy(pt(v, 0)), b: xy(pt(v, 1)) };
    return { name: 'selection.stretch', params: { draftIds: [...ids], box, vector: vec } };
  },
};

export const POLAR: EditOp = {
  selection: 'before',
  options: { O: 'neotáčet kopie' },
  steps: () => [point('Polární pole: napiš počet položek (Tab celkový úhel) a klikni na střed')],
  fields: () => ['Počet', 'Úhel'],
  rules: [2, 'nonzero'],
  defaults: [6, 360],
  remember: true,
  command(v, next) {
    const count = Math.round(v.num(0) ?? 6) - 1;
    if (count < 1) return null;
    const polar = { center: xy(next.point), count, angleDeg: v.num(1) ?? 360, rotate: !v.opt.has('O') };
    return { name: 'selection.copyArray', params: { ...sel(v), polar } };
  },
};

export const GRID: EditOp = {
  selection: 'before',
  steps: () => [
    point('Mřížka: napiš řady (Tab sloupce) a klikni na základní bod'),
    point('Mřížka: klikni na roh druhé řady a sloupce (rozteč x, y)'),
  ],
  fields: () => ['Řady', 'Sloupce'],
  rules: [1, 1],
  defaults: [2, 3],
  remember: true,
  command(v, next) {
    if (!v.inputs.length) return null;
    const b = pt(v, 0);
    const grid = {
      rows: Math.max(1, Math.round(v.num(0) ?? 2)),
      columns: Math.max(1, Math.round(v.num(1) ?? 3)),
      dx: next.point.x - b.x,
      dy: next.point.y - b.y,
    };
    return grid.rows * grid.columns > 1 ? { name: 'selection.copyArray', params: { ...sel(v), grid } } : null;
  },
};

/** Měřit: body přibývají klikem (Esc začne znovu); bez bodů měří vybranou kresbu. Dotaz, nic nemění. */
export const MEASURE: EditOp = {
  steps: (v) =>
    Array.from({ length: v.inputs.length + 2 }, () =>
      point('Měřit (nic nekreslí): klikej body – vzdálenost, úhel, od tří bodů plocha; Esc začne znovu'),
    ),
  command: () => null,
  query(v, next) {
    if (!v.inputs.length) return v.sel.length ? { name: 'draft.measure', params: { ids: [...v.sel] } } : null;
    return {
      name: 'draft.measure',
      params: { points: [...v.inputs.map((i) => xy(i.point)), xy(next.point)] },
    };
  },
};
