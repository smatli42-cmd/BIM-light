// Přihrádky a kóty v pohledu editoru na čelo (navrh-editor-skrine 2.3–2.4, E2): obdélníky přihrádek pro
// výběr (klik = nejmenší přihrádka pod kurzorem) a hlavní kóty – celková šířka a výška čela, hloubka
// v půdorysu (rozhodnutí uživatele 2026-12-11 – 5: ostatní si okótuje sám). Číslo kóty mění rozměr skříně.
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import type { GridPath } from '../panel-grid/types.ts';
import { effectiveFrame, toFrame } from '../section/frame.ts';
import { cabinetEditorSection, EDITOR_SCALE } from './editor-view.ts';
import { CABINET_DIM_ROW_MM } from './section-rects.ts';
import { cabinetFrame, toPlan } from './frame.ts';
import { cabinetAutoDims } from './section-dims.ts';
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
  | { readonly kind: 'width' }
  | { readonly kind: 'height' }
  | { readonly kind: 'depth' }
  /** Dočasná kóta vybrané nožky nebo soklové lišty (navrh-nozky 3.7): číslo = odsazení. */
  | { readonly kind: 'legs'; readonly key: 'side' | 'front' | 'rear' | 'setback' }
  /** Mezera nohy nebo přidaného lubu stolu ke kraji desky; `half` = půl průřezu, `len` = rozměr desky. */
  | {
      readonly kind: 'tableLeg';
      readonly partId: string;
      readonly axis: 'x' | 'y';
      readonly from: 'low' | 'high';
      readonly half: number;
      readonly len: number;
    }
  /** Světlost vybrané přihrádky: `path` = díl dělení, který číslo mění; null = jen údaj. */
  | { readonly kind: 'space'; readonly path: GridPath | null }
  | { readonly kind: 'user'; readonly id: string; readonly segment?: number }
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
/** Řetěz pod čelem leží v první řadě. */
export const EDITOR_CHAIN_ROW = CABINET_DIM_ROW_MM * EDITOR_SCALE;
const OVERALL = 3 * CABINET_DIM_ROW_MM * EDITOR_SCALE;

/** Rozměry kusu, které hlavní kóty ukazují a mění: korpus, u stolu deska a výška (výkres kusu 27. 12. 2026 / 3). */
const sizeOf = (c: Cabinet) => c.corpus ?? (c.kind === 'table' ? c.table : undefined);

/** Řetěz noh a přesahu desky pod čelem stolu – tytéž úseky jako ve výkresu kusu; jen údaj. */
export function editorTableChain(m: Model, c: Cabinet): readonly (readonly [Vec2, Vec2])[] {
  if (c.kind !== 'table') return [];
  const f = effectiveFrame(m.sectionPresets, cabinetEditorSection(m, c, 'front'));
  return cabinetAutoDims(m, { ...c, hiddenDims: [] }, f, EDITOR_SCALE, true).flatMap((d) =>
    d.key.startsWith('čelo:dílce-š/') ? [[d.a, d.b] as const] : [],
  );
}

/** Hlavní kóty čela: celková šířka dole a výška vlevo. */
export function editorDims(m: Model, c: Cabinet): EditorDim[] {
  const k = sizeOf(c);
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
  return out;
}

/** Hlavní kóta půdorysu editoru: celková hloubka skříně vlevo (rozhodnutí uživatele 2026-12-11 – 5). */
export function editorPlanDims(m: Model, c: Cabinet): EditorDim[] {
  const k = sizeOf(c);
  if (!k) return [];
  const cf = cabinetFrame(m, c);
  const [a, b] = [toPlan(cf, 0, 0), toPlan(cf, 0, k.depth)];
  const v = Math.abs(b.y - a.y) >= Math.abs(b.x - a.x);
  const at = v ? Math.min(a.x, b.x) - OVERALL : Math.min(a.y, b.y) - OVERALL;
  return [{ a, b, dir: v ? 'v' : 'h', at, value: k.depth, target: { kind: 'depth' } }];
}
