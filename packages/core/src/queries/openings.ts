// Dotaz na otvory pro AI (plán stěn Z4): poloha po stěně, rozměry, výšky, vztah k rovině řezu
// a upozornění (otvor těsně u rohu).
import { S } from '../commands/schema.ts';
import type { Model } from '../model/types.ts';
import { openingLevels, sillAboveStorey } from '../opening/geometry.ts';
import { openingPlanCut } from '../opening/plan-cut.ts';
import type { Opening } from '../opening/types.ts';
import { openingName } from '../opening/name.ts';
import { openingWarnings } from '../opening/warnings.ts';
import { DEFAULT_CUT_HEIGHT } from '../wall/layers.ts';
import { getWall } from '../wall/queries.ts';
import { atFloor } from '../room/bounding.ts';
import { sillShapeOf } from '../window/sill.ts';
import { tagOf } from '../window/tags.ts';
import { defineQuery } from './types.ts';

const r1 = (v: number) => Math.round(v * 10) / 10;

/** Půdorys: vztah k rovině řezu, výška řezu otvoru nad podlažím, zvednutá rovina a volba zobrazení. */
function planOf(m: Model, o: Opening, cutPlane: number) {
  const c = openingPlanCut(m, o, cutPlane);
  return {
    plan: c.relation,
    planCutHeight: r1(c.height),
    ...(c.lifted ? { planLifted: true } : {}),
    ...(c.display !== 'auto' ? { planDisplay: c.display } : {}),
  };
}

function summary(m: Model, o: Opening, cutPlane: number) {
  const host = getWall(m, o.hostId);
  const lv = openingLevels(m, o, host);
  return {
    id: o.id,
    // Název pro uživatele: Okno / Dveře / Nika / Otvor.
    name: openingName(m, o),
    hostId: o.hostId,
    storeyId: o.storeyId,
    kind: o.kind,
    offset: r1(o.offset),
    width: o.width,
    height: o.height,
    sill: r1(sillAboveStorey(m, o, host)),
    ...(o.kind === 'niche' ? { depth: o.depth, side: o.side } : {}),
    // Podlaha v otvoru až k podlaze (split / ref / opp / none).
    ...(o.kind === 'through' && atFloor(m, o, o.storeyId) ? { floorSplit: o.floorSplit ?? 'split' } : {}),
    status: o.status,
    ...(o.jambs === 'parallel' ? { jambs: o.jambs } : {}),
    // Okno / dveře v otvoru (window.list má podrobnosti).
    ...(o.fill
      ? {
          fill: {
            typeId: o.fill.typeId,
            mark: m.windowTypes[o.fill.typeId]?.mark ?? '',
            openSide: o.fill.openSide,
            mirror: o.fill.mirror,
            tag: tagOf(m, o) ?? '',
            // Tvar parapetů v obloukové stěně (rovný / podle stěny).
            ...(host.path.kind === 'arc'
              ? { sillShape: { inner: sillShapeOf(o.fill, 'inner'), outer: sillShapeOf(o.fill, 'outer') } }
              : {}),
          },
        }
      : {}),
    bottom: r1(lv.bottom),
    top: r1(lv.top),
    ...planOf(m, o, cutPlane),
    warnings: openingWarnings(m, o),
  };
}

export const openingList = defineQuery<{ wallId?: string; storeyId?: string; viewId?: string }, unknown>({
  name: 'opening.list',
  label: 'Seznam otvorů',
  description:
    'Vrátí otvory (volitelně jedné stěny nebo podlaží): id, name (Okno / Dveře / Nika / Otvor), ' +
    'hostitelská stěna, druh (through = průchozí, ' +
    'niche = nika s hloubkou a stranou), offset = vzdálenost počátku od začátku referenční čáry (mm), ' +
    'šířka, výška, parapet nad spodkem stěny, spodní a horní hrana nad ±0 (bottom, top), plan = vztah k ' +
    'rovině řezu pohledu viewId (cut = přeruší stěnu, above / below = čárkovaně), planCutHeight = výška ' +
    'řezu otvoru nad podlažím (planLifted = rovina řezu zvednutá do středu otvoru nad rovinou řezu), ' +
    'planDisplay = volba opening.setPlanDisplay (chybí = auto), u otvoru k podlaze ' +
    'floorSplit (podlaha v otvoru, viz opening.setFloorSplit), jambs = parallel u rovnoběžného ostění ' +
    'v obloukové stěně (jinak radiální) a upozornění.',
  group: 'Otvor',
  params: S.object({ wallId: S.id, storeyId: S.id, viewId: S.id }, []),
  run(m, p) {
    const cut = (p.viewId ? m.views[p.viewId]?.cutPlane : undefined) ?? DEFAULT_CUT_HEIGHT;
    return Object.values(m.openings)
      .filter((o) => (!p.wallId || o.hostId === p.wallId) && (!p.storeyId || o.storeyId === p.storeyId))
      .sort((a, b) => a.hostId.localeCompare(b.hostId) || a.offset - b.offset)
      .map((o) => summary(m, o, cut));
  },
});
