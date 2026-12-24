// Přetažení zateplení přes rám ve 3D a v řezu (pokyn uživatele 2026-11-30): výřez obdélníkového okna se
// v hloubce vnější izolace (a povrchů na ní) zúží o přesah po stranách i nahoře – izolace tak přesahuje přes
// rám stejně jako v půdorysu (opening/jamb.ts). Leží-li rám hlouběji než izolace, pás izolace v ostění až
// k líci rámu se ve 3D vrátí jako výplň z materiálu izolace. Okna s tvarem / ostěním zatím bez přetažení.
import type { Vec2 } from '../geometry/index.ts';
import { frameLayers } from '../junction/frame.ts';
import type { Model } from '../model/types.ts';
import { fracAt } from '../wall/taper.ts';
import type { Wall } from '../wall/types.ts';
import { isShaped, type FillCutter } from '../window/cut.ts';
import type { FillCuts3d } from '../window/cut-3d.ts';
import { fillPlace, planRing, type FillPlace } from '../window/place.ts';
import { box } from '../window/solids.ts';
import { exteriorOverlap } from './insulation-overlap.ts';
import type { Opening } from './types.ts';

const OVER = 1;

function setup(model: Model, o: Opening, wall: Wall) {
  const p = fillPlace(model, o);
  if (!p || isShaped(p)) return null;
  const layers = frameLayers(model, wall, fracAt(wall, (p.s0 + p.s1) / 2));
  const a = p.vExt + p.inward * p.frameDepth;
  const b = p.vExt + p.inward * (p.frameDepth + p.type.frame.depth);
  const ext = exteriorOverlap(model, o, layers, [Math.min(a, b), Math.max(a, b)], p.width / 2);
  if (!ext) return null;
  const ins = layers.filter((l) => ext.insulation.has(l.index));
  // Hloubka vnitřní hranice vnější izolace od vnějšího líce.
  const vIns = Math.max(...ins.flatMap((l) => [Math.abs(l.lo - p.vExt), Math.abs(l.hi - p.vExt)]));
  return { p, ext, vIns };
}

const prism = (p: FillPlace, x0: number, x1: number, v0: number, v1: number, z0: number, z1: number) => ({
  footprint: planRing(p, [
    { x: x0, y: v0 },
    { x: x1, y: v0 },
    { x: x1, y: v1 },
    { x: x0, y: v1 },
  ] as Vec2[]),
  bottom: p.bottom + z0,
  top: p.bottom + z1,
});

/** Hranoly výřezu s přetažením zateplení (řez i 3D), nebo null (bez přetažení). */
export function overlapCutters(model: Model, o: Opening, wall: Wall): FillCutter[] | null {
  const s = setup(model, o, wall);
  if (!s) return null;
  const { p, ext, vIns } = s;
  const [W, H, T] = [p.width, p.height, p.thickness];
  return [
    prism(p, ext.ov, W - ext.ov, -OVER - p.overExt, vIns, 0, H - ext.ov),
    prism(p, 0, W, vIns, T + OVER + p.overInt, 0, H),
  ];
}

/** Výřez pro 3D: hranoly a pás izolace v ostění (po stranách a nahoře) k líci rámu. */
export function overlapCuts3d(model: Model, o: Opening, wall: Wall): FillCuts3d | null {
  const cutters = overlapCutters(model, o, wall);
  const s = setup(model, o, wall);
  if (!cutters || !s) return null;
  const { p, ext, vIns } = s;
  const d0 = p.frameDepth;
  if (!ext.strip || d0 <= vIns) return { cutters, fillers: [] };
  const [W, H, ov] = [p.width, p.height, ext.ov];
  const parts = [
    box(p, 0, ov, vIns, d0, 0, H),
    box(p, W - ov, W, vIns, d0, 0, H),
    box(p, ov, W - ov, vIns, d0, H - ov, H),
  ];
  return {
    cutters,
    fillers: [
      {
        layer: ext.strip.index,
        mesh: parts.flatMap((g) => g.mesh),
        edges: parts.flatMap((g) => g.edges),
      },
    ],
  };
}
