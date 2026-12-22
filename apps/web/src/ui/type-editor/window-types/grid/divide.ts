// Dělení polí myší (docs/maketa-editor-typu.md, pravidlo 5; standard-rucni-kresleni, etapa RK6): kam se dělení
// přichytí a kde leží, když se táhne sloupek nebo se pole rozděluje. Cíle přichycení počítá jádro
// (panel-grid/targets.ts), chování tahu a kláves dá služba interakce. Souřadnice: mm typu ze strany otvírání.
import {
  dividerSizes,
  divideTargets,
  rowOf,
  type DivideQuery,
  type GridPath,
  type SplitDir,
  type Vec2,
  type WindowType,
} from '@bim-light/core';
import type { PlaneDragHost, PlaneDragStep } from '../../../../interaction/plane-drag.ts';
import {
  picParts,
  shownEdge,
  shownEdges,
  type PicPanel,
  type PicSplit,
} from '../../../window-picture/parts.ts';

/** Nejmenší díl při tažení (mm) – křídlo se ještě vejde; číslem jde i užší. */
export const MIN_PART = 150;
export const MIN_TYPED = 50;

export type Sizes = readonly (number | null)[];

/** Přichycení: tolerance v mm (px obrazovky podle měřítka) a kolikátý kandidát se bere (klávesa C). */
export interface SnapState {
  readonly tol: number;
  readonly pick: number;
}

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

/** Poloha dělení po ose: přichycená k cíli, jinak na celé mm; krajní díly drží nejmenší velikost. */
export function snapDivide(
  t: WindowType,
  q: Omit<DivideQuery, 'size'>,
  raw: number,
  o: SnapState | null,
  least = MIN_PART,
): { at: number; label: string | null } {
  const min = Math.min(least, (q.to - q.from) / 2);
  const size = q.dir === 'cols' ? t.width : t.height;
  const near = o
    ? divideTargets(picParts(t).splits, { ...q, size })
        .filter(
          (c) => Math.abs(c.at - raw) <= o.tol && c.at >= q.from + min - 0.5 && c.at <= q.to - min + 0.5,
        )
        .sort((a, b) => Math.abs(a.at - raw) - Math.abs(b.at - raw))
    : [];
  const hit = near[(o?.pick ?? 0) % (near.length || 1)];
  if (!hit) return { at: clamp(Math.round(raw), q.from + min, q.to - min), label: null };
  const order = near.length > 1 ? ` ${near.indexOf(hit) + 1}/${near.length}` : '';
  return { at: hit.at, label: `${hit.label}${order}` };
}

/** Krok s vodítkem přes celý otvor; `along` = druhá souřadnice bodu (kde je myš). */
function step(
  t: WindowType,
  dir: SplitDir,
  s: { at: number; label: string | null },
  along: number,
): PlaneDragStep {
  const p = (a: number, b: number): Vec2 => (dir === 'cols' ? { x: a, y: b } : { x: b, y: a });
  const end = dir === 'cols' ? t.height : t.width;
  return {
    at: p(s.at, clamp(along, 0, end)),
    label: s.label,
    guides: s.label ? [[p(s.at, -60), p(s.at, end + 60)]] : [],
  };
}

/** Hranice dílů: dělení v typu a mezi kterými díly leží (index a index + 1). */
export interface DividerRef {
  readonly split: PicSplit;
  readonly index: number;
}

/** Poloha hranice a meze jejích sousedních dílů po ose. */
export function dividerSpan({ split: s, index: i }: DividerRef) {
  const at = s.bounds.map((b) => (s.dir === 'cols' ? s.rect.x0 + b : s.rect.z1 - b));
  const ends = [at[i] ?? 0, at[i + 2] ?? 0] as const;
  return { at: at[i + 1] ?? 0, from: Math.min(...ends), to: Math.max(...ends) };
}

/**
 * Poloha dělení, když má díl vlevo (u příčky nahoře) – tak, jak ho vidí pozorovatel – měřit `v` mm. Měří se jako
 * kóta: krajní díl od okraje otvoru.
 */
export function partTo(edges: { before: number; after: number }, dir: SplitDir, outside: boolean, v: number) {
  if (dir === 'rows') return edges.before - v;
  return outside ? edges.after - v : edges.before + v;
}

export interface DividerDragOptions {
  readonly t: WindowType;
  readonly ref: DividerRef;
  readonly start: Vec2;
  readonly outside: boolean;
  readonly snap: () => SnapState;
  /** Živý náhled velikostí (null = konec tahu) a zápis jedním příkazem. */
  readonly preview: (sizes: Sizes | null) => void;
  readonly commit: (sizes: Sizes) => void;
  /** Psané číslo, které se do dělení nevejde: zápis dílu `index` odmítne jádro a řekne proč. */
  readonly refuse: (index: number, shown: number) => void;
}

/** Hostitel tahu sloupku, štulpu nebo příčky pro interaction/plane-drag.ts. */
export function dividerDrag(o: DividerDragOptions): PlaneDragHost {
  const { t, ref } = o;
  const { split: s, index: i } = ref;
  const cols = s.dir === 'cols';
  const span = dividerSpan(ref);
  const shown = shownEdges(t, s);
  const edges = { before: shown[i] ?? 0, after: shown[i + 2] ?? 0 };
  const query = { dir: s.dir, from: span.from, to: span.to, skip: { path: s.path, index: i } };
  let sizes: Sizes | null = null;
  let typed: number | null = null;
  return {
    axis: cols ? 'x' : 'y',
    begin: () => undefined,
    rollback: () => undefined,
    click: () => undefined,
    cancel: () => o.preview(null),
    apply(d, free) {
      const raw = span.at + (cols ? d.x : d.y);
      const least = typed === null ? MIN_PART : MIN_TYPED;
      const to = snapDivide(t, query, raw, free ? null : o.snap(), least);
      if (Math.abs(to.at - raw) < 1) typed = null;
      const from = cols ? to.at - s.rect.x0 : s.rect.z1 - to.at;
      sizes = dividerSizes(s.sizes, s.bounds.at(-1) ?? 0, i, from, least);
      o.preview(sizes);
      return step(t, s.dir, to, cols ? o.start.y : o.start.x);
    },
    commit() {
      o.preview(null);
      // Psané číslo mimo meze (step ho posunul): nezapíše se jiná míra, jádro řekne, co se vejde.
      if (typed !== null) o.refuse(cols && o.outside ? i + 1 : i, typed);
      else if (sizes) o.commit(sizes);
    },
    typedDelta(v) {
      typed = v;
      const d = partTo(edges, s.dir, o.outside, v) - span.at;
      return cols ? { x: d, y: 0 } : { x: 0, y: d };
    },
  };
}

export type SplitTool = 'cols' | 'stulp' | 'rows';
export const dirOf = (tool: SplitTool): SplitDir => (tool === 'rows' ? 'rows' : 'cols');

/**
 * Meze pole pro nástroj. Přibude-li díl v řadě stejných sloupků, počítá se od os sousedních sloupků – třetina a půlka
 * pak dají opravdu stejné díly; jinak od hran pole.
 */
function splitSpan(t: WindowType, q: PicPanel, tool: SplitTool): { from: number; to: number } {
  const dir = dirOf(tool);
  const row = rowOf(t.grid, q.path, dir, tool === 'stulp' ? 0 : null);
  const s = row && picParts(t).splits.find((x) => x.path.join() === row.join());
  const i = q.path[q.path.length - 1] ?? 0;
  if (s) {
    const at = [s.bounds[i] ?? 0, s.bounds[i + 1] ?? 0].map((b) =>
      dir === 'cols' ? s.rect.x0 + b : s.rect.z1 - b,
    );
    return { from: Math.min(...at), to: Math.max(...at) };
  }
  return dir === 'cols' ? { from: q.cell.x0, to: q.cell.x1 } : { from: q.cell.z0, to: q.cell.z1 };
}

/** Kam nástroj pole rozdělí: přichycený bod pod myší (náhled i klik stejně). */
export function splitStep(
  t: WindowType,
  q: PicPanel,
  tool: SplitTool,
  at: Vec2,
  snap: SnapState | null,
): PlaneDragStep {
  const dir = dirOf(tool);
  const raw = dir === 'cols' ? at.x : at.y;
  const to = snapDivide(t, { dir, ...splitSpan(t, q, tool) }, raw, snap);
  return step(t, dir, to, dir === 'cols' ? at.y : at.x);
}

/** Bod dělení pro napsanou velikost dílu vlevo / nahoře. */
export function typedSplit(t: WindowType, q: PicPanel, tool: SplitTool, outside: boolean, v: number): Vec2 {
  const dir = dirOf(tool);
  const { from, to } = splitSpan(t, q, tool);
  const e = (x: number) => shownEdge(t, dir, x);
  const edges = dir === 'cols' ? { before: e(from), after: e(to) } : { before: e(to), after: e(from) };
  const at = partTo(edges, dir, outside, v);
  return dir === 'cols'
    ? { x: at, y: (q.rect.z0 + q.rect.z1) / 2 }
    : { x: (q.rect.x0 + q.rect.x1) / 2, y: at };
}

/** Parametry windowType.splitPanel pro bod dělení; null = bod leží mimo pole. */
export function splitParams(t: WindowType, q: PicPanel, tool: SplitTool, at: Vec2) {
  const dir = dirOf(tool);
  const { from, to } = splitSpan(t, q, tool);
  const size = Math.round(dir === 'cols' ? at.x - from : to - at.y);
  if (size <= 0 || size >= to - from) return null;
  const path: GridPath = q.path;
  return { path, dir, at: size, inRow: true, ...(tool === 'stulp' ? { bar: 0 } : {}) };
}

/** Vybrané pole po rozdělení: první z nové dvojice. */
export function firstPart(t: WindowType, path: GridPath, tool: SplitTool): GridPath {
  return rowOf(t.grid, path, dirOf(tool), tool === 'stulp' ? 0 : null) ? path : [...path, 0];
}
