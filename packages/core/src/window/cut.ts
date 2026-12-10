// Výřez otvoru s oknem / dveřmi ve stěně (katalog okna-dveře 10, 11): tvar okna (oblouk, kruh, šikmý)
// a ostění (zalomené / šikmé vně a uvnitř, vlevo / vpravo / nahoře). Vodorovný řez otvorem ve výšce z
// = mnohoúhelník v rovině (x, v) – x v pohledu ze strany otvírání, v hloubka od vnějšího líce. Z něj se
// skládá půdorys (rovina řezu) i 3D a řez (svislé hranoly po výškových pásech – schodovitě u oblouku
// a šikmého nadpraží).
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import type { Opening } from '../opening/types.ts';
import type { Wall } from '../wall/types.ts';
import { openingShape, viewedType } from './outline.ts';
import { fillPlace, planRing, type FillPlace } from './place.ts';
import { rangeAt } from './shape.ts';
import type { Reveal, WindowType } from './types.ts';

/** Přesah výřezu přes líc (jako OPENING_OVER u otvoru). */
const OVER = 1;
/** Počet výškových pásů pro oblouk / kruh a pro šikmé nadpraží. */
const ARC_BANDS = 12;
const SPLAY_BANDS = 4;

interface Delta {
  readonly left: number;
  readonly right: number;
  readonly top: number;
}

/**
 * Začátek ozubu od líce: ozub sahá vždy až k rámu (Archicad, vzor uživatele 2026-12-10); hloubka = tloušťka
 * ozubu před rámem, 0 = celá zóna od líce k rámu (Rozhodl Code 35).
 */
const rebateFrom = (r: Reveal, zone: number): number => (r.depth > 0 ? Math.max(0, zone - r.depth) : 0);

/** Změna šířky / výšky otvoru od ostění jednoho líce ve vzdálenosti `u` od líce (zóna k rámu délky `zone`). */
function revealDelta(r: Reveal, u: number, zone: number): Delta {
  let d = 0;
  if (r.kind === 'rebate' && u >= rebateFrom(r, zone) && u < zone) d = -r.width;
  if (r.kind === 'splay' && zone > 0) d = r.width * Math.max(0, 1 - u / zone);
  return { left: r.left ? d : 0, right: r.right ? d : 0, top: r.top ? d : 0 };
}

/**
 * Ostění, se kterým počítá výřez, kóty i kresba: bezrámové okno (vzor uživatele 2026-12-10) = vně i uvnitř
 * zalomené o šířku rámu vlevo, vpravo i nahoře až k rámu – stěna překryje celý rám.
 */
export function revealsOf(t: WindowType): { readonly exterior: Reveal; readonly interior: Reveal } {
  if (!t.frameless || t.kind !== 'window') return t.reveals;
  const r: Reveal = {
    kind: 'rebate',
    width: t.frame.width,
    depth: Infinity,
    left: true,
    right: true,
    top: true,
  };
  return { exterior: r, interior: r };
}

/** Má výplň něco jiného než obdélník s rovným ostěním? */
export function isShaped(p: FillPlace): boolean {
  const r = revealsOf(p.type);
  return p.type.shape.kind !== 'rect' || r.exterior.kind !== 'straight' || r.interior.kind !== 'straight';
}

export interface Profile {
  readonly outline: Vec2[];
  readonly delta: (v: number) => Delta;
  /** Hloubky, ve kterých se mění ostění (v ∈ [0, T]). */
  readonly samples: number[];
  readonly thickness: number;
}

export function profileOf(p: FillPlace): Profile {
  const v = viewedType(p.type, p.fill.mirror, p.width, p.height);
  const T = p.thickness;
  const dExt = p.frameDepth;
  const dInt = Math.max(0, T - dExt - p.type.frame.depth);
  const { exterior: ex, interior: inn } = revealsOf(p.type);
  // Zrcadlení: vlevo / vpravo ostění v pohledu ze strany otvírání.
  const swap = (d: Delta): Delta => (p.fill.mirror ? { ...d, left: d.right, right: d.left } : d);
  const delta = (depth: number): Delta =>
    swap(
      depth <= dExt
        ? revealDelta(ex, depth, dExt)
        : depth >= T - dInt
          ? revealDelta(inn, T - depth, dInt)
          : { left: 0, right: 0, top: 0 },
    );
  const e = 0.001;
  // Zlomy ostění: začátek ozubu od líce a rám (ozub končí těsně u rámu).
  const extFrom = rebateFrom(ex, dExt);
  const intFrom = T - rebateFrom(inn, dInt);
  const raw = [
    0,
    dExt,
    T - dInt,
    T,
    extFrom - e,
    extFrom + e,
    dExt - e,
    T - dInt + e,
    intFrom - e,
    intFrom + e,
  ];
  const samples = [...new Set(raw.filter((x) => x >= 0 && x <= T))].sort((a, b) => a - b);
  return { outline: openingShape(v), delta, samples, thickness: T };
}

/** Vodorovný řez otvorem ve výšce z (nad spodkem otvoru): mnohoúhelník v (x, v), nebo null. */
export function sliceAt(pr: Profile, z: number): Vec2[] | null {
  const rows = pr.samples.map((v) => {
    const d = pr.delta(v);
    const r = rangeAt(pr.outline, Math.min(z - d.top, maxZ(pr.outline) - 0.01));
    const open = r && z - d.top <= maxZ(pr.outline) + 1e-6;
    return open ? { v, l: r[0] - d.left, r: r[1] + d.right } : null;
  });
  // Nejdelší souvislý úsek otevřených hloubek.
  let best: { v: number; l: number; r: number }[] = [];
  let run: { v: number; l: number; r: number }[] = [];
  for (const row of [...rows, null]) {
    if (row && row.r - row.l > 0.5) run.push(row);
    else {
      if (run.length > best.length) best = run;
      run = [];
    }
  }
  if (best.length < 2) return null;
  const ext = (row: { v: number }, i: number, n: number) =>
    row.v <= 1e-6 && i === 0
      ? -OVER
      : row.v >= pr.thickness - 1e-6 && i === n - 1
        ? pr.thickness + OVER
        : row.v;
  const left = best.map((row, i) => ({ x: row.l, y: ext(row, i, best.length) }));
  const right = best.map((row, i) => ({ x: row.r, y: ext(row, i, best.length) })).reverse();
  return [...left, ...right];
}

const maxZ = (pts: readonly Vec2[]) => Math.max(...pts.map((p) => p.y));

/** Výškové hranice pásů výřezu nad spodkem otvoru. */
export function bandLevels(p: FillPlace, pr: Profile, curved = p.type.shape.kind !== 'rect'): number[] {
  const H = p.height;
  const zs = [0, H];
  if (curved) {
    const from = p.type.shape.kind === 'round' ? 0 : Math.max(0, H - p.width);
    for (let i = 1; i < ARC_BANDS; i++) zs.push(from + ((H - from) * i) / ARC_BANDS);
  }
  const tops = pr.samples.map((v) => pr.delta(v).top).filter((t) => Math.abs(t) > 1e-6);
  for (const t of tops) {
    if (t < 0) zs.push(H + t);
    else for (let i = 1; i <= SPLAY_BANDS; i++) zs.push(H + (t * i) / SPLAY_BANDS);
  }
  return [...new Set(zs.map((z) => Math.round(z * 1000) / 1000))].filter((z) => z >= 0).sort((a, b) => a - b);
}

export interface FillCutter {
  readonly footprint: Vec2[];
  readonly bottom: number;
  readonly top: number;
}

/** Hranoly výřezu po pásech `zs`, každý s půdorysem řezu ve středu pásu. */
export function bandCutters(p: FillPlace, pr: Profile, zs: readonly number[]): FillCutter[] {
  const out: FillCutter[] = [];
  for (let i = 0; i + 1 < zs.length; i++) {
    const a = zs[i] as number;
    const b = zs[i + 1] as number;
    const poly = sliceAt(pr, (a + b) / 2);
    if (poly) out.push({ footprint: planRing(p, poly), bottom: p.bottom + a, top: p.bottom + b });
  }
  return out;
}

/** Svislé hranoly výřezu (řez): po pásech, oblouk a šikmé nadpraží schodovitě (3D viz cut-3d.ts). */
export function fillCutters(model: Model, o: Opening): FillCutter[] | null {
  const p = fillPlace(model, o);
  if (!p || !isShaped(p)) return null;
  const pr = profileOf(p);
  return bandCutters(p, pr, bandLevels(p, pr));
}

/** Půdorys výřezu v rovině řezu (výška nad ±0,000) v (x, v), nebo null (obdélník bez ostění / mimo). */
export function fillPlanSlice(
  model: Model,
  o: Opening,
  level: number,
): { place: FillPlace; poly: Vec2[] } | null {
  const p = fillPlace(model, o);
  if (!p || !isShaped(p)) return null;
  const poly = sliceAt(profileOf(p), level - p.bottom);
  return poly ? { place: p, poly } : null;
}

/** Hostitel výplně (pro volající, kteří mají jen otvor). */
export const fillHost = (model: Model, o: Opening): Wall | null => fillPlace(model, o)?.wall ?? null;
