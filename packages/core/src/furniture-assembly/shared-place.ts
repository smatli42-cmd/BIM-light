// Poloha a dílce společného dílu z kusů sestavy (A5c, Rozhodl Code A5c-1): dílce se spočítají v soustavě
// sestavy, počátek atypu = roh s nejmenšími souřadnicemi. Přepočtou se jen nezamčené dílce `shared:*`;
// zamčené (ruční změna velikosti v editoru) a ručně přidané dílce zůstanou na svém místě v půdorysu.
import { boardBox, cabinetFrame, toLocal, toPlan, type CabinetFrame } from '../cabinet/frame.ts';
import { nextBoardId } from '../cabinet/spaces.ts';
import type { Board, Cabinet } from '../cabinet/types.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { offsetRects, plinthLayout } from './plinth-layout.ts';
import { sharedBoards, type GenBoard } from './shared-boards.ts';
import { partRows } from './shared-range.ts';

const isGen = (b: Board) => !!b.gen?.startsWith('shared:');

/** Dílce atypu převedené do soustavy sestavy (x, y v ose, z od podlaží). */
function toAxis(m: Model, c: Cabinet, axis: CabinetFrame, b: Board): Board {
  const f = cabinetFrame(m, c);
  const p = toLocal(axis, toPlan(f, b.x, b.y));
  return { ...b, x: p.x, y: p.y, z: b.z + c.elevation };
}

const foamOf = (c: Cabinet) => c.boards.find((b) => b.gen?.endsWith('-foam'))?.materialId ?? null;

/** Leží dva dílce v téže čáře přes sebe (stejná rovina líce i výška)? */
export function sameLine(a: GenBoard, b: GenBoard): boolean {
  const [p, q] = [boardBox({ ...a, id: '' }), boardBox({ ...b, id: '' })];
  const over = (u: number, du: number, v: number, dv: number) => Math.min(u + du, v + dv) - Math.max(u, v);
  if (a.orientation !== b.orientation || over(p.z, p.dz, q.z, q.dz) <= 1) return false;
  const [dx, dy] = [over(p.x, p.dx, q.x, q.dx), over(p.y, p.dy, q.y, q.dy)];
  // Kus se zamčeným překrývá po délce víc než jen v rohu.
  const long = 2 * Math.max(a.thickness, b.thickness);
  return a.orientation === 'side' ? dx > 1 && dy > long : dy > 1 && dx > long;
}

/** Nové dílce s id, materiálem a úpravami (výřezy, hrany) dosavadních dílců se stejným klíčem. */
function merged(old: readonly Board[], gens: readonly GenBoard[]): Board[] {
  const kept = old.filter((b) => !isGen(b) || b.locked);
  const out: Board[] = [...kept];
  const locked = kept.filter(isGen);
  for (const g of gens) {
    // Zamčený dílec zůstává, jak je – nový kus na stejném místě by se s ním překryl.
    if (locked.some((b) => sameLine(b, g))) continue;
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

export interface PlaceInput {
  /** Materiál pěny čalounění (nový sedák / opěrák); jinak z dosavadního dílce pěny. */
  readonly foamId?: Id | null;
}

/** Dosavadní dílce a dílce spočítané z dnešních kusů, obojí v soustavě dílu. */
export interface SharedPlan {
  readonly axis: CabinetFrame;
  readonly boards: readonly Board[];
  readonly gens: readonly GenBoard[];
}

export function sharedPlan(m: Model, c: Cabinet, i: PlaceInput = {}): SharedPlan | null {
  const s = c.shared;
  const a = s && m.furnitureAssemblies?.[s.assemblyId];
  if (!s || !a) return null;
  const plinth = s.kind === 'plinth' ? plinthLayout(m, a, s) : null;
  const rows = plinth?.rows ?? partRows(m, a, s);
  if (!rows) return null;
  const axis = rows.frame;
  const seat = Object.values(m.cabinets).find(
    (x) => x.shared?.assemblyId === a.id && x.shared.kind === 'seat',
  );
  // Krycí bok má odsazení po hloubce, ne po délce řady.
  const lengthwise = s.face !== 'left' && s.face !== 'right';
  const gens = sharedBoards(s, c.name, {
    rows,
    rects: plinth?.rects ?? (lengthwise ? offsetRects(s, rows) : rows.rows.map((r) => r.rect)),
    plinth,
    foamId: i.foamId ?? foamOf(c),
    seat: seat?.shared ?? null,
  });
  return { axis, boards: c.boards.map((b) => toAxis(m, c, axis, b)), gens };
}

/** Společný díl přepočtený z kusů sestavy; sestava nebo kusy chybí = null (díl zanikne). */
export function placeShared(m: Model, c: Cabinet, i: PlaceInput = {}): Cabinet | null {
  const p = sharedPlan(m, c, i);
  return p && shifted(c, p.axis, merged(p.boards, p.gens));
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
