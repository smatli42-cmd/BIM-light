// Příkazy: metody umístění prvků krovu v půdorysu (požadavek uživatele 2026-11-28; Archicad – vršek sloupu
// navázaný na prvek, trám s referenční osou): pozednice na zeď, sloupek bodem (spodek na desce / podlaží,
// vršek výškou nebo k prvku), krokev klikem do roviny střechy. Vaznice „pod krokvemi“ je beam.create s place.
import { defaultBeamType, typeEndCuts } from '../../beam/type-defaults.ts';
import { rafterThrough, wallPlateAxis } from '../../beam/place.ts';
import {
  BEAM_IFC,
  WALL_PLATE_ALIGNS,
  type Beam,
  type BeamPoint,
  type BeamRole,
  type WallPlateAlign,
} from '../../beam/types.ts';
import type { Vec2 } from '../../geometry/index.ts';
import { STATUSES, type Model, type Status } from '../../model/types.ts';
import { putElements } from '../../model/update.ts';
import { slabLevels } from '../../slab/geometry.ts';
import { pointInPolygon } from '../../selection/pick.ts';
import type { CommandContext } from '../types.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { beamTypeOf, checkAxis } from './shared.ts';

const STATUS = S.enumOf(STATUSES, 'stav: stávající / bourání / nový');

/** Nový trám (společné části metod umístění); konce bez vazby metody se zakončí podle typu. */
export function newBeam(
  m: Model,
  ctx: CommandContext,
  p: { storeyId: string; role: BeamRole; typeId?: string; status?: Status; start: BeamPoint; end: BeamPoint },
  extra: Partial<Beam> = {},
): Beam {
  const type = p.typeId ? beamTypeOf(m, p.typeId) : defaultBeamType(m, p.role);
  if (!type) fail('not-found', 'V projektu chybí výchozí typ trámu; zadej typeId');
  checkAxis(p.start, p.end);
  const beam: Beam = {
    id: ctx.newId(),
    ifcClass: BEAM_IFC[p.role].ifcClass,
    category: 'beam',
    discipline: 'structure',
    status: p.status ?? 'new',
    variant: ctx.variant,
    storeyId: p.storeyId,
    typeId: type.id,
    role: p.role,
    start: p.start,
    end: p.end,
    rotation: 0,
    vAlign: 'center',
    hAlign: 'center',
  };
  return { ...beam, ...typeEndCuts(m, beam, type), ...extra };
}

export const beamOnWall = defineCommand<{
  wallIds: string[];
  align?: WallPlateAlign;
  overhang?: number;
  typeId?: string;
  status?: Status;
}>({
  name: 'beam.onWall',
  label: 'Pozednice na zeď',
  description:
    'Pozednice na koruně přímých zdí wallIds: výška = vršek zdi (nadezdívka, bez střechy), spodní líc na ' +
    'koruně, v půdorysu k vnějšímu / vnitřnímu líci zdi nebo na střed (align, výchozí střed). Konec se zastaví ' +
    'o vnitřní líc vyšší navazující stěny (štít), overhang = přesah za ten líc do zdi (mm). Vazba se uloží – ' +
    'posun zdi nebo změna její výšky pozednici posune. Vrací id pozednic.',
  group: 'Krov',
  params: S.object(
    {
      wallIds: { type: 'array', items: S.id, minItems: 1 },
      align: S.enumOf(WALL_PLATE_ALIGNS, 'outer = k vnějšímu líci, inner = k vnitřnímu, center = střed'),
      overhang: S.number('přesah konce za vnitřní líc štítu do zdi (mm)', { minimum: 0 }),
      typeId: S.id,
      status: STATUS,
    },
    ['wallIds'],
  ),
  run(model, p, ctx) {
    const align = p.align ?? 'center';
    const out = p.wallIds.map((wallId) => {
      const w = model.elements[wallId];
      if (w?.category !== 'wall') fail('not-found', `Stěna ${wallId} neexistuje`);
      const type = p.typeId ? beamTypeOf(model, p.typeId) : defaultBeamType(model, 'wallplate');
      const ax = wallPlateAxis(model, wallId, align, type?.width ?? 140, p.overhang ?? 0);
      if (!ax) fail('invalid', 'Pozednice jde zatím jen na přímou zeď');
      const base = { storeyId: w.storeyId, role: 'wallplate' as const, start: ax.start, end: ax.end };
      return newBeam(
        model,
        ctx,
        { ...base, ...(p.typeId && { typeId: p.typeId }), ...(p.status && { status: p.status }) },
        {
          vAlign: 'bottom',
          place: { kind: 'wall', wallId, align, ...(p.overhang ? { overhang: p.overhang } : {}) },
        },
      );
    });
    return { model: putElements(model, out), created: out.map((b) => b.id) };
  },
});

/** Deska podlaží, na které sloupek stojí: nejvyšší pod bodem, která není nad jeho vrškem ani strop podkroví. */
function slabUnder(m: Model, storeyId: string, p: Vec2, top: number): string | null {
  const z = top + (m.storeys[storeyId]?.elevation ?? 0);
  const under = Object.values(m.elements)
    .filter((e) => e.category === 'slab')
    .filter((s) => s.storeyId === storeyId && s.slabFunction !== 'ceiling' && s.variant.kind === 'main')
    .filter((s) => pointInPolygon(p, s.outline) && slabLevels(m, s).top < z - 1)
    .sort((a, b) => slabLevels(m, b).top - slabLevels(m, a).top);
  return under[0]?.id ?? null;
}

export const beamPost = defineCommand<{
  storeyId: string;
  point: Vec2;
  height?: number;
  topId?: string;
  typeId?: string;
  status?: Status;
}>({
  name: 'beam.post',
  label: 'Sloupek',
  description:
    'Sloupek v bodě půdorysu: spodek na podlaží (na horním líci desky podlaží pod bodem, uložený vztah), vršek ' +
    've výšce height nad podlažím (výchozí 2400) nebo připojený k prvku topId (vaznice, kleština, deska – ' +
    'k jeho spodnímu líci; vztah sleduje posun prvku, jako Archicad sloup s vrškem navázaným na prvek).',
  group: 'Krov',
  params: S.object(
    {
      storeyId: S.id,
      point: S.point,
      height: S.number('výška vršku nad podlažím (mm)'),
      topId: S.id,
      typeId: S.id,
      status: STATUS,
    },
    ['storeyId', 'point'],
  ),
  run(model, p, ctx) {
    if (!model.storeys[p.storeyId]) fail('not-found', `Podlaží ${p.storeyId} neexistuje`);
    const top = p.topId ? model.elements[p.topId] : undefined;
    if (p.topId && (!top || top.id === undefined || !['beam', 'slab'].includes(top.category)))
      fail('invalid', 'Vršek jde připojit jen k trámu nebo desce');
    const h = p.height ?? 2400;
    const slab = slabUnder(model, p.storeyId, p.point, h);
    const post = newBeam(
      model,
      ctx,
      {
        storeyId: p.storeyId,
        role: 'post',
        start: { x: p.point.x, y: p.point.y, z: 0 },
        end: { x: p.point.x, y: p.point.y, z: h },
        ...(p.typeId && { typeId: p.typeId }),
        ...(p.status && { status: p.status }),
      },
      {
        ...(slab && { startCut: { kind: 'element', elementId: slab } }),
        ...(p.topId && { endCut: { kind: 'element', elementId: p.topId } }),
      },
    );
    return { model: putElements(model, [post]), created: [post.id] };
  },
});

export const beamRafterAt = defineCommand<{
  roofId: string;
  point: Vec2;
  typeId?: string;
  status?: Status;
}>({
  name: 'beam.rafterAt',
  label: 'Krokev ve spádnici',
  description:
    'Krokev ve spádnici roviny střechy přes bod půdorysu: od okapu (s přesahem) ke hřebeni / nároží, spodní ' +
    'líc v referenční rovině (spodní líc nosné vrstvy), konce zakončené podle střechy. Podlaží = podlaží střechy.',
  group: 'Krov',
  params: S.object({ roofId: S.id, point: S.point, typeId: S.id, status: STATUS }, ['roofId', 'point']),
  run(model, p, ctx) {
    const roof = model.elements[p.roofId];
    if (roof?.category !== 'roof') fail('not-found', `Střecha ${p.roofId} neexistuje`);
    const ax = rafterThrough(model, roof.id, p.point, roof.storeyId);
    if (!ax) fail('invalid', 'Bod neleží v rovině střechy (klikni do šikmé plochy střechy)');
    const cut = { kind: 'roof' as const, roofId: roof.id };
    const r = newBeam(
      model,
      ctx,
      {
        storeyId: roof.storeyId,
        role: 'rafter',
        ...ax,
        ...(p.typeId && { typeId: p.typeId }),
        ...(p.status && { status: p.status }),
      },
      { vAlign: 'bottom', startCut: cut, endCut: cut },
    );
    return { model: putElements(model, [r]), created: [r.id] };
  },
});
