// Dílce skříně (návrh nábytku N1, N1b): úprava, přidání a smazání dílce. Dílce se upravují volně v lokální
// soustavě skříně; pomůcka korpus je jen začátek. Každý příkaz = jeden krok Zpět.
import { rebuildTable } from '../../cabinet/table-build.ts';
import { thinnedPosition } from '../../cabinet/board-edit.ts';
import { restoredKit } from '../../cabinet/kit.ts';
import { withoutGoneBoards } from '../../cabinet/board-gone.ts';
import { ROLE_NAMES } from '../../cabinet/roles.ts';
import {
  BOARD_ORIENTATIONS,
  DOOR_HINGES,
  HINGE_DOC,
  type Board,
  type BoardRole,
} from '../../cabinet/types.ts';
import type { Id } from '../../ids/index.ts';
import { S, type JsonSchema } from '../schema.ts';
import { defineCommand, fail, type CommandContext } from '../types.ts';
import type { Model } from '../../model/types.ts';
import { followLockedDims } from '../../cabinet/dim-follow.ts';
import { resizeTableTop } from './table-edge.ts';
import {
  cabinetOf,
  checkMaterial,
  GROUP,
  putCabinet,
  ROLE_ENUM,
  withAttached,
  withRoleMaterial,
} from './shared.ts';
import { LOCKING_FIELDS, nextBoardId, rebuildCabinet, spacesOf } from '../../cabinet/spaces.ts';
import { barBoards, withoutBars } from './bars-join.ts';
import { withSpaces } from './spaces.ts';
import { CONTOUR, contourIn, type ContourIn } from '../profile/shared.ts';
import { boardWithOutline, TRIANGLE_CORNERS, triangleContour, type TriangleCorner } from './outline.ts';

export type BoardFields = Partial<Omit<Board, 'id'>>;

export const BOARD_FIELDS: Record<string, JsonSchema> = {
  role: ROLE_ENUM,
  name: { type: 'string', description: 'název dílce' },
  orientation: S.enumOf(BOARD_ORIENTATIONS, 'front = svislý podélný, side = svislý příčný, flat = vodorovný'),
  x: S.number('roh dílce: x po šířce skříně od levého kraje (mm)'),
  y: S.number('roh dílce: y do hloubky od čela (mm)'),
  z: S.number('roh dílce: z od spodku skříně (mm)'),
  length: S.number('první rozměr v rovině desky (front, flat: po šířce; side: do hloubky)', { minimum: 1 }),
  width: S.number('druhý rozměr v rovině desky (front, side: výška; flat: do hloubky)', { minimum: 1 }),
  thickness: S.number('tloušťka (mm)', { minimum: 1 }),
  materialId: { oneOf: [S.id, { type: 'null' }], description: 'vlastní materiál; null = bez materiálu' },
  hinge: S.enumOf(DOOR_HINGES, `dvířka, závěs při pohledu zepředu: ${HINGE_DOC}`),
};

export const cabinetSetBoard = defineCommand<SetBoardParams>({
  name: 'cabinet.setBoard',
  label: 'Upravit dílec',
  description:
    'Změní dílec boardId skříně cabinetId (id dílců ukáže cabinet.list): roli, název, natočení, polohu ' +
    'rohu x / y / z v lokální soustavě skříně (x po šířce zleva, y do hloubky od čela, z od spodku), ' +
    'rozměry length / width / thickness, vlastní materiál a u dvířek stranu závěsu. useRole = true zruší ' +
    'vlastní materiál (platí materiál role). Úprava dílce z přihrádek ho zamkne (přestavba ho nepřepíše); ' +
    'locked = true dílec zamkne i bez úpravy, locked = false zámek zruší a dílec se vrátí podle přihrádek.',
  group: GROUP,
  params: S.object(
    {
      cabinetId: S.id,
      boardId: { type: 'string', description: 'id dílce (d1, d2…)' },
      useRole: { type: 'boolean', description: 'true = materiál podle role' },
      locked: { type: 'boolean', description: 'true = zamknout dílec z přihrádek, false = zrušit zámek' },
      ...BOARD_FIELDS,
    },
    ['cabinetId', 'boardId'],
  ),
  run(model, p, ctx) {
    // Deska stolu (A4): tah hrany změní rozměr stolu a podnož se přestaví.
    const table = resizeTableTop(model, p);
    if (table) return { model: table };
    const before = cabinetOf(model, p.cabinetId);
    const next = cabinetSetBoardRaw(model, p, ctx);
    // Zamčené řídicí kóty (A1a) posunou s dílcem i dílec druhého konce; cyklus = nic se nezmění.
    const out = followLockedDims(before, cabinetOf(next, p.cabinetId), [p.boardId]);
    if (!out) fail('invalid', 'Zamčené kóty tvoří kruh – nic se nezměnilo.');
    return { model: withAttached(putCabinet(next, out), before) };
  },
});

type SetBoardParams = BoardFields & { cabinetId: Id; boardId: string; useRole?: boolean; locked?: boolean };

/** Úprava dílce bez vazeb kót (posun přes řídicí kótu dotahuje vazby sám, dim-value.ts). */
export function cabinetSetBoardRaw(
  model0: Model,
  { cabinetId, boardId, useRole, locked, ...p }: SetBoardParams,
  ctx: CommandContext,
): Model {
  // Nová role sklo / zrcadlo / obkladová deska načte materiál role z knihovny (E4b – skleněná police).
  const got = p.role
    ? withRoleMaterial(model0, cabinetOf(model0, cabinetId), p.role, ctx.newId)
    : { model: model0, cabinet: cabinetOf(model0, cabinetId) };
  const [model, c] = [got.model, got.cabinet];
  const b = c.boards.find((x) => x.id === boardId) ?? fail('not-found', `Dílec ${boardId} ve skříni není`);
  checkMaterial(model, p.materialId);
  const edited = LOCKING_FIELDS.some((k) => p[k] !== undefined);
  const lock = b.gen && (edited || locked === true) && locked !== false;
  const hold = lock && locked === true;
  // Zeslabení bez zadané polohy jde dovnitř (vnější líc skříně stojí).
  const thin = p.thickness !== undefined ? thinnedPosition(c, b, p.thickness) : {};
  const pos = { ...thin, ...p };
  const next: Board = { ...b, ...pos, ...(lock && { locked: true }), ...(hold && { hold: true }) };
  if (useRole) delete (next as { materialId?: unknown }).materialId;
  if (locked === false) delete (next as { locked?: unknown; hold?: unknown }).locked;
  if (locked === false) delete (next as { hold?: unknown }).hold;
  const boards = c.boards.map((x) => (x.id === boardId ? next : x));
  const unlocked = locked === false && b.locked && c.corpus;
  return putCabinet(model, unlocked ? withSpaces({ ...c, boards }, spacesOf(c)) : { ...c, boards });
}

type NewBoard = BoardFields & {
  cabinetId: Id;
  role: BoardRole;
  contour?: ContourIn;
  triangle?: TriangleCorner;
};

export const cabinetAddBoard = defineCommand<NewBoard>({
  name: 'cabinet.addBoard',
  label: 'Přidat dílec',
  description:
    'Přidá do skříně cabinetId nový dílec (deska s rolí): natočení, roh x / y / z v lokální soustavě skříně ' +
    '(x po šířce zleva, y do hloubky od čela, z od spodku), rozměry length / width a tloušťka (výchozí ' +
    'tloušťka role). Tak vznikne i nepravidelná konstrukce (příčka, police navíc, dolištování). Vrátí id nového dílce ' +
    '(created i boardId), na který hned navážou cabinet.setBoardOutline a další úpravy dílce. Tvar rovnou: ' +
    'contour = obrys jako u cabinet.setBoardOutline, triangle = pravoúhlý trojúhelník s pravým úhlem v rohu ' +
    '(konzola pod desku, trojúhelníková noha z plechu; odvěsny = length × width). Plech z kovu: ' +
    'cabinet.paint { decor: steel-painted / stainless, target: boards, boardIds: [boardId] }.',
  group: GROUP,
  params: S.object(
    {
      cabinetId: S.id,
      ...BOARD_FIELDS,
      contour: CONTOUR,
      triangle: S.enumOf(TRIANGLE_CORNERS, 'trojúhelník: roh s pravým úhlem (x po délce, y po šířce)'),
    },
    ['cabinetId', 'role', 'orientation', 'length', 'width'],
  ),
  examples: [
    {
      cabinetId: '<id skříně>',
      role: 'carcass',
      name: 'příčka',
      orientation: 'side',
      x: 400,
      y: 0,
      z: 98,
      length: 262,
      width: 1384,
    },
    {
      cabinetId: '<id skříně>',
      role: 'base',
      name: 'konzola',
      orientation: 'side',
      y: 50,
      z: 400,
      length: 300,
      width: 300,
      thickness: 4,
      triangle: 'top-left',
    },
  ],
  run(model, { cabinetId, ...p }, ctx) {
    // Obkladová deska, zrcadlo a sklo načtou materiál role z knihovny při prvním dílci (E4b).
    const got = withRoleMaterial(model, cabinetOf(model, cabinetId), p.role, ctx.newId);
    const c = got.cabinet;
    checkMaterial(got.model, p.materialId);
    const id = nextBoardId(c.boards);
    const rect: Board = {
      id,
      role: p.role,
      name: p.name ?? ROLE_NAMES[p.role],
      orientation: p.orientation ?? 'flat',
      x: p.x ?? 0,
      y: p.y ?? 0,
      z: p.z ?? 0,
      length: p.length ?? 100,
      width: p.width ?? 100,
      thickness: p.thickness ?? c.roles[p.role]?.thickness ?? 18,
      ...(p.materialId !== undefined ? { materialId: p.materialId } : {}),
      ...(p.hinge ? { hinge: p.hinge } : {}),
    };
    if (p.contour && p.triangle) fail('invalid', 'Zadej jen contour, nebo triangle');
    const shape = p.triangle
      ? triangleContour(rect.length, rect.width, p.triangle)
      : p.contour && contourIn(p.contour);
    const board = shape ? boardWithOutline(rect, shape) : rect;
    // Id nového dílce vrací jako created i boardId (fronta-nalezu-2 PK-10, PK3-2), ať na něj AI může navázat.
    const next = putCabinet(got.model, { ...c, boards: [...c.boards, board] });
    return { model: next, created: [id], output: { boardId: id } };
  },
});

export const cabinetDeleteBoards = defineCommand<{ cabinetId: Id; boardIds: string[]; keepSpaces?: boolean }>(
  {
    name: 'cabinet.deleteBoards',
    label: 'Smazat dílce',
    description:
      'Smaže dílce boardIds ze skříně cabinetId (poslední dílec smazat nejde – smaž celou skříň). Smazaná ' +
      'záda = korpus bez zad: dno, strop a police jdou do plné hloubky. Smazaný ' +
      'dílec z přihrádek se při přestavbě nevrátí; vrátí ho nový obsah přihrádky (cabinet.setSpace). ' +
      'Příčka a pevná police: přihrádky, které dělila, se sloučí jako cabinet.joinSpaces; keepSpaces = true odebere ' +
      'jen desku a dělení nechá.',
    group: GROUP,
    params: S.object(
      {
        cabinetId: S.id,
        boardIds: { type: 'array', items: { type: 'string' }, minItems: 1 },
        keepSpaces: { type: 'boolean', description: 'true = přihrádky zůstanou rozdělené i bez desky' },
      },
      ['cabinetId', 'boardIds'],
    ),
    run(model, { cabinetId, boardIds, keepSpaces }) {
      const c = cabinetOf(model, cabinetId);
      for (const id of boardIds)
        if (!c.boards.some((b) => b.id === id)) fail('not-found', `Dílec ${id} ve skříni není`);
      const bars: ReadonlySet<string> = keepSpaces ? new Set() : barBoards(c, boardIds);
      const gone = new Set(boardIds.filter((id) => !bars.has(id)));
      const boards = c.boards.filter((b) => !gone.has(b.id));
      if (boards.length <= bars.size) fail('invalid', 'Skříň musí mít aspoň jeden dílec – smaž celou skříň.');
      // Smazaný dílec z přihrádek si skříň pamatuje, ať ho přestavba nevrátí (základ 16).
      const keys = c.boards.filter((b) => gone.has(b.id) && b.gen).map((b) => b.gen as string);
      const removed = keys.length ? { removed: [...(c.removed ?? []), ...keys] } : {};
      // Kování (E4b), lamely a řídicí kóty (A1a) smazaného dílce zmizí s ním; kóty k volným bodům zůstanou.
      const next = withoutGoneBoards(c, { ...c, boards, ...removed });
      // Smazaná záda (E4a): dno, strop a police se přestaví do plné hloubky.
      const out = c.corpus && keys.includes('back') ? rebuildCabinet(next, c.corpus, spacesOf(c)) : next;
      // Přihrádky se slučují až nakonec, ať se s nimi nesečte, co se právě maže.
      return { model: withoutBars(putCabinet(model, out), cabinetId, [...bars]) };
    },
  },
);

export const cabinetRestoreBoards = defineCommand<{ cabinetId: Id }>({
  name: 'cabinet.restoreBoards',
  label: 'Obnovit smazané dílce',
  description:
    'Vrátí všechny trvale smazané dílce skříně (dvířka, police, zásuvky, záda, sokl…) – smazání přežije ' +
    'každou přestavbu, obnoví ho jen tento příkaz nebo nový obsah přihrádky (cabinet.setSpace).',
  group: GROUP,
  params: S.object({ cabinetId: S.id }, ['cabinetId']),
  run(model, { cabinetId }) {
    const c = cabinetOf(model, cabinetId);
    if (!c.removed?.length) fail('invalid', 'Skříň nemá žádné smazané dílce');
    // Stůl své nohy a luby postaví znovu.
    if (c.table) return { model: putCabinet(model, rebuildTable(model, { ...c, removed: [] }, c.table)) };
    if (!c.corpus) return { model: putCabinet(model, { ...c, removed: [] }) };
    // Pult je dole otevřený od začátku – jeho dno, sokl a záda nejsou smazané dílce.
    const { kit, removed } = restoredKit(c);
    const next = rebuildCabinet({ ...c, removed }, c.corpus, spacesOf(c), c.roles, kit);
    return { model: putCabinet(model, next) };
  },
});
