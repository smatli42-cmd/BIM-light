// Výřez pracovní desky klikem v editoru sestavy: místo pod kurzorem přichycené k hranám desky, bokům a osám skříněk a k
// jiným výřezům (jádro cutoutSnap, Alt vypne), náhled a klik. Náhled i klik berou stejné místo; mimo desku klik řekne
// proč ne. Zapisuje jeden příkaz cutout.add, stejný jako AI.
import {
  assemblyAxis,
  assemblyWorktops,
  cutoutPolygon,
  cutoutSnap,
  toLocal,
  worktopGeometry,
  type Cutout,
  type Id,
  type Model,
  type Vec2,
  type Worktop,
} from '@bim-light/core';
import { asmToolOf, setAsmTool } from './assembly-tool.ts';
import type { Session } from './session.ts';

type View = 'plan' | 'front' | 'section';

/** Míry nového výřezu desky (mm); upraví se hned potom v panelu. */
export const NEW_CUTOUT = { width: 500, depth: 400, radius: 10 };

export interface CutoutSpot {
  /** Místo v rovině pohledu (mm) – po přichycení. */
  readonly at: Vec2;
  readonly label: string | null;
  /** Obrys výřezu v rovině pohledu; null = tady výřez v desce neleží. */
  readonly ring: readonly Vec2[] | null;
  readonly params: { readonly worktopId: Id; readonly x: number; readonly y: number; readonly angle: number };
}

const r1 = (v: number) => Math.round(v * 10) / 10;
const span = (vs: readonly number[]) => [Math.min(...vs), Math.max(...vs)] as const;

/** Deska, do které se výřez klade; null = nástroj neběží nebo deska mezitím zmizela. */
function held(s: Session, aId: Id): Worktop | null {
  const t = asmToolOf(aId);
  return t?.kind === 'cutout' ? (s.model.worktops[t.worktopId] ?? null) : null;
}

const command = (params: CutoutSpot['params']) => ({ ...params, shape: 'rect', ...NEW_CUTOUT });

/** Vejde se tam výřez? Zkouší sám příkaz; počítá se jen pro nové místo nebo nový model. */
let tried: { model: Model; ok: Map<string, boolean> } | null = null;
function fits(s: Session, params: CutoutSpot['params']): boolean {
  const key = JSON.stringify(params);
  if (tried?.model !== s.model || tried.ok.size > 50) tried = { model: s.model, ok: new Map() };
  const known = tried.ok.get(key);
  if (known !== undefined) return known;
  const ok = !!s.editor.preview('cutout.add', command(params));
  tried.ok.set(key, ok);
  return ok;
}

/** Kam výřez přijde: `p` v rovině pohledu (v čele doprostřed hloubky), `tol` = dosah přichycení (mm, 0 = bez něj). */
export function cutoutSpot(s: Session, aId: Id, view: View, p: Vec2, tol: number): CutoutSpot | null {
  const w = held(s, aId);
  const a = s.model.furnitureAssemblies[aId];
  const axis = a && assemblyAxis(s.model, a);
  const g = w && worktopGeometry(s.model, w);
  if (!w || !axis || !g || view === 'section') return null;
  const deck = g.pieces.flatMap((q) => q.outline.flatMap((o) => o.outer)).map((q) => toLocal(axis, q));
  const [y0, y1] = span(deck.map((q) => q.y));
  const y = view === 'plan' ? p.y : (y0 + y1) / 2;
  const world = {
    x: axis.origin.x + axis.ex.x * p.x + axis.ey.x * y,
    y: axis.origin.y + axis.ex.y * p.x + axis.ey.y * y,
  };
  // Délka výřezu jde po řadě, i když linka stojí u boční stěny.
  const angle = r1((Math.atan2(axis.ex.y, axis.ex.x) * 180) / Math.PI);
  const ghost: Cutout = { id: '~nový', shape: 'rect', ...world, ...NEW_CUTOUT, angle };
  const put = (reach: number) => {
    const along = view === 'plan' ? undefined : axis.ex;
    const { delta, label } = cutoutSnap(s.model, { worktopId: w.id }, ghost, { x: 0, y: 0 }, reach, along);
    const at = { x: r1(world.x + delta.x), y: r1(world.y + delta.y) };
    const params = { worktopId: w.id, ...at, angle };
    return { at, params, label, ok: fits(s, params) };
  };
  // Přichycení, které by výřez dalo mimo desku nebo přes jiný, neplatí: zůstane pod kurzorem.
  const near = put(tol);
  const spot = near.ok ? near : put(0);
  const { at, params, label } = spot;
  const local = toLocal(axis, at);
  const ring = spot.ok ? cutoutPolygon({ ...ghost, ...at }).map((q) => toLocal(axis, q)) : null;
  if (view === 'plan') return { at: local, label, ring, params };
  const [x0, x1] = span((ring ?? []).map((q) => q.x));
  const box = assemblyWorktops(s.model, a).find((d) => d.worktop.id === w.id)?.box;
  const [z0, z1] = [box?.z0 ?? 0, box?.z1 ?? 0];
  const band = ring && [
    ...[
      { x: x0, y: z0 },
      { x: x1, y: z0 },
    ],
    ...[
      { x: x1, y: z1 },
      { x: x0, y: z1 },
    ],
  ];
  return { at: { x: local.x, y: z1 }, label, ring: band, params };
}

/** Klik do kresby s nástrojem Výřez; false = nástroj neběží a klik patří výběru. */
export function cutoutClick(s: Session, aId: Id, view: View, p: Vec2, tol = 0): boolean {
  if (asmToolOf(aId)?.kind !== 'cutout') return false;
  if (!held(s, aId)) {
    // Desku mezitím vrátil krok Zpět: nástroj nemá kam výřez dát.
    setAsmTool(s, null);
    return false;
  }
  const spot = cutoutSpot(s, aId, view, p, tol);
  if (!spot) s.toast('Klikněte do desky v půdorysu nebo v čele.', 'bad');
  else if (!spot.ring) s.toast('Výřez musí ležet v desce – klikněte do desky.', 'bad');
  else if (s.run('cutout.add', command(spot.params)).ok) setAsmTool(s, null);
  return true;
}
