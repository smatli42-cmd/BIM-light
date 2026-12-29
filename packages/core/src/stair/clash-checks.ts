// Nálezy kolizí schodiště (etapa K3, rozhodl Code 108–111) s opravami jako hotovými voláními příkazů:
// posunout schodiště od stěny / od dveří, zkrátit rameno. Každá oprava se nanečisto vyzkouší a nabídne se jen
// ta, po které kolize zmizí a nevznikne nová. Táž zkouška hlídá opravy ostatních nálezů (fronta K0-1):
// „prodloužit rameno“, po kterém by schodiště vedlo za líc stěny, se nenabídne.
import { arcData, dot, mul, type Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { openingName } from '../opening/name.ts';
import type { Opening } from '../opening/types.ts';
import { allTags } from '../window/tags.ts';
import { allWalls, findWall } from '../wall/queries.ts';
import type { Wall } from '../wall/types.ts';
import { boxesMeet, boxOfPts, type Box2 } from './clash-geom.ts';
import { stairClashes, DOOR_REACH, type DoorClash, type StairClashes, type WallClash } from './clash.ts';
import type { StairCheck } from './checks-steps.ts';
import { resizeFlight } from './footprint-edit.ts';
import type { StairZone } from './footprint.ts';
import type { StairFix } from './fixes.ts';
import { stairGeometry, type StairGeometry } from './geometry.ts';
import { stairAllSolidsOf } from './solids-all.ts';
import { shiftStair } from './transform-map.ts';
import type { Stair, StairRules } from './types.ts';

const r0 = (v: number) => Math.round(v) || 0;

const wallName = (m: Model, id: string) => m.wallTypes[findWall(m, id)?.typeId ?? '']?.name ?? 'stěna';

/** Jméno otvoru pro text nálezu: „dveře D01“ (bez značky jen druh). */
const doorName = (m: Model, o: Opening) =>
  `${openingName(m, o).toLowerCase()}${allTags(m).get(o.id) ? ` ${allTags(m).get(o.id)}` : ''}`;

/** Schodiště po opravě stopy (jen stair.setFootprint s move / zone + length / zones), jinak null. */
export function stairAfterFix(s: Stair, fix: StairFix): Stair | null {
  if (fix.command !== 'stair.setFootprint') return null;
  const a = fix.args as {
    move?: Vec2;
    zone?: number;
    length?: number;
    keep?: 'start' | 'end';
    zones?: StairZone[];
  };
  if (a.move) return shiftStair(s, a.move);
  if (a.zones) return { ...s, footprint: a.zones, footprintFrom: 'zones' };
  const z = a.zone !== undefined ? s.footprint[a.zone - 1] : undefined;
  if (z?.kind !== 'flight' || a.length === undefined) return null;
  const r = resizeFlight(z, a.length, a.keep ?? 'start');
  if (typeof r === 'string') return null;
  return { ...s, footprint: s.footprint.map((x) => (x === z ? r : x)), footprintFrom: 'zones' };
}

function clashesOf(m: Model, s: Stair, reach: number): StairClashes | null {
  const g = stairGeometry(m, s);
  return typeof g === 'string' ? null : stairClashes(m, s, g, stairAllSolidsOf(m, s, g), reach);
}

/** Zhorší oprava kolize se stěnami (nová stěna, hlubší průnik)? */
const worse = (now: StairClashes, after: StairClashes) =>
  after.walls.some((w) => {
    const was = now.walls.find((x) => x.wallId === w.wallId);
    return !was || w.depth > was.depth + 1;
  });

/** Díl ramene, který není stupeň: schodnice, nosník, klín pod podestou, pata a hlava desky. */
function runPart(key: readonly string[]): string {
  if (key[2] === 'stringer') return 'schodnice';
  if (key[2] === 'member') return 'nosník';
  if (key.includes('landing')) return 'napojení podesty';
  return key.includes('foot') ? 'pata' : 'horní konec';
}

/** Popis míst kolize: stupně, podesty, sloupky (z klíčů těles). */
export function whereOf(g: StairGeometry, keys: readonly string[]): string {
  const steps = new Set<number>();
  const other = new Set<string>();
  for (const k of keys) {
    const p = k.split(':');
    const f = g.skeleton.flights[Number(p[1]) - 1];
    const step = p[2] === 'stringer' || p[2] === 'member' ? NaN : Number(p[3]);
    if (p[0] === 'run' && f && step) steps.add(f.firstStep + step - 1);
    else if (p[0] === 'run') other.add(`${runPart(p)} ramene ${p[1]}`);
    else if (p[0] === 'landing') other.add(`podesta ${p[1]}`);
    else if (p[0] === 'support') other.add(`sloupek ${p[1]}`);
  }
  const ns = [...steps].sort((a, b) => a - b);
  const span = ns.length ? [ns.length > 1 ? `stupně ${ns[0]}–${ns[ns.length - 1]}` : `stupeň ${ns[0]}`] : [];
  return [...span, ...other].join(', ');
}

interface Ctx {
  readonly m: Model;
  readonly s: Stair;
  readonly g: StairGeometry;
  readonly now: StairClashes;
  readonly reach: number;
}

/** Opravy kolize se stěnou: posun od stěny, zkrácení ramene u stěny; jen ty, které kolizi odstraní. */
function wallFixes(c: Ctx, w: WallClash): StairFix[] {
  const d = Math.ceil(w.depth + 1);
  const name = wallName(c.m, w.wallId);
  const out: StairFix[] = [
    {
      command: 'stair.setFootprint',
      args: { stairId: c.s.id, move: { x: r0(w.away.x * d), y: r0(w.away.y * d) } },
      effect: `posunout schodiště o ${d} mm od stěny (${name})`,
    },
  ];
  for (const f of c.g.skeleton.flights) {
    const k = dot(w.away, f.dir);
    if (f.winders || Math.abs(k) < 0.9 || !w.keys.some((x) => x.startsWith(`run:${f.index + 1}:`))) continue;
    out.push({
      command: 'stair.setFootprint',
      args: { stairId: c.s.id, zone: f.zone + 1, length: r0(f.length - d), keep: k > 0 ? 'end' : 'start' },
      effect: `rameno ${f.index + 1} zkrátit o ${d} mm od stěny (${name})`,
    });
  }
  return out.filter((fix) => {
    const s2 = stairAfterFix(c.s, fix);
    const after = s2 && clashesOf(c.m, s2, c.reach);
    return !!after && !after.walls.some((x) => x.wallId === w.wallId) && !worse(c.now, after);
  });
}

/** Opravy kolize s prostorem dveří: posun podél stěny nebo od ní, nejvýš dva nejkratší, které pomohou. */
function doorFixes(c: Ctx, dc: DoorClash): StairFix[] {
  const z = dc.zone;
  const cands: { v: Vec2; d: number; how: string }[] = [];
  for (const [axis, how] of [
    [z.along, 'podél stěny'],
    [z.across, 'kolmo ke stěně'],
  ] as const) {
    const zs = z.rect.map((p) => dot(p, axis));
    const ps = dc.points.map((p) => dot(p, axis));
    const plus = Math.ceil(Math.max(...zs) - Math.min(...ps) + 1);
    const minus = Math.ceil(Math.max(...ps) - Math.min(...zs) + 1);
    cands.push({ v: mul(axis, plus), d: plus, how }, { v: mul(axis, -minus), d: minus, how });
  }
  return cands
    .sort((a, b) => a.d - b.d)
    .map((x) => ({
      command: 'stair.setFootprint',
      args: { stairId: c.s.id, move: { x: r0(x.v.x), y: r0(x.v.y) } },
      effect: `posunout schodiště o ${x.d} mm ${x.how} (prostor ${doorName(c.m, dc.zone.opening)})`,
    }))
    .filter((fix) => {
      const s2 = stairAfterFix(c.s, fix);
      const after = s2 && clashesOf(c.m, s2, c.reach);
      return !!after && !after.doors.some((x) => x.openingId === dc.openingId) && !worse(c.now, after);
    })
    .slice(0, 2);
}

function doorText(c: Ctx, dc: DoorClash): string {
  const name = doorName(c.m, dc.zone.opening);
  const where = whereOf(c.g, dc.keys);
  const h = dc.zone.top - dc.zone.bottom;
  if (dc.kind === 'overhead')
    return `nad prostorem ${name} je schodiště ve výšce ${r0(dc.height)} mm nad prahem (dveře ${r0(h)}; ${where})`;
  if (dc.kind === 'below')
    return `za ${name} schodiště hned klesá o ${r0(dc.height)} mm – chybí podesta (${where})`;
  return `${where} v prostoru ${name} (hloubka ${c.reach} mm na obě strany)`;
}

/** Rámeček stěny podle osy (u oblouku celý kruh) – levné předběžné síto. */
function wallBox(w: Wall): Box2 {
  if (w.path.kind !== 'arc') return boxOfPts([w.path.start, w.path.end]);
  const a = arcData(w.path);
  return boxOfPts([
    { x: a.center.x - a.radius, y: a.center.y - a.radius },
    { x: a.center.x + a.radius, y: a.center.y + a.radius },
  ]);
}

/** Dosah opravy (prodloužení, posun), do kterého se hledají stěny (mm). */
const NEAR = 3000;

/** Je v okolí schodiště nějaká stěna? Bez ní se kolize ani zkoušky oprav nepočítají (kontrola K3a). */
function wallsNear(m: Model, s: Stair, g: StairGeometry, reach: number): boolean {
  const pts = [
    ...g.skeleton.steps.flatMap((x) => x.outline ?? []),
    ...g.skeleton.landings.flatMap((l) => l.outline),
  ];
  if (!pts.length) return false;
  const box = boxOfPts(pts);
  const tol = Math.max(reach, NEAR) + 1000;
  return allWalls(m).some(
    (w) =>
      w.id !== s.wallId &&
      w.status !== 'demolished' &&
      w.variant.kind === 'main' &&
      boxesMeet(wallBox(w), box, tol),
  );
}

/** Nálezy kolizí a hlídač oprav ostatních nálezů (fronta K0-1). */
export function clashChecks(
  m: Model,
  s: Stair,
  g: StairGeometry,
  r: StairRules | null,
): { checks: StairCheck[]; guard: (fixes: readonly StairFix[]) => StairFix[] } {
  const reach = r?.doorClearance ?? DOOR_REACH;
  if (!wallsNear(m, s, g, reach)) return { checks: [], guard: (fixes) => [...fixes] };
  const now = stairClashes(m, s, g, stairAllSolidsOf(m, s, g), reach);
  const c: Ctx = { m, s, g, now, reach };
  const checks: StairCheck[] = [
    ...now.walls.map((w) => ({
      key: 'clash' as const,
      ok: false,
      text: `schodiště zasahuje do stěny (${wallName(m, w.wallId)}) o ${r0(w.depth)} mm – ${whereOf(g, w.keys)}`,
      source: 'BIM-light – kolize se stěnou (tělesa schodiště × stěna)',
      elementIds: [w.wallId],
      fixes: wallFixes(c, w),
    })),
    ...now.doors.map((d) => ({
      key: 'door' as const,
      ok: false,
      text: doorText(c, d),
      source: 'ČSN 73 4130 – před dveřmi podesta, dveře neotvírat do ramene (k ověření)',
      elementIds: [d.openingId],
      fixes: doorFixes(c, d),
    })),
  ];
  const guard = (fixes: readonly StairFix[]) =>
    fixes.filter((fix) => {
      const s2 = fix.args['move'] === undefined ? stairAfterFix(s, fix) : null;
      const after = s2 && clashesOf(m, s2, reach);
      return !after || !worse(now, after);
    });
  return { checks, guard };
}
