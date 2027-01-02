// Složit zpět na vikýř s odchylkami, které uživatel potvrdí (přání z praxe 2. 1. 2027, docs/STAV-vikyr.md Rozhodl Code 37).
// Nejdřív seznam: co se srovná podle vikýře a co zůstane ruční, s dnešní a spočítanou mírou. Model se mění až potvrzením.
import type { Id, IdGenerator } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { aligns, farthest, MOST_OFF } from './align.ts';
import { heightDiffs, partDiffs, measure, type Diff } from './compare.ts';
import { changedParts, composeDormer, linkDormer, withType, type Composed } from './compose.ts';
import { dormerGeometry } from './geometry.ts';
import { measureAll, type Measured } from './measure.ts';
import { shiftedRoof, wallShift, type RefShift } from './own-roof.ts';
import { partTitle } from './part-names.ts';
import { dormerPieces, type DormerPieces } from './recognize.ts';
import { DORMER_LIMITS, DORMER_PARTS, type DormerPart } from './types.ts';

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

/** Míra mimo meze zadání vikýře: takový vikýř by nešel upravit. */
function outOfLimits(x: Measured): string | null {
  const s = x.dormer.settings;
  for (const [key, [lo, hi]] of Object.entries(DORMER_LIMITS)) {
    const v = s[key as keyof typeof DORMER_LIMITS];
    if (v < lo || v > hi) return `Vikýř by měl míru mimo meze zadání (${key} ${v}, smí ${lo} až ${hi})`;
  }
  return s.front === 'roof' && s.eaveDistance < 0 ? 'Čelo na střeše by stálo před okapem' : null;
}

interface Variant {
  readonly p: DormerPieces;
  readonly shift: RefShift;
}

interface Option extends Variant {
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
function variants(m: Model, p: DormerPieces): Variant[] {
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

function option(m: Model, v: Variant, x: Measured, limits: boolean, real: DormerPieces): Option {
  const { p, shift } = v;
  const moved = shift !== NO_SHIFT && !x.changed.includes('roof');
  const changed = DORMER_PARTS.filter((k) => x.changed.includes(k) || (k === 'roof' && moved));
  const roofStays = changed.includes('roof') && !aligns(m, p, x, 'roof', null);
  const manual = changed.filter((k) => !aligns(m, p, x, k, roofStays ? real : null));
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
    ? key === 'hole'
      ? 'liší se jen za okrajem střechy, tvar se nezmění'
      : 'míry sedí, liší se připojení nebo vztažná čára'
    : key === 'roof' && aligned && !own.length
      ? 'tvar střechy se nezmění, jen vrstvy pod přesahem skončí u líce stěny'
      : undefined;
  return { part: key, title: partTitle(key), aligned, diffs, ...(note && { note }) };
}

/** Odchylka větší než mez: text, co přesně brání. */
function tooFar(m: Model, o: Option): string | null {
  for (const key of o.changed) {
    const d = farthest(m, o.p, o.x, key);
    if (d && mm(d) > MOST_OFF)
      return (
        `${partTitle(key)}: ${d.name} se liší o ${Math.round(mm(d))} mm, smí nejvýš ${MOST_OFF} mm. ` +
        'Dál už to není tentýž vikýř, uprav díl ručně'
      );
  }
  return null;
}

/** Uložené výšky stěn, které vikýř přepíše, i když stěna jinak sedí (výměry je čtou). */
function withHeights(c: Composed, p: DormerPieces, parts: readonly PartDeviation[]): PartDeviation[] {
  return DORMER_PARTS.flatMap((key) => {
    const own = parts.find((x) => x.part === key);
    const kept = own ? [own] : [];
    if (key === 'roof' || key === 'hole' || c.locked.includes(key)) return kept;
    const now = c.model.elements[p[key].id];
    const diffs = now?.category === 'wall' ? heightDiffs(p[key], now) : [];
    if (!diffs.length) return kept;
    if (!own) return [{ part: key, title: partTitle(key), aligned: true, diffs }];
    const { note: _note, ...rest } = own;
    return [{ ...(own.diffs.length ? own : rest), diffs: [...own.diffs, ...diffs] }];
  });
}

/** Co by složení udělalo; text = nejde to ani s potvrzením a proč. Model se nemění. */
export function planCompose(model: Model, id: Id, newId: IdGenerator): Plan | string {
  const today = composeDormer(model, id, newId);
  const p = dormerPieces(model, id, MOST_OFF);
  if (typeof p === 'string') return p;
  if (typeof today !== 'string' && !today.locked.length)
    return { composed: today, parts: withCeilingPart(today, withHeights(today, p, [])) };
  const t = withType(model, p, newId);
  const base = { id: newId(), typeId: t.typeId, status: p.roof.status, variant: p.roof.variant };
  let problem = '';
  // Co jde složit i bez potvrzení, nesmí potvrzení odmítnout.
  const strict = typeof today === 'string';
  const options = variants(t.model, p).flatMap((v) => {
    const all = measureAll(t.model, v.p, base, changedParts(v.p));
    if (typeof all === 'string') problem = all;
    return typeof all === 'string' ? [] : all.map((x) => option(t.model, v, x, strict, p));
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
  return { composed, parts: withCeilingPart(composed, withHeights(composed, p, parts)) };
}

/** Podhled upravený ručně patří do seznamu také. */
function withCeilingPart(c: Composed, parts: readonly PartDeviation[]): PartDeviation[] {
  const note = 'tvar nebo skladba se liší od rovného podhledu vikýře';
  const own = { part: 'ceiling' as const, title: 'Podhled vikýře', aligned: false, diffs: [], note };
  return c.ceilingLocked ? [...parts, own] : [...parts];
}
