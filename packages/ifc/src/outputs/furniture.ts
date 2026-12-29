// Kontrola nábytku (revize 2026-12-29): rozměry, objem a počet dílců vlastním výpočtem z dat skříně × 3D tělesa ×
// výpis dílců × výkaz. Vzorce tu jsou schválně znovu a jinak než v jádře; rozdíl = nález.
import {
  cabinetFittings,
  cabinetParts,
  cabinetSolids,
  frontStyleOf,
  SCHEDULE_SOURCE_DEFS,
  worktopGeometry,
  worktopSolids,
  type Board,
  type Cabinet,
  type CabinetSolid,
  type Model,
  type Vec3,
} from '@bim-light/core';
import { ringArea } from './solid-volume.ts';
import { volumeOfSolids } from '../testing.ts';
import { wholeSchedule } from './volumes.ts';

export interface FurnitureProblem {
  readonly kind: string;
  readonly id: string;
  readonly what: string;
}

type Body = Pick<CabinetSolid, 'faces'>;

/** Objem těles bez ohledu na směr stěn. */
export const bodiesVolume = (list: readonly Body[]): number =>
  list.reduce((v, s) => v + Math.abs(volumeOfSolids([s])), 0);

/** Body těles v soustavě skříně: otočení zpět o úhel skříně kolem jejího počátku. */
export function localPoints(m: Model, c: Cabinet, list: readonly Body[]): Vec3[] {
  const a = (-c.angle * Math.PI) / 180;
  const base = (m.storeys[c.storeyId]?.elevation ?? 0) + c.elevation;
  return list.flatMap((s) =>
    s.faces.flat().map((p) => {
      const [x, y] = [p.x - c.position.x, p.y - c.position.y];
      return {
        x: x * Math.cos(a) - y * Math.sin(a),
        y: x * Math.sin(a) + y * Math.cos(a),
        z: p.z - base,
      };
    }),
  );
}

const span = (pts: readonly Vec3[], k: 'x' | 'y' | 'z') => {
  let [lo, hi] = [Infinity, -Infinity];
  for (const p of pts) [lo, hi] = [Math.min(lo, p[k]), Math.max(hi, p[k])];
  return [lo, hi] as const;
};

/** Rozsah dílce v osách x, y, z podle jeho natočení. */
function extent(b: Board) {
  const { length: l, width: w, thickness: t } = b;
  const size = { front: [l, t, w], side: [t, l, w], flat: [l, w, t] }[b.orientation];
  return (['x', 'y', 'z'] as const).map((k, i) => [b[k], b[k] + (size[i] as number)] as const);
}

/** Plocha výřezů (mm²), když leží celé v dílci; jinak null. */
function cutoutArea(b: Board): number | null {
  let sum = 0;
  for (const c of b.cutouts ?? []) {
    if (c.angle % 90 || c.shape === 'polygon') return null;
    const [w, d] =
      c.shape === 'circle' ? [c.width, c.width] : c.angle % 180 ? [c.depth, c.width] : [c.width, c.depth];
    const inside = c.x - w / 2 > -0.01 && c.x + w / 2 < b.length + 0.01 && c.y - d / 2 > -0.01 && c.y + d / 2 < b.width + 0.01; // prettier-ignore
    if (!inside) return null;
    const r = c.shape === 'circle' ? c.width / 2 : Math.min(c.radius, w / 2, d / 2);
    sum += w * d - (4 - Math.PI) * r * r;
  }
  return (b.cutouts?.length ?? 0) > 1 && overlaps(b) ? null : sum;
}
const overlaps = (b: Board) =>
  (b.cutouts ?? []).some((c, i, all) =>
    all.some(
      (d, j) => j > i && Math.hypot(c.x - d.x, c.y - d.y) < (c.width + c.depth + d.width + d.depth) / 2,
    ),
  );

/** Plocha obrysu z rovných hran (mm²) bez otvorů; oblouk, nebo obrys v jiné velikosti než dílec = null. */
function outlineArea(b: Board): number | null {
  const o = b.outline;
  if (!o || o.bulges.some((v) => v)) return null;
  const [us, vs] = [o.points.map((p) => p.x), o.points.map((p) => p.y)];
  const fits = Math.max(...us) - Math.min(...us) - b.length + (Math.max(...vs) - Math.min(...vs) - b.width);
  if (Math.abs(fits) > 0.01 || o.holes?.some((h) => h.bulges.some((v) => v))) return null;
  return (o.holes ?? []).reduce((s, h) => s - ring(h.points), ring(o.points));
}

const plain = (m: Model, c: Cabinet, b: Board) => frontStyleOf(m, c, b) === null;

/** Dílce skříně × tělesa: rozsah a objem. */
function boardProblems(m: Model, c: Cabinet, add: (kind: string, what: string) => void) {
  const by = new Map<string, CabinetSolid[]>();
  for (const s of cabinetSolids(m, c)) by.set(s.boardId, [...(by.get(s.boardId) ?? []), s]);
  for (const b of c.boards) {
    if (!(b.length > 0 && b.width > 0 && b.thickness > 0)) continue;
    const own = by.get(b.id) ?? [];
    if (!own.length) {
      // Celý nad šikminou: výpis to řekne v poznámce.
      if (!cabinetParts(m, c).some((r) => r.boardIds.includes(b.id) && r.note.includes('nad šikminou')))
        add('dílec bez tělesa', b.name);
      continue;
    }
    if (own.some((s) => s.clipped)) continue;
    const pts = localPoints(m, c, own);
    // Celoskleněné čelo má tloušťku skla, vlastní díly stylu se měří zvlášť.
    if (!b.miter && frontStyleOf(m, c, b)?.kind !== 'glass')
      extent(b).forEach(([lo, hi], i) => {
        const [a, z] = span(pts, (['x', 'y', 'z'] as const)[i] as 'x');
        if (Math.abs(a - lo) > 0.1 || Math.abs(z - hi) > 0.1)
          add(
            'rozměr dílce × 3D',
            `${b.name} osa ${'xyz'[i]}: ${lo}–${hi} × ${a.toFixed(1)}–${z.toFixed(1)}`,
          );
      });
    const cut = cutoutArea(b);
    if (b.edgeProfiles || b.miter || cut === null || !plain(m, c, b)) continue;
    const whole = b.outline ? outlineArea(b) : b.length * b.width;
    if (whole === null || (b.outline && cut)) continue;
    const want = (whole - cut) * b.thickness;
    const got = bodiesVolume(own);
    // Oblouk je v tělese mnohoúhelník: do 1 % plochy výřezu.
    if (Math.abs(want - got) > 1 + want * 1e-5 + 0.01 * cut * b.thickness)
      add('objem dílce × 3D', `${b.name}: ${want.toFixed(0)} × ${got.toFixed(0)} mm³`);
  }
}

/** Výpis dílců: každý dílec právě jednou, s vlastními rozměry a materiálem. */
function rowProblems(m: Model, c: Cabinet, add: (kind: string, what: string) => void) {
  const rows = cabinetParts(m, c);
  const boards = new Map(c.boards.map((b) => [b.id, b]));
  const seen = new Map<string, number>();
  for (const r of rows) {
    if (r.boardIds.length && r.boardIds.length !== r.count) add('počet ve výpisu', `${r.name}: ${r.count} × ${r.boardIds.length}`); // prettier-ignore
    for (const id of r.boardIds) {
      seen.set(id, (seen.get(id) ?? 0) + 1);
      const b = boards.get(id);
      if (!b || !plain(m, c, b)) continue;
      const [a, z] = [
        [b.length, b.width, b.thickness],
        [r.length, r.width, r.thickness],
      ];
      if (a.some((v, i) => Math.abs(v - (z[i] as number)) > 0.051))
        add('rozměr ve výpisu', `${b.name}: ${a.join('×')} × ${z.join('×')}`);
    }
  }
  for (const b of c.boards) {
    const n = seen.get(b.id) ?? 0;
    if (plain(m, c, b) ? n !== 1 : n < 1) add('dílec ve výpisu', `${b.name}: ${n}×`);
  }
  if (rows.some((r, i) => r.position !== i + 1)) add('pozice výpisu', rows.map((r) => r.position).join(','));
}

/** Výkaz: součet ploch a počtů proti dílcům (rámová čela mají vlastní rozpad). */
function scheduleProblems(m: Model, add: (id: string, kind: string, what: string) => void) {
  const main = Object.values(m.cabinets).filter((c) => c.variant.kind === 'main');
  const rows = SCHEDULE_SOURCE_DEFS['cabinet-parts'].rows(m, wholeSchedule('cabinet-parts'));
  const area = rows.reduce((s, r) => s + (Number(r['position']) > 0 ? Number(r['area']) : 0), 0);
  const own =
    main.reduce((s, c) => s + cabinetParts(m, c).reduce((q, r) => q + r.length * r.width * r.count, 0), 0) +
    Object.values(m.worktops)
      .filter((w) => w.variant.kind === 'main')
      .reduce(
        (s, w) => s + (worktopGeometry(m, w)?.pieces ?? []).reduce((q, p) => q + p.length * p.width, 0),
        0,
      );
  if (Math.abs(area - own / 1e6) > 1e-6 * Math.max(1, area))
    add('', 'plocha výkazu', `${area} × ${own / 1e6}`);
}

/** Pracovní desky: kusy pokrývají celou desku, objem = plocha × tloušťka = 3D, přířez kus obsáhne. */
function worktopProblems(m: Model, add: (id: string, kind: string, what: string) => void) {
  for (const w of Object.values(m.worktops)) {
    const g = worktopGeometry(m, w);
    if (!g) continue;
    const of = (list: typeof g.outline) =>
      list.reduce((s, p) => s + p.holes.reduce((q, h) => q - ring(h), ring(p.outer)), 0);
    const [whole, parts] = [of(g.outline), g.pieces.reduce((s, p) => s + of(p.outline), 0)];
    if (Math.abs(whole - parts) > 10 + whole * 1e-5) add(w.id, 'kusy desky × deska', `${whole} × ${parts}`);
    for (const p of g.pieces)
      if (of(p.outline) > (p.length + 1) * (p.width + 1)) add(w.id, 'přířez desky', `${p.length}×${p.width}`);
    const got = bodiesVolume(worktopSolids(m, w));
    if (!w.cutouts?.length && Math.abs(got - whole * w.thickness) > 10 + got * 1e-4)
      add(w.id, 'objem desky × 3D', `${whole * w.thickness} × ${got}`);
  }
}
const ring = (r: readonly { readonly x: number; readonly y: number }[]) => ringArea(r.map((p) => [p.x, p.y]));

export function furnitureProblems(m: Model): FurnitureProblem[] {
  const out: FurnitureProblem[] = [];
  const add = (id: string, kind: string, what: string) => void out.push({ id, kind, what });
  for (const c of Object.values(m.cabinets)) {
    const own = (kind: string, what: string) => add(c.id, kind, `${c.mark} ${c.name}: ${what}`);
    boardProblems(m, c, own);
    rowProblems(m, c, own);
  }
  scheduleProblems(m, add);
  worktopProblems(m, add);
  return out;
}

/** Výpis dílců a kování beze jmen stran: stejný má být kus otočený i zrcadlený. */
export const listing = (m: Model, c: Cabinet): string[] =>
  [
    ...cabinetParts(m, c).flatMap(
      (r) =>
      Array.from({ length: r.count }, () => [r.role, r.material, r.decor, r.length, r.width, r.thickness, r.clipped].join('|')), // prettier-ignore
    ),
    ...cabinetFittings(c, m).map((r) => `${r.name}|${r.count}`),
  ].sort();
