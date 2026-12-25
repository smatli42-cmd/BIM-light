// Výšky a popisky v půdorysu základů (návrh 3.9, 3.10; maketa N5 a V1): rámeček se základovou spárou u každého úseku
// pasu s odskoky a u pasů, které se stýkají v různých výškách, a popisek prostupu na odkazové čáře. Místo si najdou
// samy vedle pasu tak, aby neležely v jiném pasu ani přes sebe; ručně posunuté (noteOffset) drží posun od tohoto místa.
import { insidePolygons } from '../covering/clip-line.ts';
import { intersectPolys, polygonsArea, rect, type PlanePolygon } from '../covering/polygon.ts';
import { textWidth } from '../drawing/text-width.ts';
import { endPoint, pathLength, type PathEnd, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { elevationText } from '../level-dim/value.ts';
import { stationAt } from '../opening/along.ts';
import type { FootingSolved } from './foundation.ts';
import type { SolvedOpening } from './openings.ts';
import { stripEdges } from './plan-steps.ts';

export interface PlanNote {
  readonly kind: 'level' | 'opening';
  readonly footingId: Id;
  /** Prostup, nebo odskok, za kterým výška platí; ani jedno = první úsek pasu. */
  readonly openingId?: Id;
  readonly stepId?: Id;
  /** Řádky textu a jejich středy (rámeček jeden, popisek prostupu dva nad a pod poličkou). */
  readonly texts: readonly { readonly at: Vec2; readonly text: string }[];
  /** Rámeček (uzavřený), nebo polička s odkazovou čarou. */
  readonly line: readonly Vec2[];
  readonly closed: boolean;
  /** Odkazová čára posunutého rámečku k jeho místu na pasu. */
  readonly leader?: readonly Vec2[];
  /** Střed poznámky a místo, které si našla sama (od něj se měří posun). */
  readonly at: Vec2;
  readonly home: Vec2;
  /** Plocha poznámky (výběr, místo pro další popisky). */
  readonly box: readonly Vec2[];
}

const feet = (s: FootingSolved): PlanePolygon[] => s.segments.flatMap((x) => [...x.foot]);

/** Pasy, které se napojují na pas v jiné výšce (roh, T), oba. */
function unlevel(list: readonly FootingSolved[]): Set<Id> {
  const out = new Set<Id>();
  for (const s of list)
    for (const [end, own] of [
      ['start', s.segments[0]],
      ['end', s.segments[s.segments.length - 1]],
    ] as [PathEnd, FootingSolved['segments'][number]][]) {
      if (s.pad || s.ends[end] !== 'joined') continue;
      const p = endPoint(s.axis, end);
      for (const o of list) {
        const at = o === s || o.pad ? undefined : o.segments.find((x) => insidePolygons(p, x.foot));
        if (at && Math.abs(at.bottom - own.bottom) > 0.5) [s, o].forEach((x) => out.add(x.footing.id));
      }
    }
  return out;
}

export interface Size {
  readonly w: number;
  readonly h: number;
}

export interface Spot {
  readonly at: Vec2;
  readonly from: Vec2;
}

/** Místa vedle pasu kolem vzdálenosti `s` na čáře středu, nejdřív na vnitřní straně. */
function spots(f: FootingSolved, stations: readonly number[], size: Size, gaps: readonly number[]): Spot[] {
  const [lo, hi] = stripEdges(f);
  const sides = f.outward > 0 ? [lo, hi] : [hi, lo];
  return sides.flatMap((edge) =>
    gaps.flatMap((gap) =>
      stations.map((s) => {
        const { point, normal } = stationAt(f.base, s);
        const dir = edge === hi ? 1 : -1;
        const reach = Math.abs(normal.x) * size.w + Math.abs(normal.y) * size.h;
        const off = (o: number) => ({ x: point.x + normal.x * o, y: point.y + normal.y * o });
        return { at: off(edge + dir * (gap + reach)), from: off(edge) };
      }),
    ),
  );
}

export const boxAt = (p: Vec2, s: Size): Vec2[] => rect(p.x - s.w, p.y - s.h, p.x + s.w, p.y + s.h);

const shifted = (p: Vec2, d: Vec2 | undefined): Vec2 => (d ? { x: p.x + d.x, y: p.y + d.y } : p);

/** Čára od okraje rámečku k místu na pasu, když je rámeček odtažený. */
function noteLeader(at: Vec2, size: Size, to: Vec2): Vec2[] | undefined {
  const [dx, dy] = [to.x - at.x, to.y - at.y];
  const t = Math.min(size.w / (Math.abs(dx) || 1e-9), size.h / (Math.abs(dy) || 1e-9));
  return t < 1 ? [{ x: at.x + dx * t, y: at.y + dy * t }, to] : undefined;
}

/** Rozmístění bez překryvu: obsazené plochy = pasy a dřívější rámečky. */
export class Layout {
  constructor(private readonly taken: PlanePolygon[]) {}

  place<T extends Spot>(options: readonly T[], size: Size): T | undefined {
    const box = ({ at }: Spot) => [{ outer: boxAt(at, size), holes: [] }];
    const spot = options.find((x) => polygonsArea(intersectPolys(box(x), this.taken)) < 1) ?? options[0];
    if (spot) this.taken.push(...box(spot));
    return spot;
  }
}

function levelNotes(s: FootingSolved, th: number, layout: Layout): PlanNote[] {
  const start = s.extent?.start ?? 0;
  const whole = s.segments.length < 2;
  return s.segments.flatMap((x, i): PlanNote[] => {
    const step = i ? s.footing.steps?.find((q) => Math.abs(q.at - x.from) < 0.5) : undefined;
    const offset = i ? step?.noteOffset : s.footing.noteOffset;
    const text = elevationText(x.bottom);
    const size = { w: textWidth(text, th) / 2 + th * 0.4, h: th * 0.9 };
    const [a, b] = whole ? spanOf(s) : [start + x.from, start + x.to];
    const stations = [0.5, 0.35, 0.65, 0.2, 0.8].map((t) => a + (b - a) * t);
    const spot = layout.place(spots(s, stations, size, [th * 0.7]), size);
    if (!spot) return [];
    const at = shifted(spot.at, offset);
    const leader = offset && noteLeader(at, size, spot.from);
    return [
      {
        kind: 'level',
        footingId: s.footing.id,
        ...(step && { stepId: step.id }),
        ...{ at, home: spot.at },
        ...(leader && { leader }),
        texts: [{ at, text }],
        box: boxAt(at, size),
        line: boxAt(at, size),
        closed: true,
      },
    ];
  });
}

/** Rozsah pasu bez odskoků na čáře středu. */
function spanOf(s: FootingSolved): [number, number] {
  const { point, tangent } = stationAt(s.base, 0);
  const along = (p: Vec2) => (p.x - point.x) * tangent.x + (p.y - point.y) * tangent.y;
  return s.base.kind === 'line' ? [along(s.axis.start), along(s.axis.end)] : [0, pathLength(s.base)];
}

/** Dva řádky popisku prostupu: označení s tím, co jím vede, rozměr a dno. */
export function openingTexts({ opening: o, z0 }: Pick<SolvedOpening, 'opening' | 'z0'>): [string, string] {
  const size =
    o.shape === 'circle' ? `⌀ ${Math.round(o.width)}` : `${Math.round(o.width)} × ${Math.round(o.height)}`;
  return [[o.mark, o.name].filter(Boolean).join(' '), `${size}, dno ${elevationText(z0)}`];
}

function openingNotes(s: FootingSolved, th: number, layout: Layout): PlanNote[] {
  return s.openings.flatMap((o): PlanNote[] => {
    const texts = openingTexts(o);
    const w = Math.max(...texts.map((t) => textWidth(t, th))) / 2;
    const size = { w: w + th * 0.3, h: th * 1.7 };
    const stations = [0, 1, -1, 2, -2].map((k) => o.station + k * (w + th * 2));
    const free = spots(s, stations, size, [th * 5, th * 9, th * 14]);
    const found = layout.place(free, size);
    if (!found) return [];
    const spot = { at: shifted(found.at, o.opening.noteOffset) };
    const [lo, hi] = o.across;
    const { point, normal } = stationAt(o.path, o.station);
    const edge = Math.sign((spot.at.x - point.x) * normal.x + (spot.at.y - point.y) * normal.y) > 0 ? hi : lo;
    const tip = { x: point.x + normal.x * edge, y: point.y + normal.y * edge };
    const [left, right] = [
      { x: spot.at.x - w, y: spot.at.y },
      { x: spot.at.x + w, y: spot.at.y },
    ];
    const near = Math.abs(tip.x - left.x) <= Math.abs(tip.x - right.x);
    const at = (dy: number) => ({ x: spot.at.x, y: spot.at.y + dy * th });
    return [
      {
        kind: 'opening',
        footingId: s.footing.id,
        openingId: o.opening.id,
        ...{ at: spot.at, home: found.at, box: boxAt(spot.at, size) },
        texts: [
          { at: at(0.8), text: texts[0] },
          { at: at(-0.8), text: texts[1] },
        ],
        line: near ? [tip, left, right] : [tip, right, left],
        closed: false,
      },
    ];
  });
}

/** Výšky a popisky prostupů základů `list` (jedno podlaží); `th` = výška písma v mm modelu. */
export function footingNotes(list: readonly FootingSolved[], th: number): PlanNote[] {
  const strips = list.filter((s) => !s.pad);
  const marked = unlevel(list);
  const layout = new Layout(list.flatMap(feet));
  return [
    ...strips
      .filter((s) => s.segments.length > 1 || marked.has(s.footing.id))
      .flatMap((s) => levelNotes(s, th, layout)),
    ...strips.flatMap((s) => openingNotes(s, th, layout)),
  ];
}
