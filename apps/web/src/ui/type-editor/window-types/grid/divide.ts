// Dělení polí myší (docs/maketa-editor-typu.md, pravidlo 5; standard-rucni-kresleni, etapa RK6): kam se dělení
// přichytí a kde leží, když se táhne sloupek nebo se pole rozděluje. Cíle přichycení počítá jádro
// (panel-grid/targets.ts), chování tahu a kláves dá služba interakce. Souřadnice: mm typu ze strany otvírání.
import {
  dividerSizes,
  divideTargets,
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

/** Nejmenší díl při tažení (mm) – křídlo se ještě vejde. */
export const MIN_PART = 150;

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
): { at: number; label: string | null } {
  const min = Math.min(MIN_PART, (q.to - q.from) / 2);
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
  return {
    axis: cols ? 'x' : 'y',
    begin: () => undefined,
    rollback: () => undefined,
    click: () => undefined,
    cancel: () => o.preview(null),
    apply(d, free) {
      const raw = span.at + (cols ? d.x : d.y);
      const to = snapDivide(t, query, raw, free ? null : o.snap());
      const from = cols ? to.at - s.rect.x0 : s.rect.z1 - to.at;
      sizes = dividerSizes(s.sizes, s.bounds.at(-1) ?? 0, i, from, MIN_PART);
      o.preview(sizes);
      return step(t, s.dir, to, cols ? o.start.y : o.start.x);
    },
    commit() {
      o.preview(null);
      if (sizes) o.commit(sizes);
    },
    typedDelta(v) {
      const d = partTo(edges, s.dir, o.outside, v) - span.at;
      return cols ? { x: d, y: 0 } : { x: 0, y: d };
    },
  };
}

export type SplitTool = 'cols' | 'stulp' | 'rows';
export const dirOf = (tool: SplitTool): SplitDir => (tool === 'rows' ? 'rows' : 'cols');

/** Kam nástroj pole rozdělí: přichycený bod pod myší (náhled i klik stejně). */
export function splitStep(
  t: WindowType,
  q: PicPanel,
  dir: SplitDir,
  at: Vec2,
  snap: SnapState | null,
): PlaneDragStep {
  const [from, to] = dir === 'cols' ? [q.rect.x0, q.rect.x1] : [q.rect.z0, q.rect.z1];
  const raw = dir === 'cols' ? at.x : at.y;
  return step(t, dir, snapDivide(t, { dir, from, to }, raw, snap), dir === 'cols' ? at.y : at.x);
}

/** Bod dělení pro napsanou velikost dílu vlevo / nahoře. */
export function typedSplit(t: WindowType, q: PicPanel, dir: SplitDir, outside: boolean, v: number): Vec2 {
  const e = (x: number) => shownEdge(t, dir, x);
  const edges =
    dir === 'cols'
      ? { before: e(q.rect.x0), after: e(q.rect.x1) }
      : { before: e(q.rect.z1), after: e(q.rect.z0) };
  const at = partTo(edges, dir, outside, v);
  return dir === 'cols'
    ? { x: at, y: (q.rect.z0 + q.rect.z1) / 2 }
    : { x: (q.rect.x0 + q.rect.x1) / 2, y: at };
}

/** Parametry windowType.splitPanel pro bod dělení. */
export function splitParams(q: PicPanel, tool: SplitTool, at: Vec2) {
  const dir = dirOf(tool);
  const size = dir === 'cols' ? at.x - q.rect.x0 : q.rect.z1 - at.y;
  const path: GridPath = q.path;
  return { path, dir, at: Math.round(size), ...(tool === 'stulp' ? { bar: 0 } : {}) };
}
