// Kusy předmětů (návrh volného nábytku 5): vložení podle typu nebo rovnou ze šablony (typ se založí, nebo se
// použije existující typ téže šablony), úprava parametrů a polohy kusu, smazání. Parametry nese kus
// (rozhodnutí uživatele 2026-12-12), typ dává výchozí sadu.
import { nextFurnitureMark } from '../../furniture/marks.ts';
import type { Vec2 } from '../../geometry/index.ts';
import type { Id } from '../../ids/index.ts';
import type { Item, ItemParams } from '../../item/types.ts';
import { STATUSES, type Model, type Status } from '../../model/types.ts';
import { nicheProblem } from '../../appliance/host.ts';
import { faceFrame, faceUnder, itemCentre } from '../../item/face-frame.ts';
import { defaultFaceSide, hangsUnder, hoodElevation } from '../../item/place-default.ts';
import { followFaces } from '../../item/mount-follow.ts';
import { faceOf } from '../../item/mount-types.ts';
import { cabinetOf } from '../cabinet/shared.ts';
import { storeyOf } from '../lookup.ts';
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
import { faceMountFor, MOUNT_SCHEMA, withMount, type MountParam } from './mount.ts';
import { checkSeated, seatingNotes, SEATING_SCHEMA, typeSeated } from './seating.ts';
import { newItemType } from './types.ts';
import type { Seating } from '../../item/seating/index.ts';
import { typeFunction } from '../../item/functions.ts';
import { sourceKey, sourceOf, typeTemplate } from '../../item/template-for.ts';

interface PlaceParams {
  typeId?: Id;
  template?: string;
  storeyId?: Id;
  point?: Vec2;
  mount?: MountParam;
  rotation?: number;
  mirrored?: boolean;
  elevation?: number;
  params?: ItemParams;
  status?: Status;
  seating?: Seating;
}

/** Typ pro vložení: zadaný, první typ šablony v projektu, nebo nový ze šablony. */
function typeFor(model: Model, p: PlaceParams, ctx: CommandContext) {
  const got = anyTypeFor(model, p, ctx);
  // Úchytka čela (J5) se samostatně nevkládá – drží ji pravidlo pole čel skříně.
  if (typeTemplate(got.model, got.type).front)
    fail(
      'invalid-params',
      'Úchytka se nevkládá samostatně – nastav ji čelům skříně (cabinet.setSpace › handle)',
    );
  const part = typeTemplate(got.model, got.type).part;
  if (part)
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
  const src = sourceOf(model, p.template);
  const have = src && Object.values(model.itemTypes).find((t) => sourceKey(t.source) === sourceKey(src));
  return have ? { model, type: have } : newItemType(model, ctx, p.template, {});
}

export const itemPlace = defineCommand<PlaceParams>({
  name: 'item.place',
  label: 'Vložit předmět',
  description:
    'Vloží předmět (volný nábytek: židle, stůl, pohovka, postel; vybavení: radiátor – topení pod stolem či ' +
    'pultem, tiskárna; zařizovací předměty: závěsné umyvadlo washbasin, umyvadlo na desku washbasinTop (samo dosedne na pracovní desku a vyřízne ' +
    'otvor odpadu), WC kombi wc, závěsné WC wcWall, vana bathtub; doplňky stolu: průchodka grommet, blok zásuvek powerBlock, zásuvka pod deskou ' +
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
    'point (nebo střed u, v v ploše místo point). Bez mount: dřez, varná deska, průchodka a blok zásuvek ' +
    '(model s dílem výřez) se samy položí na plochu pod sebou a vyříznou v ní výřez (bez plochy = chyba; ' +
    'výřez přes hranu plochy = chyba; volně jen s mount free – pak bez výřezu); zásuvka pod deskou a kabelový ' +
    'žlab visí pod deskou stolu pod sebou; vestavná digestoř pod horní ' +
    'skříňkou visí na jejím spodním líci. Komínová digestoř bez elevation: spodek 650 mm nad pracovní ' +
    'deskou pod ní, jinak 1 500 mm; radiátor 150 mm. seating = osazení do desky (umyvadlo, dřez): použije typ ' +
    's tímto osazením, nebo založí jeho kopii; náraz do dílců skříňky hlásí notes. Vrací id předmětu.',
  group: GROUP,
  examples: [{ template: 'chair', storeyId: 'STOREY_ID', point: { x: 1000, y: 2000 }, rotation: 180 }],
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
      seating: SEATING_SCHEMA,
    },
    [],
  ),
  run(model, p, ctx) {
    const r = typeFor(model, p, ctx);
    const notes: string[] = [];
    const storeyId = placeStorey(model, p);
    const point = p.point ?? (p.mount?.kind === 'slot' || hasUv(p.mount) ? { x: 0, y: 0 } : undefined);
    if (!storeyId || !point)
      fail('invalid-params', 'storeyId a point: předmět potřebuje podlaží a bod (nebo mount slot)');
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
    const mount = p.mount ?? autoMount(r.model, placed, p.elevation !== undefined);
    if (!p.mount && mount?.kind === 'face' && p.elevation !== undefined)
      notes.push('Předmět leží na ploše, výšku dává plocha; zadaná výška platí jen s mount { kind: "free" }');
    const out = mount
      ? withMount(r.model, placed, mount, ctx, notes, { at: p.point })
      : putItem(r.model, placed);
    const niche = nicheProblem(out, out.items[it.id] as Item);
    if (niche) notes.push(niche);
    notes.push(...seatingNotes(out, [it.id]));
    return { model: out, created: [it.id], ...(notes.length && { notes }) };
  },
});

/** Uložení na ploše zadané středem (u, v) – bod netřeba. */
const hasUv = (m?: MountParam) => m?.kind === 'face' && m.u !== undefined && m.v !== undefined;

/** Podlaží nového kusu: zadané, jinak podle skříně (přihrádka) nebo hostitele plochy. */
function placeStorey(m: Model, p: PlaceParams): Id | undefined {
  if (p.storeyId) return p.storeyId;
  if (p.mount?.kind === 'slot') return cabinetOf(m, p.mount.cabinetId).storeyId;
  if (p.mount?.kind === 'face' && p.mount.host)
    return faceFrame(m, p.mount.host, p.mount.side ?? 'top')?.storeyId;
  return undefined;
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
    const out = withMount(model, next, p.mount, ctx, notes, { at: next.point, except: it.id });
    return { model: out, ...(notes.length && { notes }) };
  }
  const face = faceOf(it);
  if (!face) return { model: putItem(model, next) };
  if (p.elevation !== undefined)
    fail('invalid', 'elevation: předmět leží na ploše – výšku dává plocha; nejdřív mount { kind: "free" }');
  // Posun po ploše (Rozhodl Code 6): střed mimo plochu je chyba, ne tiché uvolnění.
  const moved = p.point || p.rotation !== undefined || p.params;
  const mount = moved ? faceMountFor(model, next, face.host, face.side) : face;
  return { model: putItem(model, { ...next, mount }) };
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
    '(střed mimo plochu = chyba), výšku dává plocha (elevation jen po uvolnění); v přihrádce řídí polohu ' +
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
    },
    ['itemId'],
  ),
  run: (model, p, ctx) =>
    p.seating ? updateSeated(model, { ...p, seating: p.seating }, ctx) : updateItem(model, p, ctx),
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
