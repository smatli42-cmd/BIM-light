// Kontrola čalouněných panelů (STAV-nabytek-atyp / panel 3): panel smí svůj dílec přesahovat, hlásí se jen skutečný
// problém – náraz do jiného dílce, úchytky, stěny nebo panelu, dvířka a zásuvky, které kvůli panelu nejdou otevřít,
// panel přes otvor ve stěně a panel mezi skříněmi, který už nesedí. Jen čte model a upozorňuje, nikdy nebrání.
import { openMoves, movedSolid, type Move } from '../cabinet/open.ts';
import { cabinetSolidPlans, joined, overlap, type Overlap } from '../cabinet/part-clash.ts';
import { partPickId, pickedProfilePart } from '../cabinet/part-pick.ts';
import { isFront } from '../cabinet/roles.ts';
import { cabinetSolids, type CabinetSolid } from '../cabinet/solids.ts';
import type { Cabinet } from '../cabinet/types.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { boxesMeet, wallPlan, openingZone, type Box2, type SolidPlan } from '../stair/clash-geom.ts';
import { allWalls } from '../wall/queries.ts';
import { itemLabel } from './between-follow.ts';
import { betweenState } from './between.ts';
import { itemFrame, itemShape, itemTemplateOf } from './frame.ts';
import { betweenOf, faceOf } from './mount-types.ts';
import { itemSolids } from './solids.ts';
import type { Item } from './types.ts';

export interface PanelClash {
  readonly kind: 'panelClash';
  readonly itemId: Id;
  /** Skříň, stěna nebo druhý panel, kterého se nález týká. */
  readonly otherId: Id;
  /** Hloubka nárazu (mm); 0 = jiný problém než náraz. */
  readonly depth: number;
  readonly at: Vec2;
  readonly message: string;
}

/** Jak moc otevřené čelo se zkouší: na začátku, v půlce a celé. */
const OPEN_STEPS = [0.06, 0.5, 1] as const;
/** Skříň hned vedle: otevřený panel u závěsu se do ní může opřít (mm). */
const NEAR = 30;
/** O kolik smí panel přesahovat přes otvor ve stěně (mm). */
const TOL = 2;

/** Panel a jeho tělesa ve vrstvách. */
interface Piece {
  readonly it: Item;
  readonly name: string;
  readonly axes: { readonly ex: Vec2; readonly ey: Vec2 };
  readonly solids: readonly CabinetSolid[];
  readonly plans: readonly SolidPlan[];
  readonly box: Box2;
  /** Skříň a dílec, na kterém panel leží. */
  readonly host: readonly [Id, string] | null;
}

/** Skříň s tělesy ve vrstvách. */
interface Body {
  readonly c: Cabinet;
  readonly plans: readonly SolidPlan[];
  readonly box: Box2;
}

const wide = (plans: readonly SolidPlan[]): Box2 => ({
  min: { x: Math.min(...plans.map((p) => p.box.min.x)), y: Math.min(...plans.map((p) => p.box.min.y)) },
  max: { x: Math.max(...plans.map((p) => p.box.max.x)), y: Math.max(...plans.map((p) => p.box.max.y)) },
});
const layers = (s: readonly CabinetSolid[]) =>
  s.flatMap((x) => cabinetSolidPlans({ ...asPart(x) }).filter((p) => p.hull.length >= 3));
/** Oblý nebo šikmý kus se porovnává po vrstvách, ne jednou obálkou. */
const asPart = (s: CabinetSolid): CabinetSolid =>
  Object.defineProperties(
    {},
    { ...Object.getOwnPropertyDescriptors(s), part: { value: true, enumerable: true } },
  ) as CabinetSolid;
const idOf = (p: SolidPlan) => (p.solid as CabinetSolid).boardId;

function pieceOf(m: Model, it: Item): Piece | null {
  const s = itemShape(m, it);
  const solids = itemSolids(m, it).filter((x) => !x.inside);
  const plans = layers(solids);
  if (!s || !plans.length) return null;
  const { ex, ey } = itemFrame(m, it, s.width);
  const host = faceOf(it)?.host;
  return {
    ...{ it, name: itemLabel(m, it), axes: { ex, ey }, solids, plans, box: wide(plans) },
    host: host && 'board' in host ? host.board : null,
  };
}

/** Největší průnik dvou sad těles; `skip` = těleso, na kterém panel leží. */
function hitOf(axes: Piece['axes'], a: readonly SolidPlan[], b: readonly SolidPlan[]): Overlap | undefined {
  let best: Overlap | undefined;
  for (const p of a)
    for (const q of b) {
      const x = overlap(axes, p, q);
      if (x) best = joined(best, x);
    }
  return best;
}

const depthOf = (x: Overlap) => Math.round(Math.min(x.z1 - x.z0, x.wide));

function boardName(c: Cabinet, id: string): string {
  if (id.startsWith('handle:')) {
    const front = c.boards.find((b) => b.id === id.slice('handle:'.length));
    return `úchytky na dílci ${front?.name ?? ''}`;
  }
  const part = pickedProfilePart(c, partPickId(id) ?? '');
  if (part) return `dílu ${part.name} kusu ${c.mark || c.name}`;
  const b = c.boards.find((x) => x.id === id);
  return `${b ? `dílce ${b.name}` : 'kování nebo doplňku'} skříně ${c.mark || c.name}`;
}

/** Panel leží na dílci `boardId` skříně `c` (čísla dílců se v každé skříni opakují). */
const liesOn = (p: Piece, c: Cabinet, boardId: string) => p.host?.[0] === c.id && p.host[1] === boardId;

/** Nárazy panelu do dílců, úchytek a kování skříně, jedna hláška na dílec. */
function bodyClashes(p: Piece, b: Body): PanelClash[] {
  const by = new Map<string, SolidPlan[]>();
  for (const q of b.plans)
    if (!liesOn(p, b.c, idOf(q)) && boxesMeet(q.box, p.box)) by.set(idOf(q), [...(by.get(idOf(q)) ?? []), q]);
  return [...by].flatMap(([id, plans]) => {
    const x = hitOf(p.axes, p.plans, plans);
    return x
      ? [
          {
            ...{ kind: 'panelClash' as const, itemId: p.it.id, otherId: b.c.id, depth: depthOf(x), at: x.at },
            message: `${p.name} naráží do ${boardName(b.c, id)} o ${depthOf(x)} mm`,
          },
        ]
      : [];
  });
}

const moveAll = (s: readonly CabinetSolid[], mv: Move) => layers(s.map((x) => movedSolid(x, mv)));

/** Dvířka a zásuvky, které panel nenechá otevřít: panel leží před nimi, nebo na nich a otevřený do něčeho narazí. */
function openClashes(m: Model, p: Piece, b: Body, others: readonly Body[]): PanelClash[] {
  const solids = cabinetSolids(m, b.c).filter((s) => !s.inside);
  const steps = OPEN_STEPS.map((k) => openMoves(m, b.c, k));
  return b.c.boards.filter(isFront).flatMap((front): PanelClash[] => {
    const own = solids.filter((s) => s.boardId === front.id);
    for (const mv of steps) {
      const way = mv.get(front.id);
      if (!way) return [];
      // Čelo, jeho úchytka a korpus zásuvky mají společný pohyb; panel na jiném čele stojí – otevírá se jen jedno.
      const still = (o: Body) => (q: SolidPlan) => o.c.id !== b.c.id || mv.get(idOf(q)) !== way;
      const rides = p.host?.[0] === b.c.id && mv.get(p.host[1]) === way;
      const [body, against] = rides
        ? [moveAll(p.solids, way), others.flatMap((o) => o.plans.filter(still(o)))]
        : [moveAll(own, way), p.plans];
      const x = hitOf(p.axes, body, against);
      if (x)
        return [
          {
            ...{ kind: 'panelClash' as const, itemId: p.it.id, otherId: b.c.id, depth: depthOf(x), at: x.at },
            message: `${p.name} brání otevření dílce ${front.name} skříně ${b.c.mark || b.c.name} – posuň ho nebo zmenši, ať nepřesahuje přes spáru`,
          },
        ];
    }
    return [];
  });
}

/** Náraz do stěny a panel přes okno nebo dveře. */
function wallClashes(m: Model, p: Piece): PanelClash[] {
  const base = { kind: 'panelClash' as const, itemId: p.it.id };
  return allWalls(m).flatMap((w): PanelClash[] => {
    if (w.storeyId !== p.it.storeyId || w.outline) return [];
    const g = wallPlan(m, w);
    if (!boxesMeet(g.box, p.box, 1)) return [];
    const solid = p.plans[0]?.solid as CabinetSolid;
    const zone = (ring: Vec2[], z0: number, z1: number): SolidPlan => ({
      ...{ solid, hull: ring, box: g.box, z0, z1 },
    });
    for (const o of Object.values(m.openings).filter((x) => x.hostId === w.id)) {
      const k = openingZone(m, o, w, 100);
      const hit = k && faceOf(p.it)?.host && hitOf(p.axes, p.plans, [zone(k.rect, k.bottom, k.top)]);
      if (hit && Math.min(hit.wide, hit.z1 - hit.z0) > TOL)
        return [
          { ...base, otherId: o.id, depth: 0, at: hit.at, message: `${p.name} zakrývá otvor ve stěně` },
        ];
    }
    const x = hitOf(
      p.axes,
      p.plans,
      g.pieces.map((r) => zone(ccw(r), g.bottom, g.top)),
    );
    return x
      ? [
          {
            ...base,
            ...{ otherId: w.id, depth: depthOf(x), at: x.at },
            message: `${p.name} zasahuje do stěny o ${depthOf(x)} mm`,
          },
        ]
      : [];
  });
}

const ccw = (r: readonly Vec2[]): Vec2[] => {
  const s = r.reduce((n, a, i) => {
    const b = r[(i + 1) % r.length] as Vec2;
    return n + a.x * b.y - b.x * a.y;
  }, 0);
  return s < 0 ? [...r].reverse() : [...r];
};

/** Panel mezi skříněmi, který do dnešní mezery nesedí. */
function betweenClash(m: Model, p: Piece): PanelClash[] {
  const mount = betweenOf(p.it);
  const why = mount && betweenState(m, p.it, mount).problem;
  if (!mount || !why) return [];
  return [
    {
      ...{
        kind: 'panelClash',
        itemId: p.it.id,
        otherId: mount.cabinets.find((id) => !!id) ?? p.it.id,
        depth: 0,
        at: p.it.point,
      },
      message: `${p.name}: ${why}`,
    },
  ];
}

const sameVariant = (a: Item | Cabinet, b: Item | Cabinet) =>
  a.storeyId === b.storeyId && JSON.stringify(a.variant) === JSON.stringify(b.variant);

const ONE = new WeakMap<Model, Map<Id, PanelClash[]>>();

/** Nálezy jednoho panelu; info box se ptá při každém překreslení, stejný model se proto počítá jednou. */
export function clashesOfPanel(m: Model, itemId: Id): PanelClash[] {
  const it = m.items?.[itemId];
  if (!it?.mount || !itemTemplateOf(m, it)?.panel) return [];
  const known = ONE.get(m) ?? new Map<Id, PanelClash[]>();
  ONE.set(m, known);
  const out = known.get(itemId) ?? panelClashes(m, { itemId, storeyId: it.storeyId });
  known.set(itemId, out);
  return out;
}

/** Nálezy všech panelů (volitelně podlaží, jeden panel, nebo skříň, které se nález týká). */
export function panelClashes(
  m: Model,
  opts: { storeyId?: Id | undefined; cabinetId?: Id | undefined; itemId?: Id | undefined } = {},
): PanelClash[] {
  const pieces = Object.values(m.items ?? {})
    .filter((it) => (!opts.storeyId || it.storeyId === opts.storeyId) && it.status !== 'demolished')
    .filter((it) => it.mount && itemTemplateOf(m, it)?.panel)
    .flatMap((it) => pieceOf(m, it) ?? []);
  if (!pieces.length) return [];
  const bodies = Object.values(m.cabinets ?? {})
    .filter((c) => c.boards.length && c.status !== 'demolished')
    .flatMap((c): Body[] => {
      const plans = cabinetSolids(m, c)
        .filter((s) => !s.inside)
        .flatMap(cabinetSolidPlans)
        .filter((p) => p.hull.length >= 3);
      return plans.length ? [{ c, plans, box: wide(plans) }] : [];
    });
  const out = pieces.flatMap((p, i) => {
    // Dvojice panelů se hlásí jednou; u jednoho panelu proti všem ostatním.
    if (opts.itemId && p.it.id !== opts.itemId) return [];
    const against = opts.itemId ? pieces.filter((q) => q !== p) : pieces.slice(0, i);
    const near = bodies.filter((b) => sameVariant(b.c, p.it) && boxesMeet(b.box, p.box, NEAR));
    const rest = against.filter((q) => sameVariant(q.it, p.it) && boxesMeet(q.box, p.box));
    return [
      ...near.flatMap((b) => bodyClashes(p, b)),
      ...near.flatMap((b) => openClashes(m, p, b, near)),
      ...rest.flatMap((q): PanelClash[] => {
        const x = hitOf(p.axes, p.plans, q.plans);
        const ids = { kind: 'panelClash' as const, itemId: p.it.id, otherId: q.it.id };
        return x
          ? [{ ...ids, depth: depthOf(x), at: x.at, message: `${p.name} se překrývá s: ${q.name}` }]
          : [];
      }),
      ...wallClashes(m, p),
      ...betweenClash(m, p),
    ];
  });
  return opts.cabinetId ? out.filter((x) => x.otherId === opts.cabinetId) : out;
}
