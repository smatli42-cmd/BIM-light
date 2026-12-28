// Dotazy na předměty – volný nábytek (návrh volného nábytku 5): šablony s parametry a rozsahy, seznam typů
// a kusů. AI vidí totéž co info box (základ 15).
import { S } from '../commands/schema.ts';
import { fail } from '../commands/types.ts';
import { itemCutouts } from '../cutout/follow.ts';
import { itemShape } from '../item/frame.ts';
import { typeSymbol } from '../item/symbol.ts';
import { sourceKey, templateFor, typeTemplate } from '../item/template-for.ts';
import { typeIfcClass } from '../item/functions.ts';
import { TEMPLATES } from '../item/templates/index.ts';
import { aboveFixed, defaultAbove, maxAbove, seatingClashes, seatingOf } from '../item/seating/index.ts';
import { fullParams, type ItemTemplate } from '../item/templates/index.ts';
import type { ItemParams, ItemType, SymbolDetail } from '../item/types.ts';
import type { Model } from '../model/types.ts';
import { defineQuery } from './types.ts';

const matName = (m: Model, id: string | null) => (id ? (m.materials[id]?.name ?? null) : null);
const ifcOf = (c: string | null, p: string) => (c ? `${c}.${p}` : null);

/** Povolená osazení šablony pro míry kusu (item.templates, item.list). */
function seatingFacts(t: ItemTemplate, p: ItemParams) {
  if (!t.seating) return undefined;
  const above = aboveFixed(t, p) ? {} : { above: defaultAbove(t, p), maxAbove: maxAbove(t, p) };
  return { kinds: t.seating.kinds, default: t.seating.kinds[0], ...above };
}

export const itemTemplates = defineQuery<Record<string, never>, unknown>({
  name: 'item.templates',
  label: 'Šablony předmětů',
  description:
    'Šablony předmětů – vestavěné a vlastní šablony projektu (custom: true, definici ukáže itemTemplate.get): ' +
    'id (pro itemType.create / item.place template), název, předpona označení, parametry (key, label, ' +
    'default, min, max, options, unit), role materiálů, u vlastních mounts (povolená uložení); front: true = úchytka čela skříně (madlo, knoflík, lišta – nevkládá se, nastaví ji cabinet.setSpace › handle), part = díl nábytku (front, tableBase, shelfSupport; viz cabinet.partTemplates); ' +
    'seating = osazení do desky nábytku: kinds (povolené volby top = na desku, recessed = zapuštěné, under = pod ' +
    'desku), default, above = výchozí a maxAbove = největší výška nad deskou při výchozích mírách (chybí = sedí ' +
    'pevně v rovině desky); šablona bez seating se do nábytku nezapouští.',
  group: 'Nábytek',
  params: S.object({}, []),
  run: (m: Model) =>
    [
      ...Object.values(TEMPLATES),
      ...Object.values(m.itemTemplates ?? {}).map((c) => templateFor(m, { custom: c.id })),
    ].map((t) => ({
      id: t.id,
      name: t.name,
      markPrefix: t.markPrefix,
      ifc: ifcOf(typeIfcClass(t), t.ifcPredefined),
      function: t.function ?? 'furniture',
      ...(t.appliance && { appliance: t.appliance }),
      params: t.params,
      roles: t.roles.map((r) => ({ key: r.key, label: r.label })),
      ...(t.custom && { custom: true, mounts: t.mounts ?? ['free'] }),
      ...(t.front && { front: true }),
      ...(t.part && { part: t.part.mount }),
      ...(t.seating && { seating: seatingFacts(t, fullParams(t)) }),
    })),
});

/** Platné osazení typu a povolené volby. */
function typeSeatingFacts(m: Model, t: ItemType) {
  const tpl = typeTemplate(m, t);
  const seat = seatingOf(tpl, t, t.params);
  return seat ? { seating: { ...seat, allowed: tpl.seating?.kinds } } : {};
}

export const itemList = defineQuery<{ storeyId?: string; itemId?: string }, unknown>({
  name: 'item.list',
  label: 'Předměty',
  description:
    'Typy předmětů (id, name, mark, template = klíč vestavěné šablony nebo id vlastní, params = výchozí ' +
    'pro nové kusy, materials role → materiál, planOrder = pořadí kusů typu v půdorysu, product = výrobce, kód a popis do výpisu, u spotřebiče výrobce a kód v appliance, seating = platné osazení do desky { kind, above } a allowed = ' +
    'povolené volby) a ' +
    'kusy (id, typeId, storeyId, point = střed zadní hrany, rotation, mirrored, elevation, params kusu, ' +
    'size = šířka × hloubka × výška podle šablony, mount = uložení: { kind: "free" } volně, { kind: "slot", ' +
    'cabinetId, path } v přihrádce skříně, { kind: "face", host, side, u, v, angle } na ploše pracovní ' +
    'desky (host.worktop, host.cabinet = skříňka pod kusem) nebo dílce (host.board = [skříň, dílec]; side = ' +
    'top / bottom / side = svislý vnější líc boku či čela) – u, v ' +
    'střed kusu v soustavě plochy; cutouts = všechny výřezy, které kus dělá v hostiteli (dřez, varná deska, ' +
    'průchodka, blok zásuvek): host, id, shape, width, depth, radius, x, y, angle v rovině hostitele; chybí = ' +
    'kus výřez nedělá); stale = kus po změně vlastní šablony neprošel kontrolou: message a starý tvar, ' +
    'který drží, dokud se míry nebo šablona neopraví); seatingClashes = dílce skříňky, do kterých zapuštěná část ' +
    'naráží (cabinetId, parts, depth, message).',
  group: 'Nábytek',
  params: S.object({ storeyId: S.id, itemId: S.id }, []),
  run: (m: Model, p) => ({
    types: Object.values(m.itemTypes).map((t) => ({
      id: t.id,
      name: t.name,
      mark: t.mark,
      ...(t.planOrder && { planOrder: t.planOrder }),
      template: sourceKey(t.source),
      function: t.function,

      ifc: typeIfcClass(t),

      ...(t.electroTypeId && { electroTypeId: t.electroTypeId }),
      params: t.params,
      ...typeSeatingFacts(m, t),
      ...(t.appliance && { appliance: t.appliance }),
      ...(t.product && { product: t.product }),
      materials: Object.fromEntries(
        Object.entries(t.materials).map(([r, id]) => [r, { id, name: matName(m, id) }]),
      ),
    })),
    items: Object.values(m.items)
      .filter((it) => (!p.storeyId || it.storeyId === p.storeyId) && (!p.itemId || it.id === p.itemId))
      .map((it) => {
        const s = itemShape(m, it);
        const cut = itemCutouts(m, it);
        const clashes = seatingClashes(m, { itemId: it.id });
        return {
          ...it,
          mount: it.mount ?? { kind: 'free' },
          size: s && { width: s.width, depth: s.depth, height: s.height },
          ...(clashes.length && { seatingClashes: clashes }),
          ...(cut && { cutouts: cut.cutouts.map((c) => ({ host: cut.host, ...c })) }),
        };
      }),
  }),
});

export const itemSymbol = defineQuery<{ typeId: string; detail: SymbolDetail }, unknown>({
  name: 'item.symbol',
  label: 'Značka typu předmětu',
  description:
    'Platná půdorysná značka typu předmětu pro podrobnost detail (coarse / medium / fine): custom = vlastní ' +
    '(itemType.setSymbol) nebo generovaná ze šablony, width × depth = velikost značky, shapes = tvary ' +
    '(line: points, closed, role; arc: center, r, from, to, role; fill: points) v soustavě předmětu.',
  group: 'Nábytek',
  params: S.object({ typeId: S.id, detail: S.enumOf(['coarse', 'medium', 'fine'], 'podrobnost') }, [
    'typeId',
    'detail',
  ]),
  run: (m: Model, p) => {
    const t = m.itemTypes[p.typeId] ?? fail('not-found', `Typ předmětu ${p.typeId} neexistuje`);
    return typeSymbol(t, p.detail, m);
  },
});
