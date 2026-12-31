// Výměry podhledů pro výpis a rozpočet (návrh podhledů P8, kap. 6): úrovně v m², čela a kaslíky v m² i v metrech, LED pásek,
// napojení na stěny a zařízení po kusech. Otvor do meze (2 m²) se od plochy neodečítá. Totéž čte výkaz, dotaz i AI.
import { boxedCeiling } from '../beam-box/cuts.ts';
import { plainModel } from '../beam-box/plain.ts';
import { boxQuantities, type BoxPart } from '../beam-box/quantities.ts';
import { fixtureLabel } from '../ceiling-fixture/label.ts';
import { fixtureOutline, fixturePlace, fixtures } from '../ceiling-fixture/place.ts';
import { intersectPolys, planePolygon, polygonsArea } from '../covering/polygon.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model, Status } from '../model/types.ts';
import { ceilingHoles } from '../room/floor-openings.ts';
import { addAttic, atticHoles } from './attic-quantities.ts';
import { profiledRuns } from './edge-bodies.ts';
import { chainLength } from './edge-chain.ts';
import type { AnyEdgeKind, CeilingEdgeType } from './edge-types.ts';
import { solve, type CeilingSolved } from './solve.ts';
import { ceilingSummary } from './summary.ts';

/** Otvory do této plochy (m²) se od podhledu neodečítají, jako v českém ceníku; ve výkazu jde změnit. */
export const CEILING_OPENING_LIMIT = 2;

const MARKS: Readonly<Partial<Record<AnyEdgeKind, string>>> = {
  ...{ straight: 'Č', led: 'KL', floating: 'PH', ledCorner: 'LH', sloped: 'ŠČ', round: 'OČ', step: 'SČ' },
  ...{ custom: 'VP', gap: 'SP', curtain: 'KZ', curtainLed: 'KZL', ledWall: 'KS', moulding: 'L' },
};

export interface CeilingQuantity {
  readonly kind:
    | 'level'
    | 'slope'
    | 'joint'
    | 'tile'
    | 'edge'
    | 'box'
    | 'led'
    | 'wall'
    | 'fixture'
    | 'area'
    | 'faces'
    | 'pieces';
  readonly mark: string;
  readonly text: string;
  /** Výška spodního líce úrovně („+2,650“). */
  readonly level?: string;
  /** Plocha (mm²), délka (mm), počet kusů. */
  readonly area?: number;
  readonly length?: number;
  readonly count?: number;
}

const lower = (s: string) => s.charAt(0).toLocaleLowerCase('cs') + s.slice(1);
const holeArea = (h: readonly Vec2[]) => polygonsArea(planePolygon(h));

/** Leží otvor aspoň zčásti v podhledu? Strop dává otvory celé budovy. */
const hits = (s: CeilingSolved) => (h: readonly Vec2[]) =>
  polygonsArea(intersectPolys(planePolygon(h), s.plan)) > 1;

interface Cut {
  readonly area: number;
  /** Úroveň, ve které je vyříznuté zařízení; otvory obrysu a stropu řeší výpočet podhledu. */
  readonly levelId?: Id | null;
}

/** Otvory podhledu: ve vlastním obrysu, v desce nad ním (schodiště, šachta) a pro zapuštěná zařízení. */
function cuts(m: Model, s: CeilingSolved): Cut[] {
  const own = s.ceiling.outline.kind === 'own' ? (s.ceiling.outline.holes ?? []) : [];
  const above = s.room ? ceilingHoles(m, s.room, s.floor, s.bottom).filter(hits(s)) : [];
  const devices = fixtures(m).flatMap((x): Cut[] => {
    if (x.body.rim === undefined || x.el.variant.kind !== 'main') return [];
    const at = fixturePlace(m, x);
    if (at.ceilingId !== s.ceiling.id || !at.levelId) return [];
    return [{ area: holeArea(fixtureOutline(x, x.body.rim)), levelId: at.levelId }];
  });
  return [
    ...[...own, ...above].map((h) => ({ area: holeArea(h) })),
    ...atticHoles(m, s, hits(s)).map((area) => ({ area })),
    ...devices,
  ];
}

const over = (area: number, limit: number) => area > limit * 1e6 + 1;

/** Podhled se zakrytými otvory do meze (m²). */
function filledTo(m: Model, s: CeilingSolved, limit: number): CeilingSolved {
  const fill = cuts(m, s).some((c) => c.levelId === undefined && !over(c.area, limit));
  const filled = fill ? solve(plainModel(m), s.ceiling, (h) => over(holeArea(h), limit)) : null;
  // Kaslíky na trám se od plochy odečtou vždy, mají vlastní řádek.
  return filled ? boxedCeiling(m, filled) : s;
}

/** Plochy úrovní (mm²) bez otvorů větších než mez (m²). */
export function levelAreas(
  m: Model,
  s: CeilingSolved,
  limit: number,
  withDevices = true,
): ReadonlyMap<Id, number> {
  const all = cuts(m, s).filter((c) => withDevices || c.levelId === undefined);
  const filled = filledTo(m, s, limit);
  const out = new Map<Id, number>();
  for (const r of filled.regions) out.set(r.levelId, (out.get(r.levelId) ?? 0) + polygonsArea(r.polygons));
  for (const c of all)
    if (c.levelId && over(c.area, limit)) out.set(c.levelId, Math.max(0, (out.get(c.levelId) ?? 0) - c.area));
  return out;
}

/** Je v podhledech otvor, který se podle meze neodečítá? */
export const keepsOpenings = (m: Model, list: readonly CeilingSolved[], limit: number): boolean =>
  list.some((s) => cuts(m, s).some((c) => !over(c.area, limit)));

/** Přičte výměry ke stejnému řádku. */
function merge(out: Map<string, CeilingQuantity>, key: string, q: CeilingQuantity): void {
  const was = out.get(key);
  const sum = (k: 'area' | 'length' | 'count') =>
    q[k] === undefined ? {} : { [k]: (was?.[k] ?? 0) + (q[k] as number) };
  out.set(key, { ...q, ...sum('area'), ...sum('length'), ...sum('count') });
}

/** Úrovně; stejná skladba, název a výška ve víc místnostech je jeden řádek. */
type LevelAreas = (s: CeilingSolved) => ReadonlyMap<Id, number>;

function levels(m: Model, list: readonly CeilingSolved[], areasOf: LevelAreas): CeilingQuantity[] {
  const out = new Map<string, CeilingQuantity>();
  for (const s of list) {
    const areas = areasOf(s);
    for (const l of ceilingSummary(m, s).levels) {
      const area = areas.get(l.id) ?? 0;
      if (area < 1) continue;
      const text = `${l.type.name}, ${lower(l.name)}`;
      const key = [l.type.id, l.name, l.level].join('|');
      merge(out, key, { kind: 'level', mark: l.type.mark, text, level: l.level, area });
    }
  }
  return [...out.values()];
}

/** Šikminy, kolínka a zlomy podkroví. */
function attics(m: Model, list: readonly CeilingSolved[], limit: number): CeilingQuantity[] {
  const out = new Map<string, CeilingQuantity>();
  for (const s of list)
    if (s.slopes.length) addAttic(m, filledTo(m, s, limit), limit, (key, q) => merge(out, key, q));
  return [...out.values()];
}

/** Celé a řezané kazety po skladbách; každá řezaná je jeden kus na objednávce. */
function tiles(m: Model, list: readonly CeilingSolved[]): CeilingQuantity[] {
  const out = new Map<string, CeilingQuantity>();
  for (const l of list.flatMap((s) => ceilingSummary(m, s).levels)) {
    const { panel, mark, layers } = l.type;
    if (!l.tiles || panel?.kind !== 'tile') continue;
    const name = `${layers[0]?.name ?? 'Kazeta'} ${panel.width} × ${panel.length}`;
    for (const [text, count] of [
      [`${name}, celé`, l.tiles.whole],
      [`${name}, řezané`, l.tiles.cut],
    ] as const)
      if (count) merge(out, `${l.type.id}|${text}`, { kind: 'tile', mark, text, count });
  }
  return [...out.values()];
}

interface Edge {
  readonly type: CeilingEdgeType;
  readonly heights: ReadonlySet<number>;
  readonly length: number;
  readonly area: number;
}

/** Čela, kaslíky a ukončení u stěn po tvarech; zatmelený kraj je jen v součtu napojení na stěny. */
function edges(m: Model, list: readonly CeilingSolved[]): { rows: CeilingQuantity[]; joints: number } {
  const out = new Map<string, Edge>();
  let joints = 0;
  for (const s of list) {
    const sum = ceilingSummary(m, s);
    for (const e of [...sum.edges, ...sum.wallEdges]) {
      if (!MARKS[e.type.kind]) {
        joints += e.length;
        continue;
      }
      const was = out.get(e.type.id);
      const h = Math.round(e.height);
      out.set(e.type.id, {
        type: e.type,
        heights: new Set([...(was?.heights ?? []), ...(h ? [h] : [])]),
        length: (was?.length ?? 0) + e.length,
        area: (was?.area ?? 0) + e.area,
      });
    }
  }
  const rows = [...out.values()].map(({ type, heights, length, area }): CeilingQuantity => {
    const list = [...heights].sort((a, b) => a - b).join(' / ');
    const text = list ? `${type.name}, výška ${list}` : type.name;
    return { kind: 'edge', mark: MARKS[type.kind] ?? '', text, area, length };
  });
  return { rows, joints };
}

function leds(m: Model, list: readonly CeilingSolved[]): CeilingQuantity[] {
  const out = new Map<string, CeilingQuantity>();
  for (const { run } of list.flatMap((s) => profiledRuns(m, s))) {
    const light = run.type.light;
    if (!light) continue;
    const color = light.color === 'tunable' ? 'měnitelná barva' : `${light.color} K`;
    const text = `LED pásek ${color}, ${String(light.power).replace('.', ',')} W/m`;
    merge(out, text, { kind: 'led', mark: 'LED', text, length: chainLength(run.chain) });
  }
  return [...out.values()];
}

/** Zařízení pod podhledy `ids` po typech a rozměrech; `status` = jen v tomto stavu. */
function devices(m: Model, ids: ReadonlySet<Id>, status?: Status): CeilingQuantity[] {
  const out = new Map<string, CeilingQuantity>();
  for (const x of fixtures(m)) {
    if (x.el.variant.kind !== 'main' || !ids.has(fixturePlace(m, x).ceilingId ?? '')) continue;
    if (status && x.el.status !== status) continue;
    const text = fixtureLabel(x);
    merge(out, text, { kind: 'fixture', mark: '', text, count: 1 });
  }
  return [...out.values()];
}

const total = (rows: readonly CeilingQuantity[], k: 'area' | 'count') =>
  rows.reduce((a, r) => a + (r[k] ?? 0), 0);

/** Řádky a součty jednoho stavu. */
function block(
  m: Model,
  list: readonly CeilingSolved[],
  areas: LevelAreas,
  pieces: readonly CeilingQuantity[],
  limit: number,
  boxes: readonly BoxPart[],
): CeilingQuantity[] {
  const attic = attics(m, list, limit);
  const plan = [...levels(m, list, areas), ...attic.filter((q) => q.kind === 'slope')];
  const { rows: own, joints } = edges(m, list);
  const rows = [...own, ...boxQuantities(boxes)];
  const faces = total(rows, 'area');
  const line = (on: boolean, q: CeilingQuantity) => (on ? [q] : []);
  return [
    ...plan,
    ...tiles(m, list),
    ...rows,
    ...attic.filter((q) => q.kind === 'joint'),
    ...leds(m, list),
    ...line(joints > 0.5, { kind: 'wall', mark: '', text: 'Napojení na stěny', length: joints }),
    ...pieces,
    ...line(!!list.length, { kind: 'area', mark: '', text: 'Podhled celkem', area: total(plan, 'area') }),
    ...line(faces > 0, { kind: 'faces', mark: '', text: 'Čela a kaslíky celkem', area: faces }),
    ...line(!!pieces.length, {
      ...{ kind: 'pieces', mark: '', text: 'Zařízení celkem' },
      count: total(pieces, 'count'),
    }),
  ];
}

/** Nový stav bez předpony; stávající a bourané se do něj v rozpočtu nesčítají. */
const PREFIX: readonly (readonly [Status, string])[] = [
  ['new', ''],
  ['existing', 'Stávající: '],
  ['demolished', 'Bourané: '],
];

/** Výměry podhledů `list` pro rozpočet, každý stav zvlášť; otvory do `limit` (m²) se neodečítají. */
export function ceilingQuantities(
  m: Model,
  list: readonly CeilingSolved[],
  limit: number = CEILING_OPENING_LIMIT,
  boxes: readonly BoxPart[] = [],
): CeilingQuantity[] {
  const ids = new Set(list.map((s) => s.ceiling.id));
  return PREFIX.flatMap(([status, prefix]) => {
    const own = list.filter((s) => s.ceiling.status === status);
    const beams = boxes.filter((b) => b.solved.box.status === status);
    return block(m, own, (s) => levelAreas(m, s, limit), devices(m, ids, status), limit, beams).map((q) => ({
      ...q,
      text: prefix + q.text,
    }));
  });
}

/** Řádky výpisu na výkrese (P6): viditelná plocha, výřezy zařízení ji nemění a stavy jsou dohromady. */
export function sheetQuantities(
  m: Model,
  list: readonly CeilingSolved[],
  limit: number,
  boxes: readonly BoxPart[] = [],
): CeilingQuantity[] {
  const only = (q: CeilingQuantity) => !['wall', 'faces', 'pieces'].includes(q.kind);
  const pieces = devices(m, new Set(list.map((s) => s.ceiling.id)));
  return block(m, list, (s) => levelAreas(m, s, limit, false), pieces, limit, boxes).filter(only);
}
