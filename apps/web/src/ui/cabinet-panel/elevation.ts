// Skříň zepředu pro obrázky panelu: obdélníky dílců z jádra (boards, laidSpaces, cabinetHandles,
// cabinetRails, frontStyleOf) v mm lokální soustavy skříně – tytéž dílce jako ve výkresu a ve výpisu, nic se
// nekreslí od ruky. Čistá funkce, testuje ji vitest; čáry a barvy dává elevation-pic.tsx.
import {
  boardBox,
  boardFaceOutline,
  cabinetBox,
  cabinetHandles,
  cabinetLegs,
  cabinetRails,
  customHandleOutlines,
  fittingItemBoxes,
  viewGraphicLines,
  railPieceBox,
  railPieces,
  frontSpacePath,
  frontStyleOf,
  isFront,
  isSlideWing,
  laidSpaces,
  slideDir,
  tiltFront,
  wingIndex,
  LEG_PREFIX,
  legBox,
  type Board,
  type Cabinet,
  type CabinetHandleKind,
  type DoorHinge,
  type FrontStyleSpec,
  type Model,
  type PlanePolygon,
  type Vec2,
} from '@bim-light/core';

/** Obdélník v pohledu zepředu (mm, z nahoru). */
export interface Rect {
  readonly x0: number;
  readonly x1: number;
  readonly z0: number;
  readonly z1: number;
}

/** Dílec v pohledu zepředu; `outline` = skutečný tvar dílce s nakresleným obrysem (oblouk, otvor). */
export interface ElevBoard extends Rect {
  readonly outline?: PlanePolygon;
}

export interface ElevHandle {
  readonly kind: CabinetHandleKind;
  readonly box: Rect | null;
  /** Skutečné obrysy vlastní úchytky (soustružený knoflík = kruh); vestavěná je nemá. */
  readonly outlines: readonly PlanePolygon[];
}

export interface ElevFront extends ElevBoard {
  readonly id: string;
  /** Pořadí přihrádky, které čelo patří; −1 = nezávislé čelo nebo ruční dílec. */
  readonly space: number;
  /** Dvířka: strana závěsu; čelo zásuvky a výplň nemají. */
  readonly hinge?: DoorHinge;
  /** Čelo myčky: sklápí se dolů se spotřebičem, značka je vidět vždy – jinak vypadá jako zásuvka. */
  readonly appliance?: true;
  readonly drawer: boolean;
  /** Posuvné křídlo: směr posunu (0 = oběma směry); pant nemá. */
  readonly slide?: -1 | 0 | 1;
  readonly style: FrontStyleSpec;
  readonly handle?: ElevHandle;
}

export interface ElevSpace extends Rect {
  readonly open: boolean;
  /** Plocha pro klik: čela přihrádky, u otevřené její světlost. */
  readonly hit: Rect;
  /** Počet zásuvek (0 = přihrádka bez zásuvek). */
  readonly drawers: number;
}

/** Šatní tyč: obal a obrysy kusů zepředu (tyč, držáky; výsuvná čelně lišta, tyč a čelo výsuvu). */
export interface ElevRail extends Rect {
  readonly parts: readonly (readonly Vec2[])[];
}

export interface Elevation {
  readonly w: number;
  readonly h: number;
  readonly d: number;
  readonly plinth: Rect | null;
  /** Nožky (skříň na nožkách); za soklovou lištou skryté. */
  readonly legs: readonly Rect[];
  /** Boky, dno, strop a ruční dílce. */
  readonly body: readonly ElevBoard[];
  /** Příčky, pevné a stavitelné police. */
  readonly inside: readonly Rect[];
  readonly rails: readonly ElevRail[];
  /** Lišty dolištování a kování na dílcích (jen velká kresba editoru). */
  readonly fillers: readonly Rect[];
  readonly fittings: readonly Rect[];
  /** Obrysy grafiky na dílcích: s čely a bez dvířek. */
  readonly graphics: Readonly<Record<'front' | 'in', readonly (readonly Vec2[])[]>>;
  readonly fronts: readonly ElevFront[];
  readonly spaces: readonly ElevSpace[];
}

type Box = { x: number; z: number; dx: number; dz: number };
const rect = (k: Box): Rect => ({ x0: k.x, x1: k.x + k.dx, z0: k.z, z1: k.z + k.dz });

const boardRect = (b: Board): ElevBoard => {
  const outline = boardFaceOutline(b);
  return { ...rect(boardBox(b)), ...(outline && { outline }) };
};

const corners = (r: Rect): Vec2[] => [
  { x: r.x0, y: r.z0 },
  { x: r.x1, y: r.z0 },
  { x: r.x1, y: r.z1 },
  { x: r.x0, y: r.z1 },
];

const railsOf = (model: Model, c: Cabinet): ElevRail[] =>
  cabinetRails(c).map((r) => ({
    ...rect(r.box),
    parts: railPieces(model, r).map((p) =>
      p.axis === 'y' ? p.section.outer : corners(rect(railPieceBox(p))),
    ),
  }));

const union = (rs: readonly Rect[]): Rect => ({
  x0: Math.min(...rs.map((r) => r.x0)),
  x1: Math.max(...rs.map((r) => r.x1)),
  z0: Math.min(...rs.map((r) => r.z0)),
  z1: Math.max(...rs.map((r) => r.z1)),
});

/** Dílce, které v pohledu zepředu nejsou vidět nebo mají vlastní kresbu. */
const HIDDEN = new Set(['back', 'drawerBox', 'plinth', 'filler', 'door', 'drawerFront']);
const isInside = (b: Board) =>
  b.role === 'shelfFixed' || b.role === 'shelfAdjustable' || !!b.gen?.startsWith('bar:');
/** Čelo v kresbě: dvířka, čelo zásuvky a pevná výplň (lišty dolištování mají vlastní kresbu). */
const isFace = (b: Board) =>
  isFront(b) || isSlideWing(b) || (b.role === 'filler' && /^(front|face):/.test(b.gen ?? ''));

function frontsOf(model: Model, c: Cabinet, keys: readonly string[]): ElevFront[] {
  const handles = new Map(cabinetHandles(c, model).map((h) => [h.frontId, h]));
  return c.boards.filter(isFace).map((b) => {
    const path = frontSpacePath(b);
    const h = handles.get(b.id);
    return {
      ...boardRect(b),
      id: b.id,
      space: path ? keys.indexOf(path.join('.')) : -1,
      ...(isSlideWing(b)
        ? c.sliding && { slide: slideDir(c.sliding, wingIndex(b)) }
        : tiltFront(c, b)
          ? { hinge: 'bottom' as const, appliance: true as const }
          : b.role === 'door' && { hinge: b.hinge ?? 'left' }),
      drawer: b.role === 'drawerFront',
      style: frontStyleOf(model, c, b) ?? { kind: 'solid' },
      ...(h && { handle: { kind: h.kind, box: h.box && rect(h.box), outlines: customHandleOutlines(h) } }),
    };
  });
}

/** Skříň zepředu v mm; přihrádky jsou ve stejném pořadí jako `leavesOf`. */
export function cabinetElevation(model: Model, c: Cabinet): Elevation {
  const lay = laidSpaces(c);
  const fronts = frontsOf(
    model,
    c,
    lay.spaces.map((x) => x.path.join('.')),
  );
  const box = cabinetBox(c);
  const plinth = c.boards.find((b) => b.role === 'plinth');
  const of = (f: (b: Board) => boolean) => c.boards.filter(f).map(boardRect);
  return {
    w: c.corpus?.width ?? box.dx,
    h: c.corpus?.height ?? box.dz,
    d: c.corpus?.depth ?? box.dy,
    plinth: plinth ? rect(boardBox(plinth)) : null,
    legs: (cabinetLegs(model, c)?.points ?? []).flatMap((_, i) => {
      const k = legBox(model, c, `${LEG_PREFIX}${i + 1}`);
      return k ? [rect(k)] : [];
    }),
    body: of((b) => !HIDDEN.has(b.role) && !isInside(b) && !isSlideWing(b)),
    inside: of(isInside),
    rails: railsOf(model, c),
    fillers: of((b) => b.role === 'filler' && !isFace(b)),
    fittings: (c.fittings ?? [])
      .filter((f) => f.kind !== 'graphic')
      .flatMap((f) => fittingItemBoxes(model, c, f).flat().map(rect)),
    graphics: {
      front: viewGraphicLines(model, c, 'front'),
      in: viewGraphicLines(model, c, 'front', isFront),
    },
    fronts,
    spaces: lay.spaces.map(({ rect: r, panel }, i) => {
      const own = fronts.filter((f) => f.space === i);
      return {
        ...r,
        open: !own.length,
        hit: own.length ? union(own) : r,
        drawers: panel.front === 'drawers' ? own.length : 0,
      };
    }),
  };
}
