// Poloha a dílce společného dílu z kusů sestavy (A5c, Rozhodl Code A5c-1): dílce se spočítají v soustavě
// sestavy, počátek atypu = roh s nejmenšími souřadnicemi. Přepočtou se jen nezamčené dílce `shared:*`;
// zamčené (ruční změna velikosti v editoru) a ručně přidané dílce zůstanou na svém místě v půdorysu.
import { boardBox, cabinetFrame, toLocal, toPlan, type CabinetFrame } from '../cabinet/frame.ts';
import type { CabinetFitting } from '../cabinet/fittings.ts';
import type { Board, Cabinet } from '../cabinet/types.ts';
import { catalogInProject, catalogMaterial } from '../material/catalog.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { offsetRects, plinthLayout } from './plinth-layout.ts';
import { sharedBoards, type GenBoard } from './shared-boards.ts';
import { merged } from './shared-merge.ts';
import { partRows } from './shared-range.ts';
import { isFoam, sharedPattern, withPatterns } from './shared-upholstery.ts';

/** Dílce atypu převedené do soustavy sestavy (x, y v ose, z od podlaží). */
function toAxis(m: Model, c: Cabinet, axis: CabinetFrame, b: Board): Board {
  const f = cabinetFrame(m, c);
  const p = toLocal(axis, toPlan(f, b.x, b.y));
  return { ...b, x: p.x, y: p.y, z: b.z + c.elevation };
}

/** Materiál pěny: z dosavadního dílce, po odebrání vzoru pěna z knihovny, kterou díl dostal při založení. */
const foamOf = (m: Model, c: Cabinet): Id | null => {
  const foam = c.boards.find(isFoam);
  if (foam) return foam.materialId ?? null;
  const lib = catalogMaterial('foam-pu');
  return (lib && catalogInProject(m, lib)?.id) ?? null;
};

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
    foamId: i.foamId ?? foamOf(m, c),
    seat: seat?.shared ?? null,
  });
  return { axis, boards: c.boards.map((b) => toAxis(m, c, axis, b)), gens };
}

/** Společný díl přepočtený z kusů sestavy; sestava nebo kusy chybí = null (díl zanikne). */
export function placeShared(m: Model, c: Cabinet, i: PlaceInput = {}): Cabinet | null {
  const p = sharedPlan(m, c, i);
  const soft = sharedPattern(c);
  if (!p || !soft) return p && shifted(c, p.axis, merged(p.boards, p.gens));
  // Vzor čalounění nahradí hladkou pěnu (STAV-calouneni 8).
  const boards = merged(
    p.boards,
    p.gens.filter((g) => !isFoam(g)),
  );
  return shifted(c, p.axis, boards, soft);
}

/** Atyp s počátkem v rohu dílců (nejmenší x, y, z soustavy sestavy). */
function shifted(c: Cabinet, axis: CabinetFrame, boards: readonly Board[], soft?: CabinetFitting): Cabinet {
  const ks = boards.map(boardBox);
  const lo = (f: (k: (typeof ks)[number]) => number) => (ks.length ? Math.min(...ks.map(f)) : 0);
  const [x, y, z] = [lo((k) => k.x), lo((k) => k.y), lo((k) => k.z)];
  const angle = (Math.atan2(axis.ex.y, axis.ex.x) * 180) / Math.PI;
  const r = (v: number) => Math.round(v * 1000) / 1000;
  const moved: Cabinet = {
    ...c,
    position: toPlan(axis, x, y),
    angle: r(angle),
    elevation: r(z),
    boards: boards.map((b) => ({ ...b, x: r(b.x - x), y: r(b.y - y), z: r(b.z - z) })),
  };
  const next = soft ? withPatterns(moved, soft) : moved;
  return same(c, next) ? c : next;
}

const near = (p: number, q: number) => Math.abs(p - q) < 1e-3;

function same(c: Cabinet, n: Cabinet): boolean {
  return (
    near(c.position.x, n.position.x) &&
    near(c.position.y, n.position.y) &&
    near(c.angle, n.angle) &&
    near(c.elevation, n.elevation) &&
    JSON.stringify(c.boards) === JSON.stringify(n.boards) &&
    JSON.stringify(c.fittings) === JSON.stringify(n.fittings)
  );
}
