// Umístění instance skupiny jako shodnost v půdorysu (otočení + zrcadlení + posun, z zvlášť): skládání,
// inverze a rozdíl dvou umístění = transformace, kterou se obsah přenáší mezi propojenými instancemi.
import type { WallTransform } from '../commands/wall/copy.ts';
import type { GroupPlacement } from './types.ts';

/** Shodnost q → R(rot)·Mx^m·q + t (Mx = zrcadlení podle osy x), z = posun svisle. */
export interface Similarity {
  readonly rotationDeg: number;
  readonly mirrored: boolean;
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

const RAD = Math.PI / 180;
const norm = (deg: number) => {
  const d = ((deg % 360) + 360) % 360;
  return Math.abs(d - 360) < 1e-9 ? 0 : Math.round(d * 1e6) / 1e6;
};

export function apply(t: Similarity, p: { x: number; y: number }): { x: number; y: number } {
  const y = t.mirrored ? -p.y : p.y;
  const c = Math.cos(t.rotationDeg * RAD);
  const s = Math.sin(t.rotationDeg * RAD);
  return { x: c * p.x - s * y + t.x, y: s * p.x + c * y + t.y };
}

const clean = (v: number) => Math.round(v * 1e6) / 1e6 + 0;
/** Souřadnice bez šumu otáčení (na miliontinu mm). */
export const cleanPoint = (p: { x: number; y: number }) => ({ x: clean(p.x), y: clean(p.y) });

/** a ∘ b (nejdřív b, pak a). Mx·R(φ) = R(−φ)·Mx. */
export function compose(a: Similarity, b: Similarity): Similarity {
  const o = apply(a, { x: b.x, y: b.y });
  return {
    rotationDeg: norm(a.rotationDeg + (a.mirrored ? -b.rotationDeg : b.rotationDeg)),
    mirrored: a.mirrored !== b.mirrored,
    x: o.x,
    y: o.y,
    z: a.z + b.z,
  };
}

export function invert(t: Similarity): Similarity {
  // t⁻¹(q) = Mx^m·R(−rot)·(q − p) = R(m ? rot : −rot)·Mx^m·q + t⁻¹(0)
  const lin: Similarity = {
    rotationDeg: norm(t.mirrored ? t.rotationDeg : -t.rotationDeg),
    mirrored: t.mirrored,
    x: 0,
    y: 0,
    z: 0,
  };
  const o = apply(lin, { x: -t.x, y: -t.y });
  return { ...lin, x: o.x, y: o.y, z: -t.z };
}

export const asSimilarity = (p: GroupPlacement): Similarity => ({ ...p });

/** Transformace, která převede obsah instance `from` na instanci `to`. */
export const relative = (from: GroupPlacement, to: GroupPlacement): Similarity =>
  compose(asSimilarity(to), invert(asSimilarity(from)));

export const isTranslation = (t: Similarity) => !t.mirrored && Math.abs(norm(t.rotationDeg)) < 1e-6;

/** Nové umístění po transformaci `t` celé instance. */
export const placed = (t: Similarity, p: GroupPlacement): GroupPlacement => compose(t, asSimilarity(p));

/** Shodnost jako řetěz transformací stěn (zrcadlení podle osy x, otočení kolem počátku, posun). */
export function wallChain(t: Similarity): WallTransform[] {
  const o = { x: 0, y: 0 };
  return [
    ...(t.mirrored ? [{ kind: 'mirror' as const, a: o, b: { x: 1, y: 0 } }] : []),
    ...(norm(t.rotationDeg) ? [{ kind: 'rotate' as const, center: o, angleDeg: t.rotationDeg }] : []),
    { kind: 'translate' as const, vector: { x: t.x, y: t.y } },
  ];
}

/** Otočení kolem středu c o úhel (°). */
export function rotationAbout(c: { x: number; y: number }, angleDeg: number): Similarity {
  const r = { rotationDeg: norm(angleDeg), mirrored: false, x: 0, y: 0, z: 0 };
  const o = apply(r, c);
  return { ...r, x: c.x - o.x, y: c.y - o.y };
}

/** Zrcadlení podle osy a–b. */
export function mirrorAcross(a: { x: number; y: number }, b: { x: number; y: number }): Similarity {
  const phi = Math.atan2(b.y - a.y, b.x - a.x) / RAD;
  // R(φ)·Mx·R(−φ) = R(2φ)·Mx (zrcadlení podle přímky počátkem pod úhlem φ), pak posun, aby a zůstal.
  const lin = { rotationDeg: norm(2 * phi), mirrored: true, x: 0, y: 0, z: 0 };
  const o = apply(lin, a);
  return { ...lin, x: a.x - o.x, y: a.y - o.y };
}

export interface SimilarityInput {
  rotate?: { center: { x: number; y: number }; angleDeg: number };
  mirror?: { a: { x: number; y: number }; b: { x: number; y: number } };
}

/** Shodnost z parametrů příkazu (rotate / mirror); null = chybí obojí, 'zero-axis' = osa nulové délky. */
export function similarityOf(p: SimilarityInput): Similarity | null | 'zero-axis' {
  if (p.rotate) return rotationAbout(p.rotate.center, p.rotate.angleDeg);
  if (!p.mirror) return null;
  const { a, b } = p.mirror;
  return Math.hypot(b.x - a.x, b.y - a.y) < 1e-6 ? 'zero-axis' : mirrorAcross(a, b);
}
