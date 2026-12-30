// Příkaz: nový podhled (návrh podhledů P1) přes celou místnost, nebo s vlastním obrysem.
import { checkHeight } from '../../ceiling/check-height.ts';
import { roomPolys, sharesSpace } from '../../ceiling/solve.ts';
import type { Ceiling, CeilingOutline } from '../../ceiling/types.ts';
import type { Vec2 } from '../../geometry/index.ts';
import { IFC_CLASS } from '../../model/categories.ts';
import { STATUSES, type Model, type Status } from '../../model/types.ts';
import { ATTIC_PATH_SCHEMA, setAttic, withFlatHeight, type AtticPath } from './attic.ts';
import { RING_SCHEMA, validRing, type RingInput } from './ring.ts';
import { storeyOf } from '../lookup.ts';
import { S } from '../schema.ts';
import { OUTLINE_SCHEMA, validOutline } from '../slab/shared.ts';
import { defineCommand, fail } from '../types.ts';
import {
  DEFAULT_HEIGHT,
  ensureCeilingType,
  GROUP,
  HEIGHT_SCHEMA,
  heightOf,
  lowerNotes,
  putCeilings,
  TYPE_SCHEMA,
  type HeightInput,
} from './shared.ts';
import { loweredBy, PRESET_SCHEMA, presetFor, withPreset, type PresetInput } from './preset.ts';
import { withCeilingView } from './view.ts';

interface Params extends HeightInput, RingInput, PresetInput {
  roomId?: string;
  storeyId?: string;
  holes?: Vec2[][];
  typeId?: string;
  status?: Status;
  attic?: AtticPath;
}

const pick = (clearHeight: number | undefined) => (clearHeight === undefined ? {} : { clearHeight });

type Place = Pick<Ceiling, 'storeyId' | 'status' | 'variant' | 'outline'>;

/** Místnost s obrysem a bez jiného podhledu přes celou plochu. */
export function roomForCeiling(m: Model, roomId: string, ownId?: string) {
  const room = m.rooms[roomId] ?? fail('not-found', `Místnost ${roomId} neexistuje`);
  if (!roomPolys(m, room).length)
    fail('invalid', `Místnost ${room.number} není uzavřená, podhled v ní nejde založit`);
  const other = Object.values(m.ceilings).find(
    (c) => c.id !== ownId && c.outline.kind === 'room' && c.outline.roomId === roomId && sharesSpace(c, room),
  );
  if (other) fail('invalid', `Místnost ${room.number} už podhled má`);
  return room;
}

function placeOf(m: Model, p: Params, variant: Ceiling['variant']): Place {
  if (p.roomId && !p.points) {
    if (p.radius !== undefined || p.bulges)
      fail('invalid-params', 'Oblouky a poloměr rohů má jen vlastní obrys');
    const { storeyId, status, variant: v } = roomForCeiling(m, p.roomId);
    return { storeyId, status: p.status ?? status, variant: v, outline: { kind: 'room', roomId: p.roomId } };
  }
  if (!p.points || !p.storeyId) return fail('invalid-params', 'Chybí roomId, nebo storeyId a points');
  if (p.roomId) return fail('invalid-params', 'Zadej roomId, nebo points, ne obojí');
  storeyOf(m, p.storeyId);
  const outline: CeilingOutline = {
    kind: 'own',
    ...validRing(p.points, p.bulges, p.radius),
    ...(p.holes?.length && { holes: p.holes.map((h) => validOutline(h)) }),
  };
  return { storeyId: p.storeyId, status: p.status ?? 'new', variant, outline };
}

export const ceilingCreate = defineCommand<Params>({
  name: 'ceiling.create',
  label: 'Podhled',
  description:
    'Založí zavěšený podhled. roomId = přes celou místnost (obrys od líce k líci, po změně stěn se přepočítá), ' +
    'nebo storeyId a points (vlastní obrys v mm, bulges = oblouky, radius = zaoblené rohy, holes = otvory). Výška clearHeight (světlá výška od podlahy), ' +
    'nebo drop (pod stropem); chybí = 150 mm pod stropem. typeId = skladba, chybí = PO1 SDK hladký. preset = předloha s úrovněmi, výška pak patří nejvyšší z nich; ' +
    'další úrovně přidá ceiling.addLevel. Podhled ' +
    'zapíše světlou výšku a objem do místnosti (room.clearHeight). S prvním podhledem na podlaží vznikne pohled na strop. attic = podhled v podkroví po šikminách střechy (míry pak ceiling.setAttic).',
  group: GROUP,
  icon: 'ceiling',
  examples: [
    { roomId: 'ROOM_ID', clearHeight: 2650 },
    { roomId: 'ROOM_ID', drop: 150, typeId: 'po3' },
    { roomId: 'ROOM_ID', clearHeight: 2650, preset: 'band' },
    { roomId: 'ROOM_ID', clearHeight: 2500, attic: 'collar' },
  ],
  params: S.object(
    {
      roomId: S.id,
      storeyId: S.id,
      points: OUTLINE_SCHEMA,
      ...RING_SCHEMA,
      holes: { type: 'array', items: OUTLINE_SCHEMA, description: 'otvory v podhledu' },
      ...HEIGHT_SCHEMA,
      ...PRESET_SCHEMA,
      attic: ATTIC_PATH_SCHEMA,
      typeId: { ...TYPE_SCHEMA, description: `${TYPE_SCHEMA.description}; chybí = po1` },
      status: S.enumOf(STATUSES, 'stav: stávající / bourání / nový; chybí = podle místnosti'),
    },
    [],
  ),
  run(model, p, ctx) {
    const place = placeOf(model, p, ctx.variant);
    const t = ensureCeilingType(model, p.typeId, ctx.newId);
    const preset = presetFor(model, p);
    const wanted = heightOf(p) ?? DEFAULT_HEIGHT;
    const c: Ceiling = {
      id: ctx.newId(),
      ifcClass: IFC_CLASS.ceiling,
      category: 'ceiling',
      discipline: 'architecture',
      typeId: t.type.id,
      height: loweredBy(wanted, preset.lower),
      ...place,
    };
    const m = putCeilings(t.model, [c]);
    if (p.attic && p.drop !== undefined)
      fail('invalid-params', 'Podhled v podkroví má výšku od podlahy, zadej clearHeight místo drop');
    if (p.attic && (p.preset || p.recipe || p.presetId))
      fail(
        'invalid-params',
        'Předloha s úrovněmi a podkroví spolu nejdou, úrovně přidej potom (ceiling.addLevel)',
      );
    if (p.attic !== 'rafters') checkHeight(m, c);
    const flat = withPreset(m, c.id, preset, wanted, ctx);
    const made = p.attic
      ? setAttic(flat, c.id, { path: p.attic, ...pick(p.clearHeight) }, ctx)
      : { model: flat, notes: lowerNotes(flat, [c.id]) };
    return {
      ...made,
      model: withCeilingView(
        p.attic === 'rafters' ? withFlatHeight(made.model, c.id) : made.model,
        c.storeyId,
        ctx.newId,
      ),
      created: [c.id, ...(made.created ?? [])],
    };
  },
});
