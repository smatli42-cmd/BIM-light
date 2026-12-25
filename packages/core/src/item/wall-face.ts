// Líc stěny místnosti jako plocha pro panel (STAV-nabytek-atyp / panel 4; stejná poloha jako elektro prvek na stěně,
// electro/place.ts): u = vzdálenost po referenční čáře stěny, v = výška nad podlahou podlaží. Na obloukové stěně platí
// tečná rovina v místě kusu.
import { add, dot, mul, pathLength, sub, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { lengthAt, stationAt } from '../opening/along.ts';
import { wallHeight } from '../wall-height/resolve.ts';
import { allWalls, findWall, wallSection } from '../wall/queries.ts';
import { fracAt } from '../wall/taper.ts';
import type { Wall } from '../wall/types.ts';
import type { WallSideFace } from './mount-types.ts';
import { sideRect, type SideFrame } from './side-face.ts';

export interface WallFaceFrame extends SideFrame {
  /** Místo bodu po stěně (u). */
  readonly along: (p: Vec2) => number;
}

const deg = (n: Vec2) => {
  const a = (Math.atan2(n.x, -n.y) * 180) / Math.PI;
  const r = ((a % 360) + 360) % 360;
  // Zaokrouhlení jen šumu výpočtu – rovná stěna dá rovné natočení.
  const whole = Math.round(r * 1e6) / 1e6;
  return whole === 360 ? 0 : whole;
};

/** Normála líce a jeho posun od referenční čáry v místě `u`. */
function faceAt(m: Model, w: Wall, face: WallSideFace, u: number) {
  const f = wallSection(m, w, undefined, fracAt(w, u)).faces;
  const off = f[face];
  const away = Math.sign(off - f.axis) || (face === 'ref' ? 1 : -1);
  const st = stationAt(w.path, u);
  return { st, off, normal: mul(st.normal, away) };
}

/** Soustava líce stěny (na oblouku v místě `u`); null = stěna zanikla. */
export function wallFrame(
  m: Model,
  h: { readonly wall: Id; readonly face: WallSideFace },
  u?: number,
): WallFaceFrame | null {
  const w = findWall(m, h.wall);
  if (!w) return null;
  const length = pathLength(w.path);
  const at = Math.min(length, Math.max(0, u ?? length / 2));
  const { st, off, normal } = faceAt(m, w, h.face, at);
  const spot = add(st.point, mul(st.normal, off));
  const floor = m.storeys[w.storeyId]?.elevation ?? 0;
  const height = wallHeight(m, w).top - floor;
  return {
    origin: add(spot, mul(st.tangent, -at)),
    ex: st.tangent,
    ey: normal,
    z0: floor,
    storeyId: w.storeyId,
    angle: 0,
    rings: [sideRect(length, height)],
    facing: deg(normal),
    ...{ length, height, low: 0 },
    along: (p) => lengthAt(w.path, p),
  };
}

/** Líc stěny nejblíž bodu. */
export function nearFace(m: Model, w: Wall, p: Vec2): { face: WallSideFace; gap: number } {
  const u = lengthAt(w.path, p);
  const gapTo = (face: WallSideFace) => {
    const { st, off } = faceAt(m, w, face, Math.min(pathLength(w.path), Math.max(0, u)));
    return Math.abs(dot(sub(p, st.point), st.normal) - off);
  };
  const [ref, opp] = [gapTo('ref'), gapTo('opp')];
  return ref <= opp ? { face: 'ref', gap: ref } : { face: 'opp', gap: opp };
}

/** Stěna podlaží, na jejímž líci bod leží (do `reach` mm, mezi konci). */
export function wallUnder(m: Model, storeyId: Id, p: Vec2, reach = 1) {
  for (const w of allWalls(m)) {
    if (w.storeyId !== storeyId || w.outline) continue;
    const u = lengthAt(w.path, p);
    const near = u >= 0 && u <= pathLength(w.path) ? nearFace(m, w, p) : null;
    if (near && near.gap <= reach) return { wall: w.id, face: near.face };
  }
  return null;
}
