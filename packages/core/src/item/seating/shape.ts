// Tvar kusu osazeného v desce (jediné místo, kde osazení mění model): z těles šablony a osazení typu vyjde otvor
// (`cuts`), výška líce v soustavě kusu a u kusu pod deskou i jiná tělesa šablony. Výchozí osazení, na které je
// šablona nakreslená (dřez s lemem, umyvadlo na desce), vrátí tvar beze změny.
import type { ItemTemplate } from '../templates/spec.ts';
import type { ItemCut, ItemParams, ItemShape, ItemType } from '../types.ts';
import { drawnFace, topOf } from './drawn.ts';
import { solidKernelVersion } from '../../mesh/index.ts';
import { bodyRange } from './layers.ts';
import { recessedCuts, underCuts } from './opening.ts';
import { seatingOf } from './resolve.ts';
import type { ResolvedSeating } from './types.ts';

const EPS = 0.01;
interface Known {
  readonly t: ItemTemplate;
  readonly shape: ItemShape;
}
/** Tvary podle měr kusu (model je neměnný): výpočet otvoru se při kreslení neopakuje. */
const cache = new WeakMap<ItemParams, Map<string, Known>>();

/** Výška líce desky v soustavě kusu (u kusu pod deskou spodního líce). */
export const faceHeight = (s: ItemShape): number => s.seat?.face ?? drawnFace(s);

function withCuts(s: ItemShape, cuts: readonly ItemCut[], seat: ItemShape['seat']): ItemShape {
  const { cuts: _, seat: _s, ...rest } = s;
  return { ...rest, ...(cuts.length && { cuts }), ...(seat && { seat }) };
}

function computed(s: ItemShape, seat: ResolvedSeating, rim: number | undefined, top: boolean): ItemShape {
  const body = bodyRange(s.boxes);
  const edge = rim ?? body.hi;
  if (seat.kind === 'under') return withCuts(s, underCuts(s.boxes, edge), { kind: 'under', face: edge });
  // Šablona nakreslená na desku stojí na svém líci, i když pod ním má díl (sifon, vývod).
  if (seat.kind === 'top' && top) return s;
  const face = seat.kind === 'top' ? body.lo : edge - (seat.above ?? 0);
  if (Math.abs(face - drawnFace(s)) < EPS) return s;
  // Na desku: jen otvory, které šablona dělá pod kusem (odpad); zapuštěné: obrys těla.
  const cuts =
    seat.kind === 'top'
      ? (s.cuts ?? []).filter((c) => topOf(c) <= face + EPS)
      : recessedCuts(s.boxes, s.cuts ?? [], face);
  return withCuts(s, cuts, { kind: seat.kind, face });
}

/** Tvar kusu na ploše hostitele podle osazení typu (jen horní líc; jinak platí tvar šablony). */
export function seatedShape(t: ItemTemplate, type: Pick<ItemType, 'seating'>, p: ItemParams): ItemShape {
  if (!t.seating) return t.build(p);
  // Jádro těles se načítá na pozadí; po něm se tvary s odečtením přepočítají.
  const key = `${solidKernelVersion()}|${t.id}|${type.seating?.kind ?? ''}|${type.seating?.above ?? ''}`;
  const known = cache.get(p) ?? new Map<string, Known>();
  cache.set(p, known);
  const old = known.get(key);
  if (old?.t === t) return old.shape;
  const seat = seatingOf(t, type, p);
  const base = (seat && t.buildSeated?.(p, seat.kind)) ?? t.build(p);
  const shape = seat ? computed(base, seat, t.seating.rim?.(p), t.seating.kinds[0] === 'top') : base;
  known.set(key, { t, shape });
  return shape;
}
