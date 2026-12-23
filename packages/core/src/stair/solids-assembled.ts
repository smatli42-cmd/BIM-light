// 3D tělesa skládaných schodišť (připomínka uživatele 2026-12-02; Revit Assembled stair – Stringer / Carriage,
// katalog 9b): nášlapy jako desky z materiálu nášlapů (u zavřených i podstupnice) a nosná konstrukce podle typu:
// - carriage (trámové / schodnicové): jedna středová nebo dvě schodnice POD stupni, rovné nebo zubové;
// - stringers (s bočními schodnicemi): dva boční plechy, nášlapy uložené mezi nimi;
// - cantilever (konzolové): jen nášlapy vetknuté do stěny, bez spodní podpory.
// Podesta deskou (monolit) nebo rámem (pochozí vrstva z materiálu nášlapů + obvodový rám z profilu schodnice).
// Každý díl je konvexní hranol (řez, 3D, IFC jako monolit). Průřezy schodnic po stupních: sklon h / b.
import { add, leftNormal, mul, sub, type Vec2 } from '../geometry/index.ts';
import type { StairGeometry } from './geometry.ts';
import type { StairLanding, StairRun } from './layout.ts';
import { p3, prism, slabParts } from './prism.ts';
import { nosingAt, treadSpan, treadTop } from './run-steps.ts';
import { winderAssembled } from './solids-winders.ts';
import type { StairSolid } from './solids.ts';

/** Tloušťka nášlapu, když typ má 0 (monolitický povrch) – deska 40 mm. */
const DEFAULT_TREAD = 40;
/** Podstupnice zavřených stupňů (mm). */
const RISER = 20;
/** Přesah boční schodnice nad čáru předních hran (mm). */
const ABOVE = 60;
export const SIDE_ABOVE = ABOVE;
/** Výška obvodového rámu podesty (mm). */
const FRAME = 150;
/** Pevné míry skládaného schodiště bez skladby (rozklad na díly: parts/from-type.ts). */
export const ASSEMBLED_DEFAULTS = { tread: DEFAULT_TREAD, riser: RISER, above: ABOVE } as const;

type Sec = [number, number][];

interface RunCtx {
  readonly run: StairRun;
  readonly h: number;
  readonly b: number;
  readonly floor: number;
  readonly at: (u: number, z: number, lat: number) => ReturnType<typeof p3>;
}

/** Hranol průřezu (u, z) protažený mezi bočními polohami l0 a l1. */
const extrude = (c: RunCtx, sec: Sec, l0: number, l1: number) =>
  prism(
    sec.map(([u, z]) => c.at(u, z, l0)),
    sec.map(([u, z]) => c.at(u, z, l1)),
  );

/** Spodní body průřezu nesmí pod podlahu (u nástupu). */
const clampFloor = (c: RunCtx, sec: Sec): Sec => sec.map(([u, z]) => [u, Math.max(z, c.floor)]);

function treadParts(g: StairGeometry, c: RunCtx, l0: number, l1: number): StairSolid[] {
  const t = g.type.treads;
  const T = t.thickness > 0 ? t.thickness : DEFAULT_TREAD;
  const mat = t.materialId ?? g.type.materialId;
  const out: StairSolid[] = [];
  for (let k = 1; k <= c.run.treads; k++) {
    // Výška a poloha stupně z kostry (vlastní výška, připíchnutá hrana – nález K1a-2).
    const top = treadTop(g, c.run, k);
    const below = treadTop(g, c.run, k - 1);
    const [r0, u1] = treadSpan(c.run, k);
    const u0 = r0 - t.nosing;
    const sec: Sec = [
      [u0, top - T],
      [u1, top - T],
      [u1, top],
      [u0, top],
    ];
    out.push({ faces: extrude(c, sec, l0, l1), key: `run:${c.run.index + 1}:tread:${k}`, materialId: mat });
    if (t.open) continue;
    const riser: Sec = [
      [r0, below],
      [r0 + RISER, below],
      [r0 + RISER, top - T],
      [r0, top - T],
    ];
    out.push({
      faces: extrude(c, clampFloor(c, riser), l0, l1),
      key: `run:${c.run.index + 1}:riser:${k}`,
      materialId: mat,
    });
  }
  return out;
}

/** Průřez schodnice pod stupněm k: pás pod zadními hranami nášlapů, u zubové i zub až k přední hraně. */
function carriageSection(g: StairGeometry, c: RunCtx, k: number): Sec {
  const T = g.type.treads.thickness > 0 ? g.type.treads.thickness : DEFAULT_TREAD;
  const s = g.type.stringers;
  const D = s.depth / Math.cos(Math.atan2(c.h, c.b));
  const top = treadTop(g, c.run, k) - T;
  const [u0, u1] = treadSpan(c.run, k);
  const L0 = treadTop(g, c.run, k - 1) - T;
  const sec: Sec = [
    [u0, L0 - D],
    [u1, top - D],
    [u1, top],
  ];
  sec.push(s.shape === 'sawtooth' ? [u0, top] : [u0, L0]);
  return clampFloor(c, sec);
}

/** Horní hrana boční schodnice v místě u ramene (o ABOVE nad čárou předních hran). */
export const sideStringerTop = (g: StairGeometry, run: StairRun, u: number): number =>
  nosingAt(g, run, u) + ABOVE;

/** Průřez boční schodnice u stupně k: pás rovnoběžný s čárou předních hran, nad ní o ABOVE. */
function sideSection(g: StairGeometry, c: RunCtx, k: number): Sec {
  const D = g.type.stringers.depth / Math.cos(Math.atan2(c.h, c.b));
  const P = (u: number) => sideStringerTop(g, c.run, u);
  const [u0, u1] = treadSpan(c.run, k);
  return clampFloor(c, [
    [u0, P(u0) - D],
    [u1, P(u1) - D],
    [u1, P(u1)],
    [u0, P(u0)],
  ]);
}

function runSolids(g: StairGeometry, run: StairRun, width: number): StairSolid[] {
  const { rise: h, going: b } = run;
  const n = leftNormal(run.dir);
  const at = (u: number, z: number, lat: number) => p3(add(add(run.start, mul(run.dir, u)), mul(n, lat)), z);
  const floor = run.index === 0 ? g.bottom : run.zStart - FRAME;
  const c: RunCtx = { run, h, b, floor, at };
  const s = g.type.stringers;
  const sw = s.width;
  const half = width / 2;
  const kind = g.type.structure;
  const sideAt = half - s.inset - sw / 2;
  const between = kind === 'stringers' ? half - s.inset - sw : half;
  const out = treadParts(g, c, -between, between);
  const mat = s.materialId ?? g.type.materialId;
  const lats = kind === 'stringers' || s.layout === 'sides' ? [-sideAt, sideAt] : [0];
  if (kind === 'cantilever') return out;
  lats.forEach((lat, i) => {
    for (let k = 1; k <= run.treads; k++) {
      const sec = kind === 'stringers' ? sideSection(g, c, k) : carriageSection(g, c, k);
      out.push({
        faces: extrude(c, sec, lat - sw / 2, lat + sw / 2),
        key: `run:${run.index + 1}:stringer:${i + 1}:${k}`,
        materialId: mat,
      });
    }
  });
  return out;
}

/** Podesta: deska (monolit, konzolové), nebo rám s pochozí vrstvou z materiálu nášlapů. */
function landingSolids(g: StairGeometry, l: StairLanding, i: number): StairSolid[] {
  const key = `landing:${i + 1}`;
  if (g.type.landing !== 'frame') {
    const T = g.type.slabThickness;
    return slabParts(key, l.outline, l.z - T, l.z).map((x) => ({ ...x, materialId: g.type.materialId }));
  }
  const t = g.type.treads;
  const T = t.thickness > 0 ? t.thickness : DEFAULT_TREAD;
  const out: StairSolid[] = slabParts(key, l.outline, l.z - T, l.z).map((x) => ({
    ...x,
    materialId: t.materialId ?? g.type.materialId,
  }));
  const o = l.outline;
  const c = mul(
    o.reduce((a, p) => add(a, p), { x: 0, y: 0 }),
    1 / o.length,
  );
  const bw = Math.max(40, g.type.stringers.width * 4);
  o.forEach((p, j) => {
    const q = o[(j + 1) % o.length] as Vec2;
    const d = sub(q, p);
    const len = Math.hypot(d.x, d.y);
    if (len < 0.01) return;
    const nIn = leftNormal(mul(d, 1 / len));
    const inward = (nIn.x * (c.x - p.x) + nIn.y * (c.y - p.y) > 0 ? 1 : -1) * bw;
    const ring = [p, q, add(q, mul(nIn, inward)), add(p, mul(nIn, inward))];
    out.push({
      key: `${key}:frame:${j + 1}`,
      faces: prism(
        ring.map((v) => p3(v, l.z - T - FRAME)),
        ring.map((v) => p3(v, l.z - T)),
      ),
      materialId: g.type.stringers.materialId ?? g.type.materialId,
    });
  });
  return out;
}

/** Tělesa skládaného schodiště (ramena po dílech, podesty). */
export function assembledSolids(g: StairGeometry): StairSolid[] {
  return [
    ...g.layout.runs.flatMap((r) =>
      r.winders
        ? winderAssembled(g, r, r.width, { tread: DEFAULT_TREAD, riser: RISER, above: ABOVE, frame: FRAME })
        : runSolids(g, r, r.width),
    ),
    ...g.layout.landings.flatMap((l, i) => landingSolids(g, l, i)),
  ];
}
