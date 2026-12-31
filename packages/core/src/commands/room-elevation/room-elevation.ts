// Příkazy rozvinutého pohledu místnosti = výkresu obkladu (prvky stavby 9, základy 6, 15, 26): založení
// pro celou místnost nebo jednu stěnu, úprava (název, měřítko, styl, filtr fáze) a smazání. Pohled je jen
// odkaz na místnost; model (prvky) se nemění. Posun počátku spárořezu je společný příkaz covering.setOrigin.
import { FACE_SIDES, faceKey, type FaceSide } from '../../covering/types.ts';
import { fixtureDrawingName } from '../../fixture/dim-plan.ts';
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { uniqueName } from '../../model/unique-name.ts';
import { omitIds } from '../../model/update.ts';
import { checkHidden } from '../../room-elevation/hidden.ts';
import { elevationPanels } from '../../room-elevation/panels.ts';
import {
  DEFAULT_ROOM_ELEVATION_SCALE,
  ELEVATION_FIXTURES,
  type ElevationFixtures,
  type RoomElevation,
} from '../../room-elevation/types.ts';
import type { Detail } from '../../style/types.ts';
import { styleOf } from '../lookup.ts';
import { checkPhaseFilter } from '../view/phase.ts';
import { styleNotes } from '../view/style-notes.ts';
import { withStyle } from '../../view/by-style.ts';
import { roomOf } from '../room/room.ts';
import { drawingStyleId } from '../../style/drawing-style.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';

const GROUP = 'Povrchy';
const DETAILS = ['coarse', 'medium', 'fine'] as const;

export const roomElevationOf = (m: Model, id: Id): RoomElevation =>
  m.roomElevations[id] ?? fail('not-found', `Rozvinutý pohled ${id} neexistuje`);

const put = (m: Model, e: RoomElevation): Model => ({
  ...m,
  roomElevations: { ...m.roomElevations, [e.id]: e },
});

function checkScale(scale: number | undefined) {
  if (scale !== undefined && !(Number.isFinite(scale) && scale >= 1 && scale <= 1000))
    fail('invalid', 'Měřítko musí být 1 až 1000');
}

/** Klíč stěny ověřený proti místnosti a její označení (A, B…); null = celá místnost. */
function faceOf(
  m: Model,
  roomId: Id,
  p: { wallId?: Id; side?: FaceSide },
): { face: string | null; mark: string } {
  if (!p.wallId) return { face: null, mark: '' };
  if (!p.side) fail('invalid-params', 'U stěny chybí side (ref / opp / start / end)');
  const face = faceKey(p.wallId, p.side);
  const panel = elevationPanels(m, roomOf(m, roomId), face, 1).find((x) => !x.front);
  if (!panel) fail('invalid', `Stěna ${p.wallId} (${p.side}) neohraničuje místnost ${roomId}`);
  return { face, mark: panel.mark };
}

/** Výchozí název; další výkres téže místnosti dostane „(2)“, „(3)“… (VO4: víc samostatných výkresů). */
function freeName(m: Model, name: string): string {
  return uniqueName(
    Object.values(m.roomElevations).map((e) => e.name),
    name,
  );
}

type FixturesParam = ElevationFixtures | 'none';
const FIXTURES = S.enumOf(
  ['none', ...ELEVATION_FIXTURES],
  'předměty na stěnách: none = bez nich (výchozí), items = zařizovací předměty a spotřebiče s kótami os a výšek, ' +
    'outlets = navíc vývody vody a odpadu (výšky jsou míry předmětu supply, portGap, drain / waste)',
);

type CreateParams = {
  roomId: Id;
  wallId?: Id;
  side?: FaceSide;
  name?: string;
  scale?: number;
  styleId?: Id;
  fixtures?: FixturesParam;
};

export const roomElevationCreate = defineCommand<CreateParams>({
  name: 'roomElevation.create',
  label: 'Rozvinutý pohled',
  description:
    'Založí rozvinutý pohled místnosti (výkres obkladu): pohled zevnitř na každou stěnu (A = pohled k +Y, ' +
    'dál po směru hodin) se zónami, spárořezem, otvory, kótami a legendou, u celé místnosti i dlažba podlahy ' +
    'a obklad stropu (pohled nahoru zrcadlově), mají-li formát. wallId + side = jen jedna stěna. scale = ' +
    'měřítko (výchozí 25), styleId = styl zobrazení (výchozí styl prvního půdorysu, je-li hrubý, tak Projekt), name (výchozí „číslo název ' +
    '– rozvinutý pohled“, s předměty „– výkres koupelny“, je-li obsazený, tak s „(2)“; další výkres téže místnosti = nový samostatný výkres). fixtures = outlets je výkres koupelny: předměty, vývody a jejich kóty. Kresbu vrací dotaz roomElevation.list; počátek spárořezu posune covering.setOrigin.',
  group: GROUP,
  params: S.object(
    {
      roomId: S.id,
      wallId: S.id,
      side: S.enumOf(FACE_SIDES, 'strana stěny (ref / opp / start / end)'),
      name: { type: 'string' },
      scale: { type: 'number', description: 'jmenovatel měřítka (25 = 1:25)' },
      styleId: S.id,
      fixtures: FIXTURES,
    },
    ['roomId'],
  ),
  run(model, p, ctx) {
    const room = roomOf(model, p.roomId);
    checkScale(p.scale);
    const { face, mark } = faceOf(model, room.id, p);
    const styleId = p.styleId ?? drawingStyleId(model);
    styleOf(model, styleId);
    const label = [room.number, room.name].filter(Boolean).join(' ') || 'Místnost';
    const fixtures = p.fixtures === 'none' ? undefined : p.fixtures;
    const kind = fixtures ? fixtureDrawingName(model, room).toLowerCase() : 'rozvinutý pohled';
    const e: RoomElevation = {
      id: ctx.newId(),
      name: p.name?.trim() || freeName(model, `${label} – ${face ? `pohled ${mark}` : kind}`),
      roomId: room.id,
      face,
      scale: p.scale ?? DEFAULT_ROOM_ELEVATION_SCALE,
      styleId,
      local: {},
      elementOverrides: {},
      phaseFilterId: null,
      ...(fixtures && { fixtures }),
    };
    return { model: put(model, e), created: [e.id] };
  },
});

/** Nový seznam skrytých výřezů (VO4) ověřený proti výkresu. */
function hiddenOf(m: Model, e: RoomElevation, keys: readonly string[]): string[] {
  const r = checkHidden(m, e, keys);
  return typeof r === 'string' ? fail('invalid', r) : r;
}

/** Stěna z parametrů úpravy (wallId null = celá místnost). */
const wallOf = (p: { wallId?: Id | null; side?: FaceSide }) => ({
  ...(p.wallId && { wallId: p.wallId }),
  ...(p.side && { side: p.side }),
});

type UpdateParams = {
  roomElevationId: Id;
  wallId?: Id | null;
  side?: FaceSide;
  name?: string;
  scale?: number;
  styleId?: Id;
  phaseFilterId?: Id | null;
  detail?: Detail;
  narrowCuts?: boolean;
  hidden?: string[];
  fixtures?: FixturesParam;
};

export const roomElevationUpdate = defineCommand<UpdateParams>({
  name: 'roomElevation.update',
  label: 'Upravit rozvinutý pohled',
  description:
    'Změní rozvinutý pohled: název, měřítko (mění jen tloušťky čar), styl zobrazení (místní úpravy se ' +
    'zruší), filtr rekonstrukce (phaseFilterId, null = podle stylu, "all" = vše), podrobnost (detail: coarse = zóny a kóty, ' +
    'medium = + spárořez a počátek, fine = + rozměry řezaných kusů), stěnu (wallId + side = jiná ' +
    'stěna místnosti, wallId null = celá místnost; přesměrování výkresu, jehož stěna zmizela – faceMissing ' +
    'v roomElevation.list), narrowCuts = zvýraznit úzké řezy výplní (výchozí false), hidden = klíče výřezů ' +
    'odebraných z výkresu (celý seznam; [] = vše vidět; klíče z roomElevation.viewports, skryté v roomElevation.list › hidden; model se ' +
    'nemění, rozpiska počítá jen viditelné pohledy, aspoň jeden pohled zůstane), fixtures = předměty na stěnách a vývody. Chybějící ' +
    'parametr zůstane.',
  group: GROUP,
  params: S.object(
    {
      roomElevationId: S.id,
      wallId: { oneOf: [S.id, { type: 'null' }] },
      side: S.enumOf(FACE_SIDES, 'strana stěny'),
      name: { type: 'string' },
      scale: { type: 'number' },
      styleId: S.id,
      phaseFilterId: { oneOf: [S.id, { type: 'null' }] },
      detail: S.enumOf(DETAILS, 'podrobnost'),
      narrowCuts: { type: 'boolean', description: 'zvýraznit úzké řezy výplní (výchozí false)' },
      hidden: { type: 'array', items: { type: 'string' }, description: 'klíče skrytých výřezů' },
      fixtures: FIXTURES,
    },
    ['roomElevationId'],
  ),
  run(model, p) {
    const e = roomElevationOf(model, p.roomElevationId);
    checkScale(p.scale);
    if (p.styleId !== undefined) styleOf(model, p.styleId);
    checkPhaseFilter(model, p.phaseFilterId);
    const name = p.name?.trim();
    if (p.name !== undefined && !name) fail('invalid', 'Název nesmí být prázdný');
    const restyled = p.styleId !== undefined && p.styleId !== e.styleId;
    const face = p.wallId === undefined ? e.face : faceOf(model, e.roomId, wallOf(p)).face;
    const { hidden: _old, fixtures: drawn, ...rest } = restyled ? withStyle(e, p.styleId ?? e.styleId) : e;
    const fixtures = p.fixtures ?? drawn ?? 'none';
    // Jiná stěna = jiné výřezy: dřívější skryté se zahodí, není-li nový seznam.
    const kept = face === e.face ? e.hidden : undefined;
    const hidden = p.hidden === undefined ? kept : hiddenOf(model, { ...e, face }, p.hidden);
    const next: RoomElevation = {
      ...rest,
      ...(hidden?.length && { hidden }),
      ...(fixtures !== 'none' && { fixtures }),
      face,
      ...(name && { name }),
      ...(p.scale !== undefined && { scale: p.scale }),
      ...(p.phaseFilterId !== undefined && { phaseFilterId: p.phaseFilterId }),
      ...(p.narrowCuts !== undefined && { narrowCuts: p.narrowCuts }),
    };
    const notes = styleNotes(model, e, next);
    const done = p.detail ? { ...next, local: { ...next.local, detail: p.detail } } : next;
    return { model: put(model, done), ...(notes.length && { notes }) };
  },
});

export const roomElevationDelete = defineCommand<{ roomElevationId: Id }>({
  name: 'roomElevation.delete',
  label: 'Smazat rozvinutý pohled',
  description: 'Smaže rozvinutý pohled (model ani povrchy místnosti se nemění).',
  group: GROUP,
  params: S.object({ roomElevationId: S.id }, ['roomElevationId']),
  run(model, p) {
    roomElevationOf(model, p.roomElevationId);
    return { model: { ...model, roomElevations: omitIds(model.roomElevations, [p.roomElevationId]) } };
  },
});

export const ROOM_ELEVATION_COMMANDS = [
  roomElevationCreate,
  roomElevationUpdate,
  roomElevationDelete,
] as const;
