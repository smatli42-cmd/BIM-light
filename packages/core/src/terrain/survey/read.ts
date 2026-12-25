// Soubor od geodeta → zaměření (navrh-teren 3.2): společná cesta okna, příkazu i AI. Co program nepozná jistě,
// vrátí jako otázku (`ask`) nebo jako bod, který čeká; nic nedoplňuje potichu.
import type { Breakline } from '../breakline-types.ts';
import type { PointSource, SurveyPoint, SurveyReading } from '../survey-types.ts';
import { DWG_ADVICE, isDwg } from '../../dxf/decode.ts';
import { DxfError } from '../../dxf/types.ts';
import { insideCz } from '../cuzk/heights.ts';
import { carryOver } from './carry.ts';
import { checkPoints, mergeSame, type Ground } from './checks.ts';
import { known, median, numberOf, placed, placingOf, valueOf, type Placing } from './coords.ts';
import { readDrawing, type DrawingContent } from './dxf-content.ts';
import { baseOf, type Based } from './base.ts';
import { settledWalls } from './edge-change.ts';
import { allEdges, capped, solidLines, type DrawnEdge } from './edge-lines.ts';
import { edgesIn, onEdges } from './edges-in.ts';
import { rejoined } from './join.ts';
import { ENOUGH, pairDrawing, pointFor, type PairOptions, type Pairing } from './pair.ts';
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
  readonly codes: readonly { readonly code: string; readonly count: number }[];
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

export const isDxf = (text: string): boolean =>
  /^\s*(?:999\s[^\n]*\n\s*)*0\s*\r?\n\s*SECTION/.test(text.slice(0, 2000));

export function openSurvey(text: string): SurveyFile {
  if (isDwg(text)) throw new DxfError(DWG_ADVICE);
  return isDxf(text)
    ? { format: 'dxf', drawing: readDrawing(text) }
    : { format: 'txt', table: readTable(text) };
}

/** Bod před umístěním: dvojice souřadnic ze souboru a výška, jak je napsaná. */
interface Draft extends Pick<SurveyPoint, 'no' | 'code' | 'from' | 'text' | 'issue' | 'state'> {
  readonly pair: readonly [number, number];
  readonly z: number | null;
  readonly otherZ?: { readonly z: number; readonly text: string };
  readonly mark?: number;
  readonly label?: number;
}

const round2 = (v: number) => Math.round(v * 1000) / 1000;

function fromTable(t: SurveyTable, reading: SurveyReading): Draft[] {
  const at = (role: string) => reading.columns?.indexOf(role as never) ?? -1;
  const [no, y, x, z, code] = [at('no'), at('y'), at('x'), at('z'), at('code')];
  const [first, second] = y < x ? [y, x] : [x, y];
  return t.rows.flatMap((r, mark): Draft[] => {
    const [a, b] = [numberOf(r[first] ?? ''), numberOf(r[second] ?? '')];
    if (a === null || b === null) return [];
    const text = z < 0 ? '' : (r[z] ?? '');
    const height = known(numberOf(text));
    const tag = code < 0 ? '' : r.slice(code).join(' ').trim();
    const skip = !!tag && !!reading.skipCodes?.includes(tag);
    return [{
      mark, pair: [a, b], no: no < 0 ? '' : (r[no] ?? ''), z: height, from: 'column',
      ...(text && { text }), ...(tag && { code: tag }),
      ...(height === null && { issue: 'missing' as const, state: 'waiting' as const }),
      ...(skip && { state: 'excluded' as const }),
    }]; // prettier-ignore
  });
}

function fromDrawing(c: DrawingContent, p: Pairing): Draft[] {
  // Skutečné Z platí, když ho má většina bodů a výšky v textech nejsou.
  const marks = p.links.map((l) => c.marks[l.mark]);
  const real =
    !p.offset &&
    p.score < ENOUGH &&
    marks.filter((m) => m && Math.abs(m.z) > 0.5).length > marks.length * ENOUGH;
  const out = p.links.map((l): Draft => {
    const m = c.marks[l.mark] as DrawingContent['marks'][number];
    const base = { pair: [m.x, m.y] as const, no: l.no === undefined ? '' : (c.texts[l.no]?.text ?? ''), mark: l.mark }; // prettier-ignore
    if (real) {
      const z = known(m.z);
      return { ...base, z, from: 'z', ...(z === null && { issue: 'missing', state: 'waiting' }) };
    }
    const t = l.text === null ? undefined : c.texts[l.text];
    if (!t) return { ...base, z: null, from: 'text', issue: 'missing', state: 'waiting' };
    const z = valueOf(t.text);
    const from = t.attribute ? ('attribute' as const) : ('text' as const);
    const other = l.other === undefined ? undefined : c.texts[l.other];
    const second = other && valueOf(other.text);
    const issue = z === null ? 'missing' : second ? 'two' : l.how === 'near' ? 'moved' : undefined;
    return {
      ...base, z, from, text: t.text, ...(issue && { issue, state: 'waiting' as const }),
      ...(other && second && { otherZ: { z: second, text: other.text } }),
    }; // prettier-ignore
  });
  const { offset } = p;
  if (!offset || real) return out;
  return [
    ...out,
    ...p.orphans.flatMap((i): Draft[] => {
      const t = c.texts[i] as DrawingContent['texts'][number];
      const [at, z] = [pointFor(t, offset), valueOf(t.text)];
      return z === null ? [] : [{ pair: [at.x, at.y], no: '', z, from: 'text', text: t.text, issue: 'orphan', state: 'waiting', label: i }]; // prettier-ignore
    }),
  ];
}

const codesOf = (points: readonly SurveyPoint[]) => {
  const count = new Map<string, number>();
  for (const p of points) if (p.code) count.set(p.code, (count.get(p.code) ?? 0) + 1);
  return [...count].map(([code, n]) => ({ code, count: n })).sort((a, b) => b.count - a.count);
};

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
    drafts = fromDrawing(file.drawing, pairing);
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

function finish(w: Work, o: ReadOptions): SurveyResult {
  const list = w.raw.filter((p): p is SurveyPoint => p !== null);
  const { points: merged, doubled } = mergeSame(list);
  const thin =
    merged.length > MAX_SURVEY_POINTS ? thinned(merged, MAX_SURVEY_POINTS, onEdges(w.drawn, merged)) : merged;
  const fresh = thin ?? merged;
  // Nejdřív rozhodnutí uživatele: opravený bod se znovu nehlásí a sousedy nekazí.
  const decided = o.old ? carryOver(fresh, o.old) : fresh;
  const points = checkPoints(decided, o.ground, solidLines(w.drawn, decided));
  const place = (p: { e: number; n: number }) => `${Math.round(p.e * 100)} ${Math.round(p.n * 100)}`;
  const index = new Map(points.map((p, i) => [place(p), i]));
  const [ofMark, ofText] = [new Map<number, number>(), new Map<number, number>()];
  w.drafts.forEach((d, i) => {
    const p = w.raw[i];
    const k = p ? (index.get(place(p)) ?? -1) : -1;
    if (d.mark !== undefined) ofMark.set(d.mark, k);
    if (d.label !== undefined) ofText.set(d.label, k);
  });
  const ask = w.ask ?? (thin ? undefined : 'many');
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
      codes: codesOf(points),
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
  return { ...r, points: settledWalls(all, edges), edges, ...(left && { facts: { ...r.facts, edgesLeft: left } }) }; // prettier-ignore
}

/** Zaměření připravené do příkazu. */
export const surveyData = (r: SurveyResult, file: string): Pick<PointSource, 'file' | 'points' | 'reading'> => ({ file, points: r.points, reading: r.reading }); // prettier-ignore
