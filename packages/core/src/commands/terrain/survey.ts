// Příkazy zaměření (navrh-teren T1c): vložit soubor, opravit výšku, vyřadit nebo potvrdit body, hranice, napojení
// na okolí a posun celého souboru. Co program nerozhodl jistě, čeká a do terénu nevstoupí.
import type { Id, IdGenerator } from '../../ids/index.ts';
import type { Georeference, Model } from '../../model/types.ts';
import { gridsAtJtsk } from '../../terrain/height.ts';
import { isPlaced } from '../../terrain/place.ts';
import type { PointSource, SurveyPoint, SurveyReading } from '../../terrain/survey-types.ts';
import { accepted, changePoints, excluded, restored, withHeight } from '../../terrain/survey/decide.ts';
import { isUsed } from '../../terrain/survey/points.ts';
import { openSurvey, readSurvey, surveyData, type SurveyAsk } from '../../terrain/survey/read.ts';
import { surveyTin } from '../../terrain/survey/surface.ts';
import { layersProblem, saneHeight } from '../../terrain/survey/valid.ts';
import type { JtskPoint, Terrain } from '../../terrain/types.ts';
import { ringsProblem } from '../../terrain/valid.ts';
import { DxfError } from '../../dxf/types.ts';
import { projectSetGeoreference } from '../project/storey.ts';
import { S, type JsonSchema } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { check, DAY } from './params.ts';
import { checkNear, siteOf, surveyOf, withEdges, withSources } from './shared.ts';
import { edgesFrom, EDGE_FIELDS, NUMBERS, READING_FIELDS, surveyFrom } from './survey-params.ts';

const ASKS: Readonly<Record<SurveyAsk, string>> = {
  columns: 'V souboru nepoznám souřadnice Y a X. Zadej columns.',
  shift: 'Souřadnice nesedí na S-JTSK (jsou zkrácené nebo místní). Zadej shift.',
  base: 'Výšky jsou zkrácené (49.57 místo 249,57) a okolí z ČÚZK v projektu není. Zadej base.',
  pattern:
    'U bodů nenacházím opakovaný posun textu s výškou. Zadej layers nebo offset (viz terrain.readSurvey).',
  place: 'Body leží mimo Českou republiku. Zkontroluj order a shift.',
  many: 'Zaměření má víc než 40 000 bodů a zředit ho nejde.',
};

/** Rozebere soubor; vadný soubor je chyba příkazu. */
export function opened(text: string) {
  try {
    return openSurvey(text);
  } catch (e) {
    if (e instanceof DxfError) return fail('invalid', e.message);
    throw e;
  }
}

/** Výška okolí z podkladů, které v projektu jsou. */
export const groundOf = (t: Terrain | undefined) =>
  t && ((e: number, n: number) => gridsAtJtsk(t, e, n)); // prettier-ignore

const TEXT: JsonSchema = {
  type: 'string',
  description: 'obsah souboru TXT, CSV nebo DXF',
};
export const FILE_FIELDS = { text: TEXT, ...READING_FIELDS };

interface ImportParams extends Omit<SurveyReading, 'format'> {
  readonly text: string;
  readonly file: string;
  readonly fetched: string;
  readonly sourceId?: Id;
  readonly georef?: Georeference;
  readonly edges?: boolean;
}

/** Zaměření a hrany z textu souboru; `old` = Načíst znovu. */
function readInto(model: Model, p: ImportParams, old: PointSource | undefined, newId: IdGenerator) {
  const { text, file, fetched, sourceId: _s, georef: _g, edges: _e, ...reading } = p;
  const oldEdges = old ? (model.site?.terrain?.breaklines ?? []).filter((l) => l.sourceId === old.id) : [];
  const saved = old && { ...old.reading };
  const doc = opened(text);
  check(layersProblem(reading.layers));
  if (saved && saved.format !== doc.format) fail('invalid', 'Soubor je jiného druhu než dosavadní. Vlož ho jako nový.'); // prettier-ignore
  const r = readSurvey(doc, { reading: { ...saved, ...reading }, ground: groundOf(model.site?.terrain), old: old?.points ?? [], oldEdges }); // prettier-ignore
  if (r.ask) fail('invalid', ASKS[r.ask]);
  const made = surveyFrom({ ...surveyData(r, file), fetched, ...(old?.shiftZ && { shiftZ: old.shiftZ }) }, newId);
  const source: PointSource = old ? { ...made, id: old.id, origin: old.origin } : made;
  return { source, edges: p.edges === false ? null : edgesFrom(r.edges, source.id, newId, oldEdges) };
} // prettier-ignore

export const terrainImportSurvey = defineCommand<ImportParams>({
  name: 'terrain.importSurvey',
  label: 'Vložit zaměření',
  description:
    'Vloží zaměření geodeta ze souboru TXT, CSV (číslo, Y, X, výška, kód) nebo 2D DXF s výškou napsanou u bodu a spojí ' +
    'ho s okolím z ČÚZK. Čáry na hladinách edges se stanou terénními hranami (terrain.breaklines). Bez terénu ho založí. sourceId = Načíst znovu (stejné čtení, opravy bodů zůstanou). Nejasné ' +
    'body čekají (terrain.surveyIssues). Před vložením ukáže přečtení terrain.readSurvey.',
  group: 'Terén',
  params: S.object({ ...FILE_FIELDS, file: { type: 'string', description: 'jméno souboru' }, fetched: DAY, sourceId: S.id, georef: projectSetGeoreference.params, edges: { type: 'boolean', description: 'vložit i terénní hrany, zídky a obrubníky z čar s výškou; výchozí ano' } }, ['text', 'file', 'fetched']), // prettier-ignore
  run(model, p, ctx) {
    const georef = p.georef ?? model.project.georef;
    const old = p.sourceId === undefined ? undefined : surveyOf(siteOf(model).terrain, p.sourceId);
    const { source, edges } = readInto(model, p, old, ctx.newId);
    const withLines = (m: Model) => checked(edges ? withEdges(m, source.id, edges) : m);
    if (!isPlaced(georef)) fail('invalid', 'Projekt nemá polohu v S-JTSK – zadej georef');
    checkNear(georef, source);
    const placed = { ...model, project: { ...model.project, georef: { ...georef } } };
    if (!model.site?.terrain) {
      const terrain: Terrain = { id: ctx.newId(), status: 'existing', sources: [source] };
      const site = { ...(model.site ?? { id: ctx.newId(), parcels: [], images: [] }), terrain };
      return { model: withLines({ ...placed, site }), created: [terrain.id, source.id] };
    }
    const site = siteOf(model);
    const sources = old
      ? site.terrain.sources.map((s) => (s.id === old.id ? source : s))
      : [...site.terrain.sources, source];
    return { model: withLines(withSources(placed, site, sources)), ...(!old && { created: [source.id] }) };
  },
});

/** Zaměření, ze kterého síť nevznikne (body v přímce, hranice mimo body), je chyba, ne prázdný terén. */
export function checked(m: Model): Model {
  const t = m.site?.terrain;
  if (t?.sources.some((s) => s.kind === 'points') && !surveyTin(t))
    fail('invalid', 'Z bodů zaměření terén nevznikne: leží v přímce, nebo jsou mimo zadanou hranici.');
  return m;
}

const POINTS: JsonSchema = { type: 'array', minItems: 1, items: { type: 'integer', minimum: 0 }, description: 'pořadí bodů v zaměření od 0 (index z terrain.surveyIssues nebo terrain.points)' }; // prettier-ignore

/** Změní body jednoho zaměření. */
function change(model: Model, id: Id | undefined, at: readonly number[], f: (p: SurveyPoint) => SurveyPoint) {
  const site = siteOf(model);
  const s = surveyOf(site.terrain, id);
  const wrong = at.find((i) => !s.points[i]);
  if (wrong !== undefined) fail('not-found', `Bod ${wrong} v zaměření není`);
  const points = changePoints(s.points, at, f);
  const low = at.map((i) => points[i]).find((q) => q && isUsed(q) && !saneHeight(q.z));
  if (low) fail('invalid', `Bod ${low.no || 'bez čísla'}: výška musí být mezi 50 a 1700 m n. m. Zapiš mu správnou, nebo ho vynech.`); // prettier-ignore
  if (points.filter(isUsed).length < 3) fail('invalid', 'V terénu musí zůstat aspoň tři body zaměření');
  const next = { ...s, points };
  return { model: checked(withSources(model, site, site.terrain.sources.map((x) => (x.id === s.id ? next : x)))) }; // prettier-ignore
}

export const terrainSetPointHeight = defineCommand<{ sourceId?: Id; point: number; z: number }>({
  name: 'terrain.setPointHeight',
  label: 'Výška bodu zaměření',
  description:
    'Zapíše výšku bodu zaměření (m Bpv, bez posunu celého souboru). Bod tím přestane čekat a vstoupí do terénu; ' +
    'při Načíst znovu zůstane. Vybere i jednu ze dvou výšek u bodu.',
  group: 'Terén',
  params: S.object({ sourceId: S.id, point: { type: 'integer', minimum: 0, description: 'pořadí bodu od 0' }, z: S.number('výška v m Bpv') }, ['point', 'z']), // prettier-ignore
  run(model, p) {
    if (!saneHeight(p.z)) fail('invalid', 'Výška musí být mezi 50 a 1700 m n. m.');
    return change(model, p.sourceId, [p.point], (q) => withHeight(q, p.z));
  },
});

export const terrainExcludePoints = defineCommand<{ sourceId?: Id; points: number[]; back?: boolean }>({
  name: 'terrain.excludePoints',
  label: 'Vynechat body zaměření',
  description:
    'Vyřadí body zaměření z terénu (střecha, šachta, překlep); v seznamu zůstanou a při Načíst znovu se nevrátí. ' +
    'back = true je vrátí zpět.',
  group: 'Terén',
  params: S.object({ sourceId: S.id, points: POINTS, back: { type: 'boolean', description: 'vrátit' } }, ['points']), // prettier-ignore
  run: (model, p) => change(model, p.sourceId, p.points, p.back ? restored : excluded),
});

export const terrainAcceptPoints = defineCommand<{ sourceId?: Id; points: number[] }>({
  name: 'terrain.acceptPoints',
  label: 'Potvrdit body zaměření',
  description:
    'Potvrdí body, které čekají (odsunutý text, výška mimo sousedy, text bez bodu): jejich výška platí a vstoupí do ' +
    'terénu. Bod bez výšky potvrdit nejde, zapiš mu ji (terrain.setPointHeight).',
  group: 'Terén',
  params: S.object({ sourceId: S.id, points: POINTS }, ['points']),
  run(model, p) {
    const s = surveyOf(siteOf(model).terrain, p.sourceId);
    if (p.points.some((i) => s.points[i]?.z === null)) fail('invalid', 'Bod nemá výšku, nejdřív ji zapiš');
    return change(model, p.sourceId, p.points, accepted);
  },
});

type EdgeParams = { ring?: JtskPoint[] | null; blend?: number; maxEdge?: number };

export const terrainSetSurveyBoundary = defineCommand<EdgeParams>({
  name: 'terrain.setSurveyBoundary',
  label: 'Hranice a napojení zaměření',
  description:
    'Nastaví, kde končí zaměření a jak navazuje na výšky ČÚZK: ring = vlastní hranice (null = obal bodů), blend = pás ' +
    'v m, kde se výškový rozdíl rozpustí (0 = schod), maxEdge = nejdelší hrana na okraji. Body geodeta se nemění.',
  group: 'Terén',
  params: S.object({ ring: { oneOf: [{ type: 'array', minItems: 3, items: NUMBERS('[východ, sever]') }, { type: 'null' }], description: 'body [východ, sever] v m S-JTSK' }, ...EDGE_FIELDS }, []), // prettier-ignore
  run(model, p) {
    const site = siteOf(model);
    surveyOf({
      ...site.terrain,
      sources: site.terrain.sources.filter((s) => s.kind === 'points').slice(0, 1),
    });
    if (p.ring) check(ringsProblem([p.ring]));
    const { surveyBoundary, ...rest } = site.terrain;
    const ring = p.ring === undefined ? surveyBoundary : (p.ring ?? undefined);
    const terrain: Terrain = {
      ...rest,
      ...(ring && { surveyBoundary: ring }),
      ...(p.blend !== undefined && { blend: p.blend }),
      ...(p.maxEdge !== undefined && { maxEdge: p.maxEdge }),
    };
    return { model: checked({ ...model, site: { ...site, terrain } }) };
  },
});

export const terrainShiftSource = defineCommand<{ sourceId?: Id; dz: number }>({
  name: 'terrain.shiftSource',
  label: 'Posunout výšky zaměření',
  description:
    'Posune výšky celého zaměření o dz metrů proti souboru, např. −0,40 ze starého systému Jadran do Bpv. ' +
    'Hodnota nahradí dřívější posun, 0 vrátí výšky ze souboru.',
  group: 'Terén',
  params: S.object({ sourceId: S.id, dz: { type: 'number', minimum: -1000, maximum: 1000, description: 'posun proti souboru (m)' } }, ['dz']), // prettier-ignore
  run(model, p) {
    const site = siteOf(model);
    const { shiftZ: _z, ...s } = surveyOf(site.terrain, p.sourceId);
    const next: PointSource = p.dz ? { ...s, shiftZ: p.dz } : s;
    return {
      model: withSources(
        model,
        site,
        site.terrain.sources.map((x) => (x.id === s.id ? next : x)),
      ),
    };
  },
});

export const SURVEY_COMMANDS = [
  terrainImportSurvey,
  terrainSetPointHeight,
  terrainExcludePoints,
  terrainAcceptPoints,
  terrainSetSurveyBoundary,
  terrainShiftSource,
] as const;
