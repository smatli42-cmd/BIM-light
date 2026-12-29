// Úpravy skříně (návrh nábytku N1): vlastnosti a poloha skříně, nové rozměry pomůckou korpus (dílce se
// přegenerují) a nastavení role (materiál, tloušťka, dekor, hrana); dílce v boards.ts. Každý příkaz = jeden
// krok Zpět.
import { turnedPlanDims } from '../../cabinet/dim-keep.ts';
import { rotationAbout } from '../../group/placement.ts';
import { ROLE_DEFAULTS } from '../../cabinet/roles.ts';
import { LEG_HEIGHT } from '../../cabinet/legs.ts';
import { rebuildTable, tableOutline } from '../../cabinet/table-build.ts';
import { tableProblem } from '../../cabinet/table-shapes.ts';
import { cabinetSlidingProblem } from '../../cabinet/sliding-check.ts';
import { rebuildCabinet, spacesFromCorpus, spacesProblem } from '../../cabinet/spaces.ts';
import type { BoardRole, Cabinet } from '../../cabinet/types.ts';
import type { Vec2 } from '../../geometry/index.ts';
import type { Id } from '../../ids/index.ts';
import { STATUSES, type Status } from '../../model/types.ts';
import { marked } from '../../furniture/marks.ts';
import { withoutMark } from '../../furniture/type-marks.ts';
import { checkedFurnitureMark } from '../furniture/marks.ts';
import { facesProblem, withNotes } from './front-grid.ts';
import { depthFromWall } from './keep-back.ts';
import { plinthFindings } from '../../furniture-assembly/plinth-legs.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import {
  cabinetOf,
  checkCorpus,
  corpusOf,
  checkMaterial,
  corpusFrom,
  CORPUS_FIELDS,
  GROUP,
  putCabinet,
  ROLE_ENUM,
  withThickness,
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
    // Označení je jedinečné mezi skříněmi a předměty (I1c); '' = automaticky.
    const mark = rest.mark?.trim() ? checkedFurnitureMark(model, rest.mark, cabinetId) : rest.mark;
    const placed: Cabinet = {
      ...c,
      ...rest,
      ...(position && { position: { x: position.x, y: position.y } }),
    };
    // Dveře před korpusem přesahují dno – skříň spuštěná na podlahu je tam nemá kam dát.
    const doors = placed.elevation < c.elevation ? cabinetSlidingProblem(placed) : null;
    if (doors) fail('invalid', doors);
    const next = turnedPlanDims(c, placed, rotationAbout({ x: 0, y: 0 }, placed.angle - c.angle));
    if (mark === undefined) return { model: putCabinet(model, next) };
    if (!mark.trim()) return { model: withoutMark(putCabinet(model, next), cabinetId) };
    return { model: putCabinet(model, marked(next, mark, true)) };
  },
});

type SetCorpus = Partial<CorpusInput> & { cabinetId: Id; thickness?: number; back?: boolean };

/** Záda zapnout / vypnout = odebrat / přidat klíč `back` mezi trvale smazané dílce. */
function withBack(c: Cabinet, back: boolean | undefined): Cabinet {
  if (back === undefined) return c;
  const rest = (c.removed ?? []).filter((k) => k !== 'back');
  return { ...c, removed: back ? rest : [...rest, 'back'] };
}

/** Ustoupený sokl má z nastavení nožek jen odsazení. */
const onlySetback = (l: object) => Object.keys(l).every((k) => k === 'setback');

export const cabinetSetCorpus = defineCommand<SetCorpus>({
  name: 'cabinet.setCorpus',
  label: 'Rozměry skříně',
  description:
    'Pomůcka korpus na existující skříni: nové rozměry (width, height, depth), sokl, počet polic a dvířek; ' +
    'co chybí, zůstane z posledního použití. Dílce se přestaví; přihrádky zůstanou (počet polic, dvířka ' +
    'nebo závěs je nahradí jednou přihrádkou), ručně upravené (zamčené) a ruční dílce zůstanou, jak jsou. ' +
    'thickness = tloušťka desek korpusu a polic, back = záda ano / ne (úvodní formulář nové skříně); ' +
    'Kus stojící zády u stěny drží při změně hloubky záda, posune se čelo; volně stojící drží čelo. ' +
    'fillers = dolištování vlevo / vpravo / nahoře (mm, automaticky cabinet.fitFillers).',
  group: GROUP,
  params: S.object(
    {
      cabinetId: S.id,
      ...CORPUS_FIELDS,
      thickness: S.number('tloušťka desek korpusu a polic (mm)', { minimum: 6, maximum: 60 }),
      back: { type: 'boolean', description: 'záda skříně; false = bez zad' },
    },
    ['cabinetId'],
  ),
  run(model, { cabinetId, thickness, back, ...p }) {
    const was = corpusOf(model, cabinetId);
    const c = withBack(withThickness(was, thickness), back);
    // Police, obklad nebo deska na podpěrách: z hotového kusu by se tiše stala výchozí skříň.
    if (!c.corpus && c.boards.length && !(p.width && p.height && p.depth))
      fail(
        'invalid',
        `${c.name} není skříň s korpusem – rozměry mění cabinet.setKit. Skříň z něj udělá jen zadání width, height i depth.`,
      );
    const box = c.corpus ?? {
      width: 600,
      height: 2000,
      depth: 600,
      plinth: 0,
      shelves: 0,
      doors: 0 as const,
    };
    // Dolištování se doplní po stranách (fillers: { left } nechá pravé a horní).
    const fillers = p.fillers && { ...box.fillers, ...p.fillers };
    // Nožky se doplní po polích (legs: { count } nechá ostatní); bez soklu dostanou výchozí výšku.
    const style = p.plinthStyle ?? box.plinthStyle ?? 'recessed';
    if (p.legs && style !== 'legs' && !(style === 'recessed' && onlySetback(p.legs)))
      fail('invalid', 'Nožky (legs) má jen skříň na nožkách – zadej i plinthStyle: legs');
    // Jiný druh soklu začíná s výchozím odsazením.
    const own = style === (box.plinthStyle ?? 'recessed') ? box.legs : undefined;
    const legs = p.legs ? { ...own, ...p.legs } : own;
    const plinth = p.plinth ?? (p.plinthStyle === 'legs' && !box.plinth ? LEG_HEIGHT : box.plinth);
    const { legs: _was, ...rest } = box;
    const corpus = corpusFrom({ ...rest, ...p, plinth, ...(fillers && { fillers }), ...(legs && { legs }) });
    checkCorpus(corpus, c.roles);
    // Jiný počet polic / dvířek / závěs nahradí přihrádky jednou; stejné číslo dělení nezruší.
    const differs = (k: 'shelves' | 'doors' | 'hinge') => p[k] !== undefined && p[k] !== box[k];
    const reset = differs('shelves') || differs('doors') || differs('hinge');
    const spaces = reset || !c.spaces ? spacesFromCorpus(corpus) : c.spaces;
    const why =
      spacesProblem(corpus, spaces, c.roles) ??
      (c.fronts ? facesProblem({ ...c, corpus }, c.fronts) : null) ??
      cabinetSlidingProblem({ ...c, corpus });
    if (why) fail('invalid', why);
    // Stará tloušťka desek pro zamčené dílce (follow.ts – police drží vazbu k boku).
    const sized = putCabinet(model, rebuildCabinet(c, corpus, spaces, was.roles));
    const next = p.depth === undefined ? sized : depthFromWall(model, sized, cabinetId);
    const notes = [
      ...(c.fronts ? (withNotes(next, cabinetId).notes ?? []) : []),
      ...plinthFindings(next, cabinetOf(next, cabinetId)).map((x) => x.message),
    ];
    return notes.length ? { model: next, notes } : { model: next };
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
    'Nastaví roli dílců skříně (korpus, záda, dvířka, sokl, dolištování, police pevná / nastavitelná, ' +
    'zaklopení šikminy): ' +
    'materiál materialId (material.list; null = bez materiálu), dekor, hranu a tloušťku. Nová tloušťka ' +
    'změní tloušťku všech dílců role a skříň s korpusem se hned přepočítá (délky a polohy sousedních dílců).',
  group: GROUP,
  params: S.object(
    {
      cabinetId: S.id,
      role: ROLE_ENUM,
      materialId: { oneOf: [S.id, { type: 'null' }], description: 'materiál role; null = bez materiálu' },
      thickness: S.number('tloušťka desek (mm; všechny desky role)', { minimum: 1 }),
      decor: { type: 'string', description: 'barva nebo dekor (bílá, dub)' },
      edge: { type: 'string', description: 'hrana (ABS 2 mm dub)' },
    },
    ['cabinetId', 'role'],
  ),
  run(model, { cabinetId, role, ...p }) {
    const c = cabinetOf(model, cabinetId);
    checkMaterial(model, p.materialId);
    const was = c.roles[role] ?? { ...ROLE_DEFAULTS[role], materialId: null };
    const spec = { ...was, ...p };
    const boards = p.thickness
      ? c.boards.map((b) => (b.role === role ? { ...b, thickness: p.thickness as number } : b))
      : c.boards;
    const next = { ...c, roles: { ...c.roles, [role]: spec }, boards };
    // Stůl (atyp A4): nová tloušťka desky nebo podnože přestaví stůl, výška stolu zůstane.
    if (next.kind === 'table' && next.table) {
      const why = tableProblem(model, next.roles, {
        ...next.table,
        outline: tableOutline(next, next.table),
      });
      if (why) fail('invalid', why);
      return { model: putCabinet(model, rebuildTable(model, next, next.table)) };
    }
    // Délky dílců, čela, kolejnice i ústup vnitřku vycházejí z tlouštěk: skříň se zkontroluje a přestaví.
    if (p.thickness && next.corpus && next.spaces) {
      checkCorpus(next.corpus, next.roles);
      const why =
        spacesProblem(next.corpus, next.spaces, next.roles) ??
        (next.fronts ? facesProblem(next, next.fronts) : null) ??
        cabinetSlidingProblem(next);
      if (why) fail('invalid', why);
      return { model: putCabinet(model, rebuildCabinet(next, next.corpus, next.spaces, c.roles)) };
    }
    return { model: putCabinet(model, next) };
  },
});
