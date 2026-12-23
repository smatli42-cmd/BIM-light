// Je prvek na výkrese řezu a pohledu opravdu vidět a kde? (Revit Tag All: popisují se jen viditelné prvky.) Prvek
// musí v hotové kresbě mít svou čáru (vrstvy, styl, hloubka pohledu) a bližší prvky ho nesmí zakrýt. Čáry samy na
// zakrytí nestačí: okno na odvrácené straně domu má s předním stejný obrys a jeho hrany by se zdály vidět.
import type { Primitive } from '../drawing/primitives.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { ProjItem } from '../section/draw-fills.ts';
import type { FillCutItem } from '../section/fill-cut.ts';
import type { CutItem } from '../section/items.ts';
import { nearestDepths } from '../section/mark-occlusion.ts';
import { depthAt, inside, occluder, type Occluder } from '../section/occlude.ts';
import { coverRings, ringsOf } from '../section/pieces.ts';
import { boxOf, touches, union, type Box } from './box.ts';

/** Čáry, které prvek nekreslí tam, kde je vidět: zakryté hrany, osy, popisky. */
const NOT_SEEN = /^(zakryt|skryt|osa |popis|odkazová|kolečko|text|maska)/;

/** Vidět musí být aspoň tahle část obrysu prvku; proužek za rohem popisku nedostane. */
const ENOUGH = 0.25;
/** Dělení obrysu na políčka, ve kterých se zakrytí zjišťuje. */
const CELLS = 8;
/** O kolik musí být jiný prvek blíž, aby zakrýval (mm): spotřebič v líci skříně její popisku neruší. */
const AHEAD = 100;

export interface SightInput {
  readonly prims: readonly Primitive[];
  readonly proj: readonly ProjItem[];
  readonly cut: readonly CutItem[];
  readonly fills: readonly FillCutItem[];
}

export class Sight {
  /** Prvky, které v kresbě mají čáru. */
  private readonly drawn = new Set<Id>();
  /** Prvky v rovině řezu: před nimi nic nestojí. */
  private readonly inPlane: ReadonlySet<Id>;
  private readonly depth: ReadonlyMap<Id, number>;
  private occluders: readonly Occluder[] | null = null;

  constructor(private readonly input: SightInput) {
    for (const p of input.prims)
      if (p.kind === 'line' && p.source.elementId && !NOT_SEEN.test(p.source.role))
        this.drawn.add(p.source.elementId);
    const cut = input.cut.filter((c) => c.pieces.some((p) => p.shapes.length));
    this.inPlane = new Set([...cut, ...input.fills].map((x) => x.elementId));
    this.depth = nearestDepths(input.proj);
  }

  has = (id: Id): boolean => this.drawn.has(id);

  private all(): readonly Occluder[] {
    const { cut, proj } = this.input;
    this.occluders ??= [
      ...cut.flatMap((c) => c.pieces.map((p) => occluder(c.elementId, -1, ringsOf(p.shapes)))),
      ...proj.map((p) => occluder(p.elementId, p.depth, coverRings(p), p.front, p.at)),
    ].filter((o) => o.rings.length > 0);
    return this.occluders;
  }

  /** Viditelná část prvku s obrysem `outline`; null = zakrytý (nebo z něj kouká jen kousek). */
  part(id: Id, outline: readonly Vec2[]): Box | null {
    if (!this.has(id) || !outline.length) return null;
    const whole = boxOf(outline);
    const own = this.depth.get(id);
    if (own === undefined || this.inPlane.has(id)) return whole;
    const near = this.all().filter(
      (o) =>
        o.elementId !== id &&
        touches(whole, { x0: o.box.min.x, y0: o.box.min.y, x1: o.box.max.x, y1: o.box.max.y }),
    );
    const free = cells(whole).filter(
      ({ mid }) => !near.some((o) => depthAt(o, mid) < own - AHEAD && inside(o, mid)),
    );
    if (free.length < ENOUGH * CELLS * CELLS) return null;
    return free.map((c) => c.box).reduce(union);
  }
}

function cells(b: Box): { mid: Vec2; box: Box }[] {
  const [w, h] = [(b.x1 - b.x0) / CELLS, (b.y1 - b.y0) / CELLS];
  return Array.from({ length: CELLS * CELLS }, (_, i) => {
    const [x, y] = [b.x0 + (i % CELLS) * w, b.y0 + Math.floor(i / CELLS) * h];
    return { mid: { x: x + w / 2, y: y + h / 2 }, box: { x0: x, y0: y, x1: x + w, y1: y + h } };
  });
}
