// Dotaz pro AI (základ 11, plán stěn Z6): výsledná grafika prvku v pohledu a „proč“ – které patro
// a které pravidlo rozhodlo o každé vlastnosti. Stejná data ukazuje panel stěny. Zná všechny druhy z registru
// (revize 41-2): fakta pro funkci grafiky dodává každý druh do tabulky `FACTS`.
import { S } from '../commands/schema.ts';
import { fail } from '../commands/types.ts';
import type { Model } from '../model/types.ts';
import { rulesFor } from '../rules/cross-rules.ts';
import { ownGraphicFacts } from '../rules/graphic-facts.ts';
import { itemOf, kindName, type ModelItem } from '../rules/items.ts';
import type { ElementFacts } from '../style/conditions.ts';
import { resolveGraphics } from '../style/graphics.ts';
import { DRAW_ITEMS, isItemKey, type ItemKey } from '../style/items/catalog.ts';
import type { DrawItem } from '../style/items/types.ts';
import { HATCH_GROUP } from '../hatch/draw-items.ts';
import { ANNOTATION_KINDS } from '../rules/kinds-annot.ts';
import { isPlanCoverItem } from '../plan-cover/draw-items.ts';
import { foreignFillItems } from '../window/fill-items.ts';
import { itemSubject } from '../view/item-layer.ts';
import { hiddenByLayer, hiddenInView } from './hidden-by-layer.ts';
import type { GraphicView } from '../view/types.ts';
import { defineQuery } from './types.ts';

/** Druhy, které zakrývání v půdorysu zná. */
const FURNITURE: ReadonlySet<ModelItem['kind']> = new Set(['cabinet', 'item', 'worktop']);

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
  return (
    ownGraphicFacts(m, it) ??
    fail(
      'invalid',
      `${kindName(it.kind)[0]} nemá vlastní grafiku – kreslí se jeho díly nebo členové (trámy krovu, ` +
        'stěny a střecha vikýře, prvky skupiny); zeptej se na ně',
    )
  );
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
  const hidden =
    g.effect.visible === false
      ? null
      : (hiddenByLayer(m, view, it, facts) ?? hiddenInView(m, view, elementId));
  const effect = hidden ? { ...g.effect, visible: false } : g.effect;
  const why = hidden ? { ...g.why, visible: hidden } : g.why;
  // Šrafy řezu a povrchové šrafy (skupina Šrafy, H1c) platí pro každý modelový prvek.
  const model = !(it.kind in ANNOTATION_KINDS);
  const foreign = it.kind === 'opening' ? foreignFillItems(m.windowTypes, it.record.fill) : () => false;
  // Položky společné všemu nábytku (zakrytí, kusy nad rovinou řezu) mají v katalogu druh skříň.
  const shared = (d: DrawItem) => isPlanCoverItem(d.key) && FURNITURE.has(it.kind);
  const own = (d: DrawItem) =>
    d.group === HATCH_GROUP ? model : (d.kind === it.kind && !foreign(d.key)) || shared(d);
  const items = DRAW_ITEMS.filter((d) => own(d) && isItemKey(d.key)).map((d) => {
    const { why, ...state } = g.itemState(d.key as ItemKey);
    return {
      ...state,
      ...(hidden ? { visible: false } : {}),
      label: d.label,
      group: d.group,
      hasLine: d.line !== undefined,
      why: hidden ? { ...why, visible: hidden } : why,
    };
  });
  const sliced = g.cut();
  const cut = sliced === g || hidden ? {} : { cut: { effect: sliced.effect, why: sliced.why } };
  return { kind: it.kind, effect, why, items, ...cut };
}

export { hasOwnGraphics } from '../rules/graphic-facts.ts';

export const elementGraphics = defineQuery<{ elementId: string; viewId: string }, unknown>({
  name: 'element.graphics',
  label: 'Grafika prvku a proč',
  description:
    'Výsledná grafika prvku nebo anotace v pohledu (viditelnost, pera, barva a typ čáry, výplň, šrafa, ' +
    'konce stěn, značka osy) a ke každé vlastnosti důvod: patro 1–6 (materiál a kategorie, styl, ' +
    'pravidla, úprava pohledu, přepis prvku, přepis v pohledu) a název pravidla nebo stylu. Pro všechny ' +
    'druhy: stěna, deska, střecha, trám, schodiště, zábradlí, otvor, místnost, elektro, kóty, značky, 2D ' +
    'kresba, značka řezu; viewId = půdorys, řez, pohled nebo 3D pohled (kóty a popisy v řezu: id řezu). Krov, vikýř a skupina ' +
    'vlastní grafiku nemají (odpověď to řekne). items = položky kresby tohoto druhu prvku (display.items) ' +
    's hodnotou u tohoto prvku (vidět, pero, typ čáry, barva, volby) a důvodem každé vlastnosti. ' +
    'cut = grafika řezané části prvku, když ji některé pravidlo pohledu odlišuje (podmínka part).',
  group: 'Zobrazení',
  params: S.object({ elementId: S.id, viewId: S.id }, ['elementId', 'viewId']),
  run(m, p) {
    const view =
      m.views[p.viewId] ??
      m.sections[p.viewId] ??
      m.views3d[p.viewId] ??
      fail('not-found', `Pohled ${p.viewId} neexistuje`);
    return elementGraphicsData(m, view, p.elementId);
  },
});
