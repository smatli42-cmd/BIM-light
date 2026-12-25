// Soubor od geodeta → zaměření (navrh-teren 3.2): společná cesta okna, příkazu i AI. Co program nepozná jistě,
// vrátí jako otázku (`ask`) nebo jako bod, který čeká; nic nedoplňuje potichu.
import type { Breakline } from '../breakline-types.ts';
import type { PointSource, SurveyPoint, SurveyReading } from '../survey-types.ts';
import { DWG_ADVICE, isDwg } from '../../dxf/decode.ts';
import { DxfError } from '../../dxf/types.ts';
import { insideCz } from '../cuzk/heights.ts';
import { carryOver } from './carry.ts';
import { codeMeaning, isBuildingCode, type CodeMeaning } from './codes.ts';
import { checkPoints, mergeSame, type Ground } from './checks.ts';
import { median, placed, placingOf, type Placing } from './coords.ts';
import { fromDrawing, fromTable, type Draft } from './drafts.ts';
import { readDrawing, type DrawingContent } from './dxf-content.ts';
import { baseOf, type Based } from './base.ts';
import { settledWalls } from './edge-change.ts';
import { allEdges, capped, solidLines, type DrawnEdge } from './edge-lines.ts';
import { byNumber, codeEdges } from './code-edges.ts';
import { isWall } from './edges.ts';
import { edgesIn, onEdges } from './edges-in.ts';
import { rejoined } from './join.ts';
import { pairDrawing, type PairOptions, type Pairing } from './pair.ts';
import { columnsOf, readTable, type SurveyTable } from './table.ts';
import { MAX_SURVEY_POINTS } from './points.ts';
import { thinned } from './thin.ts';

/** Rozebraný soubor: čte se jednou, nastavení čtení se pak mění bez nového rozboru. */
export type SurveyFile =
  | { readonly format: 'txt'; readonly table: SurveyTable }
  | { readonly format: 'dxf'; readonly drawing: DrawingContent };

export interface ReadOptions {
  /** Uložené nebo uživatelem změněné nastavení čtení. */
  readonly reading?: Partial<SurveyReading>;
  readonly hint?: PairOptions['hint'];
  /** Výška ČÚZK (nebo terénu projektu) v bodě S-JTSK; bez ní zkrácené výšky potřebují odpověď. */
  readonly ground?: Ground | undefined;
  /** Dosavadní body: rozhodnutí uživatele se přenesou. */
  readonly old?: readonly SurveyPoint[];
  /** Dosavadní hrany: druh, konce a zapsané výšky se přenesou. */
  readonly oldEdges?: readonly Breakline[];
}

/** Na co se program musí zeptat, než jde pokračovat. */
export type SurveyAsk = 'columns' | 'shift' | 'base' | 'pattern' | 'place' | 'many';

export interface SurveyFacts {
  /** Bodů v souboru a z nich těch s výškou. */
  readonly points: number;
  readonly withHeight: number;
  readonly placing: Placing | null;
  /** Kolik metrů program přičetl ke zkráceným výškám. */
  readonly base: number;
  readonly unread: number;
  readonly outside: number;
  readonly doubled: number;
  readonly thinned: number;
  /** Hrany, které se do projektu nevešly. */
  readonly edgesLeft?: number;
  readonly codes: readonly CodeCount[];
  /** Kódy na stavbě (střecha, atika): bez vrácení (`keepCodes`) do terénu nejdou. */
  readonly building: readonly CodeCount[];
  /** Kódy, které zjevně znamenají hranu: program je jen navrhne, zapne je `edgeCodes`. */
  readonly edgeCodes: readonly EdgeCode[];
}
/** Kód hrany; `drawn` = jeho body už spojuje čára ve výkresu. */
export type EdgeCode = CodeCount & CodeMeaning & { readonly drawn: boolean };
export interface CodeCount {
  readonly code: string;
  readonly count: number;
}
export interface SurveyResult {
  readonly points: readonly SurveyPoint[];
  /** Terénní hrany, které mají v souboru aspoň jednu výšku. */
  readonly edges: readonly Breakline[];
  /** Čáry, ze kterých hrany jsou; po rozhodnutí o bodech se z nich přečtou znovu. */
  readonly drawn: readonly DrawnEdge[];
  readonly reading: SurveyReading;
  readonly facts: SurveyFacts;
  readonly ask?: SurveyAsk;
  readonly pairing?: Pairing;
  /** Bod kresby nebo řádek seznamu → index v `points` (−1 = vynechaný). */
  readonly ofMark: ReadonlyMap<number, number>;
  /** Kolik přičíst ke zkrácené výšce v místě bodu. */
  readonly add: (z: number, e: number, n: number) => number;
  /** Text bez bodu → index v `points`. */
  readonly ofText: ReadonlyMap<number, number>;
}

/** Výkres začíná první sekcí; před ní smí být poznámky (skupina 999), řádky končí LF i CRLF. */
export const isDxf = (text: string): boolean =>
  /^\s*(?:999[^\S\n]*\n[^\n]*\n\s*)*0\s*\n\s*SECTION/.test(text.slice(0, 8000));

export function openSurvey(text: string): SurveyFile {
  if (isDwg(text)) throw new DxfError(DWG_ADVICE);
  return isDxf(text)
    ? { format: 'dxf', drawing: readDrawing(text) }
    : { format: 'txt', table: readTable(text) };
}

const round2 = (v: number) => Math.round(v * 1000) / 1000;

const codesOf = (points: readonly SurveyPoint[]): CodeCount[] => {
  const count = new Map<string, number>();
  for (const p of points) if (p.code) count.set(p.code, (count.get(p.code) ?? 0) + 1);
  return [...count].map(([code, n]) => ({ code, count: n })).sort((a, b) => b.count - a.count);
};

/** Kódy hran, které jdou spojit nebo už spojené čárou ve výkresu jsou; `order` = body v pořadí spojování. */
function edgeCodesOf(points: readonly SurveyPoint[], codes: readonly CodeCount[], drawn: readonly DrawnEdge[], order: readonly (SurveyPoint | null)[]): EdgeCode[] {
  const known = codes.flatMap((c) => {
    const means = codeMeaning(c.code);
    return means && c.count > 1 ? [{ ...c, ...means }] : [];
  });
  const on = known.length && drawn.length ? onEdges(drawn.filter((l) => !l.byCode), points) : null;
  return known
    .map((c) => ({ ...c, drawn: !!on && points.filter((p) => p.code === c.code && on.has(p)).length > c.count / 2 }))
    .filter((c) => c.drawn || codeEdges(order, [c.code]).length > 0);
} // prettier-ignore

/** Dál než 2 km od ostatních je překlep nebo popis mimo výkres. */
const FAR = 2000;

export function readSurvey(file: SurveyFile, o: ReadOptions = {}): SurveyResult {
  let reading: SurveyReading = { ...o.reading, format: file.format };
  let pairing: Pairing | undefined;
  let drafts: Draft[];
  let ask: SurveyAsk | undefined;
  if (file.format === 'txt') {
    const columns = reading.columns ?? columnsOf(file.table) ?? undefined;
    const ok = columns?.includes('y') && columns.includes('x');
    if (columns) reading = { ...reading, columns };
    drafts = ok ? fromTable(file.table, reading) : [];
    if (!ok || !drafts.length) ask = 'columns';
  } else {
    const { layers, offset, anchor } = reading;
    const given = offset && { at: offset, anchor: anchor ?? 'start' };
    pairing = pairDrawing(file.drawing, { layers, offset: given, hint: o.hint });
    reading = { ...reading, layers: pairing.roles, ...(pairing.offset && { offset: pairing.offset.at.map(round2) as unknown as readonly [number, number], anchor: pairing.offset.anchor }) }; // prettier-ignore
    drafts = fromDrawing(file.drawing, pairing, reading);
    if (!pairing.offset && drafts.every((d) => d.z === null)) ask = 'pattern';
  }
  const placing = placingOf(drafts.map((d) => d.pair), { order: reading.order, shift: reading.shift, drawing: file.format === 'dxf' }); // prettier-ignore
  if (!ask && !placing) ask = 'shift';
  const at = drafts.map((d) => (placing ? placed(placing, ...d.pair) : ([0, 0] as const)));
  const [me, mn] = [median(at.map((p) => p[0])), median(at.map((p) => p[1]))];
  const inside = at.map(([e, n]) => insideCz(e, n) && Math.hypot(e - me, n - mn) < FAR);
  if (!ask && !inside.includes(true)) ask = 'place';
  const heights = drafts.flatMap((d, i) => (inside[i] && d.z !== null ? [{ z: d.z, e: at[i]?.[0] as number, n: at[i]?.[1] as number }] : [])); // prettier-ignore
  const based = baseOf(heights, { base: o.reading?.base, ground: o.ground });
  if (!ask && based.ask) ask = 'base';
  const raw = drafts.map((d, i): SurveyPoint | null => {
    if (!inside[i]) return null;
    const [e, n] = at[i] as readonly [number, number];
    const { pair: _p, otherZ, mark: _m, label: _l, z, ...rest } = d;
    const up = (v: number) => round2(v + based.add(v, e, n));
    return { ...rest, e, n, z: z === null ? null : up(z), ...(otherZ && { other: { z: up(otherZ.z), text: otherZ.text } }) }; // prettier-ignore
  });
  const drawn = placing ? edgesIn(file, reading, placing, based, raw) : [];
  return finish({ raw, drafts, reading, pairing, ask, based, placing, file, drawn }, o);
}

interface Work {
  readonly drawn: readonly DrawnEdge[];
  readonly raw: readonly (SurveyPoint | null)[];
  readonly drafts: readonly Draft[];
  readonly reading: SurveyReading;
  readonly pairing: Pairing | undefined;
  readonly ask: SurveyAsk | undefined;
  readonly based: Based;
  readonly placing: Placing | null;
  readonly file: SurveyFile;
}

/** Bod kresby a text bez bodu → pořadí v bodech zaměření. */
function indexesOf(w: Work, points: readonly SurveyPoint[]) {
  const place = (p: { e: number; n: number }) => `${Math.round(p.e * 100)} ${Math.round(p.n * 100)}`;
  // Na jednom místě může ležet i vynechaný roh střechy: přednost má bod na zemi.
  const index = new Map<string, number>();
  for (const out of [true, false])
    points.forEach((p, i) => (p.state === 'excluded') === out && index.set(place(p), i));
  const [ofMark, ofText] = [new Map<number, number>(), new Map<number, number>()];
  w.drafts.forEach((d, i) => {
    const p = w.raw[i];
    const k = p ? (index.get(place(p)) ?? -1) : -1;
    if (d.mark !== undefined) ofMark.set(d.mark, k);
    if (d.label !== undefined) ofText.set(d.label, k);
  });
  return { ofMark, ofText };
}

function finish(w: Work, o: ReadOptions): SurveyResult {
  const list = w.raw.filter((p): p is SurveyPoint => p !== null);
  const { points: merged, doubled } = mergeSame(list);
  const thin =
    merged.length > MAX_SURVEY_POINTS ? thinned(merged, MAX_SURVEY_POINTS, onEdges(w.drawn, merged)) : merged;
  const fresh = thin ?? merged;
  // Nejdřív rozhodnutí uživatele: opravený bod se znovu nehlásí a sousedy nekazí.
  const decided = o.old ? carryOver(fresh, o.old) : fresh;
  const walls = w.drawn.filter(isWall).map((l) => l.vertices);
  const points = checkPoints(decided, o.ground, solidLines(w.drawn, decided), walls);
  const { ofMark, ofText } = indexesOf(w, points);
  const ask = w.ask ?? (thin ? undefined : 'many');
  const codes = codesOf(points);
  const r: SurveyResult = {
    points,
    edges: [],
    drawn: w.drawn,
    add: w.based.add,
    reading: w.reading,
    facts: {
      points: list.filter((p) => p.issue !== 'orphan').length,
      withHeight: list.filter((p) => p.z !== null && p.issue !== 'orphan').length,
      placing: w.placing,
      base: w.based.base,
      unread: w.file.format === 'txt' ? w.file.table.unread : 0,
      outside: w.raw.length - list.length,
      doubled,
      thinned: merged.length - fresh.length,
      codes,
      building: codes.filter(({ code }) => isBuildingCode(code)),
      edgeCodes: [],
    },
    ...(ask && { ask }),
    ...(w.pairing && { pairing: w.pairing }),
    ofMark,
    ofText,
  };
  const all = w.file.format === 'dxf' && o.old ? rejoined(r, w.file.drawing, o.old) : points;
  const found = allEdges(w.drawn, all, o.oldEdges);
  const edges = capped(found);
  const left = found.length - edges.length;
  const facts = { ...r.facts, edgeCodes: edgeCodesOf(all, codes, w.drawn, w.file.format === 'dxf' ? byNumber(all) : all), ...(left && { edgesLeft: left }) }; // prettier-ignore
  return { ...r, points: settledWalls(all, edges), edges, facts }; // prettier-ignore
}

/** Zaměření připravené do příkazu. */
export const surveyData = (r: SurveyResult, file: string): Pick<PointSource, 'file' | 'points' | 'reading'> => ({ file, points: r.points, reading: r.reading }); // prettier-ignore
