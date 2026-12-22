// Dotaz pro AI (základ 11, plán stěn Z6): výsledná grafika prvku v pohledu a „proč“ – které patro
// a které pravidlo rozhodlo o každé vlastnosti. Stejná data ukazuje panel stěny. Zná všechny druhy z registru
// (revize 41-2): fakta pro funkci grafiky dodává každý druh do tabulky `FACTS`.
import { cabinetFacts } from '../cabinet/draw-view.ts';
import { itemFacts } from '../item/draw-view.ts';
import { worktopFacts } from '../worktop/draw-view.ts';
import { S } from '../commands/schema.ts';
import { fail } from '../commands/types.ts';
import { draftFacts } from '../drafting/draw.ts';
import { electroFacts } from '../electro/draw-view.ts';
import type { Model } from '../model/types.ts';
import { openingFacts } from '../opening/draw.ts';
import { railingFacts } from '../railing/draw-view.ts';
import { roomFacts } from '../room/draw.ts';
import { rulesFor, type ElementKind } from '../rules/cross-rules.ts';
import { itemOf, kindName, type KindRecords, type ModelItem } from '../rules/items.ts';
import { annotationFacts } from '../section/facts.ts';
import { slabOpeningFacts } from '../slab-opening/draw.ts';
import { stairFacts } from '../stair/draw-view.ts';
import { elementFacts, type ElementFacts } from '../style/conditions.ts';
import { resolveGraphics } from '../style/graphics.ts';
import { DRAW_ITEMS, isItemKey, type ItemKey } from '../style/items/catalog.ts';
import type { DrawItem } from '../style/items/types.ts';
import { HATCH_GROUP } from '../hatch/draw-items.ts';
import { ANNOTATION_KINDS } from '../rules/kinds-annot.ts';
import { foreignFillItems } from '../window/fill-items.ts';
import { tagFacts } from '../tag/draw.ts';
import { dimensionFacts } from '../view/draw-view.ts';
import { itemSubject } from '../view/item-layer.ts';
import { hiddenByLayer } from './hidden-by-layer.ts';
import type { GraphicView } from '../view/types.ts';
import { defineQuery } from './types.ts';

type FactsOf<K extends ElementKind> = ((m: Model, rec: KindRecords[K]) => ElementFacts) | null;

/** Anotace bez vlastních fakt: jen kategorie z registru (kóta, popisek, značka). */
const byCategory =
  (kind: ElementKind) =>
  (_m: Model, rec: { id: string }): ElementFacts =>
    annotationFacts(rec.id, rulesFor(kind).category ?? 'symbol');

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

function factsOf(m: Model, it: ModelItem): ElementFacts {
  const f = ownFacts(m, it);
  if (!rulesFor(it.kind).annotation) return f;
  // Šedá z vrstvy (H1b): anotace podle stromu (Anotace › …) a své skupiny anotací, jako při kreslení.
  const group = (it.record as { annotationLayerId?: string }).annotationLayerId;
  return {
    ...f,
    layer: f.layer ?? itemSubject(m, it),
    ...(group && !f.annotationLayerId ? { annotationLayerId: group } : {}),
  };
}

function ownFacts(m: Model, it: ModelItem): ElementFacts {
  const make = FACTS[it.kind] as FactsOf<ElementKind>;
  if (!make)
    return fail(
      'invalid',
      `${kindName(it.kind)[0]} nemá vlastní grafiku – kreslí se jeho díly nebo členové (trámy krovu, ` +
        'stěny a střecha vikýře, prvky skupiny); zeptej se na ně',
    );
  return make(m, it.record as never);
}

/**
 * Grafika prvku v pohledu s důvodem a položky kresby jeho druhu (dotaz element.graphics i sekce Zobrazení
 * v info boxu – NZ2 „proč“ v info boxu). Druh bez vlastní grafiky = chyba s vysvětlením.
 */
export function elementGraphicsData(m: Model, view: GraphicView, elementId: string) {
  const it = itemOf(m, elementId);
  if (!it) return fail('not-found', `Prvek ${elementId} neexistuje`);
  const facts = factsOf(m, it);
  const g = resolveGraphics(m.display, view, facts);
  const hidden = g.effect.visible === false ? null : hiddenByLayer(m, view, it, facts);
  const effect = hidden ? { ...g.effect, visible: false } : g.effect;
  const why = hidden ? { ...g.why, visible: hidden } : g.why;
  // Šrafy řezu a povrchové šrafy (skupina Šrafy, H1c) platí pro každý modelový prvek.
  const model = !(it.kind in ANNOTATION_KINDS);
  const foreign = it.kind === 'opening' ? foreignFillItems(m.windowTypes, it.record.fill) : () => false;
  const own = (d: DrawItem) => (d.group === HATCH_GROUP ? model : d.kind === it.kind && !foreign(d.key));
  const items = DRAW_ITEMS.filter((d) => own(d) && isItemKey(d.key)).map((d) => {
    const { why, ...state } = g.itemState(d.key as ItemKey);
    return { ...state, label: d.label, group: d.group, hasLine: d.line !== undefined, why };
  });
  return { kind: it.kind, effect, why, items };
}

/** Má druh prvku vlastní grafiku (a tedy položky v info boxu)? */
export const hasOwnGraphics = (kind: ElementKind): boolean => FACTS[kind] !== null;

export const elementGraphics = defineQuery<{ elementId: string; viewId: string }, unknown>({
  name: 'element.graphics',
  label: 'Grafika prvku a proč',
  description:
    'Výsledná grafika prvku nebo anotace v pohledu (viditelnost, pera, barva a typ čáry, výplň, šrafa, ' +
    'konce stěn, značka osy) a ke každé vlastnosti důvod: patro 1–6 (materiál a kategorie, styl, ' +
    'pravidla, úprava pohledu, přepis prvku, přepis v pohledu) a název pravidla nebo stylu. Pro všechny ' +
    'druhy: stěna, deska, střecha, trám, schodiště, zábradlí, otvor, místnost, elektro, kóty, značky, 2D ' +
    'kresba, značka řezu; viewId = půdorys, pro kóty a popisy v řezu id řezu. Krov, vikýř a skupina ' +
    'vlastní grafiku nemají (odpověď to řekne). items = položky kresby tohoto druhu prvku (display.items) ' +
    's hodnotou u tohoto prvku (vidět, pero, typ čáry, barva, volby) a důvodem každé vlastnosti.',
  group: 'Zobrazení',
  params: S.object({ elementId: S.id, viewId: S.id }, ['elementId', 'viewId']),
  run(m, p) {
    const view =
      m.views[p.viewId] ?? m.sections[p.viewId] ?? fail('not-found', `Pohled ${p.viewId} neexistuje`);
    return elementGraphicsData(m, view, p.elementId);
  },
});
