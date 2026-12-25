// Výřez otvoru s oknem / dveřmi ve stěně (katalog okna-dveře 10, 11): tvar okna (oblouk, kruh, šikmý)
// a ostění (zalomené / šikmé vně a uvnitř, vlevo / vpravo / nahoře). Vodorovný řez otvorem ve výšce z
// = mnohoúhelník v rovině (x, v) – x v pohledu ze strany otvírání, v hloubka od vnějšího líce. Z něj se
// skládá půdorys (rovina řezu) i 3D a řez (svislé hranoly po výškových pásech – schodovitě u oblouku
// a šikmého nadpraží).
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import type { Opening } from '../opening/types.ts';
import { openingShape, viewedType } from './outline.ts';
import { fillPlace, planRing, type FillPlace } from './place.ts';
import { insetConvex, isBottomEdge, rangeAt } from './shape.ts';
import { NO_INSET, type Inset } from '../reveal/stack.ts';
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
 * Konec ozubu od líce (Rozhodl Code 37, obrázek uživatele 2026-12-10): zalomené ostění rozšíří otvor do stěny
 * o `width` od líce do hloubky `depth`; 0 = až k rámu. Bezrámové okno má šířku zápornou – stěna přes rám.
 */
const rebateTo = (r: Reveal, zone: number): number => (r.depth > 0 ? Math.min(r.depth, zone) : zone);

/** Konec ozubu pro obrys posunutý dovnitř o `inset`; stěna přes rám (záporná šířka) čelo ven nemá. */
const rebateEnd = (r: Reveal, zone: number, inset: number): number =>
  rebateTo(r, zone) - (r.width > 0 ? inset : 0);

/**
 * Změna šířky / výšky otvoru od ostění jednoho líce ve vzdálenosti `u` od líce (zóna k rámu délky `zone`).
 * `inset` = obrys posunutý dovnitř o tloušťku vrstev v ostění (O1): vrstva obalí i čelo ozubu, takže ozub končí
 * o `inset` dřív; u šikmého ostění se tloušťka měří kolmo k šikmině.
 */
function revealDelta(r: Reveal, u: number, zone: number, inset = 0): Delta {
  let d = 0;
  if (r.kind === 'rebate' && u < rebateEnd(r, zone, inset)) d = r.width;
  if (r.kind === 'splay' && zone > 0)
    d = r.width * Math.max(0, 1 - u / zone) - inset * (Math.hypot(1, r.width / zone) - 1);
  return { left: r.left ? d : 0, right: r.right ? d : 0, top: r.top ? d : 0 };
}

/**
 * Ostění, se kterým počítá výřez, kóty i kresba: bezrámové okno (vzor uživatele 2026-12-10) = vně i uvnitř
 * zalomené o šířku rámu dovnitř otvoru (záporná šířka) až k rámu – stěna překryje celý rám.
 */
export function revealsOf(t: WindowType): { readonly exterior: Reveal; readonly interior: Reveal } {
  if (!t.frameless || t.kind !== 'window') return t.reveals;
  const r: Reveal = {
    kind: 'rebate',
    width: -t.frame.width,
    depth: 0,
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
  /** Hloubky, kde se ostění láme nebo skočí (konec ozubu, líce rámu), bez krajních lící. */
  readonly breaks: readonly number[];
  readonly thickness: number;
  /** Přesah výřezu před vnější a za vnitřní líc. */
  readonly over: readonly [number, number];
}

const maxZ = (pts: readonly Vec2[]) => Math.max(...pts.map((p) => p.y));
const minZ = (pts: readonly Vec2[]) => Math.min(...pts.map((p) => p.y));
const maxX = (pts: readonly Vec2[]) => Math.max(...pts.map((p) => p.x));
const minX = (pts: readonly Vec2[]) => Math.min(...pts.map((p) => p.x));

/** Obrys posunutý dovnitř: boky a nadpraží o `side`, spodní vodorovná hrana o `bottom`. */
function insetOutline(outline: Vec2[], { side, bottom }: Inset): Vec2[] {
  if (side <= 0 && bottom <= 0) return outline;
  const most = Math.min(maxX(outline) - minX(outline), maxZ(outline) - minZ(outline)) / 2 - 0.5;
  const [d, b] = [Math.min(side, most), Math.min(bottom, most)];
  return insetConvex(outline, (i) => (isBottomEdge(outline, i) ? b : d));
}

/** Tvar otvoru s ostěním; `inset` = světlost po vrstvách v ostění této tloušťky (O1, reveal/). */
export function profileOf(p: FillPlace, inset: Inset = NO_INSET): Profile {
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
        ? revealDelta(ex, depth, dExt, inset.side)
        : depth >= T - dInt
          ? revealDelta(inn, T - depth, dInt, inset.side)
          : { left: 0, right: 0, top: 0 },
    );
  const e = 0.001;
  // Zlomy ostění: konec ozubu od líce a rám.
  const extFrom = rebateEnd(ex, dExt, inset.side);
  const intFrom = T - rebateEnd(inn, dInt, inset.side);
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
  const over = [OVER + p.overExt, OVER + p.overInt] as const;
  const breaks = [extFrom, dExt, T - dInt, intFrom].filter((x) => x > 0 && x < T).sort((a, b) => a - b);
  const outline = insetOutline(openingShape(v), inset);
  return { outline, delta, samples, breaks, thickness: T, over };
}

/**
 * Rozsah otvoru ve výšce z v hloubce s ostěním nahoře `top`: kladné (zalomené, šikmé) zvedne jen horní
 * hranu – tvar protažený svisle o `top` (spodek stojí); záporné (stěna přes rám) celý tvar sníží.
 */
function rangeUp(outline: readonly Vec2[], z: number, top: number): [number, number] | null {
  const zMax = maxZ(outline);
  if (top <= 0 || z - top > zMax + 1e-6) {
    const zq = z - top;
    return zq <= zMax + 1e-6 ? rangeAt(outline, Math.min(zq, zMax - 0.01)) : null;
  }
  const hi = Math.min(z, zMax - 0.01);
  const lo = Math.min(Math.max(z - top, Math.min(...outline.map((q) => q.y))), hi);
  const zs = [lo, hi, ...outline.map((q) => q.y).filter((y) => y > lo && y < hi)];
  const rs = zs.map((zz) => rangeAt(outline, zz)).filter((r): r is [number, number] => r !== null);
  return rs.length ? [Math.min(...rs.map((r) => r[0])), Math.max(...rs.map((r) => r[1]))] : null;
}

type Row = { v: number; l: number; r: number };

/** Souvislé úseky otevřených hloubek ve výšce z (nad nadpražím jich zalomené ostění vně i uvnitř dá dva). */
function runsAt(pr: Profile, z: number): Row[][] {
  const rows = pr.samples.map((v): Row | null => {
    const d = pr.delta(v);
    const r = rangeUp(pr.outline, z, d.top);
    return r ? { v, l: r[0] - d.left, r: r[1] + d.right } : null;
  });
  const out: Row[][] = [];
  let run: Row[] = [];
  for (const row of [...rows, null]) {
    if (row && row.r - row.l > 0.5) run.push(row);
    else {
      if (run.length >= 2) out.push(run);
      run = [];
    }
  }
  return out;
}

function runPoly(pr: Profile, run: readonly Row[]): Vec2[] {
  const n = run.length;
  const ext = (row: Row, i: number) =>
    row.v <= 1e-6 && i === 0
      ? -pr.over[0]
      : row.v >= pr.thickness - 1e-6 && i === n - 1
        ? pr.thickness + pr.over[1]
        : row.v;
  const left = run.map((row, i) => ({ x: row.l, y: ext(row, i) }));
  const right = run.map((row, i) => ({ x: row.r, y: ext(row, i) })).reverse();
  return [...left, ...right];
}

/** Vodorovné řezy otvorem ve výšce z (nad spodkem otvoru): mnohoúhelníky v (x, v). */
export function slicesAt(pr: Profile, z: number): Vec2[][] {
  return runsAt(pr, z).map((run) => runPoly(pr, run));
}

/** Vodorovný řez otvorem ve výšce z: nejdelší souvislý úsek hloubek (půdorys), nebo null. */
export function sliceAt(pr: Profile, z: number): Vec2[] | null {
  const runs = runsAt(pr, z);
  const best = runs.reduce<Row[] | null>((b, r) => (!b || r.length > b.length ? r : b), null);
  return best ? runPoly(pr, best) : null;
}

/** Výškové hranice pásů výřezu nad spodkem otvoru. */
export function bandLevels(p: FillPlace, pr: Profile, curved = p.type.shape.kind !== 'rect'): number[] {
  const H = maxZ(pr.outline);
  const zs = [Math.min(...pr.outline.map((q) => q.y)), H];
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
    for (const poly of slicesAt(pr, (a + b) / 2))
      out.push({ footprint: planRing(p, poly), bottom: p.bottom + a, top: p.bottom + b });
  }
  return out;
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
