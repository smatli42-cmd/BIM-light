// Úprava kusu předmětu (návrh volného nábytku 5): parametry, poloha, typ téže šablony, uložení a osazení do desky.
import type { Vec2 } from '../../geometry/index.ts';
import type { Id } from '../../ids/index.ts';
import type { Item, ItemParams } from '../../item/types.ts';
import { STATUSES, type Model, type Status } from '../../model/types.ts';
import { keptCorner } from '../../item/face-fields.ts';
import { itemTemplateOf } from '../../item/frame.ts';
import { followFaces } from '../../item/mount-follow.ts';
import { betweenOf, faceOf, isUpright, type BetweenMount, type FaceMount } from '../../item/mount-types.ts';
import { S } from '../schema.ts';
import { defineCommand, fail, type CommandContext } from '../types.ts';
import { checkedParams, GROUP, itemOf, itemTypeOf, PARAMS_SCHEMA, putItem } from './shared.ts';
import { riseOf } from '../../fixture/follow.ts';
import { MATERIALS_SCHEMA, redressed } from './dress.ts';
import { withMount } from './mount.ts';
import { faceMountFor } from './mount-face.ts';
import { MOUNT_SCHEMA, type MountParam } from './mount-schema.ts';
import { checkSeated, seatingNotes, SEATING_SCHEMA, typeSeated } from './seating.ts';
import type { TemplateTakes } from '../../item-template/custom-types.ts';
import type { Seating } from '../../item/seating/index.ts';
import { sourceKey, typeTemplate } from '../../item/template-for.ts';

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
