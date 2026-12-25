// Příkazy terénních hran, zídek a obrubníků (navrh-teren kap. 7, T2). Výšky z bodů geodeta se počítají samy, příkaz
// ukládá jen čáru a rozhodnutí.
import type { Vec2 } from '../../geometry/index.ts';
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import type { Breakline, BreaklineKind, BreakVertex } from '../../terrain/breakline-types.ts';
import { toJtsk } from '../../terrain/place.ts';
import { changeEdge, settledWalls, type EdgeChange } from '../../terrain/survey/edge-change.ts';
import { terrainEdges } from '../../terrain/survey/surface.ts';
import type { Terrain } from '../../terrain/types.ts';
import { breaklinesProblem, MAX_VERTICES } from '../../terrain/valid-breakline.ts';
import { S, type JsonSchema } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { check } from './params.ts';
import { siteOf } from './shared.ts';
import { EDGE_KIND, EDGE_OPTIONS } from './survey-params.ts';
import { checked } from './survey.ts';

/** Zapíše hrany do terénu; u zídky platí obě výšky bodů, které na ní čekaly. */
function withLines(model: Model, lines: readonly Breakline[], changed: readonly Breakline[] = []): Model {
  check(breaklinesProblem(lines));
  const site = siteOf(model);
  const { breaklines: _b, ...rest } = site.terrain;
  const sources = rest.sources.map((s) => {
    if (s.kind !== 'points') return s;
    const points = settledWalls(s.points, changed);
    return points === s.points ? s : { ...s, points };
  });
  const terrain: Terrain = { ...rest, sources, ...(lines.length && { breaklines: lines }) };
  return checked({ ...model, site: { ...site, terrain } });
}

const linesOf = (m: Model) => siteOf(m).terrain.breaklines ?? [];
const HEIGHTS = (description: string): JsonSchema => ({ type: 'array', items: { oneOf: [{ type: 'number' }, { type: 'null' }] }, description }); // prettier-ignore
const HEIGHT: JsonSchema = {
  type: 'number',
  description: 'výška zídky nebo obrubníku (m): pata = hlava − height',
};
const SIDE = S.enumOf(['left', 'right'], 'na které straně čáry ve směru kreslení je níž; chybí = podle okolních bodů'); // prettier-ignore

interface AddParams {
  readonly points: readonly Vec2[];
  readonly name?: string;
  readonly kind?: BreaklineKind;
  readonly heights?: readonly (number | null)[];
  readonly lows?: readonly (number | null)[];
  readonly height?: number;
  readonly lowSide?: 'left' | 'right';
  readonly tolerance?: number;
}

const NAMES: Readonly<Record<BreaklineKind, string>> = {
  slope: 'Hrana svahu',
  wall: 'Zídka',
  kerb: 'Obrubník',
  none: 'Čára',
};

export const terrainAddBreakline = defineCommand<AddParams>({
  name: 'terrain.addBreakline',
  label: 'Přidat hranu terénu',
  description:
    'Přidá do zaměření terénní hranu, zídku nebo obrubník: trojúhelníky terénu ji nepřekročí a vrstevnice se na ní ' +
    'zlomí. points = body stavby v mm. Výšku dá bod geodeta, který na čáře leží; jinde heights (m Bpv, null = neznámá), ' +
    'mezi známými se dopočítá. Zídka má dolní výšky z lows, nebo z height. Méně než dvě výšky = jen podklad.',
  group: 'Terén',
  params: S.object({ points: { type: 'array', minItems: 2, maxItems: MAX_VERTICES, items: S.point, description: 'body čáry' }, kind: EDGE_KIND, ...EDGE_OPTIONS, heights: HEIGHTS('výšky bodů čáry v m Bpv (u zídky hlava)'), lows: HEIGHTS('dolní výšky zídky v m Bpv'), height: HEIGHT, lowSide: SIDE }, ['points']), // prettier-ignore
  examples: [{ points: [{ x: 0, y: -4000 }, { x: 9000, y: -4000 }], kind: 'wall', name: 'Zídka u terasy', heights: [251.8, 251.6], height: 0.8 }], // prettier-ignore
  run(model, p, ctx) {
    if (!siteOf(model).terrain.sources.some((s) => s.kind === 'points'))
      fail('invalid', 'Hrany patří k zaměření geodeta a v terénu žádné není');
    for (const list of [p.heights, p.lows])
      if (list && list.length !== p.points.length) fail('invalid', 'Výšek musí být stejně jako bodů čáry');
    const kind = p.kind ?? 'slope';
    const vertices = p.points.map((q, i): BreakVertex => {
      const [e, n] = toJtsk(model.project.georef, q);
      const [z, low] = [p.heights?.[i] ?? null, p.lows?.[i] ?? null];
      if (z === null && low !== null) fail('invalid', 'Dolní výška bez horní nejde');
      return { e, n, ...(z !== null && { z, from: 'manual' as const }), ...(low !== null && { low }) };
    });
    const line: Breakline = {
      id: ctx.newId(), kind, name: p.name?.trim() || NAMES[kind], vertices,
      ...(p.tolerance !== undefined && { tolerance: p.tolerance }),
      ...(p.height !== undefined && { height: p.height }),
      ...(p.lowSide && { lowSide: p.lowSide }),
    }; // prettier-ignore
    return { model: withLines(model, [...linesOf(model), line], [line]), created: [line.id] };
  },
});

const END = (which: string): JsonSchema => ({
  oneOf: [S.enumOf(['cut', 'around'], ''), { type: 'number' }, { type: 'null' }],
  description: `${which} čáry bez výšky: cut = uříznout u posledního bodu, around = odhad z okolních bodů, číslo = výška v m Bpv, null = nerozhodnuto`,
});

/** Výška vrcholu, na kterém leží bod geodeta, patří bodu. */
function checkFree(t: Terrain, l: Breakline, c: EdgeChange) {
  const last = l.vertices.length - 1;
  const asked = [
    ...(typeof c.start === 'number' ? [0] : []),
    ...(typeof c.end === 'number' ? [last] : []),
    ...(c.heights ?? []).filter((h) => h.z !== null).map((h) => h.vertex),
  ];
  const wrong = asked.find((i) => !l.vertices[i]);
  if (wrong !== undefined) fail('not-found', `Vrchol ${wrong} hrana nemá`);
  const r = terrainEdges(t).find((x) => x.line.id === l.id);
  if (r?.vertices.some((v) => v.own !== null && v.from === 'point' && asked.includes(v.own)))
    fail('invalid', 'Ve vrcholu je bod geodeta. Oprav výšku bodu (terrain.setPointHeight).');
}

export const terrainSetBreaklineHeights = defineCommand<{ breaklineId: Id } & EdgeChange>({
  name: 'terrain.setBreaklineHeights',
  label: 'Upravit hranu terénu',
  description:
    'Změní terénní hranu: druh (hrana svahu, zídka, obrubník, jen podklad), odchylku, výšku zídky, co s koncem bez ' +
    'výšky (start, end) a zapsané výšky vrcholů (heights; m Bpv bez posunu souboru, null zruší). Výšku vrcholu na bodě ' +
    'geodeta mění terrain.setPointHeight. Stav hran vrací terrain.breaklines.',
  group: 'Terén',
  params: S.object(
    {
      breaklineId: S.id,
      kind: EDGE_KIND,
      ...EDGE_OPTIONS,
      height: { oneOf: [HEIGHT, { type: 'null' }], description: 'výška zídky (m); null = z bodů' },
      lowSide: { oneOf: [SIDE, { type: 'null' }], description: 'nižší strana; null = podle okolních bodů' },
      start: END('začátek'),
      end: END('konec'),
      heights: { type: 'array', items: S.object({ vertex: { type: 'integer', minimum: 0, description: 'pořadí vrcholu od 0 (vertex z terrain.breaklines)' }, z: { oneOf: [{ type: 'number' }, { type: 'null' }] }, low: { type: 'number', description: 'dolní výška zídky' } }, ['vertex', 'z']) }, // prettier-ignore
    },
    ['breaklineId'],
  ),
  run(model, { breaklineId, ...c }) {
    const list = linesOf(model);
    const old = list.find((l) => l.id === breaklineId) ?? fail('not-found', 'Hrana neexistuje');
    const next = changeEdge(old, { ...c, ...(c.name !== undefined && { name: c.name.trim() || old.name }) });
    checkFree(siteOf(model).terrain, next, c);
    return { model: withLines(model, list.map((l) => (l === old ? next : l)), [next]) }; // prettier-ignore
  },
});

export const terrainRemoveBreaklines = defineCommand<{ ids: Id[] }>({
  name: 'terrain.removeBreaklines',
  label: 'Odebrat hrany terénu',
  description:
    'Odebere terénní hrany z modelu. Hrana ze souboru se při Načíst znovu vrátí; natrvalo ji vypne druh „jen podklad“ ' +
    '(terrain.setBreaklineHeights, kind none).',
  group: 'Terén',
  params: S.object({ ids: { type: 'array', minItems: 1, items: S.id } }, ['ids']),
  run(model, { ids }) {
    const list = linesOf(model);
    if (ids.some((id) => !list.some((l) => l.id === id))) fail('not-found', 'Hrana neexistuje');
    return { model: withLines(model, list.filter((l) => !ids.includes(l.id))) }; // prettier-ignore
  },
});

export const BREAKLINE_COMMANDS = [
  terrainAddBreakline,
  terrainSetBreaklineHeights,
  terrainRemoveBreaklines,
] as const;
