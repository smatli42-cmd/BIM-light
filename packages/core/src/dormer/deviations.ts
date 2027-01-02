// Složit zpět na vikýř s odchylkami, které uživatel potvrdí (přání z praxe 2. 1. 2027, docs/STAV-vikyr.md Rozhodl Code 37).
// Nejdřív seznam: co se srovná podle vikýře a co zůstane ruční, s dnešní a spočítanou mírou. Model se mění až potvrzením.
import type { Id, IdGenerator } from '../ids/index.ts';
import { sameData } from '../model/same.ts';
import type { Model } from '../model/types.ts';
import { dist, type Vec2 } from '../geometry/index.ts';
import type { Wall } from '../wall/types.ts';
import { FLAT_TOP } from '../wall-height/top-profile.ts';
import { partDiffs, measure, type Diff } from './compare.ts';
import { changedParts, composeDormer, linkDormer, nearly, withType, type Composed } from './compose.ts';
import { dormerGeometry } from './geometry.ts';
import { measureAll, type Measured } from './measure.ts';
import { shiftedRoof, wallShift, type RefShift } from './own-roof.ts';
import { partTitle } from './part-names.ts';
import { along, dormerPieces, inward, type DormerPieces } from './recognize.ts';
import { DORMER_LIMITS, DORMER_PARTS, type DormerPart } from './types.ts';

/**
 * Největší odchylka, se kterou jsou díly ještě týž vikýř (mm): obvyklý přesah střechy vikýře. Kdo obkreslí střechu až po
 * okap, má stěny právě o přesah od jejího kraje. Dál už stojí jiná stěna.
 */
export const MOST_OFF = 600;
/** Nepřesnost kreslení, kterou vikýř srovná (mm). Větší posun je záměr a díl zůstane ruční. */
export const SLIP = 10;
/** Konec bočnice je schovaný ve skladbě hlavní střechy, srovná se i větší rozdíl (mm). */
export const HIDDEN_END = 300;

export interface PartDeviation {
  readonly part: DormerPart | 'ceiling';
  readonly title: string;
  /** Srovná se podle vikýře (jinak zůstane ruční, jak je). */
  readonly aligned: boolean;
  readonly diffs: readonly Diff[];
  /** Co se liší kromě měr. */
  readonly note?: string;
}

export interface Plan {
  readonly composed: Composed;
  readonly parts: readonly PartDeviation[];
}

const near = (a: readonly Vec2[], b: readonly Vec2[], tol: number) =>
  a.length === b.length && a.every((q) => b.some((r) => dist(q, r) <= tol));

/** Liší se stěna jen polohou, kterou smí vikýř srovnat? Otvor u zkráceného konce by se nemusel vejít, pak ne. */
function wallFits(m: Model, p: DormerPieces, has: Wall, due: Wall): boolean {
  const same =
    has.typeId === due.typeId &&
    has.status === due.status &&
    has.referenceLine === due.referenceLine &&
    has.side === due.side &&
    sameData(has.topProfile, FLAT_TOP) &&
    !has.taper &&
    !has.outline &&
    sameData(has.roofAttach, due.roofAttach) &&
    has.roofBase?.roofId === due.roofBase?.roofId &&
    nearly(has.roofBase?.offset ?? 0, due.roofBase?.offset ?? 0) &&
    (!!has.roofBase || Math.abs(has.height.baseOffset - due.height.baseOffset) <= SLIP);
  if (!same) return false;
  const back = (w: Wall) => Math.max(inward(p.edge, w.path.start), inward(p.edge, w.path.end));
  const front = due.generator?.key === 'front';
  const shorter = back(has) - back(due) > SLIP && Object.values(m.openings).some((o) => o.hostId === has.id);
  const end = (a: Vec2, b: Vec2) => {
    const hidden = !front && nearly(inward(p.edge, b), back(due));
    const [ds, dv] = [along(p.edge, a) - along(p.edge, b), inward(p.edge, a) - inward(p.edge, b)];
    return Math.abs(ds) <= SLIP && Math.abs(dv) <= (hidden ? HIDDEN_END : SLIP);
  };
  return !shorter && end(has.path.start, due.path.start) && end(has.path.end, due.path.end);
}

/** Smí vikýř jiný díl srovnat podle sebe? `p.roof` je střecha zapsaná od líců stěn. */
function aligns(m: Model, p: DormerPieces, x: Measured, key: DormerPart): boolean {
  if (key === 'hole') {
    const due = x.parts.hole;
    // Začátek otvoru před okrajem střechy na tvaru nic nemění.
    const inRoof = (q: Vec2) => ({ x: along(p.edge, q), y: Math.max(inward(p.edge, q), -p.edge.overhang) });
    return (
      sameData(p.hole.hostIds, due.hostIds) && near(p.hole.outline.map(inRoof), due.outline.map(inRoof), SLIP)
    );
  }
  if (key === 'roof') {
    const [a, b] = [p.roof, x.parts.roof];
    const edges = b.edges.every((e, i) => {
      const own = a.edges[(p.eave + i) % a.edges.length];
      return (
        own?.kind === e.kind &&
        !own.breakHeight &&
        Math.abs(own.overhang - e.overhang) <= SLIP &&
        (e.kind !== 'slope' || Math.abs(own.slope - e.slope) < 0.01)
      );
    });
    return (
      edges &&
      near(a.outline, b.outline, SLIP) &&
      Math.abs(a.refOffset - b.refOffset) <= SLIP &&
      a.typeId === b.typeId &&
      a.status === b.status &&
      a.eaveCut === b.eaveCut &&
      sameData(a.joinRoof, b.joinRoof) &&
      sameData(a.hollowEave, b.hollowEave)
    );
  }
  const due = x.parts.walls.find((w) => w.generator?.key === key);
  return !!due && wallFits(m, p, p[key], due);
}

/** Míra mimo meze zadání vikýře: takový vikýř by nešel upravit. */
function outOfLimits(x: Measured): string | null {
  const s = x.dormer.settings;
  for (const [key, [lo, hi]] of Object.entries(DORMER_LIMITS)) {
    const v = s[key as keyof typeof DORMER_LIMITS];
    if (v < lo || v > hi) return `Vikýř by měl míru mimo meze zadání (${key} ${v}, smí ${lo} až ${hi})`;
  }
  return s.front === 'roof' && s.eaveDistance < 0 ? 'Čelo na střeše by stálo před okapem' : null;
}

interface Option {
  readonly p: DormerPieces;
  readonly shift: RefShift;
  readonly x: Measured;
  /** Díly jiné než spočítané; `manual` z nich zůstanou ruční. */
  readonly changed: readonly DormerPart[];
  readonly manual: readonly DormerPart[];
  readonly off: number;
  readonly problem: string | null;
}

const NO_SHIFT: RefShift = { front: 0, left: 0, right: 0 };
const mm = (d: Diff) => (d.unit === 'mm' && d.diff !== null ? d.diff : 0);

/** Střecha vikýře od svého obrysu, od líce čela, od bočnic a od všech stěn. */
function variants(m: Model, p: DormerPieces): { p: DormerPieces; shift: RefShift }[] {
  const all = wallShift(m, p);
  const shifts = [{ ...NO_SHIFT, front: all.front }, { ...all, front: 0 }, all];
  const moved = shifts
    .filter((d) => Math.max(...Object.values(d).map(Math.abs)) > 1)
    .flatMap((shift) => {
      const roof = shiftedRoof(p, shift);
      return roof ? [{ p: { ...p, roof }, shift }] : [];
    });
  return [{ p, shift: NO_SHIFT }, ...moved];
}

function option(m: Model, p: DormerPieces, shift: RefShift, x: Measured, limits: boolean): Option {
  const moved = shift !== NO_SHIFT && !x.changed.includes('roof');
  const changed = DORMER_PARTS.filter((k) => x.changed.includes(k) || (k === 'roof' && moved));
  const manual = changed.filter((k) => !aligns(m, p, x, k));
  const diffs = changed.flatMap((k) => partDiffs(m, p, x, k).map(mm));
  const all = { p, shift, x, changed, manual, off: diffs.reduce((a, b) => a + b, 0) };
  const limit = limits ? outOfLimits(x) : null;
  if (limit) return { ...all, problem: limit };
  return { ...all, problem: x.problem ?? null };
}

const better = (a: Option, b: Option) =>
  Number(!!a.problem) - Number(!!b.problem) || a.manual.length - b.manual.length || a.off - b.off;

/** Vikýř, který se do roviny vejde jen díky kratší ruční střeše: posoudí se až s vazbou dílů. */
function placed(m: Model, o: Option, newId: IdGenerator, real: DormerPieces): Option {
  if (!o.x.problem || o.problem !== o.x.problem) return o;
  const { model, dormer } = linkDormer(m, real, o.x, o.manual, newId);
  const g = dormerGeometry(model, real.main, dormer);
  return { ...o, problem: typeof g === 'string' ? g : null };
}

function deviation(m: Model, o: Option, key: DormerPart, real: DormerPieces): PartDeviation {
  const aligned = !o.manual.includes(key);
  const shape = partDiffs(m, o.p, o.x, key);
  // Ruční střecha zůstane, jak je v modelu: míry ze svého obrysu, ne z obrysu přepsaného k lícům stěn.
  const own = aligned || !shape.length ? shape : partDiffs(m, real, o.x, key);
  const ref = (name: string, v: number) => measure(`obrys střechy od ${name}`, v, 0);
  const diffs =
    key === 'roof' && aligned
      ? [
          ...own,
          ...ref('líce čela', o.shift.front),
          ...ref('levé bočnice', o.shift.left),
          ...ref('pravé bočnice', o.shift.right),
        ]
      : own;
  const note = !diffs.length
    ? 'míry sedí, liší se připojení nebo vztažná čára'
    : key === 'roof' && aligned && !own.length
      ? 'tvar střechy se nezmění'
      : undefined;
  return { part: key, title: partTitle(key), aligned, diffs, ...(note && { note }) };
}

/** Odchylka větší než mez: text, co přesně brání. */
function tooFar(m: Model, o: Option): string | null {
  for (const key of o.changed)
    for (const d of partDiffs(m, o.p, o.x, key))
      if (mm(d) > MOST_OFF)
        return (
          `${partTitle(key)}: ${d.name} se liší o ${Math.round(mm(d))} mm, smí nejvýš ${MOST_OFF} mm. ` +
          'Dál už to není tentýž vikýř, uprav díl ručně'
        );
  return null;
}

/** Co by složení udělalo; text = nejde to ani s potvrzením a proč. Model se nemění. */
export function planCompose(model: Model, id: Id, newId: IdGenerator): Plan | string {
  const today = composeDormer(model, id, newId);
  if (typeof today !== 'string' && !today.locked.length)
    return { composed: today, parts: withCeilingPart(today, []) };
  const p = dormerPieces(model, id, MOST_OFF);
  if (typeof p === 'string') return p;
  const t = withType(model, p, newId);
  const base = { id: newId(), typeId: t.typeId, status: p.roof.status, variant: p.roof.variant };
  let problem = '';
  // Co jde složit i bez potvrzení, nesmí potvrzení odmítnout.
  const strict = typeof today === 'string';
  const options = variants(t.model, p).flatMap((v) => {
    const all = measureAll(t.model, v.p, base, changedParts(v.p));
    if (typeof all === 'string') problem = all;
    return typeof all === 'string' ? [] : all.map((x) => option(t.model, v.p, v.shift, x, strict));
  });
  const [best] = options.map((o) => placed(t.model, o, newId, p)).sort(better);
  if (!best) return problem;
  if (best.problem) return best.problem;
  const parts = best.changed.map((k) => deviation(t.model, best, k, p));
  // Co šlo složit i bez potvrzení (nejvýš tři jiné díly), jde dál bez ohledu na velikost odchylky.
  const far = strict ? tooFar(t.model, best) : null;
  if (far) return far;
  if (best.manual.length === DORMER_PARTS.length)
    return 'Všech pět dílů by zůstalo ručních, vikýř by neměl co řídit. Srovnej aspoň jeden díl podle ostatních';
  const composed = linkDormer(t.model, p, best.x, best.manual, newId);
  return { composed, parts: withCeilingPart(composed, parts) };
}

/** Podhled upravený ručně patří do seznamu také. */
function withCeilingPart(c: Composed, parts: readonly PartDeviation[]): PartDeviation[] {
  const note = 'tvar nebo skladba se liší od rovného podhledu vikýře';
  const own = { part: 'ceiling' as const, title: 'Podhled vikýře', aligned: false, diffs: [], note };
  return c.ceilingLocked ? [...parts, own] : [...parts];
}
