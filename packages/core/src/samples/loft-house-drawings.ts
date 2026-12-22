// Výkresy domu s podkrovím: uložené pohledy v sadách Studie / Projekt / Elektro, řezy, kóty, výškové kóty,
// popisy skladeb; listy, výkazy a 3D jsou v loft-house-sheets.ts. Jen příkazy z registru.
import { allWalls } from '../wall/queries.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { at, FLOOR, H, layerId, LOFT, ROOF, STOREY, storey, styleId, W, wallAt } from './loft-house-plan.ts';
import { loft3d, loftSheets, type SheetViews } from './loft-house-sheets.ts';
import type { SampleContext } from './types.ts';

interface Views {
  readonly plan: Id;
  readonly loft: Id;
}

/** Pohledy obou podlaží v jedné sadě; `hide` = vrstvy skryté jen v těchto pohledech. */
function pair(
  c: SampleContext,
  style: string,
  names: readonly [string, string],
  hide: readonly string[],
): Views {
  const view = (storeyId: Id, name: string) => {
    const [viewId = ''] = c.run('view.create', { storeyId, styleId: styleId(c, style), name, scale: 50 });
    for (const l of hide) c.run('view.setLayerState', { viewId, layerId: layerId(c, l), visible: false });
    c.run('view.setFolder', { viewIds: [viewId], folder: style });
    return viewId;
  };
  return { plan: view(c.storeyId, names[0]), loft: view(storey(c, LOFT), names[1]) };
}

/** Vnější kóty: řetěz otvorů a příček s celkovou délkou podél všech čtyř fasád. */
function dimensions(c: SampleContext, views: Views) {
  for (const [storeyId, viewId] of [
    [c.storeyId, views.plan],
    [storey(c, LOFT), views.loft],
  ] as const) {
    const outer = allWalls(c.model).filter(
      (w) => w.storeyId === storeyId && c.model.wallTypes[w.typeId]?.properties.isExternal,
    );
    for (const w of outer) {
      const ids = c.run('dimension.wholeWall', { wallId: w.id, viewId, walls: true });
      // Celková délka u východní zdi stojí stranou, vedle výšky malého okna.
      if (w.path.start.x === W && w.path.end.x === W)
        c.run('dimension.setTextShift', { dimensionIds: ids.slice(-1), shift: 1400 });
    }
  }
  c.run('planLevelDim.create', { storeyId: c.storeyId, viewId: views.plan, point: at(1000, 3750) });
  c.run('planLevelDim.create', {
    storeyId: storey(c, LOFT),
    viewId: views.loft,
    point: at(7300, 5300),
    ref: { kind: 'storey', storeyId: storey(c, LOFT) },
  });
}

/** Řezy: A–A příčně obývacím pokojem a schodištěm, B–B podélně výstupním ramenem. */
const SECTION_A = 4850;
const SECTION_B = 6015;

/**
 * Popisy skladeb v řezu A–A (díváme se k západu, u = y + 2200): střecha a podlaha vlevo, strop a stěna vpravo.
 * Čára protne konstrukci kolmo a text stojí vedle domu.
 */
function compositions(c: SampleContext, sectionId: Id) {
  const u = (y: number) => y + 2200;
  // Sloupec popisů vlevo; text je zarovnaný k vnějšímu kraji, jinak by ho výkres ořízl.
  const TEXT = -600;
  const up = storey(c, LOFT);
  const slab = (storeyId: Id, fn: string, room?: string) =>
    Object.values(c.model.elements).find(
      (e) =>
        e.category === 'slab' &&
        e.storeyId === storeyId &&
        c.model.slabTypes[e.typeId]?.slabFunction === fn &&
        (!room || (e.link?.kind === 'room' && c.model.rooms[e.link.roomId]?.number === room)),
    )?.id;
  const tag = (elementId: Id | undefined, p: Vec2, points: Vec2[], side: 'left' | 'right') =>
    c.run('compositionTag.create', {
      ...{ sectionId, elementId, at: p, points, side, align: side },
    });
  const roof = Object.values(c.model.elements).find((e) => e.category === 'roof')?.id;
  const k = (ROOF.slope * Math.PI) / 180;
  const z = STOREY + ROOF.refOffset + (1250 + ROOF.edge) * Math.tan(k) + 150 / Math.cos(k);
  const bend = at(u(1250) - Math.sin(k) * 900, z + Math.cos(k) * 900);
  tag(roof, at(u(1250), z), [bend, at(TEXT, bend.y)], 'left');
  tag(slab(c.storeyId, 'floor', '1.04'), at(u(600), -FLOOR / 2), [at(u(600), 500), at(TEXT, 500)], 'left');
  const north = u(H) + 465;
  tag(wallAt(c, c.storeyId, at(SECTION_A, H)), at(u(H) + 200, 1500), [at(north + 1700, 1500)], 'right');
  tag(slab(up, 'structure'), at(u(900), STOREY - 275), [at(u(900), 2150), at(TEXT, 2150)], 'left');
}

function sections(c: SampleContext): readonly [Id, Id] {
  const common = { styleId: styleId(c, 'Projekt'), scale: 50 };
  const [a = ''] = c.run('section.create', {
    ...{ ...common, start: at(SECTION_A, -2200), end: at(SECTION_A, H + 2200), name: 'Řez A–A' },
  });
  const [b = ''] = c.run('section.create', {
    ...{ ...common, start: at(-2200, SECTION_B), end: at(W + 2200, SECTION_B), direction: 'right' },
    ...{ name: 'Řez B–B schodištěm', range: { bottom: -700, top: 6400 } },
  });
  return [a, b];
}

/** Pohledy, řezy a listy hned po hrubé stavbě (proč: loftSheets); anotace až v hotovém domě. */
export function loftViews(c: SampleContext): SheetViews {
  c.run('view.setMany', { viewIds: Object.keys(c.model.views), scale: 50 });
  for (const viewId of Object.keys(c.model.views))
    c.run('view.setLayerState', { viewId, layerId: layerId(c, 'Krov'), visible: false });
  pair(c, 'Studie', ['Studie 1.NP', 'Studie podkroví'], ['Krov']);
  const project = pair(c, 'Projekt', ['Půdorys 1.NP', 'Půdorys podkroví'], ['Krov']);
  pair(c, 'Elektro', ['Elektro 1.NP', 'Elektro podkroví'], ['Krov']);
  const views = { ...project, sections: sections(c) };
  loftSheets(c, views);
  return views;
}

/** Kóty, výškové kóty, popisy skladeb a 3D pohledy hotového domu. */
export function loftDrawings(c: SampleContext, views: SheetViews) {
  dimensions(c, views);
  for (const sectionId of views.sections)
    for (const s of Object.values(c.model.storeys))
      c.run('levelDim.create', { sectionId, ref: { kind: 'storey', storeyId: s.id }, at: -900 });
  compositions(c, views.sections[0]);
  loft3d(c);
}
