// Řez sítě rovinou těsně u konce rovného boku: úhlopříčka jeho trojúhelníků tam protne řez pár tisícin mm od rohu.
import { expect, it } from 'vitest';
import { cutMesh, meshVolume, type MeshView, type TriMesh } from './index.ts';

const front: MeshView = { flat: (p) => ({ x: p.x, y: p.z }), depth: (p) => p.y };

/** Fólie 14 × 1 mm dlouhá 8 m podél osy y. */
function strip(): TriMesh {
  const ring = [
    { x: 0, z: 0 },
    { x: 14, z: 0 },
    { x: 14, z: 1 },
    { x: 0, z: 1 },
  ];
  const points = [0, 8000].flatMap((y) => ring.map((p) => ({ ...p, y })));
  const sides = [0, 1, 2, 3].flatMap((i) => {
    const j = (i + 1) % 4;
    return [i, j, j + 4, i, j + 4, i + 4];
  });
  return { points, triangles: [...sides, 0, 2, 1, 0, 3, 2, 4, 5, 6, 4, 6, 7], edges: [] };
}

it.each([1, 20, 4000, 7975, 7997])(
  'nálezy z praxe 1. 1. 2027: řez %i mm od kraje hranolu má přesně čtyři rohy',
  (y) => {
    const bar = strip();
    const mesh = meshVolume(bar) > 0 ? bar : { ...bar, triangles: [...bar.triangles].reverse() };
    const corners = cutMesh(mesh, front, y).flatMap((c) => c.outer.map((p) => `${p.x};${p.y}`));
    expect(corners.sort()).toEqual(['0;0', '0;1', '14;0', '14;1']);
  },
);
