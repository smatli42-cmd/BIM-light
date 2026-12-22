// Rozvrh domu „Dům s podkrovím“ v číslech (vymyšlený dům): osy, příčky, otvory a schodiště na jednom místě.
// Počátek = vnitřní roh obvodových zdí (jihozápad), x po hřebeni, y k severu; vše v mm. Ostatní soubory
// receptu (loft-house-*.ts) si odtud berou líce stěn, takže se nábytek a stavba nemohou rozejít.
import { vec, type Vec2 } from '../geometry/index.ts';
import { allWalls, wallSection } from '../wall/queries.ts';
import type { Id } from '../ids/index.ts';
import type { SampleContext } from './types.ts';

/** Vnitřní rozměr domu (vnější je o 2 × 465 větší: 11 730 × 8 830). */
export const W = 10800;
export const H = 7900;
/** Konstrukční výška 1.NP a tloušťka podlahy (EPS 100 + anhydrit 50). */
export const STOREY = 3000;
export const FLOOR = 150;

/** Líce svislých stěn 1.NP [západní, východní]. */
export const X = {
  kitchen: [3300, 3435],
  living: [6170, 6305],
  utility: [7285, 7420],
  hall: [8385, 8520],
} as const;
/** Líce vodorovných stěn 1.NP [jižní, severní]; bearing = střední nosná zeď. */
export const Y = {
  study: [2700, 2835],
  bearing: [4300, 4630],
  entry: [6075, 6210],
} as const;

/** Líce příček podkroví (SDK 100). */
export const LOFT_X = {
  bath: [3335, 3435],
  bedroom: [4500, 4600],
  child: [7650, 7750],
  closet: [8900, 9000],
} as const;
export const LOFT_Y = [4625, 4725] as const;

/** Schodiště do U: nástup x 6655, podesta u kuchyňské příčky; výstupní rameno na vyšší straně podkroví. */
export const STAIR = {
  ...{ landing: 4335, start: 6655, y0: 5950, inner: 6850, outer: 7000 },
  /** Hrana otvoru nad nástupním ramenem: nad prvním stupněm podchodná výška vyjde a strop zůstane. */
  open: 6365,
} as const;

/** Střecha: sedlová 40°, referenční čára na líci zdiva, výška nad podlahou podkroví. */
export const ROOF = { slope: 40, edge: 315, refOffset: 1150, ceiling: 2550 } as const;

/** Spodní líc podhledu na šikmině ve vzdálenosti y od jižní (nebo severní) zdi, nad podlahou podkroví. */
export function slopeHeight(y: number): number {
  const d = Math.min(y, H - y) + ROOF.edge;
  const k = (ROOF.slope * Math.PI) / 180;
  return ROOF.refOffset + d * Math.tan(k) - 14 / Math.cos(k);
}

/** Mezi těmito y je podhled rovný (2 550), blíž ke zdem jde po šikmině. */
const FLAT_FROM = Math.round(
  (ROOF.ceiling - ROOF.refOffset + 14 / Math.cos((ROOF.slope * Math.PI) / 180)) /
    Math.tan((ROOF.slope * Math.PI) / 180) -
    ROOF.edge,
);
export const FLAT = [FLAT_FROM, H - FLAT_FROM] as const;

/** Podlaží podle názvu. */
export function storey(c: SampleContext, name: string): Id {
  const id = Object.values(c.model.storeys).find((s) => s.name === name)?.id;
  if (!id) throw new Error(`Dům s podkrovím: podlaží „${name}“ chybí`);
  return id;
}
export const LOFT = 'Podkroví';

/**
 * Stěna podlaží, která prochází bodem (bod leží v tloušťce stěny nebo na jejím líci). V místě, kde se
 * stýkají dvě (předstěna a zeď za ní), má přednost tenčí.
 */
export function wallAt(c: SampleContext, storeyId: Id, p: Vec2): Id {
  const hits = allWalls(c.model).flatMap((w) => {
    if (w.storeyId !== storeyId || w.path.kind !== 'line') return [];
    const { start: a, end: b } = w.path;
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    const [ux, uy] = [(b.x - a.x) / len, (b.y - a.y) / len];
    const along = (p.x - a.x) * ux + (p.y - a.y) * uy;
    const across = (p.x - a.x) * -uy + (p.y - a.y) * ux;
    const { faces, thickness } = wallSection(c.model, w);
    const [lo, hi] = [Math.min(faces.ref, faces.opp), Math.max(faces.ref, faces.opp)];
    const inside = along > -1 && along < len + 1 && across > lo - 1 && across < hi + 1;
    return inside ? [{ id: w.id, thickness }] : [];
  });
  const best = hits.sort((a, b) => a.thickness - b.thickness)[0];
  if (!best) throw new Error(`Dům s podkrovím: v bodě ${p.x}, ${p.y} není stěna`);
  return best.id;
}

/** Styl zobrazení podle názvu. */
export const styleId = (c: SampleContext, name: string): Id =>
  Object.values(c.model.display.styles).find((s) => s.name === name)?.id ?? '';

export const layerId = (c: SampleContext, name: string): Id =>
  Object.values(c.model.display.layers).find((l) => l.name === name)?.id ?? '';

export const at = (x: number, y: number) => vec(x, y);
