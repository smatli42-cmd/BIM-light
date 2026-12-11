// Přihrádky a kóty v pohledu editoru na čelo (navrh-editor-skrine 2.3–2.4, E2): obdélníky přihrádek pro
// výběr (klik = nejmenší přihrádka pod kurzorem) a trvalé řetězové kóty – celková šířka a výška, sloupce
// a řady každého dělení. Kóta nese, co její číslo mění (přihrádka v dělení, šířka / výška skříně).
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import type { GridPath } from '../panel-grid/types.ts';
import { effectiveFrame, toFrame } from '../section/frame.ts';
import { cabinetEditorSection, EDITOR_SCALE } from './editor-view.ts';
import { CABINET_DIM_ROW_MM } from './section-dims.ts';
import { cabinetFrame, toPlan } from './frame.ts';
import { laidSpaces } from './spaces.ts';
import type { Cabinet } from './types.ts';

/** Bod lokální soustavy skříně (x po čele, z od spodku) → bod pohledu editoru na čelo (u, výška). */
export function frontViewMap(m: Model, c: Cabinet): (x: number, z: number) => Vec2 {
  const cf = cabinetFrame(m, c);
  const f = effectiveFrame(m.sectionPresets, cabinetEditorSection(m, c, 'front'));
  return (x, z) => ({ x: toFrame(f, toPlan(cf, x, 0)).u, y: cf.z0 + z });
}

export interface EditorSpaceRect {
  readonly path: GridPath;
  /** Rohy přihrádky v pohledu (levý dolní, pravý horní). */
  readonly a: Vec2;
  readonly b: Vec2;
}

/** Přihrádky v pohledu na čelo. */
export function editorSpaceRects(m: Model, c: Cabinet): EditorSpaceRect[] {
  const map = frontViewMap(m, c);
  return laidSpaces(c).spaces.map(({ path, rect: r }) => {
    const [p, q] = [map(r.x0, r.z0), map(r.x1, r.z1)];
    return { path, a: { x: Math.min(p.x, q.x), y: p.y }, b: { x: Math.max(p.x, q.x), y: q.y } };
  });
}

/** Přihrádka pod bodem pohledu na čelo; null = žádná. */
export function editorSpaceAt(m: Model, c: Cabinet, p: Vec2): GridPath | null {
  const hit = editorSpaceRects(m, c).find(({ a, b }) => p.x >= a.x && p.x <= b.x && p.y >= a.y && p.y <= b.y);
  return hit ? hit.path : null;
}

/** Co číslo kóty mění. */
export type EditorDimTarget =
  | { readonly kind: 'space'; readonly path: GridPath }
  | { readonly kind: 'width' }
  | { readonly kind: 'height' }
  | { readonly kind: 'user'; readonly id: string }
  /** Automatická kóta pohledu (klíč z cabinetAutoDims): vybrat, smazat, přepsat = změna rozměru dílu. */
  | { readonly kind: 'auto'; readonly key: string };

export interface EditorDim {
  /** Konce kótované délky v pohledu a odsazení kótovací čáry (bod a + offset kolmo). */
  readonly a: Vec2;
  readonly b: Vec2;
  /** 'h' = vodorovná kóta (nad / pod skříní), 'v' = svislá (vpravo / vlevo). */
  readonly dir: 'h' | 'v';
  /** Poloha kótovací čáry: y u vodorovné, x u svislé (souřadnice pohledu). */
  readonly at: number;
  readonly value: number;
  readonly target: EditorDimTarget;
}

/** Odstup první řady kót od skříně a mezi řadami (mm v pohledu). */
export const DIM_STEP = 160;
/** Celková šířka a výška čela leží v řadě celkových automatických kót (section-dims.ts, 3. řada). */
const OVERALL = 3 * CABINET_DIM_ROW_MM * EDITOR_SCALE;

type Laid = ReturnType<typeof laidSpaces>;
type Rect = { x0: number; x1: number; z0: number; z1: number };

/** Obálka každého dílu dělení `sp` (díl může být dál dělený). */
function parts(sp: Laid['splits'][number], spaces: Laid['spaces']): Map<number, Rect> {
  const out = new Map<number, Rect>();
  const n = sp.path.length;
  for (const ch of spaces) {
    if (ch.path.length <= n || !sp.path.every((v, i) => ch.path[i] === v)) continue;
    const i = ch.path[n] as number;
    const r = out.get(i);
    const q = ch.rect;
    out.set(
      i,
      r
        ? {
            x0: Math.min(r.x0, q.x0),
            x1: Math.max(r.x1, q.x1),
            z0: Math.min(r.z0, q.z0),
            z1: Math.max(r.z1, q.z1),
          }
        : { ...q },
    );
  }
  return out;
}

/** Řetěz kót jednoho dělení: sloupce nad skříní, řady vpravo; řada kót podle hloubky dělení. */
function splitDims(
  sp: Laid['splits'][number],
  spaces: Laid['spaces'],
  map: (x: number, z: number) => Vec2,
  k: { width: number; height: number },
  edge: { top: number; right: number },
): EditorDim[] {
  const level = sp.path.length + 1;
  return [...parts(sp, spaces)].map(([i, r]): EditorDim => {
    const target = { kind: 'space' as const, path: [...sp.path, i] };
    if (sp.dir === 'cols') {
      const [a, b] = [map(r.x0, k.height), map(r.x1, k.height)];
      return { a, b, dir: 'h', at: edge.top + DIM_STEP * level, value: Math.round(r.x1 - r.x0), target };
    }
    const [a, b] = [map(k.width, r.z0), map(k.width, r.z1)];
    return { a, b, dir: 'v', at: edge.right + DIM_STEP * level, value: Math.round(r.z1 - r.z0), target };
  });
}

/** Trvalé kóty čela: dělení sloupců nad skříní, řad vpravo (řada podle hloubky dělení), celek dole a vlevo. */
export function editorDims(m: Model, c: Cabinet): EditorDim[] {
  const k = c.corpus;
  if (!k) return [];
  const map = frontViewMap(m, c);
  const [p0, p1] = [map(0, 0), map(k.width, k.height)];
  const [left, right] = [Math.min(p0.x, p1.x), Math.max(p0.x, p1.x)];
  const out: EditorDim[] = [
    {
      a: { x: left, y: p0.y },
      b: { x: right, y: p0.y },
      dir: 'h',
      at: p0.y - OVERALL,
      value: k.width,
      target: { kind: 'width' },
    },
    {
      a: { x: left, y: p0.y },
      b: { x: left, y: p1.y },
      dir: 'v',
      at: left - OVERALL,
      value: k.height,
      target: { kind: 'height' },
    },
  ];
  const { spaces, splits } = laidSpaces(c);
  const edge = { top: p1.y, right };
  for (const sp of splits) out.push(...splitDims(sp, spaces, (x, z) => map(x, z), k, edge));
  return out;
}
