// Přichycení bodu nástroje Kóta v editoru sestavy (připomínka uživatele k A5d 4: „mnou vytvořené kóty se k ničemu
// nepřichytávají“; standard-rucni-kresleni 2.3, 2.11). Body kusů a dílů v rovině pohledu (půdorys x / y, čelo
// x / z): roh skříňky, konec společného dílu, bod na hraně (nejbližší). Bod má přednost před hranou (AutoCAD
// koncový bod > nejbližší); popisek jde ke značce přichycení. Plocha dodá jen bod pod myší a dosah v mm.
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { assemblyView, type AssemblyPiece } from './assembly-view.ts';
import type { AssemblyDimView, FurnitureAssembly } from './types.ts';

export interface AssemblyDimSnap {
  /** Přichycený bod (mm pohledu); bez přichycení bod pod myší. */
  readonly at: Vec2;
  /** Popisek u značky („konec – Sokl“, „roh – A08.1“, „hrana – …“), null = nepřichyceno. */
  readonly label: string | null;
}

interface Rect {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
}

const rectOf = (q: AssemblyPiece, view: AssemblyDimView): Rect =>
  view === 'plan'
    ? { x0: q.box.x0, x1: q.box.x1, y0: q.box.y0, y1: q.box.y1 }
    : { x0: q.box.x0, x1: q.box.x1, y0: q.box.z0, y1: q.box.z1 };

const nameOf = (q: AssemblyPiece) => (q.shared ? q.name : q.mark || q.name);
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

interface Cand {
  at: Vec2;
  label: string;
  d: number;
  /** Pořadí při stejné vzdálenosti: společný díl před skříňkou. */
  shared: boolean;
}

/** Rohy obdélníku kusu: u společného dílu „konec“, u skříňky „roh“. */
function corners(q: AssemblyPiece, r: Rect, p: Vec2): Cand[] {
  const word = q.shared ? 'konec' : 'roh';
  return [r.x0, r.x1].flatMap((x) =>
    [r.y0, r.y1].map((y) => ({
      at: { x, y },
      label: `${word} – ${nameOf(q)}`,
      d: Math.hypot(x - p.x, y - p.y),
      shared: q.shared,
    })),
  );
}

/** Nejbližší body na čtyřech hranách obdélníku. */
function edges(q: AssemblyPiece, r: Rect, p: Vec2): Cand[] {
  const cx = clamp(p.x, r.x0, r.x1);
  const cy = clamp(p.y, r.y0, r.y1);
  const pts: Vec2[] = [
    { x: r.x0, y: cy },
    { x: r.x1, y: cy },
    { x: cx, y: r.y0 },
    { x: cx, y: r.y1 },
  ];
  // Čelní hrana konce společného dílu je celá „konec“ – kóta k ní posune konec dílu (měří se po délce x).
  const label = (i: number) => `${q.shared && i < 2 ? 'konec' : 'hrana'} – ${nameOf(q)}`;
  return pts.map((at, i) => ({
    at,
    label: label(i),
    d: Math.hypot(at.x - p.x, at.y - p.y),
    shared: q.shared,
  }));
}

const better = (a: Cand, b: Cand | null) =>
  !b || a.d < b.d - 1e-6 || (Math.abs(a.d - b.d) <= 1e-6 && a.shared && !b.shared);

function best(list: readonly Cand[], tol: number): Cand | null {
  let out: Cand | null = null;
  for (const c of list) if (c.d <= tol && better(c, out)) out = c;
  return out;
}

/** Bod pod myší `p` přichycený k rohům, koncům a hranám kusů a dílů do `tol` mm; `free` = bez přichycení (Alt). */
export function assemblyDimSnap(
  m: Model,
  a: FurnitureAssembly,
  view: AssemblyDimView,
  p: Vec2,
  tol: number,
  free = false,
): AssemblyDimSnap {
  if (free) return { at: p, label: null };
  const pieces = assemblyView(m, a).pieces;
  const pts = pieces.flatMap((q) => corners(q, rectOf(q, view), p));
  const hit =
    best(pts, tol) ??
    best(
      pieces.flatMap((q) => edges(q, rectOf(q, view), p)),
      tol,
    );
  return hit ? { at: hit.at, label: hit.label } : { at: p, label: null };
}
