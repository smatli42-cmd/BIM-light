// Příkaz ceiling.compose (podhledy P11): celý podhled jedním popisem, tedy výška, úrovně s tvarem hrany, ukončení u
// stěn a zařízení. Skládá ho stejnými příkazy, jaké používá myš, takže výsledek jde dál upravovat jako kreslený rukou.
import { ceilingIssues } from '../../ceiling/check.ts';
import { ceilingDesign } from '../../ceiling/describe.ts';
import { wallRows } from '../../ceiling/edge-rows.ts';
import { insidePolys } from '../../ceiling/segments.ts';
import type { FaceSide } from '../../covering/types.ts';
import type { Vec2 } from '../../geometry/index.ts';
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { S, type JsonSchema } from '../schema.ts';
import { defineCommand, fail, type CommandContext } from '../types.ts';
import { ceilingCreate } from './create.ts';
import { ceilingUpdate } from './edit.ts';
import { EDGE_SCHEMA, WALL_EDGE_SCHEMA } from './edge-shared.ts';
import { ceilingSetWallEdge } from './edge.ts';
import { ceilingArrayFixtures } from './fixture-row.ts';
import { ceilingAddFixture } from './fixture.ts';
import { composeInto, dropLevels, step, type LevelInput, type Work } from './compose-levels.ts';
import { ceilingAddLevel } from './level.ts';
import { levelsOf, solvedOf } from './level-shared.ts';
import { ceilingOf, GROUP, HEIGHT_SCHEMA, lowerNotes, TYPE_SCHEMA, type HeightInput } from './shared.ts';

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

/** Výška a skladba, které se od hotového podhledu liší: přečtené z ceiling.context a poslané zpátky nic nezmění. */
function changed(m: Model, id: Id, p: Params): Params {
  const s = solvedOf(m, id);
  const { clearHeight, typeId, ...rest } = p;
  return {
    ...rest,
    ...(clearHeight !== undefined && clearHeight !== Math.round(s.bottom - s.floor) && { clearHeight }),
    ...(typeId && typeId !== s.type.id && { typeId }),
  };
}

const heightAndType = (p: Params) => ({
  ...(p.clearHeight !== undefined && { clearHeight: p.clearHeight }),
  ...(p.drop !== undefined && { drop: p.drop }),
  ...(p.typeId && { typeId: p.typeId }),
});

/** Základní úroveň: nový podhled místnosti, nebo nová výška a skladba hotového. */
function base(w: Work, p: Params, ctx: CommandContext): Id {
  if (p.roomId) {
    const roomId = p.roomId;
    return step(w, 'Podhled', (m) => ceilingCreate.run(m, { roomId, ...heightAndType(p) }, ctx))[0] ?? '';
  }
  const id = ceilingOf(w.model, p.ceilingId ?? '').id;
  if (p.levels) dropLevels(w, id, p.levels, ctx);
  const height = heightAndType(changed(w.model, id, p));
  if (Object.keys(height).length)
    step(w, 'Podhled', (m) => ceilingUpdate.run(m, { ceilingIds: [id], ...height }, ctx));
  return id;
}

/** Zařízení patří do tohohle podhledu; bod vedle by ho položil do jiné místnosti. */
function inside(w: Work, ceilingId: Id, what: string, p: Vec2) {
  if (!insidePolys(p, solvedOf(w.model, ceilingId).plan)) fail('invalid', `${what}: bod leží mimo podhled`);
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
    'úrovně v jiné výšce než základní, jako ceiling.addLevel; pozdější překrývá dřívější. S id z ceiling.context hotová ' +
    'úroveň zůstane a změní se jen v tom, co je jinak; bez id vznikne nová. Hotová, která v seznamu chybí, se smaže.',
  items: S.object(
    {
      id: { type: 'string', description: 'id hotové úrovně (ceiling.context, levels)' },
      ...without(ceilingAddLevel.params, 'ceilingId'),
      edge: {
        ...EDGE_SCHEMA,
        description: `${EDGE_SCHEMA.description}; chybí = rovné čelo, u hotové úrovně beze změny (rovné vrátí straight)`,
      },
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
    composeInto(w, ceilingId, p.levels ?? [], ctx);
    walls(w, ceilingId, p, ctx);
    const { storeyId } = ceilingOf(w.model, ceilingId);
    p.fixtures?.forEach((f, i) => {
      inside(w, ceilingId, `Zařízení ${i + 1}`, f.point);
      step(w, `Zařízení ${i + 1}`, (m) => ceilingAddFixture.run(m, { storeyId, ...f }, ctx));
    });
    p.rows?.forEach((r, i) => {
      inside(w, ceilingId, `Řada ${i + 1}`, r.point);
      step(w, `Řada ${i + 1}`, (m) => ceilingArrayFixtures.run(m, { storeyId, ...r }, ctx));
    });
    const s = solvedOf(w.model, ceilingId);
    return {
      model: w.model,
      created: w.created,
      notes: [...w.notes, ...lowerNotes(w.model, [ceilingId])],
      output: {
        ceilingId,
        levels: levelsOf(s.ceiling).map((l) => ({ id: l.id, name: l.name })),
        design: ceilingDesign(w.model, s),
        issues: ceilingIssues(w.model, s).map((i) => `${i.title}: ${i.message}`),
      },
    };
  },
});
