// Příkaz ceiling.compose (podhledy P11): celý podhled jedním popisem, tedy výška, úrovně s tvarem hrany, ukončení u
// stěn a zařízení. Skládá ho stejnými příkazy, jaké používá myš, takže výsledek jde dál upravovat jako kreslený rukou.
import { ceilingIssues } from '../../ceiling/check.ts';
import { ceilingDesign, ownEdges } from '../../ceiling/describe.ts';
import { edgeRows, wallRows } from '../../ceiling/edge-rows.ts';
import type { FaceSide } from '../../covering/types.ts';
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { S, type JsonSchema } from '../schema.ts';
import { CommandFailure, defineCommand, fail, type CommandContext, type CommandResult } from '../types.ts';
import { ceilingCreate } from './create.ts';
import { ceilingUpdate } from './edit.ts';
import { EDGE_SCHEMA, WALL_EDGE_SCHEMA } from './edge-shared.ts';
import { ceilingSetEdge, ceilingSetWallEdge } from './edge.ts';
import { ceilingArrayFixtures } from './fixture-row.ts';
import { ceilingAddFixture } from './fixture.ts';
import { ceilingAddLevel, ceilingDeleteLevel } from './level.ts';
import { levelsOf, solvedOf } from './level-shared.ts';
import { ceilingOf, GROUP, HEIGHT_SCHEMA, lowerNotes, TYPE_SCHEMA, type HeightInput } from './shared.ts';

type LevelInput = Omit<Parameters<typeof ceilingAddLevel.run>[1], 'ceilingId'> & { edge?: string };
type FixtureInput = Omit<Parameters<typeof ceilingAddFixture.run>[1], 'storeyId' | 'status'>;
type RowInput = Omit<Parameters<typeof ceilingArrayFixtures.run>[1], 'storeyId'>;

interface Params extends HeightInput {
  roomId?: Id;
  ceilingId?: Id;
  typeId?: string;
  levels?: LevelInput[];
  walls?: string;
  windows?: string;
  wallEdges?: { wallId: Id; side?: FaceSide; edge: string }[];
  fixtures?: FixtureInput[];
  rows?: RowInput[];
}

/** Rozdělaný podhled: každý krok je jeden příkaz nad výsledkem předchozího. */
interface Work {
  model: Model;
  readonly created: Id[];
  readonly notes: string[];
}

/** Provede krok; chyba řekne, které části popisu se týká. */
function step(w: Work, what: string, run: (m: Model) => CommandResult): readonly Id[] {
  try {
    const r = run(w.model);
    w.model = r.model;
    w.created.push(...(r.created ?? []));
    return r.created ?? [];
  } catch (e) {
    if (e instanceof CommandFailure) fail(e.code, `${what}: ${e.message}`);
    throw e;
  }
}

/** Základní úroveň: nový podhled místnosti, nebo nová výška a skladba hotového. */
function base(w: Work, p: Params, ctx: CommandContext): Id {
  const height = {
    ...(p.clearHeight !== undefined && { clearHeight: p.clearHeight }),
    ...(p.drop !== undefined && { drop: p.drop }),
    ...(p.typeId && { typeId: p.typeId }),
  };
  if (p.roomId) {
    const roomId = p.roomId;
    return step(w, 'Podhled', (m) => ceilingCreate.run(m, { roomId, ...height }, ctx))[0] ?? '';
  }
  const id = ceilingOf(w.model, p.ceilingId ?? '').id;
  if (p.levels)
    for (const l of levelsOf(ceilingOf(w.model, id)))
      step(w, l.name, (m) => ceilingDeleteLevel.run(m, { ceilingId: id, levelId: l.id }, ctx));
  if (Object.keys(height).length)
    step(w, 'Podhled', (m) => ceilingUpdate.run(m, { ceilingIds: [id], ...height }, ctx));
  return id;
}

/** Úrovně a potom tvary jejich hran: sousedy jde určit, až když jsou všechny. */
function levels(w: Work, ceilingId: Id, list: readonly LevelInput[], ctx: CommandContext) {
  const made = list.map(({ edge, ...l }) => {
    const what = `Úroveň ${l.name ?? l.kind}`;
    const [id = ''] = step(w, what, (m) => ceilingAddLevel.run(m, { ceilingId, ...l }, ctx));
    return { id, edge, what };
  });
  for (const { id, edge, what } of made) {
    if (!edge) continue;
    const own = ownEdges(edgeRows(w.model, solvedOf(w.model, ceilingId)), id);
    if (!own.length) w.notes.push(`${what}: tvar hrany nemá kam přijít, úroveň žádnou hranu nemá.`);
    for (const { pair } of own)
      step(w, what, (m) => ceilingSetEdge.run(m, { ceilingId, a: pair[0], b: pair[1], edge }, ctx));
  }
}

/** Ukončení: všechny stěny, pak stěny s okny, nakonec jednotlivé stěny. */
function walls(w: Work, ceilingId: Id, p: Params, ctx: CommandContext) {
  const set = (what: string, use: { wallId?: Id; side?: FaceSide; edge: string }) =>
    step(w, what, (m) => ceilingSetWallEdge.run(m, { ceilingId, ...use }, ctx));
  if (p.walls) set('Stěny', { edge: p.walls });
  if (p.windows) {
    const edge = p.windows;
    const own = wallRows(w.model, solvedOf(w.model, ceilingId)).filter((x) => x.windows);
    if (!own.length) w.notes.push('U podhledu není žádná stěna s oknem, ukončení windows se nepoužilo.');
    for (const wallId of new Set(own.map((x) => x.wallId))) set('Stěna s oknem', { wallId, edge });
  }
  for (const x of p.wallEdges ?? []) set('Stěna', x);
}

const without = (s: JsonSchema, ...keys: string[]): Record<string, JsonSchema> =>
  Object.fromEntries(Object.entries(s.properties ?? {}).filter(([k]) => !keys.includes(k)));

const LEVELS: JsonSchema = {
  type: 'array',
  maxItems: 20,
  description:
    'úrovně v jiné výšce než základní, jako ceiling.addLevel; pozdější překrývá dřívější. Zadané nahradí dosavadní (i s výjimkami tvaru jejich hran), prázdné je smažou.',
  items: S.object(
    {
      ...without(ceilingAddLevel.params, 'ceilingId'),
      edge: { ...EDGE_SCHEMA, description: `${EDGE_SCHEMA.description}; chybí = rovné čelo` },
    },
    ['kind'],
  ),
};

const WALL_USES: JsonSchema = {
  type: 'array',
  description: 'ukončení u jednotlivých stěn (ceiling.context, walls)',
  items: S.object({ ...without(ceilingSetWallEdge.params, 'ceilingId') }, ['wallId', 'edge']),
};

const FIXTURES: JsonSchema = {
  type: 'array',
  maxItems: 50,
  description: 'jednotlivá zařízení, přidají se k dosavadním (jako ceiling.addFixture)',
  items: S.object(without(ceilingAddFixture.params, 'storeyId', 'status'), ['kind', 'point']),
};

const ROWS: JsonSchema = {
  type: 'array',
  maxItems: 20,
  description: 'řady bodovek a jiných zařízení na přesné míry (jako ceiling.arrayFixtures)',
  items: S.object(without(ceilingArrayFixtures.params, 'storeyId'), ['point']),
};

export const ceilingCompose = defineCommand<Params>({
  name: 'ceiling.compose',
  label: 'Podhled jedním popisem',
  description:
    'Celý podhled jedním popisem a jedním krokem Zpět: roomId = nový přes celou místnost, ceilingId = úprava hotového. ' +
    'Základní výška clearHeight nebo drop, skladba typeId, levels = úrovně s tvarem hrany edge (led = LED kaslík k vyšší ' +
    'ploše), walls = ukončení u všech stěn, windows = u stěn s okny (curtain = záclonový kaslík), wallEdges = u ' +
    'jednotlivých stěn, fixtures a rows = zařízení. Co není zadané, zůstane. Míry místnosti, stolů a linky dává ' +
    'ceiling.context. Vrací ceilingId, levels (id, name), design = popis po řádcích a issues = upozornění kontroly.',
  group: GROUP,
  icon: 'ceiling',
  examples: [
    {
      roomId: 'ROOM_ID',
      clearHeight: 2650,
      levels: [
        { kind: 'band', width: 500, clearHeight: 2500, edge: 'led' },
        {
          ...{ kind: 'drop', name: 'Sníženina nad linkou', clearHeight: 2400 },
          ...{ center: { x: 1800, y: 4250 }, width: 3600, depth: 1500 },
        },
        {
          ...{ kind: 'island', name: 'Ostrůvek nad stolem', clearHeight: 2400 },
          ...{ center: { x: 1900, y: 2300 }, width: 1800, depth: 900 },
        },
      ],
      windows: 'curtain',
    },
    {
      ceilingId: 'CEILING_ID',
      walls: 'gap',
      rows: [{ point: { x: 2500, y: 800 }, count: 4, side: 800, spacing: 1200 }],
    },
  ],
  params: S.object(
    {
      roomId: { ...S.id, description: 'místnost bez podhledu' },
      ceilingId: { ...S.id, description: 'hotový podhled' },
      ...HEIGHT_SCHEMA,
      typeId: TYPE_SCHEMA,
      levels: LEVELS,
      walls: WALL_EDGE_SCHEMA,
      windows: WALL_EDGE_SCHEMA,
      wallEdges: WALL_USES,
      fixtures: FIXTURES,
      rows: ROWS,
    },
    [],
  ),
  run(model, p, ctx) {
    if (!p.roomId === !p.ceilingId) fail('invalid-params', 'Zadej roomId, nebo ceilingId');
    const w: Work = { model, created: [], notes: [] };
    const ceilingId = base(w, p, ctx);
    const before = w.created.length;
    levels(w, ceilingId, p.levels ?? [], ctx);
    const ids = w.created.slice(before);
    walls(w, ceilingId, p, ctx);
    const { storeyId } = ceilingOf(w.model, ceilingId);
    p.fixtures?.forEach((f, i) =>
      step(w, `Zařízení ${i + 1}`, (m) => ceilingAddFixture.run(m, { storeyId, ...f }, ctx)),
    );
    p.rows?.forEach((r, i) =>
      step(w, `Řada ${i + 1}`, (m) => ceilingArrayFixtures.run(m, { storeyId, ...r }, ctx)),
    );
    const s = solvedOf(w.model, ceilingId);
    return {
      model: w.model,
      created: w.created,
      notes: [...w.notes, ...lowerNotes(w.model, [ceilingId])],
      output: {
        ceilingId,
        levels: s.levels.filter((l) => ids.includes(l.id)).map((l) => ({ id: l.id, name: l.name })),
        design: ceilingDesign(w.model, s),
        issues: ceilingIssues(w.model, s).map((i) => `${i.title}: ${i.message}`),
      },
    };
  },
});
