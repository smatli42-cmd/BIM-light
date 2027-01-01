// Fakta pro funkci grafiky podle druhu prvku (revize 41-2): dodává je každý druh, tady je jen tabulka. Berou z ní
// dotaz element.graphics, info box i kresba 3D pohledu.
import { cabinetFacts } from '../cabinet/draw-view.ts';
import { itemFacts } from '../item/draw-view.ts';
import { worktopFacts } from '../worktop/draw-view.ts';
import { footingFacts } from '../footing/facts.ts';
import { beamBoxFacts } from '../beam-box/facts.ts';
import { ceilingFacts } from '../ceiling/facts.ts';
import { draftFacts } from '../drafting/draw.ts';
import { electroFacts } from '../electro/facts.ts';
import { openingFacts } from '../opening/draw.ts';
import { railingFacts } from '../railing/draw-view.ts';
import { roomFacts } from '../room/draw.ts';
import { annotationFacts } from '../section/facts.ts';
import { slabOpeningFacts } from '../slab-opening/draw.ts';
import { stairFacts } from '../stair/draw-view.ts';
import { tagFacts } from '../tag/draw.ts';
import { dimensionFacts } from '../view/draw-view.ts';
import type { Model } from '../model/types.ts';
import { elementFacts, type ElementFacts } from '../style/conditions.ts';
import { rulesFor, type ElementKind } from './cross-rules.ts';
import type { KindRecords, ModelItem } from './items.ts';

type FactsOf<K extends ElementKind> = ((m: Model, rec: KindRecords[K]) => ElementFacts) | null;

/** Anotace bez vlastních fakt: jen kategorie z registru (kóta, popisek, značka). */
const byCategory =
  (kind: ElementKind) =>
  (_m: Model, rec: { id: string }): ElementFacts => ({
    ...annotationFacts(rec.id, rulesFor(kind).category ?? 'symbol'),
    kind,
  });

/** Fakta pro funkci grafiky podle druhu; null = druh vlastní grafiku nemá (kreslí se jeho díly). */
const FACTS: { readonly [K in ElementKind]: FactsOf<K> } = {
  wall: elementFacts,
  slab: elementFacts,
  roof: elementFacts,
  beam: elementFacts,
  stair: stairFacts,
  railing: railingFacts,
  cabinet: (m, c) => cabinetFacts(c, m),
  item: (m, it) => itemFacts(m, it),
  worktop: (_m, w) => worktopFacts(w),
  footing: footingFacts,
  ceiling: ceilingFacts,
  beamBox: beamBoxFacts,
  roofFrame: null,
  dormer: null,
  opening: (m, o) => openingFacts(m, o),
  slabOpening: (_m, o) => slabOpeningFacts(o),
  // Vpusť se kreslí s deskou (položka kresby desky „Vpusti“): grafika hostitelské desky.
  drain: (m, d) => {
    const host = m.elements[d.hostId];
    return host ? elementFacts(m, host) : annotationFacts(d.id, 'slab');
  },
  room: roomFacts,
  electro: (m, el) => electroFacts(m, el),
  group: null,
  dimension: (_m, d) => dimensionFacts(d),
  planLevelDim: byCategory('planLevelDim'),
  tag: (m, t) => tagFacts(m, t),
  draft: (m, d) => draftFacts(m, d),
  section: byCategory('section'),
  levelDim: byCategory('levelDim'),
  sectionDim: byCategory('sectionDim'),
  compositionTag: byCategory('compositionTag'),
  symbol: byCategory('symbol'),
};

/** Fakta položky pro funkci grafiky; null = druh vlastní grafiku nemá. */
export function ownGraphicFacts(m: Model, it: ModelItem): ElementFacts | null {
  const make = FACTS[it.kind] as FactsOf<ElementKind>;
  return make ? make(m, it.record as never) : null;
}

/** Má druh prvku vlastní grafiku (a tedy položky v info boxu)? */
export const hasOwnGraphics = (kind: ElementKind): boolean => FACTS[kind] !== null;
