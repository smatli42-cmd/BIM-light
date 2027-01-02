// Složit zpět na vikýř s odchylkami: který jiný díl smí vikýř srovnat podle sebe a co už je moc daleko (docs/STAV-vikyr.md,
// Rozhodl Code 37). Srovnání nesmí změnit viditelný tvar ani nechat díru, která předtím nebyla.
import { sameData } from '../model/same.ts';
import type { Model } from '../model/types.ts';
import { dist, type Vec2 } from '../geometry/index.ts';
import type { Wall } from '../wall/types.ts';
import { FLAT_TOP } from '../wall-height/top-profile.ts';
import { extent, LENGTH, measure, partDiffs, type Diff } from './compare.ts';
import { nearly } from './compose.ts';
import type { Measured } from './measure.ts';
import { along, inward, type DormerPieces } from './recognize.ts';
import type { DormerPart } from './types.ts';

/**
 * Největší odchylka, se kterou jsou díly ještě týž vikýř (mm): obvyklý přesah střechy vikýře. Kdo obkreslí střechu až po
 * okap, má stěny právě o přesah od jejího kraje. Dál už stojí jiná stěna.
 */
export const MOST_OFF = 600;
/** Nepřesnost kreslení, kterou vikýř srovná (mm). Větší posun je záměr a díl zůstane ruční. */
export const SLIP = 10;
/** Konec bočnice je schovaný ve skladbě hlavní střechy, srovná se i větší rozdíl (mm). */
export const HIDDEN_END = 300;

/** Kam až do střechy stěna sahá (od okapu). */
const backOf = (p: DormerPieces, w: Wall) =>
  Math.max(inward(p.edge, w.path.start), inward(p.edge, w.path.end));

/** Kde spodní líc střechy vikýře, která zůstane ruční, dosedne na hlavní střechu: dřív bočnice končit nesmí. */
function roofMeets(p: DormerPieces, x: Measured): number {
  const g = x.geometry;
  const own = Math.tan(((p.roof.edges[p.eave]?.slope ?? 0) * Math.PI) / 180);
  const top = g.dormerUnder + g.vCheek * (g.tanDormer - g.tanMain);
  const below = g.dormerUnder - (g.refZ - g.tanDormer * g.vf);
  const under = p.roof.refOffset + g.elevation - own * extent(p, p.roof.outline).v0 + below;
  return own < g.tanMain ? (top - under) / (own - g.tanMain) : Infinity;
}

const near = (a: readonly Vec2[], b: readonly Vec2[], tol: number) =>
  a.length === b.length && a.every((q) => b.some((r) => dist(q, r) <= tol));

/** Liší se stěna jen polohou, kterou smí vikýř srovnat? Otvor u zkráceného konce by se nemusel vejít, pak ne. */
function wallFits(m: Model, p: DormerPieces, has: Wall, due: Wall, reach: number): boolean {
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
  const back = (w: Wall) => backOf(p, w);
  const front = due.generator?.key === 'front';
  const shorter = back(has) - back(due) > SLIP && Object.values(m.openings).some((o) => o.hostId === has.id);
  // Kratší než dnes smí být, jen když pořád dosáhne ke střeše, která nad ní zůstane.
  const gap = !front && back(due) < Math.min(back(has), reach) - 1;
  const end = (a: Vec2, b: Vec2) => {
    const hidden = !front && nearly(inward(p.edge, b), back(due));
    const [ds, dv] = [along(p.edge, a) - along(p.edge, b), inward(p.edge, a) - inward(p.edge, b)];
    return Math.abs(ds) <= SLIP && Math.abs(dv) <= (hidden ? HIDDEN_END : SLIP);
  };
  return !shorter && !gap && end(has.path.start, due.path.start) && end(has.path.end, due.path.end);
}

/**
 * Smí vikýř jiný díl srovnat podle sebe? `p.roof` je střecha zapsaná od líců stěn, `stays` díly z modelu, když střecha
 * zůstane ruční.
 */
export function aligns(
  m: Model,
  p: DormerPieces,
  x: Measured,
  key: DormerPart,
  stays: DormerPieces | null,
): boolean {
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
    // Stěny zapuštěné do skladby střechy: s obrysem v líci stěn by se spoj kreslil jinak, střecha zůstane, jak je.
    const deep = [p.front, p.cheekA, p.cheekB].some((w) => w.roofAttach?.offset);
    if (deep && m.elements[a.id] !== a) return false;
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
  return !!due && wallFits(m, p, p[key], due, stays ? roofMeets(stays, x) : -Infinity);
}

/**
 * Největší rozdíl dílu v mm. Bočnice, která jde vrškem do skladby střechy vikýře (odsazení vazby), dosedne na hlavní
 * střechu o to dál; její konec se porovná s tímhle místem, ne s délkou bočnice bez odsazení.
 */
export function farthest(m: Model, p: DormerPieces, x: Measured, key: DormerPart): Diff | undefined {
  const all = partDiffs(m, p, x, key);
  const lift = key === 'cheekA' || key === 'cheekB' ? (p[key].roofAttach?.offset ?? 0) : 0;
  const due = x.parts.walls.find((w) => w.generator?.key === key);
  const { tanMain, tanDormer } = x.geometry;
  const own =
    lift && due && (key === 'cheekA' || key === 'cheekB')
      ? [
          ...all.filter((d) => d.name !== LENGTH),
          ...measure(
            'zadní konec od okapu',
            backOf(p, p[key]),
            backOf(p, due) + lift / (tanMain - tanDormer),
          ),
        ]
      : all;
  return own.filter((d) => d.unit === 'mm').sort((a, b) => (b.diff ?? 0) - (a.diff ?? 0))[0];
}
