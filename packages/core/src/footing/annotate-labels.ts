// Kam Popsat základy položí popisy (návrh 3.10, maketa V1): každá skupina stejných základů jeden popis, výšky
// v dvojitém rámečku, jeden popis zemnicího pásku. Co už popsané je, se vynechá; místo si popiska najde vedle základu
// tak, aby neležela v pasu ani přes jinou.
import type { LabelLink } from '../drafting/types.ts';
import { add, dist, mul, pointAt, sub, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { FootingSpot } from '../label/types.ts';
import type { Model } from '../model/types.ts';
import { foldedDrawings } from './folded.ts';
import { foundation, type FootingSolved } from './foundation.ts';
import { footingGroups, isInnerStrip } from './groups.ts';
import { footingLabelSize, footingTip, footingLabelsOn } from './label-place.ts';
import { padExtent } from './pads.ts';
import { Layout, type PlanNote, type Size, type Spot } from './plan-notes.ts';

export interface NewFootingLabel {
  readonly link: LabelLink;
  readonly tip: Vec2;
  readonly at: Vec2;
  /** Rámeček vedle patky odkazovou čáru nemá. */
  readonly leader?: false;
}

/** Základy, které půdorys základů podlaží kreslí. */
export const plannedFootings = (m: Model, storeyId: Id): FootingSolved[] =>
  foundation(m).filter(
    (s) => s.footing.storeyId === storeyId && s.footing.variant.kind === 'main' && s.bodies.length > 0,
  );

const length = (s: FootingSolved) => dist(s.axis.start, s.axis.end);
const midOf = (s: FootingSolved): Vec2 => s.pad?.at ?? pointAt(s.axis, 0.5);

/** Místa popisky u pasu: díly délky zleva (zdola) a odstupy od osy v mm na papíře, v pořadí, jak se zkouší. */
interface Choice {
  readonly places: readonly number[];
  readonly gaps: readonly number[];
  /** Vnitřní pas má popisky pod sebou, zemnicí pásek nad sebou. */
  readonly above?: boolean;
}

type AlongSpot = Spot & { readonly along: number };

/** Možná místa u pasu; obvodový má popisky uvnitř domu, ostatní pod sebou. */
function stripSpots(
  m: Model,
  s: FootingSolved,
  spot: FootingSpot,
  c: Choice,
  size: Size,
  k: number,
): AlongSpot[] {
  const d = mul(sub(s.axis.end, s.axis.start), 1 / (length(s) || 1));
  const flat = Math.abs(d.x) >= Math.abs(d.y);
  const forward = flat ? d.x > 0 : d.y > 0;
  const left = { x: -d.y, y: d.x };
  const down = left.y > 1e-6 || (Math.abs(left.y) <= 1e-6 && left.x > 0) ? mul(left, -1) : left;
  const outer = s.wall && !isInnerStrip(m, s);
  const first = outer ? mul(left, -s.outward) : mul(down, c.above ? -1 : 1);
  const beside = spot !== 'footing.level';
  return c.places.flatMap((place) =>
    [first, mul(first, -1)].flatMap((n) =>
      c.gaps.map((gap) => {
        const along = forward ? place : 1 - place;
        const from = footingTip(s, { spot, along });
        const off = flat
          ? { x: beside ? size.w + 8 * k : 0, y: 0 }
          : { x: Math.sign(n.x) * size.w, y: beside ? 6 * k : 0 };
        return { along, from, at: add(add(from, mul(n, gap * k)), off) };
      }),
    ),
  );
}

/** Možná místa u patky: rámeček výšek vedle ní, popis šikmo nad ní. */
function padSpots(s: FootingSolved, spot: FootingSpot, { w, h }: Size, k: number): Spot[] {
  const at = midOf(s);
  const { width, length: depth } = s.pad ? padExtent(s.pad) : { width: 0, length: 0 };
  const out = Math.max(width, depth) / 2 + 13 * k;
  const moves =
    spot === 'footing.level'
      ? [vec(out + w, 0), vec(-out - w, 0), vec(0, -out - h), vec(0, out + h)]
      : [17, -17, 26, -26].flatMap((y) => [1, -1].map((side) => vec(side * (16 * k + w), y * k)));
  return moves.map((d) => ({ from: at, at: add(at, d) }));
}
const vec = (x: number, y: number): Vec2 => ({ x, y });

class Planner {
  readonly made: NewFootingLabel[] = [];

  constructor(
    private readonly m: Model,
    private readonly scale: number,
    private readonly layout: Layout,
  ) {}

  strip(s: FootingSolved, spot: FootingSpot, choice: Choice) {
    const elementId = s.footing.id;
    const size = footingLabelSize(this.m, { elementId, spot }, this.scale);
    const found = this.layout.place(stripSpots(this.m, s, spot, choice, size, this.scale), size);
    if (!found) return;
    this.made.push({ link: { elementId, spot, along: found.along }, tip: found.from, at: found.at });
  }

  pad(s: FootingSolved, spot: FootingSpot) {
    const link = { elementId: s.footing.id, spot };
    const size = footingLabelSize(this.m, link, this.scale);
    const found = this.layout.place(padSpots(s, spot, size, this.scale), size);
    if (!found) return;
    this.made.push({
      link,
      tip: found.from,
      at: found.at,
      ...(spot === 'footing.level' && { leader: false }),
    });
  }
}

/** Vzdálenost bodu od osy pasu (mm). */
function offAxis(s: FootingSolved, p: Vec2): number {
  const { start: a, end: b } = s.axis;
  const d = sub(b, a);
  const t = ((p.x - a.x) * d.x + (p.y - a.y) * d.y) / (d.x * d.x + d.y * d.y || 1);
  return dist(p, add(a, mul(d, Math.min(1, Math.max(0, t)))));
}

/** Pasy, které potřebují rámeček výšek: pas mezi dvěma stejně vysokými už popsanými ho nemá (maketa V1). */
function levelStrips(strips: readonly FootingSolved[], done: ReadonlySet<Id>): FootingSolved[] {
  const key = (s: FootingSolved) => `${Math.round(s.range.top)}|${Math.round(s.range.bottom)}`;
  const known = strips.filter((s) => done.has(s.footing.id));
  const out: FootingSolved[] = [];
  for (const s of [...strips].sort((x, y) => length(y) - length(x))) {
    if (done.has(s.footing.id)) continue;
    const same = known.filter((x) => key(x) === key(s));
    const meets = (p: Vec2) => same.some((x) => offAxis(x, p) < x.hostWidth + 500);
    if (meets(s.axis.start) && meets(s.axis.end)) continue;
    known.push(s);
    out.push(s);
  }
  return out;
}

/** Nejdelší pas skupiny, ze stejně dlouhých spodní. */
const longest = (group: readonly FootingSolved[]): FootingSolved | undefined =>
  [...group].sort((a, b) => Math.round(length(b) - length(a)) || midOf(a).y - midOf(b).y)[0];

const byX = (group: readonly FootingSolved[]) => [...group].sort((a, b) => midOf(a).x - midOf(b).x);

const TEXT: Choice = { places: [0.27, 0.45, 0.6, 0.12], gaps: [38, 23, 30, 17] };
const TEXT_INNER: Choice = { ...TEXT, gaps: [23, 17, 30, 38] };
const LEVEL: Choice = { places: [0.2, 0.8, 0.35, 0.65], gaps: [23, 17, 30, 38] };
const LEVEL_INNER: Choice = { ...LEVEL, places: [0.8, 0.2, 0.65, 0.35] };
const EARTH: Choice = { places: [0.42, 0.6, 0.3], gaps: [23, 17, 30, 38], above: true };

/** Popisky, které půdorysu základů podlaží chybí; `notes` = poznámky, které kreslí sám. */
export function planFootingLabels(
  m: Model,
  storeyId: Id,
  scale: number,
  notes: readonly PlanNote[],
): NewFootingLabel[] {
  const list = plannedFootings(m, storeyId);
  const strips = list.filter((s) => !s.pad);
  const old = footingLabelsOn(m, storeyId, scale);
  const has = (group: readonly FootingSolved[], spot: FootingSpot) =>
    group.some((s) => old.some((x) => x.link.elementId === s.footing.id && x.link.spot === spot));
  const plain = (outer: readonly Vec2[]) => ({ outer, holes: [] });
  const layout = new Layout([
    ...list.flatMap((s) => s.segments.flatMap((x) => [...x.foot])),
    ...[...notes, ...old].map((x) => plain(x.box)),
    ...list.flatMap((s) => foldedDrawings(m, s).map((d) => plain(d.box))),
  ]);
  const plan = new Planner(m, scale, layout);
  const groups = footingGroups(m, list);

  const auto = notes.filter((n) => n.kind === 'level').map((n) => n.footingId);
  const own = strips.filter((s) => has([s], 'footing.level')).map((s) => s.footing.id);
  for (const s of levelStrips(strips, new Set([...auto, ...own])))
    plan.strip(s, 'footing.level', isInnerStrip(m, s) ? LEVEL_INNER : LEVEL);
  for (const g of groups) {
    const pads = byX(g.filter((s) => s.pad));
    const [first, last, strip] = [pads[0], pads[pads.length - 1], longest(g.filter((s) => !s.pad))];
    if (last && !has(g, 'footing.level')) plan.pad(last, 'footing.level');
    if (has(g, 'footing')) continue;
    if (first) plan.pad(first, 'footing');
    if (strip) plan.strip(strip, 'footing', isInnerStrip(m, strip) ? TEXT_INNER : TEXT);
  }
  for (const type of new Set(strips.filter((s) => s.type.earthStrip).map((s) => s.type))) {
    const all = strips.filter((s) => s.type === type);
    const s = longest(all.filter((x) => isInnerStrip(m, x))) ?? longest(all);
    if (s && !has(all, 'footing.earth')) plan.strip(s, 'footing.earth', EARTH);
  }
  return plan.made;
}
