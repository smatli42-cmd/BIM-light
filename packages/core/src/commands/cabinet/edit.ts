// Úpravy skříně (návrh nábytku N1): vlastnosti a poloha skříně, nové rozměry pomůckou korpus (dílce se
// přegenerují), nastavení role (materiál, tloušťka, dekor, hrana) a jednotlivý dílec. Každý příkaz = jeden krok Zpět.
import { corpusBoards } from '../../cabinet/corpus.ts';
import {
  BOARD_ORIENTATIONS,
  DOOR_HINGES,
  type Board,
  type BoardRole,
  type Cabinet,
} from '../../cabinet/types.ts';
import type { Vec2 } from '../../geometry/index.ts';
import type { Id } from '../../ids/index.ts';
import { STATUSES, type Status } from '../../model/types.ts';
import { S, type JsonSchema } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import {
  cabinetOf,
  checkCorpus,
  checkMaterial,
  corpusFrom,
  CORPUS_FIELDS,
  GROUP,
  putCabinet,
  ROLE_ENUM,
  type CorpusInput,
} from './shared.ts';

interface UpdateParams {
  cabinetId: Id;
  position?: Vec2;
  angle?: number;
  elevation?: number;
  mark?: string;
  name?: string;
  status?: Status;
}

export const cabinetUpdate = defineCommand<UpdateParams>({
  name: 'cabinet.update',
  label: 'Upravit skříň',
  description:
    'Změní vlastnosti skříně cabinetId: polohu (position = levý přední dolní roh), natočení angle (°), ' +
    'spodek nad podlahou elevation (mm), označení atypu mark, název name, stav status. Dílce se nemění.',
  group: GROUP,
  params: S.object(
    {
      cabinetId: S.id,
      position: S.point,
      angle: S.number('natočení šířky (°, proti směru hodin)'),
      elevation: S.number('spodek skříně nad podlahou (mm)'),
      mark: { type: 'string', description: 'označení atypu (A12)' },
      name: { type: 'string', description: 'název skříně' },
      status: S.enumOf(STATUSES, 'stav: existing / demolished / new'),
    },
    ['cabinetId'],
  ),
  run(model, { cabinetId, position, ...rest }) {
    const c = cabinetOf(model, cabinetId);
    const next: Cabinet = { ...c, ...rest, ...(position && { position: { x: position.x, y: position.y } }) };
    return { model: putCabinet(model, next) };
  },
});

export const cabinetSetCorpus = defineCommand<Partial<CorpusInput> & { cabinetId: Id }>({
  name: 'cabinet.setCorpus',
  label: 'Rozměry skříně',
  description:
    'Pomůcka korpus na existující skříni: nové rozměry (width, height, depth), sokl, počet polic a dvířek; ' +
    'co chybí, zůstane z posledního použití. Dílce skříně se přegenerují (ruční úpravy dílců se ztratí – ' +
    'zámek ručních úprav přijde s etapou N3); poloha, natočení a nastavení rolí zůstanou.',
  group: GROUP,
  params: S.object({ cabinetId: S.id, ...CORPUS_FIELDS }, ['cabinetId']),
  run(model, { cabinetId, ...p }) {
    const c = cabinetOf(model, cabinetId);
    const box = c.corpus ?? {
      width: 600,
      height: 2000,
      depth: 600,
      plinth: 0,
      shelves: 0,
      doors: 0 as const,
    };
    const corpus = corpusFrom({ ...box, ...p });
    checkCorpus(corpus, c.roles);
    return { model: putCabinet(model, { ...c, corpus, boards: corpusBoards(corpus, c.roles) }) };
  },
});

interface RoleParams {
  cabinetId: Id;
  role: BoardRole;
  materialId?: Id | null;
  thickness?: number;
  decor?: string;
  edge?: string;
}

export const cabinetSetRole = defineCommand<RoleParams>({
  name: 'cabinet.setRole',
  label: 'Role dílců skříně',
  description:
    'Nastaví roli dílců skříně (korpus, záda, dvířka, sokl, dolištování, police fixní / nastavitelná): ' +
    'materiál materialId (material.list; null = bez materiálu), dekor, hranu a tloušťku. Nová tloušťka ' +
    'změní tloušťku všech dílců role (polohy ostatních dílců se neposunou; celé přepočítání = cabinet.setCorpus).',
  group: GROUP,
  params: S.object(
    {
      cabinetId: S.id,
      role: ROLE_ENUM,
      materialId: { oneOf: [S.id, { type: 'null' }], description: 'materiál role; null = bez materiálu' },
      thickness: S.number('tloušťka desek role (mm)', { minimum: 1 }),
      decor: { type: 'string', description: 'barva nebo dekor (bílá, dub)' },
      edge: { type: 'string', description: 'hrana (ABS 2 mm dub)' },
    },
    ['cabinetId', 'role'],
  ),
  run(model, { cabinetId, role, ...p }) {
    const c = cabinetOf(model, cabinetId);
    checkMaterial(model, p.materialId);
    const spec = { ...c.roles[role], ...p };
    const boards = p.thickness
      ? c.boards.map((b) => (b.role === role ? { ...b, thickness: p.thickness as number } : b))
      : c.boards;
    return { model: putCabinet(model, { ...c, roles: { ...c.roles, [role]: spec }, boards }) };
  },
});

type BoardFields = Partial<Omit<Board, 'id'>>;

const BOARD_FIELDS: Record<string, JsonSchema> = {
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
  hinge: S.enumOf(DOOR_HINGES, 'dvířka: závěs left / right při pohledu zepředu'),
};

export const cabinetSetBoard = defineCommand<
  BoardFields & { cabinetId: Id; boardId: string; useRole?: boolean }
>({
  name: 'cabinet.setBoard',
  label: 'Upravit dílec',
  description:
    'Změní dílec boardId skříně cabinetId (id dílců ukáže cabinet.list): roli, název, natočení, polohu ' +
    'rohu x / y / z v lokální soustavě skříně (x po šířce zleva, y do hloubky od čela, z od spodku), ' +
    'rozměry length / width / thickness, vlastní materiál a u dvířek stranu závěsu. useRole = true zruší ' +
    'vlastní materiál (platí materiál role).',
  group: GROUP,
  params: S.object(
    {
      cabinetId: S.id,
      boardId: { type: 'string', description: 'id dílce (d1, d2…)' },
      useRole: { type: 'boolean', description: 'true = materiál podle role' },
      ...BOARD_FIELDS,
    },
    ['cabinetId', 'boardId'],
  ),
  run(model, { cabinetId, boardId, useRole, ...p }) {
    const c = cabinetOf(model, cabinetId);
    const b = c.boards.find((x) => x.id === boardId) ?? fail('not-found', `Dílec ${boardId} ve skříni není`);
    checkMaterial(model, p.materialId);
    const next: Board = { ...b, ...p };
    if (useRole) delete (next as { materialId?: unknown }).materialId;
    const boards = c.boards.map((x) => (x.id === boardId ? next : x));
    return { model: putCabinet(model, { ...c, boards }) };
  },
});
