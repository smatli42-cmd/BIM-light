// Napojení stropu na šikmou střechu (pokyn uživatele 2026-12-01, vzor Archicad): geometrie spoje jedné roviny
// střechy se stropem. Společné vrstvy (odspodu, layers.ts) se potkají v pokosu – rovině přes vnitřní kout
// (spodní líc stropu × spodní líc střechy) a vnější kout (horní líc společných vrstev stropu × horní líc
// společných vrstev střechy). Střecha si společné vrstvy nechá pod pokosem, strop nad ním; zbylé vrstvy
// střechy (krytina a podklad) pokračují celé. Nic se neukládá, vše z modelu (základ 4).
import type { Vec3 } from '../covering/frame.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { roofGeometry } from '../roof/planes.ts';
import { findRoof, roofLayerOffsets, roofLayers } from '../roof/queries.ts';
import { slabLevels } from '../slab/geometry.ts';
import type { Slab } from '../slab/types.ts';
import { sharedLayerCount, slabLayers } from './layers.ts';

/** Poloprostor n · P ≥ k. */
export interface HalfSpace {
  readonly n: Vec3;
  readonly k: number;
}

export interface RoofJoint {
  readonly slabId: Id;
  readonly roofId: Id;
  /** Rovina střechy (index hrany obrysu). */
  readonly plane: number;
  /** Počet společných vrstev (odspodu stropu i střechy). */
  readonly shared: number;
  /** Vodorovný jednotkový směr po spádu roviny (k okapu). */
  readonly down: Vec2;
  /** Co si nechá střecha ze společných vrstev (pod pokosem); null = žádné společné vrstvy. */
  readonly roofKeep: HalfSpace | null;
  /** Co si nechá strop (nad pokosem; bez společných vrstev pod spodním lícem střechy). */
  readonly slabKeep: HalfSpace;
  /** Vrstvy stropu nad společnými: pod horním lícem společných vrstev střechy. */
  readonly slabUpperKeep: HalfSpace;
  /** Výška vnějšího koutu (mm nad ±0): nad ní má střecha jen zbylé vrstvy. */
  readonly zoneZ: number;
  /** Nejdál po spádu, kam rovina sahá (n · bod v půdorysu) – kam až strop prodloužit. */
  readonly reach: number;
  /** Rovina v referenční čáře (pod ní = dům). */
  readonly face: HalfSpace;
  /** Půdorys roviny. */
  readonly region: readonly Vec2[];
}

const dot3 = (a: Vec3, b: Vec3) => a.x * b.x + a.y * b.y + a.z * b.z;
const neg = (h: HalfSpace): HalfSpace => ({ n: { x: -h.n.x, y: -h.n.y, z: -h.n.z }, k: -h.k });

/** Spoje stropu se všemi napojenými rovinami (neplatné napojení – smazaná střecha – se vynechá). */
export function slabRoofJoints(model: Model, slab: Slab): RoofJoint[] {
  const j = slab.roofJoin;
  const roof = findRoof(model, j?.roofId);
  if (!j || !roof) return [];
  const geo = roofGeometry(model, roof);
  const D = roofLayerOffsets(roofLayers(model, roof));
  const shared = sharedLayerCount(model, slab, roof);
  const layers = slabLayers(model, slab);
  const zb = slabLevels(model, slab).bottom;
  const zs = zb + layers.slice(0, shared).reduce((a, l) => a + l.thickness, 0);
  return j.planes.flatMap((plane) => {
    const p = geo.planes.find((q) => q.edge === plane);
    const e = geo.edges[plane];
    if (!p || !e || p.normal.z > 0.9999) return [];
    const N = p.normal;
    const nh = Math.hypot(N.x, N.y);
    const g = { x: N.x / nh, y: N.y / nh };
    const k0 = dot3(N, { x: e.a.x, y: e.a.y, z: geo.refZ + e.lift });
    const face = (d: number): HalfSpace => ({ n: N, k: k0 + d });
    const inner = face(D[0] ?? 0);
    const outer = face(D[shared] ?? 0);
    // Bod na přímce {z = Z, N · P = K} ve svislém řezu po spádu: s = vzdálenost po g.
    const s = (K: number, Z: number) => (K - N.z * Z) / nh;
    const [sA, sB] = [s(inner.k, zb), s(outer.k, zs)];
    const A = { x: g.x * sA, y: g.y * sA, z: zb };
    const dz = zs - zb;
    const M = { x: dz * g.x, y: dz * g.y, z: -(sB - sA) };
    const len = Math.hypot(M.x, M.y, M.z);
    const miter = shared > 0 && len > 1e-6 ? { n: { x: M.x / len, y: M.y / len, z: M.z / len }, k: 0 } : null;
    const roofKeep = miter ? { ...miter, k: dot3(miter.n, A) } : null;
    const reach = Math.max(...p.polygon.map((v) => v.x * g.x + v.y * g.y));
    return [
      {
        slabId: slab.id,
        roofId: roof.id,
        plane,
        shared,
        down: g,
        roofKeep,
        slabKeep: roofKeep ? neg(roofKeep) : neg(inner),
        slabUpperKeep: neg(outer),
        zoneZ: shared > 0 ? zs : zb,
        reach,
        face: face(0),
        region: p.polygon.map((v) => ({ x: v.x, y: v.y })),
      },
    ];
  });
}

/** Je bod uvnitř poloprostoru (tolerance 0,01 mm)? */
export const inside = (h: HalfSpace, p: Vec3): boolean => dot3(h.n, p) >= h.k - 0.01;
