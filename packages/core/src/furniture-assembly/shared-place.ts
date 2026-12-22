// Poloha a dílce společného dílu z kusů sestavy (A5c, Rozhodl Code A5c-1): dílce se spočítají v soustavě
// sestavy, počátek atypu = roh s nejmenšími souřadnicemi. Přepočtou se jen nezamčené dílce `shared:*`;
// zamčené (ruční změna velikosti v editoru) a ručně přidané dílce zůstanou na svém místě v půdorysu.
import { boardBox, cabinetFrame, toLocal, toPlan, type CabinetFrame } from '../cabinet/frame.ts';
import { nextBoardId } from '../cabinet/spaces.ts';
import type { Board, Cabinet } from '../cabinet/types.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { pointInPolygon } from '../selection/pick.ts';
import { allWalls } from '../wall/queries.ts';
import { wallFootprint } from '../wall-roof/footprint.ts';
import { plinthGap } from './plinth-legs.ts';
import { sharedBoards, type Gap, type GenBoard, type PlinthEnds } from './shared-boards.ts';
import { plinthCorners } from './shared-corner.ts';
import { memberBox, assemblyAxis, rangeBox, rangeMembers, type SharedBox } from './shared-range.ts';
import type { FurnitureAssembly, SharedBinding } from './types.ts';

/** Jak daleko za koncem linky se hledá stěna (konec u stěny nedostane vratku soklu). */
const WALL_PROBE = 30;

const isGen = (b: Board) => !!b.gen?.startsWith('shared:');

function atWall(m: Model, storeyId: Id, p: { x: number; y: number }): boolean {
  return allWalls(m).some((w) => w.storeyId === storeyId && pointInPolygon(p, wallFootprint(m, w)));
}

function plinthEnds(
  m: Model,
  a: FurnitureAssembly,
  axis: CabinetFrame,
  s: SharedBinding,
  b: SharedBox,
): PlinthEnds {
  const r = s.params.returns ?? 'auto';
  if (r !== 'auto') return { left: r === 'left' || r === 'both', right: r === 'right' || r === 'both' };
  const y = (b.yc + b.y1) / 2;
  const free = (x: number) => !atWall(m, a.storeyId, toPlan(axis, x, y));
  return { left: free(b.x0 - s.startOffset - WALL_PROBE), right: free(b.x1 + s.endOffset + WALL_PROBE) };
}

/** Dílce atypu převedené do soustavy sestavy (x, y v ose, z od podlaží). */
function toAxis(m: Model, c: Cabinet, axis: CabinetFrame, b: Board): Board {
  const f = cabinetFrame(m, c);
  const p = toLocal(axis, toPlan(f, b.x, b.y));
  return { ...b, x: p.x, y: p.y, z: b.z + c.elevation };
}

const foamOf = (c: Cabinet) => c.boards.find((b) => b.gen?.endsWith('-foam'))?.materialId ?? null;

/** Nové dílce s id, materiálem a úpravami (výřezy, hrany) dosavadních dílců se stejným klíčem. */
function merged(old: readonly Board[], gens: readonly GenBoard[]): Board[] {
  const kept = old.filter((b) => !isGen(b) || b.locked);
  const out: Board[] = [...kept];
  // Zamčený sokl zůstává celý – další úseky by se s ním překryly.
  const whole = old.some((b) => b.gen === 'shared:plinth' && b.locked);
  for (const g of gens) {
    if (whole && /^shared:plinth-\d+$/.test(g.gen ?? '')) continue;
    const own = old.find((b) => b.gen === g.gen);
    if (own?.locked) continue;
    // Pokos je vždy podle dnešního rohu, z dosavadního dílce nezůstane.
    const prev = own && { ...own };
    delete prev?.miter;
    const id = prev?.id ?? nextBoardId([...old, ...out]);
    out.push(
      prev ? { ...prev, ...g, id, materialId: prev.materialId ?? g.materialId ?? null } : { ...g, id },
    );
  }
  return out;
}

/** Šířky spotřebičů bez soklu pod soklem (navrh-nozky S10). */
const gapsOf = (m: Model, axis: CabinetFrame, members: readonly Cabinet[]): Gap[] =>
  members
    .filter((x) => plinthGap(m, x))
    .map((x) => memberBox(m, axis, x))
    .map((b): Gap => [b.x0, b.x1]);

export interface PlaceInput {
  /** Materiál pěny čalounění (nový sedák / opěrák); jinak z dosavadního dílce pěny. */
  readonly foamId?: Id | null;
}

/** Společný díl přepočtený z kusů sestavy; sestava nebo kusy chybí = null (díl zanikne). */
export function placeShared(m: Model, c: Cabinet, i: PlaceInput = {}): Cabinet | null {
  const s = c.shared;
  const a = s && m.furnitureAssemblies?.[s.assemblyId];
  const axis = a && assemblyAxis(m, a);
  if (!s || !a || !axis) return null;
  const members = rangeMembers(m, a, s);
  const all = rangeBox(m, axis, members);
  if (!all) return null;
  // Výška společného soklu podle prvního kusu se soklem (navrh-nozky 3.5).
  const lead = members.map((x) => memberBox(m, axis, x).gap).find((g) => g > 1);
  const box = s.kind === 'plinth' && lead !== undefined ? { ...all, gap: lead } : all;
  const seat = Object.values(m.cabinets).find(
    (x) => x.shared?.assemblyId === a.id && x.shared.kind === 'seat',
  );
  const gens = sharedBoards(s, c.name, {
    box,
    ends: plinthEnds(m, a, axis, s, box),
    gaps: s.kind === 'plinth' ? gapsOf(m, axis, members) : [],
    corners: plinthCorners(m, s),
    foamId: i.foamId ?? foamOf(c),
    seat: seat?.shared ?? null,
  });
  const boards = merged(
    c.boards.map((b) => toAxis(m, c, axis, b)),
    gens,
  );
  return shifted(c, axis, boards);
}

/** Atyp s počátkem v rohu dílců (nejmenší x, y, z soustavy sestavy). */
function shifted(c: Cabinet, axis: CabinetFrame, boards: readonly Board[]): Cabinet {
  const ks = boards.map(boardBox);
  const lo = (f: (k: (typeof ks)[number]) => number) => (ks.length ? Math.min(...ks.map(f)) : 0);
  const [x, y, z] = [lo((k) => k.x), lo((k) => k.y), lo((k) => k.z)];
  const angle = (Math.atan2(axis.ex.y, axis.ex.x) * 180) / Math.PI;
  const r = (v: number) => Math.round(v * 1000) / 1000;
  const next: Cabinet = {
    ...c,
    position: toPlan(axis, x, y),
    angle: r(angle),
    elevation: r(z),
    boards: boards.map((b) => ({ ...b, x: r(b.x - x), y: r(b.y - y), z: r(b.z - z) })),
  };
  return same(c, next) ? c : next;
}

const near = (p: number, q: number) => Math.abs(p - q) < 1e-3;

function same(c: Cabinet, n: Cabinet): boolean {
  return (
    near(c.position.x, n.position.x) &&
    near(c.position.y, n.position.y) &&
    near(c.angle, n.angle) &&
    near(c.elevation, n.elevation) &&
    JSON.stringify(c.boards) === JSON.stringify(n.boards)
  );
}
