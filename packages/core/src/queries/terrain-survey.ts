// Dotazy na zaměření (navrh-teren T1c): co by se ze souboru přečetlo, co čeká na rozhodnutí, body a porovnání s ČÚZK.
import { S } from '../commands/schema.ts';
import { surveyOf } from '../commands/terrain/shared.ts';
import { FILE_FIELDS, groundOf, opened } from '../commands/terrain/survey.ts';
import { fail } from '../commands/types.ts';
import type { Id } from '../ids/index.ts';
import type { Georeference, Model } from '../model/types.ts';
import { toLocal } from '../terrain/place.ts';
import type { PointSource, SurveyPoint, SurveyReading } from '../terrain/survey-types.ts';
import { typoFix, type Ground } from '../terrain/survey/checks.ts';
import { compareWith } from '../terrain/survey/compare.ts';
import { waiting } from '../terrain/survey/decide.ts';
import { edgesOver, type ResolvedEdge } from '../terrain/survey/edges.ts';
import { surveyTin, terrainEdges } from '../terrain/survey/surface.ts';
import { isUsed } from '../terrain/survey/points.ts';
import { readSurvey } from '../terrain/survey/read.ts';
import type { Terrain } from '../terrain/types.ts';
import { defineQuery } from './types.ts';

const terrainOf = (m: Model): Terrain => m.site?.terrain ?? fail('not-found', 'V projektu není terén');

/** Porovnání s ČÚZK bez výpisu všech bodů. */
export function comparedText(points: readonly SurveyPoint[], ground: Ground | undefined, shiftZ = 0) {
  const c = ground && compareWith(points, ground, shiftZ);
  if (!c) return null;
  const { median, spread, over, outliers, verdict } = c;
  return { median, spread, over, outliers, verdict };
}

const at = (g: Georeference, p: { readonly e: number; readonly n: number }) => {
  const q = toLocal(g, [p.e, p.n]);
  return { x: Math.round(q.x), y: Math.round(q.y) };
};
const cm = (v: number) => Math.round(v * 1000) / 1000;
const edgeRow = (r: ResolvedEdge) => ({ name: r.line.name, kind: r.line.kind, state: r.state, open: r.open, length: cm(r.length), points: r.points }); // prettier-ignore
const vertexRow = (g: Georeference, v: ResolvedEdge['vertices'][number]) => ({ vertex: v.own, at: at(g, v), along: cm(v.at), z: v.z === null ? null : cm(v.z), ...(v.low !== null && { low: cm(v.low) }), from: v.from }); // prettier-ignore
const row = (g: Georeference, p: SurveyPoint & { index: number }) => ({ ...p, at: at(g, p) });

export const terrainReadSurvey = defineQuery<{ text: string } & Omit<SurveyReading, 'format'>, unknown>({
  name: 'terrain.readSurvey',
  label: 'Přečíst zaměření nanečisto',
  description:
    'Řekne, co by terrain.importSurvey ze souboru přečetl, nic nevloží: druh souboru, sloupce nebo obsah hladin a jejich ' +
    'význam, posun textů, kódy bodů (facts.building = na stavbě, vynechané, vrátí je keepCodes; facts.edgeCodes = nejspíš hrany, zapne je edgeCodes), kolik metrů se přičte, prvních 20 bodů, body k rozhodnutí, terénní hrany a rozdíl proti ČÚZK. ask = na co ' +
    'je potřeba odpověď (columns, shift, base, pattern, place), než jde soubor vložit.',
  group: 'Terén',
  params: S.object(FILE_FIELDS, ['text']),
  run(m, { text, ...reading }) {
    const file = opened(text);
    const ground = groundOf(m.site?.terrain);
    const r = readSurvey(file, { reading, ground });
    return {
      format: file.format,
      ask: r.ask ?? null,
      facts: r.facts,
      reading: r.reading,
      ...(file.format === 'dxf' && { content: file.drawing.rows, matched: r.pairing?.score ?? 0 }),
      ...(file.format === 'txt' && { head: file.table.head }),
      points: r.points.slice(0, 20),
      waiting: waiting(r.points).slice(0, 50),
      edges: edgesOver(r.points, r.edges).slice(0, 100).map(edgeRow),
      againstCuzk: comparedText(r.points, ground),
    };
  },
});

export const terrainSurveyIssues = defineQuery<{ sourceId?: Id }, unknown>({
  name: 'terrain.surveyIssues',
  label: 'Body zaměření k vyřešení',
  description:
    'Body zaměření, které čekají na rozhodnutí a v terénu nejsou: index, číslo, issue (missing = bez výšky, two = dva ' +
    'texty, suspect = mimo sousedy, orphan = text bez bodu, same = dva body na místě, moved = odsunutý text), výška, ' +
    'druhá možnost, výška sousedů, návrh opravy a místo ve stavbě (at, mm). Řeší je setPointHeight, acceptPoints a excludePoints.',
  group: 'Terén',
  params: S.object({ sourceId: S.id }, []),
  run(m, { sourceId }) {
    const t = terrainOf(m);
    const list = sourceId ? [surveyOf(t, sourceId)] : t.sources.filter((s): s is PointSource => s.kind === 'points');
    return list.flatMap((s) =>
      waiting(s.points).map((p) => ({ sourceId: s.id, ...row(m.project.georef, p), suggested: typoFix(p) })),
    );
  }, // prettier-ignore
});

export const terrainPoints = defineQuery<{ sourceId?: Id; state?: string; near?: { x: number; y: number }; radius?: number }, unknown>({
  name: 'terrain.points',
  label: 'Body zaměření',
  description:
    'Body zaměření s indexem, číslem, výškou (m Bpv ze souboru), kódem, původem výšky a místem ve stavbě (at, mm). ' +
    'state: used = v terénu (výchozí), waiting, excluded, all; near a radius (mm) vyberou okolí. Nejvýš 500 bodů.',
  group: 'Terén',
  params: S.object(
    {
      sourceId: S.id,
      state: S.enumOf(['used', 'waiting', 'excluded', 'all'], 'které body'),
      near: S.point,
      radius: S.number('okolí v mm; výchozí 5000', { minimum: 1 }),
    },
    [],
  ),
  run(m, p) {
    const s = surveyOf(terrainOf(m), p.sourceId);
    const { state = 'used', near, radius = 5000 } = p;
    const ok = (q: SurveyPoint) => state === 'all' || (state === 'used' ? isUsed(q) : q.state === state);
    const list = s.points
      .map((q, index) => row(m.project.georef, { ...q, index }))
      .filter((q) => ok(q) && (!near || Math.hypot(q.at.x - near.x, q.at.y - near.y) <= radius));
    return { sourceId: s.id, count: list.length, points: list.slice(0, 500) };
  },
}); // prettier-ignore

export const terrainBreaklines = defineQuery<{ id?: Id }, unknown>({
  name: 'terrain.breaklines',
  label: 'Terénní hrany',
  description:
    'Terénní hrany, zídky a obrubníky: druh, délka (m), kolik bodů geodeta na čáře leží, state (ok; open = konec bez výšky ' +
    'čeká na rozhodnutí; low = zídka bez dolní výšky; few = méně než dvě výšky, jen podklad; off = vypnutá), vrcholy ' +
    '(vertex = pořadí, at v mm stavby, z a low v m Bpv, from = point / z / manual / between = dopočteno / around = odhad) ' +
    'a místa, kde se hrany zkřížily (crossings, výšky obou). S id jen jedna. Mění je terrain.setBreaklineHeights.',
  group: 'Terén',
  params: S.object({ id: S.id }, []),
  run(m, { id }) {
    const t = terrainOf(m);
    const g = m.project.georef;
    const list = terrainEdges(t).filter((r) => id === undefined || r.line.id === id);
    if (id !== undefined && !list.length) fail('not-found', 'Hrana neexistuje');
    const rows = list.map((r) => {
      const { tolerance, height, lowSide, start, end, sourceId } = r.line;
      const set = { tolerance, height, lowSide, start, end, sourceId };
      const rules = Object.fromEntries(Object.entries(set).filter(([, v]) => v !== undefined));
      return { id: r.line.id, ...edgeRow(r), ...rules, vertices: r.vertices.map((v) => vertexRow(g, v)), ...(r.foot.length && { foot: r.foot.map((v) => vertexRow(g, v)) }) }; // prettier-ignore
    });
    const crossings = (surveyTin(t)?.crossings ?? [])
      .filter((c) => id === undefined || c.a === id || c.b === id)
      .map((c) => ({ a: c.a, b: c.b, at: at(g, { e: c.at[0], n: c.at[1] }), za: cm(c.za), zb: cm(c.zb) }));
    return { breaklines: rows, crossings };
  },
});

export const SURVEY_QUERIES = [terrainReadSurvey, terrainSurveyIssues, terrainPoints, terrainBreaklines] as const; // prettier-ignore
