// Obrys vybraného prvku na plátně (zvýraznění výběru a prvku pod kurzorem). Jedna tabulka „druh → obrys“
// (revize 04-3, kolo 5c): druhy jsou z registru jádra; test úplnosti hlídá, že každý druh, který jde vybrat
// a není anotace, obrys má. Anotace (kóty, 2D kresba) se zvýrazňují barvou své kresby v renderer.ts.
import {
  beamBoxOutlines,
  beamOutline,
  boardBox,
  boxOutline,
  cabinetFootprint,
  itemOutline,
  itemsOfAssembly,
  worktopOutlines,
  cabinetFrame,
  drainOutline,
  electroOutline,
  ceilingOutlines,
  footingOutlines,
  ELEMENT_KINDS,
  itemOf,
  openingOutline,
  pickKeyOfKind,
  railingGeometry,
  roofGeometry,
  roomInfo,
  rulesFor,
  stairPlanLoops,
  type allWallGeometry,
  type ElementKind,
  type Id,
  type KindRecords,
  type Model,
  type PickKey,
  type Vec2,
  type View,
} from '@bim-light/core';
import { pickedBoardOf } from '../session/cabinet-board.ts';
import type { Selection } from '../session/selection.ts';

/** Smyčka obrysu a zda je uzavřená (střecha a zábradlí = otevřené čáry). */
export type OutlineLoop = [readonly Vec2[], boolean];

type WallGeoms = ReturnType<typeof allWallGeometry>;
type Outliner<K extends ElementKind> = (
  m: Model,
  rec: KindRecords[K],
  walls: WallGeoms,
  view: View,
) => OutlineLoop[];

const closed = (loops: readonly (readonly Vec2[])[]): OutlineLoop[] =>
  loops.filter((l) => l.length).map((l) => [l, true]);

/** Obrys podle druhu prvku; druh bez řádku (anotace, krov, skupina…) obrys nemá. */
export const OUTLINES: { readonly [K in ElementKind]?: Outliner<K> } = {
  // Stěna přerušená otvorem má víc smyček (Z4); stěna mimo podlaží pohledu obrys nemá.
  wall: (_m, w, walls) => closed(walls.get(w.id)?.outlines ?? []),
  slab: (_m, sl) => [[sl.outline, true]],
  // Střecha = hrany (okap, hřeben, nároží).
  roof: (m, r) => roofGeometry(m, r).lines.map((l) => [[l.a, l.b], false]),
  beam: (m, b) => [[beamOutline(m, b), true]],
  // Schodiště = nášlapy a podesty (stejné plochy jako klik a rámeček).
  stair: (m, st) => closed(stairPlanLoops(m, st)),
  // Zábradlí = osa madla.
  railing: (m, r) => {
    const g = railingGeometry(m, r);
    return typeof g === 'string' ? [] : [[g.parts.rail, false]];
  },
  // Skříň = obrys (obálka dílců) a dílec zvolený v info boxu (N1b).
  cabinet: (m, c) => {
    const b = c.boards.find((x) => x.id === pickedBoardOf(c.id));
    const loops: OutlineLoop[] = [[cabinetFootprint(m, c), true]];
    return b ? [...loops, [boxOutline(cabinetFrame(m, c), boardBox(b)), true]] : loops;
  },
  // Předmět = obrys kusu (volný nábytek P1).
  item: (m, it) => [[itemOutline(m, it), true]],
  // Pracovní deska (E4e) = obrys desky s přesahy.
  worktop: (m, w) => worktopOutlines(m, w).map((r) => [r, true]),
  // Elektro prvek = kruh kolem značky (velikost značky na papíře × měřítko; E2a).
  electro: (m, el, _w, view) => closed([electroOutline(m, el, view)]),
  // Vpusť = kruh kolem značky.
  drain: (m, d, _w, view) => closed([drainOutline(m, d, view.scale)]),
  // Podhled (P1) = jeho plocha v půdorysu.
  ceiling: (m, c) => closed(ceilingOutlines(m, c.id)),
  // Kaslík na trám = obrys jeho dna.
  beamBox: (m, b) => closed(beamBoxOutlines(m, b.id)),
  // Základ (Z1) = obrysy jeho částí v půdorysu základů.
  footing: (m, f) => closed(footingOutlines(m, f.id)),
  opening: (m, o) => [[openingOutline(m, o), true]],
  slabOpening: (_m, o) => [[o.outline, true]],
  room: (m, room) => {
    const g = roomInfo(m, room);
    return closed([g.outline, ...g.holes]);
  },
};

/** Obrysy prvku pro zvýraznění; neznámé id nebo druh bez obrysu = []. `view` = pohled okna (velikost značek na papíře). */
export function outlinesOf(model: Model, id: Id, walls: WallGeoms, view: View): OutlineLoop[] {
  const it = itemOf(model, id);
  const fn = it && (OUTLINES[it.kind] as Outliner<ElementKind> | undefined);
  return it && fn ? fn(model, it.record, walls, view) : [];
}

/** Klíče výběru, které se zvýrazňují obrysem: druhy z registru, které nejsou anotace. */
export const OUTLINED_KEYS: readonly PickKey[] = [
  ...new Set(ELEMENT_KINDS.filter((k) => !rulesFor(k).annotation).flatMap((k) => pickKeyOfKind(k) ?? [])),
];

/** Vybrané prvky, které se zvýrazní obrysem. */
export const outlined = (sel: Selection): Id[] => OUTLINED_KEYS.flatMap((k) => sel.of(k));

/** Čalounění a díly celých vybraných sestav: patří k nim, i když samy ve výběru nejsou. */
export function assemblyExtras(m: Model, sel: Selection): Id[] {
  const picked = new Set(sel.of('cabinetIds'));
  if (!picked.size) return [];
  return Object.values(m.furnitureAssemblies)
    .filter((a) => a.memberIds.length && a.memberIds.every((id) => picked.has(id)))
    .flatMap((a) => itemsOfAssembly(m, a).map((it) => it.id));
}
