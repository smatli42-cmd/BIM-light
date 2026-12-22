import { describe, expect, it } from 'vitest';
import type { Vec3 } from '../covering/frame.ts';
import { solidTriangles } from '../roof/solids.ts';
import { clipSolids } from './clip.ts';
import { cutSolids } from './clip-plane.ts';
import type { Solid } from './solids.ts';

/** Šikmá deska z trojúhelníků (jako vrstva střechy): spodek z = x / 2, tloušťka 300, 4000 × 1000 mm. */
function slopedSolid(): Solid {
  const xy = [
    [0, 0],
    [4000, 0],
    [4000, 1000],
    [0, 1000],
  ] as const;
  const bottom: Vec3[] = xy.map(([x, y]) => ({ x, y, z: x / 2 }));
  const top: Vec3[] = xy.map(([x, y]) => ({ x, y, z: x / 2 + 300 }));
  const mesh = solidTriangles({ bottom, top }).flatMap((t) => t.flatMap((p) => [p.x, p.y, p.z]));
  return { elementId: 'r', materialId: null, color: '#888888', opacity: 1, slabs: [], mesh, edges: [] };
}

type V = [number, number, number];
const sub = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: V, b: V): V => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const tris = (m: readonly number[]): [V, V, V][] =>
  Array.from(
    { length: Math.floor(m.length / 9) },
    (_, t) => [0, 3, 6].map((o) => [0, 1, 2].map((k) => m[t * 9 + o + k] ?? 0) as V) as [V, V, V],
  );

/** Objem uzavřené sítě (věta o divergenci); otevřená skořápka dá jiné číslo. */
const meshVolume = (m: readonly number[]) =>
  tris(m).reduce((v, [a, b, c]) => {
    const n = cross(b, c);
    return v + (a[0] * n[0] + a[1] * n[1] + a[2] * n[2]) / 6;
  }, 0);

/** Plocha trojúhelníků ležících v rovině souřadnice `axis` = k (víko řezu). */
const capArea = (m: readonly number[], axis: 0 | 2, k: number) =>
  tris(m)
    .filter((t) => t.every((p) => Math.abs(p[axis] - k) < 1e-6))
    .reduce((s, [a, b, c]) => s + Math.hypot(...cross(sub(b, a), sub(c, a))) / 2, 0);

describe('3D náhled / ořez obecných těles (střecha, šikmý vršek stěny) je uzavřený', () => {
  it('fronta-pripominek PR1209-4: ořezový kvádr uzavře řez šikmé desky víkem (plný profil)', () => {
    const box = { min: { x: 1000, y: -100, z: -100 }, max: { x: 3000, y: 1100, z: 5000 } };
    const [cut] = clipSolids([slopedSolid()], box);
    expect(meshVolume(cut!.mesh!)).toBeCloseTo(2000 * 1000 * 300, -3);
    expect(capArea(cut!.mesh!, 0, 1000)).toBeCloseTo(1000 * 300, -1);
    expect(capArea(cut!.mesh!, 0, 3000)).toBeCloseTo(1000 * 300, -1);
    expect(cut!.edges!.length).toBeGreaterThan(0);
  });

  it('fronta-pripominek PR1209-4: vodorovná řezná rovina přes šikmou desku dá plný profil', () => {
    const plane = { origin: { x: 0, y: 0, z: 1000 }, normal: { x: 0, y: 0, z: -1 } };
    const [cut] = cutSolids([slopedSolid()], plane);
    // do x = 1400 celá tloušťka, pak klín do x = 2000
    expect(meshVolume(cut!.mesh!)).toBeCloseTo((1400 * 300 + 90_000) * 1000, -3);
    expect(capArea(cut!.mesh!, 2, 1000)).toBeCloseTo(600 * 1000, -1);
  });
});
