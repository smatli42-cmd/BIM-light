// Parametry zaměření v příkazech terénu a jejich převod do modelu (navrh-teren T1c).
import type { IdGenerator } from '../../ids/index.ts';
import { COLUMN_ROLES, HEIGHT_FROMS, POINT_ISSUES, TEXT_ANCHORS } from '../../terrain/survey-types.ts';
import type { PointSource, SurveyPoint, SurveyReading } from '../../terrain/survey-types.ts';
import { isUsed } from '../../terrain/survey/points.ts';
import { pointsProblem } from '../../terrain/survey/valid.ts';
import type { SiteOrigin } from '../../terrain/types.ts';
import { S, type JsonSchema } from '../schema.ts';
import { fail } from '../types.ts';
import { check, DAY, ORIGIN } from './params.ts'; // prettier-ignore

type PointParams = Omit<SurveyPoint, 'no' | 'from' | 'z'> & { no?: string; z?: number | null; from?: SurveyPoint['from'] }; // prettier-ignore

export interface SurveyParams {
  readonly file: string;
  readonly points: readonly PointParams[];
  readonly reading?: SurveyReading;
  readonly shiftZ?: number;
  readonly origin?: SiteOrigin;
  readonly fetched: string;
}

export const NUMBERS = (description: string): JsonSchema => ({ type: 'array', minItems: 2, maxItems: 2, items: { type: 'number' }, description }); // prettier-ignore

export const READING_FIELDS: Readonly<Record<string, JsonSchema>> = {
  columns: { type: 'array', items: S.enumOf(COLUMN_ROLES, 'význam sloupce'), description: 'význam sloupců seznamu bodů zleva' }, // prettier-ignore
  layers: {
    type: 'object',
    description:
      'význam obsahu hladin DXF: klíč „hladina|druh“ z terrain.readSurvey, hodnota points / heights / numbers / edges / none',
  },
  offset: NUMBERS('posun textu výšky od bodu [vpravo, nahoru] v násobcích výšky písma'),
  anchor: S.enumOf(TEXT_ANCHORS, 'od kterého místa textu se posun měří'),
  order: S.enumOf(['yx', 'xy'], 'pořadí souřadnic; chybí = pozná se z velikosti čísel'),
  base: { type: 'number', description: 'kolik m přičíst ke zkráceným výškám (49.57 → 249,57: 200)' },
  shift: NUMBERS('kolik m přičíst ke zkráceným nebo místním souřadnicím [Y, X]'),
  skipCodes: { type: 'array', items: { type: 'string' }, description: 'kódy bodů, které do terénu nepatří' },
};

const READING: JsonSchema = {
  ...S.object({ format: S.enumOf(['txt', 'dxf'], 'druh souboru'), ...READING_FIELDS }, ['format']),
  description: 'jak se soubor četl (kvůli Načíst znovu)',
};

const POINT: JsonSchema = S.object(
  {
    no: { type: 'string', description: 'číslo bodu i s nulami' },
    e: { type: 'number', description: 'východ v m S-JTSK (= −Y)' },
    n: { type: 'number', description: 'sever v m S-JTSK (= −X)' },
    z: { oneOf: [{ type: 'number' }, { type: 'null' }], description: 'výška v m Bpv, null = neznámá' },
    code: { type: 'string', description: 'kód bodu' },
    from: S.enumOf(HEIGHT_FROMS, 'odkud výška je'),
    text: { type: 'string', description: 'původní znění výšky' },
    textAt: NUMBERS('místo ručně přiřazeného textu ve výkresu'),
    other: S.object({ z: { type: 'number' }, text: { type: 'string' } }, ['z', 'text']),
    issue: S.enumOf(POINT_ISSUES, 'co není jasné'),
    near: { type: 'number', description: 'obvyklá výška sousedů' },
    state: S.enumOf(['waiting', 'excluded'], 'čeká na rozhodnutí, vyřazený; chybí = v terénu'),
    checked: { type: 'boolean', description: 'rozhodl uživatel' },
  },
  ['e', 'n'],
);

export const SURVEY: JsonSchema = {
  ...S.object(
    {
      file: { type: 'string', description: 'jméno souboru' },
      points: { type: 'array', minItems: 1, maxItems: 40_000, items: POINT },
      reading: READING,
      shiftZ: { type: 'number', description: 'posun výšek celého souboru (m)' },
      origin: ORIGIN,
      fetched: DAY,
    },
    ['file', 'points', 'fetched'],
  ),
  description:
    'zaměření geodeta: body v m S-JTSK s výškou Bpv. Celý soubor TXT nebo DXF čte terrain.importSurvey',
};

/** Hranice a napojení zaměření na okolí. */
export const EDGE_FIELDS: Readonly<Record<string, JsonSchema>> = {
  blend: { type: 'number', minimum: 0, maximum: 100, description: 'pás kolem zaměření (m), kde se výškový rozdíl rozpustí; výchozí 10, 0 = bez úprav (schod)' }, // prettier-ignore
  maxEdge: { type: 'number', minimum: 1, maximum: 1000, description: 'nejdelší hrana trojúhelníku na okraji zaměření (m); výchozí 15' }, // prettier-ignore
};

export function surveyFrom(p: SurveyParams, newId: IdGenerator): PointSource {
  const points = p.points.map((q): SurveyPoint => {
    const { no = '', z = null, from = 'column', ...rest } = q;
    const lost = z === null && !rest.state;
    return { no, z, from, ...rest, ...(lost && { issue: 'missing' as const, state: 'waiting' as const }) };
  });
  const s: PointSource = {
    id: newId(),
    kind: 'points',
    origin: p.origin ?? 'other',
    fetched: p.fetched,
    file: p.file,
    points,
    ...(p.shiftZ && { shiftZ: p.shiftZ }),
    reading: p.reading ?? { format: 'txt' },
  };
  check(pointsProblem(s as unknown as Record<string, unknown>));
  if (points.filter(isUsed).length < 3) fail('invalid', 'Do terénu jsou potřeba aspoň tři body s výškou');
  return s;
}
