// Tvary kování oken a dveří jako sítě (pokyn uživatele 2026-12-26 „ve 3D u oken nejsou kličky“): rozeta, štít, zahnutá
// páčka, koule, trubkové madlo a mušle. Míry podle běžných výrobků. Každý kus je uzavřený plášť (mesh/skin.ts)
// v soustavě kování: x napříč, y od líce křídla ven, z ve směru páky. Kusy jsou podle x souměrné, takže je stačí
// otočit, ne zrcadlit. Tvar se počítá jednou, každé okno ho jen umístí.
import type { Vec3 } from '../covering/frame.ts';
import type { Vec2 } from '../geometry/index.ts';
import { outwardMesh } from '../mesh/check.ts';
import { skin } from '../mesh/skin.ts';
import type { TriMesh } from '../mesh/types.ts';

/** Dílky čtvrtkruhu: 22,5° na dílek je pod zlomem stínování (CREASE_DEG), oblina je hladká. */
const QUARTER = 4;
const quarter = Array.from({ length: QUARTER + 1 }, (_, i) => (i * Math.PI) / (2 * QUARTER));

/** Obdélník se zaoblenými rohy kolem počátku (r = polovina strany → ovál, kruh); `n` = dílky rohu. */
function roundRect(w: number, h: number, r: number, n = QUARTER): Vec2[] {
  const [a, b] = [w / 2 - r, h / 2 - r];
  const pts = [
    [a, b],
    [-a, b],
    [-a, -b],
    [a, -b],
  ].flatMap(([cx, cy], k) =>
    Array.from({ length: n + 1 }, (_, i) => {
      const t = ((k + i / n) * Math.PI) / 2;
      return { x: (cx as number) + r * Math.cos(t), y: (cy as number) + r * Math.sin(t) };
    }),
  );
  return pts.filter((p, i) => {
    const q = pts[(i + 1) % pts.length] as Vec2;
    return Math.hypot(p.x - q.x, p.y - q.y) > 1e-6;
  });
}

type Ring = readonly Vec3[];

/** Uzavřený plášť mezi prstenci s víky; `sharp` = pořadí prstenců, které jsou skutečnou hranou. */
function body(rings: readonly Ring[], sharp: readonly number[] = []): TriMesh {
  const n = (rings[0] as Ring).length;
  const index = rings.map((_, k) => Array.from({ length: n }, (_, i) => k * n + i));
  // Víko v rovině: souřadnice podél první hrany a napříč (pořadí bodů si srovná skin).
  const flat = (r: Ring): Vec2[] => {
    const [o, a, b] = [r[0], r[1], r[Math.floor(n / 2)]] as [Vec3, Vec3, Vec3];
    const dot = (p: Vec3, q: Vec3) => p.x * q.x + p.y * q.y + p.z * q.z;
    const sub = (p: Vec3): Vec3 => ({ x: p.x - o.x, y: p.y - o.y, z: p.z - o.z });
    const [u, w] = [sub(a), sub(b)];
    const k = dot(w, u) / dot(u, u);
    const v = { x: w.x - k * u.x, y: w.y - k * u.y, z: w.z - k * u.z };
    return r.map((p) => ({ x: dot(sub(p), u), y: dot(sub(p), v) }));
  };
  const points = rings.flat();
  const ends = { start: flat(rings[0] as Ring), end: flat(rings.at(-1) as Ring) };
  const edges = sharp.map((k) => [...(index[k] as number[]), k * n]);
  return outwardMesh({ points, triangles: skin(points, index, ends), edges });
}

/** Destička na líci: obrys zvednutý do výšky `t` se sraženou horní hranou. */
function plate(ring: (inset: number) => readonly Vec2[], t: number, bevel: number): TriMesh {
  const at = (r: readonly Vec2[], y: number): Ring => r.map((p) => ({ x: p.x, y, z: -p.y }));
  return body([at(ring(0), 0), at(ring(0), t - bevel), at(ring(bevel), t)], [2]);
}

const ovalPlate = (w: number, h: number, t: number, bevel: number, n = QUARTER) =>
  plate((d) => roundRect(w - 2 * d, h - 2 * d, w / 2 - d, n), t, bevel);

interface Bar {
  /** Průřez: šířka napříč, tloušťka a zaoblení. */
  readonly w: number;
  readonly t: number;
  readonly r: number;
  /** Osa páky od líce, délka od osy čepu, poloměr ohybu, kde krček začíná. */
  readonly out: number;
  readonly length: number;
  readonly bend: number;
  readonly from: number;
  /** Zaoblení konce a o kolik je konec širší. */
  readonly tip: number;
  readonly flare?: number;
}

/** Zahnutá páčka: krček od líce ven, ohyb a páka podél z se zaobleným koncem. */
function bentBar(b: Bar): TriMesh {
  const ring = (y: number, z: number, turn: number, inset = 0): Ring => {
    const grow = ((b.flare ?? 0) * Math.max(0, z)) / b.length;
    return roundRect(b.w - 2 * inset, b.t - 2 * inset, b.r - inset).map((p) => ({
      x: p.x * (1 + grow / b.w),
      // Tloušťka průřezu leží kolmo k dráze: u krčku podél z, u páky podél y.
      y: y + p.y * Math.sin(turn),
      z: z - p.y * Math.cos(turn),
    }));
  };
  const c = b.out - b.bend;
  const arc = quarter.map((a) => ring(c + b.bend * Math.sin(a), b.bend * (1 - Math.cos(a)), a));
  const end = b.length - b.tip;
  const tip = quarter.map((a) =>
    ring(b.out, end + b.tip * Math.sin(a), Math.PI / 2, b.tip * (1 - Math.cos(a))),
  );
  return body([ring(b.from, 0, 0), ...arc, ...tip]);
}

/** Soustružený kus kolem osy y: [od líce, poloměr]…; `sharp` jako u pláště. */
const turned = (steps: readonly (readonly [number, number])[], sharp: readonly number[] = []): TriMesh =>
  body(
    steps.map(([y, r]) => roundRect(2 * r, 2 * r, r).map((p) => ({ x: p.x, y, z: -p.y }))),
    sharp,
  );

const KNOB_R = 27;
/** Koule: krček a hlava, poloha hlavy od líce. */
function knob(from: number): TriMesh {
  const [neck, centre] = [11, 43];
  const start = Math.asin(neck / KNOB_R);
  const steps = 7;
  const head = Array.from({ length: steps }, (_, i): [number, number] => {
    const a = start + ((Math.PI - start) * i) / steps;
    return [centre - KNOB_R * Math.cos(a), KNOB_R * Math.sin(a)];
  });
  return turned([[from, neck], ...head]);
}

/** Trubkové madlo délky `length`: trubka podél z a dvě nožky k líci. */
function tube(length: number, d: number, out: number): TriMesh[] {
  const r = d / 2;
  const post = Math.min(60, length / 6);
  const rod = [-length / 2, length / 2].map((z) =>
    roundRect(d, d, r).map((p) => ({ x: p.x, y: out + p.y, z })),
  );
  const leg = turned([
    [0, r * 0.65],
    [out - r / 2, r * 0.65],
  ]);
  const moved = (z: number): TriMesh => ({ ...leg, points: leg.points.map((p) => ({ ...p, z: p.z + z })) });
  return [body(rod, [0, 1]), moved(post - length / 2), moved(length / 2 - post)];
}

/** Mušle: oválná destička s prohloubením. */
function shell(): TriMesh {
  const at = (inset: number, y: number): Ring =>
    roundRect(44 - 2 * inset, 120 - 2 * inset, 22 - inset).map((p) => ({ x: p.x, y, z: -p.y }));
  return body([at(0, 0), at(0, 3), at(5, 3), at(9, 0.6)], [1, 2, 3]);
}

const memo = new Map<string, readonly TriMesh[]>();
function once(key: string, make: () => readonly TriMesh[]): readonly TriMesh[] {
  const old = memo.get(key);
  if (old) return old;
  const made = make();
  memo.set(key, made);
  return made;
}

/** Výška rozety nad lícem křídla (mm). */
const ROSE = 10;

/** Okenní rozeta (ovál podél páky). */
export const windowRose = () => once('okno-rozeta', () => [ovalPlate(32, 68, ROSE, 2)]);
/** Okenní páčka; bez rozety krček začíná na líci. */
export const windowLever = (rose: boolean) =>
  once(`okno-páčka-${rose}`, () => [
    bentBar({
      ...{ w: 18, t: 12, r: 5.9, out: 44, length: 128, bend: 14 },
      ...{ from: rose ? ROSE - 1 : 0, tip: 5, flare: 4 },
    }),
  ]);

export const doorRose = () => once('dveře-rozeta', () => [ovalPlate(52, 52, ROSE, 1.5, 6)]);
/** Dveřní štít: osa kliky v počátku, dolů (podél z) pokračuje přes zámek. */
export const doorPlate = () =>
  once('dveře-štít', () => [
    plate((d) => roundRect(44 - 2 * d, 230 - 2 * d, 10 - d).map((p) => ({ x: p.x, y: p.y - 55 })), ROSE, 1.5),
  ]);
export const doorLever = (rose: boolean) =>
  once(`dveře-klika-${rose}`, () => [
    bentBar({ w: 19, t: 19, r: 9.5, out: 52, length: 135, bend: 16, from: rose ? ROSE - 1 : 0, tip: 5 }),
  ]);
export const doorKnob = (rose: boolean) => once(`koule-${rose}`, () => [knob(rose ? ROSE - 1 : 0)]);

export const pullBar = (length: number) => once(`madlo-${length}`, () => tube(length, 30, 65));
/** Madlo přes šířku křídla střešního okna. */
export const topBar = (length: number) => once(`horní-madlo-${length}`, () => tube(length, 18, 34));
export const flushShell = () => once('mušle', () => [shell()]);
