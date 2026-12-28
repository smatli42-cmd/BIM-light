// Kusy předmětů (návrh volného nábytku 5): vložení podle typu nebo rovnou ze šablony (typ se založí, nebo se
// použije existující typ téže šablony), úprava parametrů a polohy kusu, smazání. Parametry nese kus
// (rozhodnutí uživatele 2026-12-12), typ dává výchozí sadu.
import { nextFurnitureMark } from '../../furniture/marks.ts';
import type { Vec2 } from '../../geometry/index.ts';
import type { Id } from '../../ids/index.ts';
import type { Item, ItemParams } from '../../item/types.ts';
import { STATUSES, type Model, type Status } from '../../model/types.ts';
import { nicheProblem } from '../../appliance/host.ts';
import { slidingClash } from '../../appliance/sliding-clash.ts';
import { keptCorner } from '../../item/face-fields.ts';
import { faceUnder, itemCentre } from '../../item/face-frame.ts';
import { itemTemplateOf } from '../../item/frame.ts';
import { defaultFaceSide, hangsUnder, hoodElevation } from '../../item/place-default.ts';
import { followFaces } from '../../item/mount-follow.ts';
import { betweenOf, faceOf, isUpright, type BetweenMount, type FaceMount } from '../../item/mount-types.ts';
import { libraryTemplate } from '../cabinet/part-type.ts';
import { cabinetOf } from '../cabinet/shared.ts';
import { storeyOf, wallOf } from '../lookup.ts';
import { S } from '../schema.ts';
import { defineCommand, fail, type CommandContext } from '../types.ts';
import {
  checkedParams,
  GROUP,
  itemOf,
  itemTypeOf,
  PARAMS_SCHEMA,
  putItem,
  TEMPLATE_SCHEMA,
} from './shared.ts';
import type { ArraySpec } from '../../item/face-array.ts';
import type { AlongParam } from '../../fixture/along.ts';
import { riseOf } from '../../fixture/follow.ts';
import { ALONG_SCHEMA, itemAlong } from './along.ts';
import { arrayed, ARRAY_FIELDS } from './array.ts';
import { dressed, MATERIALS_SCHEMA, redressed } from './dress.ts';
import { byHand, withMount } from './mount.ts';
import { faceMountFor } from './mount-face.ts';
import { MOUNT_SCHEMA, type MountParam } from './mount-schema.ts';
import { checkSeated, seatingNotes, SEATING_SCHEMA, typeSeated } from './seating.ts';
import { newItemType } from './types.ts';
import type { TemplateTakes } from '../../item-template/custom-types.ts';
import type { Seating } from '../../item/seating/index.ts';
import { typeFunction } from '../../item/functions.ts';
import { sourceKey, sourceOf, typeTemplate } from '../../item/template-for.ts';

interface PlaceParams {
  typeId?: Id;
  template?: string;
  storeyId?: Id;
  point?: Vec2;
  mount?: MountParam;
  along?: AlongParam;
  rotation?: number;
  mirrored?: boolean;
  elevation?: number;
  params?: ItemParams;
  status?: Status;
  seating?: Seating;
  array?: ArraySpec;
  materials?: Readonly<Record<string, Id>>;
}

/** Typ pro vložení: zadaný, první typ šablony v projektu, nebo nový ze šablony. */
function typeFor(model: Model, p: PlaceParams, ctx: CommandContext) {
  const got = anyTypeFor(model, p, ctx);
  if (byHand(p.mount))
    return typeSeated(got.model, got.type, p.seating, ctx.newId, !model.itemTypes[got.type.id]);
  // Úchytka čela (J5) se samostatně nevkládá – drží ji pravidlo pole čel skříně.
  if (typeTemplate(got.model, got.type).front)
    fail(
      'invalid-params',
      'Úchytka se nevkládá samostatně – nastav ji čelům skříně (cabinet.setSpace › handle)',
    );
  const { part, panel } = typeTemplate(got.model, got.type);
  if (part && !panel)
    fail(
      'invalid-params',
      part.mount === 'tableBase'
        ? 'Podnož stolu se nevkládá samostatně – vyber ji stolu (cabinet.setTable › basePart)'
        : 'Podpěra se nevkládá samostatně – dej ji polici (cabinet.addFitting › part)',
    );
  return typeSeated(got.model, got.type, p.seating, ctx.newId, !model.itemTypes[got.type.id]);
}

function anyTypeFor(model: Model, p: PlaceParams, ctx: CommandContext) {
  if (p.typeId) return { model, type: itemTypeOf(model, p.typeId) };
  if (!p.template) return fail('invalid-params', 'typeId nebo template: předmět potřebuje typ nebo šablonu');
  // Díl z knihovny dílů (PART_LIBRARY) se do projektu přidá sám.
  const { model: m, id } = sourceOf(model, p.template)
    ? { model, id: p.template }
    : libraryTemplate(model, ctx, p.template);
  const src = sourceOf(m, id);
  const have = src && Object.values(m.itemTypes).find((t) => sourceKey(t.source) === sourceKey(src));
  return have ? { model: m, type: have } : newItemType(m, ctx, id, {});
}

export const itemPlace = defineCommand<PlaceParams>({
  name: 'item.place',
  label: 'Vložit předmět',
  description:
    'Vloží předmět (volný nábytek: židle, stůl, pohovka, postel; vybavení: radiátor – topení pod stolem či ' +
    'pultem, tiskárna; zařizovací předměty: závěsné umyvadlo washbasin, umyvadlo na desku washbasinTop (samo dosedne na pracovní desku a vyřízne ' +
    'otvor odpadu), WC kombi wc, závěsné WC wcWall, bidet bidetWall / bidet, dvojumyvadlo washbasinDouble, oválné umyvadlo zapuštěné do desky washbasinInset, dřez s odkapem do desky kitchenSink (drainer = Vpravo / Vlevo / Bez), výlevka slopSink, pračka washer (stack 1 = na ní sušička), sušička dryer, otopný žebřík towelRadiator, vana bathtub, volná bathtubFree a rohová bathtubCorner, sprcha do rohu se žlabem shower a s vaničkou showerTray (params pane = Pevná / S dveřmi / Bez, tap = Boční / Zadní / Bez; v pravém rohu se zrcadlí sama), zástěna showerScreen, baterie na stěnu tapWall a podomítková tapConcealed (axis = výška, shower 1 = s hlavicí head), stojánková baterie do desky tapDeck; doplňky stolu: průchodka grommet, blok zásuvek powerBlock, zásuvka pod deskou ' +
    'deskDrawer, kabelový žlab cableTray; spotřebiče) podle typu typeId, nebo ze šablony template ' +
    '(použije typ šablony v projektu, jinak ho založí). point = střed zadní hrany, rotation = natočení čela ' +
    '(0 = čelo k −y, ° proti směru hodin), mirrored = zrcadlově. params přepíšou výchozí parametry typu jen ' +
    'u tohoto kusu (typ se nemění). Spotřebič (oven, dishwasher…) jde s mount = { kind: "slot", cabinetId, ' +
    'path } do přihrádky skříně: poloha a podlaží z přihrádky (storeyId a point netřeba), přihrádka bez polic ' +
    's čelem none, u integrovaného spotřebiče (myčka, lednice) integrated. Bez path = klik do skříňky: ' +
    'nejnižší volná přihrádka, kam se vejde; bez volné přihrádky stojí volně v point (s hláškou). ' +
    'mount = { kind: "face", side, host } položí kus na plochu (dřez a mikrovlnka na pracovní desku, ' +
    'předmět na desku stolu, digestoř pod horní skříňku s side bottom): střed kusu v point musí ležet ' +
    'na ploše, výšku dá plocha (elevation se nezadává), kus pak jde s deskou; host chybí = plocha pod ' +
    'point (nebo střed u, v v ploše či vzdálenosti edges místo point). Čalouněný panel (cushionPanel, vlastní ' +
    'šablona s uložením upholstery) jde na kterýkoli dílec, stěnu i mezi dvě skříně (mount between) – jen s mount, ' +
    'bez point, a smí plochu přesahovat; díl nábytku (cabinet.partTemplates: úchytka, konzole, ozdoba) jde s mount ' +
    'face a host na kterýkoli dílec, vzor knihovny se přidá sám; víc stejných najednou = item.array. Bez mount: dřez, varná deska, průchodka a blok zásuvek ' +
    '(model s dílem výřez) se samy položí na plochu pod sebou a vyříznou v ní výřez (bez plochy = chyba; ' +
    'výřez přes hranu plochy = chyba; volně jen s mount free – pak bez výřezu); zásuvka pod deskou a kabelový ' +
    'žlab visí pod deskou stolu pod sebou; vestavná digestoř pod horní ' +
    'skříňkou visí na jejím spodním líci. Komínová digestoř bez elevation: spodek 650 mm nad pracovní ' +
    'deskou pod ní, jinak 1 500 mm; radiátor 150 mm. seating = osazení do desky (umyvadlo, dřez): použije typ ' +
    's tímto osazením, nebo založí jeho kopii; náraz do dílců skříňky hlásí notes. along = zařizovací předmět zády ' +
    'ke stěně s mírou na osu (umyvadlo, WC, vana, sprcha, baterie, radiátor), místo point a mount; storeyId netřeba. Vrací id předmětu.',
  group: GROUP,
  examples: [
    { template: 'chair', storeyId: 'STOREY_ID', point: { x: 1000, y: 2000 }, rotation: 180 },
    { template: 'wcWall', along: { wall: 'WALL_ID', from: 'left', axis: 450 } },
  ],
  params: S.object(
    {
      typeId: S.id,
      template: TEMPLATE_SCHEMA,
      storeyId: S.id,
      point: S.point,
      rotation: S.number('natočení čela (°), výchozí 0 = čelo k −y'),
      mirrored: { type: 'boolean', description: 'zrcadlově (područka, přehyb přikrývky na druhé straně)' },
      elevation: S.number('spodek nad podlahou (mm), výchozí 0'),
      params: PARAMS_SCHEMA,
      status: S.enumOf(STATUSES, 'stav: existing / demolished / new; výchozí new'),
      mount: MOUNT_SCHEMA,
      along: ALONG_SCHEMA,
      seating: SEATING_SCHEMA,
      materials: MATERIALS_SCHEMA,
      array: { ...S.object(ARRAY_FIELDS, []), description: 'řada nebo mřížka na ploše (jako item.array)' },
    },
    [],
  ),
  run(model, p, ctx) {
    if (p.along && p.mount)
      fail('invalid-params', 'along a mount: zadej jen jedno, along předmět na stěnu uchytí');
    const r = dressed(typeFor(model, p, ctx), ctx, p.materials);
    const notes: string[] = [];
    const storeyId = placeStorey(model, p);
    const point = p.point ?? (p.along || hasPlace(p.mount) ? { x: 0, y: 0 } : undefined);
    if (!storeyId || !point)
      fail('invalid-params', 'storeyId a point: předmět potřebuje podlaží a bod (nebo mount s hostitelem)');
    storeyOf(model, storeyId);
    const it: Item = {
      id: ctx.newId(),
      category: 'furniture',
      discipline: 'architecture',
      status: p.status ?? 'new',
      variant: ctx.variant,
      typeId: r.type.id,
      storeyId,
      ...(typeFunction(r.type) === 'furniture' && { mark: nextFurnitureMark(r.model, 'item') }),
      point: { x: point.x, y: point.y },
      rotation: p.rotation ?? 0,
      mirrored: p.mirrored ?? false,
      elevation: p.elevation ?? 0,
      params: checkedParams(typeTemplate(r.model, r.type), r.type.params, p.params),
    };
    const placed = p.elevation === undefined ? { ...it, elevation: defaultElevation(r.model, it) } : it;
    const mount = p.along ? undefined : (p.mount ?? autoMount(r.model, placed, p.elevation !== undefined));
    if (!p.mount && mount?.kind === 'face' && p.elevation !== undefined)
      notes.push('Předmět leží na ploše, výšku dává plocha; zadaná výška platí jen s mount { kind: "free" }');
    const out = mount
      ? withMount(r.model, placed, mount, ctx, notes, {
          at: p.point,
          here: !!p.point,
          height: p.elevation !== undefined,
        })
      : putItem(r.model, p.along ? alongPlaced(r.model, placed, p) : placed);
    const niche = nicheProblem(out, out.items[it.id] as Item);
    if (niche) notes.push(niche);
    const doors = slidingClash(out, out.items[it.id] as Item);
    if (doors) notes.push(doors);
    notes.push(...seatingNotes(out, [it.id]));
    const row = p.array && arrayed(out, out.items[it.id] as Item, p.array, ctx);
    return {
      ...{ model: row?.model ?? out, created: [it.id, ...(row?.created ?? [])] },
      ...(notes.length && { notes }),
    };
  },
});

/** Kus u stěny; zadané zrcadlení má přednost před tím podle rohu (sprcha). */
function alongPlaced(m: Model, it: Item, p: PlaceParams): Item {
  const at = p.along ? itemAlong(m, it, p.along, p.point) : it;
  return p.mirrored === undefined ? at : { ...at, mirrored: p.mirrored };
}

/** Uložení, které polohu určí samo (přihrádka, zadaná plocha, mezi skříněmi) – bod netřeba. */
const hasPlace = (m?: MountParam) => !!m && m.kind !== 'free' && (m.kind !== 'face' || !!m.host);

/** Podlaží nového kusu: zadané, jinak podle skříně (přihrádka) nebo hostitele plochy. */
function placeStorey(m: Model, p: PlaceParams): Id | undefined {
  if (p.along) return wallOf(m, p.along.wall).storeyId;
  if (p.storeyId) return p.storeyId;
  if (p.mount?.kind === 'slot') return cabinetOf(m, p.mount.cabinetId).storeyId;
  if (p.mount?.kind === 'between') return p.mount.cabinets && cabinetOf(m, p.mount.cabinets[0]).storeyId;
  const h = p.mount?.kind === 'face' ? p.mount.host : undefined;
  if (!h) return undefined;
  if ('board' in h) return cabinetOf(m, h.board[0]).storeyId;
  if ('behind' in h) return cabinetOf(m, h.behind).storeyId;
  return 'wall' in h ? wallOf(m, h.wall).storeyId : m.worktops[h.worktop]?.storeyId;
}

/** Výška nového kusu bez zadané výšky: komínová digestoř nad pracovní deskou, jinak výška šablony. */
function defaultElevation(m: Model, it: Item): number {
  const t = m.itemTypes[it.typeId];
  const own = (t && typeTemplate(m, t).elevation) ?? 0;
  return hoodElevation(m, it) ?? own;
}

/** Uložení kusu bez `mount` (Rozhodl Code J2 2, 5): dřez a varná deska na ploše pod sebou, jinak volně. */
function autoMount(m: Model, it: Item, height: boolean): MountParam | undefined {
  const side = defaultFaceSide(m, it, height);
  const must = side === 'top' || hangsUnder(m, it);
  if (!must || faceUnder(m, it.storeyId, itemCentre(m, it), 'top'))
    return side ? { kind: 'face', side } : undefined;
  return fail(
    'invalid',
    'Pod předmětem není žádná plocha (pracovní deska, deska stolu nebo strop skříňky) – dřez, varná deska, ' +
      'průchodka a blok zásuvek na ní leží a vyříznou v ní výřez, zásuvka a žlab pod ní visí; volně jen ' +
      's mount { kind: "free" }',
  );
}

interface UpdateParams {
  itemId: Id;
  params?: ItemParams;
  point?: Vec2;
  rotation?: number;
  mirrored?: boolean;
  elevation?: number;
  typeId?: Id;
  status?: Status;
  mount?: MountParam;
  seating?: Seating;
  materials?: Readonly<Record<string, Id>>;
}

function updateItem(model: Model, p: UpdateParams, ctx: CommandContext): { model: Model; notes?: string[] } {
  const it = itemOf(model, p.itemId);
  const type = itemTypeOf(model, it.typeId);
  if (p.typeId && sourceKey(itemTypeOf(model, p.typeId).source) !== sourceKey(type.source))
    fail('invalid-params', 'typeId: jiný typ musí být ze stejné šablony');
  // Nové míry nebo typ prošly kontrolou šablony → chyba po změně šablony (stale) mizí (navrh-p2b 4.4).
  const { stale: _stale, ...fresh } = it;
  const next: Item = {
    ...(p.params || p.typeId ? fresh : it),
    ...(p.params && { params: checkedParams(typeTemplate(model, type), it.params, p.params) }),
    ...(p.point && { point: { x: p.point.x, y: p.point.y } }),
    ...(p.rotation !== undefined && { rotation: p.rotation }),
    ...(p.mirrored !== undefined && { mirrored: p.mirrored }),
    ...(p.elevation !== undefined && { elevation: p.elevation }),
    ...(p.typeId && { typeId: p.typeId }),
    ...(p.status && { status: p.status }),
  };
  if (p.mount) {
    const notes: string[] = [];
    const out = withMount(model, next, p.mount, ctx, notes, {
      ...{ at: next.point, except: it.id, stands: true },
      here: !!p.point,
      height: p.elevation !== undefined,
    });
    return { model: out, ...(notes.length && { notes }) };
  }
  const face = faceOf(it);
  if (face) return { model: putItem(model, { ...next, mount: slid(model, it, next, face, p) }) };
  const between = betweenOf(it);
  const own = between && ownWidth(between, typeTemplate(model, type).panel?.takes, p.params);
  return {
    model: putItem(model, own ? { ...next, mount: own } : next),
    ...(own && own.fit === 'none' && { notes: [OWN_WIDTH] }),
  };
}

const OWN_WIDTH =
  'Šířka panelu je teď vlastní a mezeře mezi skříněmi se nepřizpůsobí – zpět podle mezery mount { kind: "between", fit: "width" }';

/** Přepsaná míra panelu mezi skříněmi platí: šířka přestane jít z mezery, u fit both i druhý rozměr. */
function ownWidth(
  b: BetweenMount,
  takes: TemplateTakes | undefined,
  p: ItemParams = {},
): BetweenMount | undefined {
  const set = (key: string | undefined) => !!key && p[key] !== undefined;
  if (b.fit !== 'none' && set(takes?.width)) return { ...b, fit: 'none' };
  return b.fit === 'both' && set(takes?.height) ? { ...b, fit: 'width' } : undefined;
}

/** Uložení po změně kusu na ploše (Rozhodl Code 6): posun mimo plochu je chyba, ne tiché uvolnění. */
function slid(m: Model, it: Item, next: Item, face: FaceMount, p: UpdateParams): FaceMount {
  // Panel: přidaná pole ani jiná míra nehnou levým horním rohem (maketa menu nábytku 4.9).
  const still = !p.point && p.rotation === undefined && p.elevation === undefined;
  if (p.params && still && itemTemplateOf(m, next)?.panel) return keptCorner(m, it, next, face);
  if (!isUpright(face.side)) {
    if (p.elevation !== undefined)
      fail('invalid', 'elevation: předmět leží na ploše – výšku dává plocha; nejdřív mount { kind: "free" }');
    const moved = p.point || p.rotation !== undefined || p.params;
    return moved ? faceMountFor(m, next, face.host, face.side) : face;
  }
  if (p.rotation !== undefined)
    fail('invalid', 'rotation: předmět je na svislé ploše – v ní ho otočí mount { kind: "face", angle }');
  // Nové míry drží střed kusu na místě; bod a výška spodku ho posunou.
  if (!p.point && p.elevation === undefined) return face;
  const at = faceMountFor(m, next, face.host, face.side);
  const v = face.v + riseOf(m, m, it, next);
  return p.elevation === undefined ? { ...at, v } : p.point ? at : { ...at, u: face.u };
}

/**
 * Osazení jen tohoto kusu: kus přejde na typ, který se od dnešního liší jen osazením (najde se, nebo se založí
 * kopie s dalším označením); dnešní typ a jeho ostatní kusy se nemění.
 */
function updateSeated(model: Model, p: UpdateParams & { seating: Seating }, ctx: CommandContext) {
  const { seating, typeId, ...rest } = p;
  const first = typeId ? updateItem(model, { itemId: p.itemId, typeId }, ctx).model : model;
  const it = itemOf(first, p.itemId);
  const r = typeSeated(first, itemTypeOf(first, it.typeId), seating, ctx.newId);
  // Typ se liší jen osazením: chyba kusu po změně šablony (stale) zůstane, míry se tím neověřily.
  const res = updateItem(putItem(r.model, { ...it, typeId: r.type.id }), rest, ctx);
  checkSeated(res.model, (it) => it.id === p.itemId);
  const notes = [...(res.notes ?? []), ...seatingNotes(followFaces(model, res.model), [p.itemId])];
  return { model: res.model, ...(notes.length && { notes }) };
}

export const itemUpdate = defineCommand<UpdateParams>({
  name: 'item.update',
  label: 'Upravit předmět',
  description:
    'Změní parametry kusu předmětu (rozměry, počet židlí…; jen tento kus, typ zůstává), polohu, natočení, ' +
    'zrcadlení, výšku nebo stav. typeId přepne kus na jiný typ téže šablony (parametry kusu se ponechají). ' +
    'mount = { kind: "slot", cabinetId, path } přesune spotřebič do přihrádky skříně (bez path vybere ' +
    'přihrádku sama), { kind: "face", side, host } položí kus na plochu (host chybí = plocha pod kusem), ' +
    '{ kind: "free" } kus uvolní (stojí dál na místě). Kus na ploše: point a rotation ho posunou po ploše ' +
    '(střed mimo plochu = chyba), výšku dává plocha (elevation jen na svislé ploše a mezi skříněmi); mount bez host ' +
    'mění jen polohu nebo angle na dosavadní ploše, mount s jiným host kus přesune; v přihrádce řídí polohu ' +
    'přihrádka. seating = osazení do desky (na desku / zapuštěné / pod desku) jen u tohoto kusu: kus přejde na ' +
    'typ s tímto osazením (najde se, nebo se založí kopie typu), ostatní kusy zůstanou; pro všechny kusy typu ' +
    'slouží itemType.update › seating.',
  group: GROUP,
  params: S.object(
    {
      itemId: S.id,
      params: PARAMS_SCHEMA,
      point: S.point,
      rotation: S.number('natočení čela (°)'),
      mirrored: { type: 'boolean', description: 'zrcadlově' },
      elevation: S.number('spodek nad podlahou (mm)'),
      typeId: S.id,
      status: S.enumOf(STATUSES, 'stav: existing / demolished / new'),
      mount: MOUNT_SCHEMA,
      seating: SEATING_SCHEMA,
      materials: MATERIALS_SCHEMA,
    },
    ['itemId'],
  ),
  run: (given, { materials, ...p }, ctx) => {
    const model = materials ? redressed(given, p.itemId, materials, ctx) : given;
    return p.seating ? updateSeated(model, { ...p, seating: p.seating }, ctx) : updateItem(model, p, ctx);
  },
});

export const itemDelete = defineCommand<{ itemIds: Id[] }>({
  name: 'item.delete',
  label: 'Smazat předměty',
  description:
    'Smaže předměty itemIds (typy zůstanou v projektu). Totéž umí selection.delete s klíčem itemIds.',
  group: GROUP,
  params: S.object({ itemIds: { type: 'array', items: S.id, minItems: 1 } }, ['itemIds']),
  run(model, { itemIds }) {
    for (const id of itemIds) itemOf(model, id);
    const items = Object.fromEntries(Object.entries(model.items).filter(([id]) => !itemIds.includes(id)));
    return { model: { ...model, items } };
  },
});
