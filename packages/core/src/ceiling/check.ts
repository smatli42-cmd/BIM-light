// Kontroly podhledu (návrh podhledů, kap. 4): jen upozorní. Nízko (vyhláška 146/2024 Sb.: nejnižší místo obytné
// místnosti 2 200 mm, pod 2 500 mm nejvýš polovina plochy), podhled pod nadpražím otvoru, málo místa na rošt.
import { intersectPolys, planePolygon, polygonsArea } from '../covering/polygon.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { openingFootprint } from '../opening/footprint.ts';
import { openingLevels } from '../opening/geometry.ts';
import type { Opening } from '../opening/types.ts';
import { ATTIC_CHECK_HEIGHT } from '../room/attic.ts';
import { boundingWalls } from '../room/bounding.ts';
import { fixtureTexts } from '../ceiling-fixture/check.ts';
import { facesOver } from './above.ts';
import { ceilingLimit } from './check-height.ts';
import { lowerPlaces } from './check-lower.ts';
import { profiledRuns } from './edge-bodies.ts';
import { offsetChain } from './edge-chain.ts';
import { insidePolys, lerp, toSegment } from './segments.ts';
import type { CeilingSolved, SolvedLevel } from './solve.ts';
import { roomHeights } from './zones.ts';
import { roomGeometry } from '../room/geometry.ts';
import type { Wall } from '../wall/types.ts';

/** Výchozí meze (mm, podíl plochy). Podle předpisu, od roku 2027 se mění. */
export const CEILING_LIMITS = { lowest: 2200, comfort: 2500, lowShare: 0.5 } as const;

export type CeilingCheckKind =
  'low' | 'opening' | 'gap' | 'narrow' | 'grid' | 'covered' | 'fixture' | 'lower' | 'noShape';

export interface CeilingIssue {
  readonly kind: CeilingCheckKind;
  readonly ceilingId: Id;
  readonly title: string;
  readonly message: string;
  /** Místo v půdorysu, kterého se týká (nižší konstrukce). */
  readonly at?: Vec2;
}

const mm = (v: number) =>
  Math.round(v)
    .toString()
    .replace(/\B(?=(\d{3})+$)/g, ' ');

/** Podíl plochy místnosti se světlou výškou pod mezí pohodlí (0–1). */
export function lowShare(m: Model, s: CeilingSolved): number {
  if (!s.room) return 0;
  const { zones } = roomHeights(m, s.room);
  const total = zones.reduce((a, z) => a + polygonsArea(z.polygons), 0);
  const low = zones
    .filter((z) => z.height < CEILING_LIMITS.comfort)
    .reduce((a, z) => a + polygonsArea(z.polygons), 0);
  return total > 0 ? low / total : 0;
}

/** Otvor ústí pod úroveň: jeho půdorys sahá přes líc stěny do její plochy. */
const NEAR = 20;
const opensUnder = (m: Model, w: Wall, o: Opening, l: SolvedLevel) =>
  polygonsArea(intersectPolys(planePolygon(openingFootprint(m, o, w, NEAR)), l.plan)) > 1;

/** Nejvyšší nadpraží otvoru, před kterým je podhled níž (mm nad ±0,000), nebo null. */
function openingAbove(m: Model, s: CeilingSolved): number | null {
  const room = s.room;
  if (!room) return null;
  const heads = boundingWalls(m, room.storeyId, room.status, room.variant).flatMap((w) =>
    Object.values(m.openings)
      .filter((o) => o.hostId === w.id && o.kind === 'through')
      .flatMap((o) => {
        const { top } = openingLevels(m, o, w);
        return s.levels.some((l) => top > l.bottom + 0.5 && opensUnder(m, w, o, l)) ? [top] : [];
      }),
  );
  return heads.length ? Math.max(...heads) : null;
}

/** Úroveň, které k stropu zbývá nejméně místa na rošt; null = vejdou se všechny. */
function tightest(m: Model, s: CeilingSolved): { level: SolvedLevel; left: number } | undefined {
  // Strop z desky platí, i když je vedle ní něco výš; podlaží jen tam, kde nad místem nic není.
  const slab = facesOver(m, s.ceiling, s.plan, s.floor).some(
    (f) => f.kind === 'slab' && Math.abs(f.c - s.structure) < 0.5,
  );
  const over = (l: SolvedLevel) => {
    const left = s.structure - l.bottom;
    if (left >= l.type.minDrop || (slab && left > 0)) return left;
    return ceilingLimit(m, s.ceiling, l.plan, s) - l.bottom;
  };
  return s.levels
    .filter((l) => l.plan.length)
    .map((level) => ({ level, left: over(level) }))
    .filter(({ level, left }) => left < level.type.minDrop - 0.5)
    .sort((a, b) => b.level.bottom - a.level.bottom)[0];
}

/** Mezera nad lemem LED kaslíku, pod kterou se světlo po stropě nerozlije (mm, návrh kap. 4). */
export const LED_GAP = 100;

/** Kaslík s malou mezerou nad lemem a kaslík hlubší, než je úroveň široká. */
function coveIssues(m: Model, s: CeilingSolved): ['gap' | 'narrow', string, string][] {
  const out: ['gap' | 'narrow', string, string][] = [];
  const runs = profiledRuns(m, s).filter((p) => p.run.place === 'edge');
  const gaps = runs
    .filter((p) => p.run.type.kind === 'led')
    .map((p) => p.run.top - p.run.bottom - (p.run.type.height ?? 0));
  const least = Math.min(...gaps);
  if (least < LED_GAP - 0.5)
    out.push([
      'gap',
      'LED',
      `Mezera nad kaslíkem je ${mm(Math.max(0, least))} mm. Pod ${LED_GAP} mm bude světlo jen úzký pruh.`,
    ]);
  const tight = runs.find(({ run, profile: { neck } }) => {
    if (neck === null) return false;
    const edges = runs.filter((q) => q.run.levelId === run.levelId).flatMap((q) => q.run.edges);
    const line = offsetChain(run.chain, neck);
    if (line.some((p) => edges.some((e) => toSegment(p, [e.a, e.b]) < -neck - 1))) return true;
    // Za úrovní může být i stěna: krček uprostřed kusu musí ležet v ploše úrovně.
    const plan = s.levels.find((l) => l.id === run.levelId)?.plan ?? [];
    return line.slice(1).some((p, i) => !insidePolys(lerp(line[i] ?? p, p, 0.5), plan));
  });
  if (tight) {
    const name = s.levels.find((l) => l.id === tight.run.levelId)?.name ?? '';
    out.push(['narrow', 'Kaslík', `${name}: kaslík je hlubší, než je úroveň široká. Zmenšete jeho šířku.`]);
  }
  return out;
}

type Found = readonly [CeilingCheckKind, string, string];

function atticIssues(m: Model, s: CeilingSolved): Found[] {
  const attic = s.room && roomGeometry(m, s.room).attic;
  if (!attic?.lowHeadroom) return [];
  const text = `Výšku aspoň ${mm(ATTIC_CHECK_HEIGHT)} mm má ${Math.round(attic.highShare * 100)} % plochy pod šikminou, má být polovina.`;
  return [['low', 'Nízko', text]];
}

/** Výška místnosti: nejnižší místo a podíl plochy pod mezí pohodlí. */
function lowIssues(m: Model, s: CeilingSolved): Found[] {
  // Pod šikminou platí jiné pravidlo: 2 300 mm aspoň nad polovinou započítané plochy.
  if (s.apex !== null) return atticIssues(m, s);
  const clear = Math.min(...s.regions.map((r) => r.bottom)) - s.floor;
  const share = lowShare(m, s);
  const { lowest, comfort } = CEILING_LIMITS;
  if (clear < lowest)
    return [
      ['low', 'Nízko', `Nejnižší místo má ${mm(clear)} mm. V obytné místnosti je mez ${mm(lowest)} mm.`],
    ];
  if (share <= CEILING_LIMITS.lowShare) return [];
  const text = `Pod ${mm(comfort)} mm je ${Math.round(share * 100)} % místnosti, dovolená je polovina.`;
  return [['low', 'Nízko', text]];
}

function openingIssues(m: Model, s: CeilingSolved): Found[] {
  const head = openingAbove(m, s);
  if (head === null) return [];
  const text = `Podhled u okna je níž než nadpraží (${mm(head - s.floor)} mm).`;
  return [['opening', 'Okno', `${text} Dejte sem záclonový kaslík nebo podhled zvedněte.`]];
}

function gridIssues(m: Model, s: CeilingSolved): Found[] {
  if (!s.regions.length) return [];
  const found = tightest(m, s);
  if (!found) return [];
  const { level: tight, left } = found;
  const where = s.levels.length > 1 ? `${tight.name}: pod` : 'Pod';
  const text = `${where} stropem zbývá ${mm(Math.max(0, left))} mm, rošt s deskou potřebuje`;
  return [['grid', 'Rošt', `${text} aspoň ${mm(tight.type.minDrop)} mm.`]];
}

/** Úroveň bez plochy se hlásí a nemaže (pravidlo 5): změna stěn nebo vyšší pořadí ji mohly celou zakrýt. */
function coveredIssues(s: CeilingSolved): Found[] {
  const covered = s.levels.filter((l) => l.level && !l.plan.length).map((l) => l.name);
  if (!covered.length) return [];
  const text =
    covered.length > 1
      ? 'v podhledu nemají žádnou plochu. Posuňte je, nebo smažte.'
      : 'v podhledu nemá žádnou plochu. Posuňte ji, nebo smažte.';
  return [['covered', 'Úroveň', `${covered.join(', ')}: ${text}`]];
}

/** Proč podhled nemá žádnou plochu (kontrola modelu i zpráva o exportu IFC). */
export function noShapeReason(s: CeilingSolved): string {
  if (!s.plan.length) return 'místnost není uzavřená';
  if (!s.boards.length) return 'celou ho zabírají otevřené kaslíky u stěn';
  return 'leží celý nad střechou nebo v otvoru stropu';
}

export function ceilingIssues(m: Model, s: CeilingSolved): CeilingIssue[] {
  const found: Found[] =
    s.regions.length || s.slopes.length
      ? [
          ...lowIssues(m, s),
          ...openingIssues(m, s),
          ...coveIssues(m, s),
          ...gridIssues(m, s),
          ...coveredIssues(s),
          ...fixtureTexts(m, s).map((text): Found => ['fixture', 'Zařízení', text]),
        ]
      : [['noShape', 'Bez plochy', `Podhled nemá plochu: ${noShapeReason(s)}.`]];
  const ceilingId = s.ceiling.id;
  const lower = s.regions.length || s.slopes.length ? lowerPlaces(m, s) : [];
  return [
    ...found.map(([kind, title, message]) => ({ kind, ceilingId, title, message })),
    ...lower.map(({ text, at }) => ({
      ...{ kind: 'lower' as const, ceilingId, title: 'Konstrukce', message: text, at },
    })),
  ];
}
