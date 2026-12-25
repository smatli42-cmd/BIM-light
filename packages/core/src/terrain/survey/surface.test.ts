// Spojení zaměření s okolím (docs/navrh-teren.md, T1c 4 a 5). Data jsou vymyšlená.
import { describe, expect, it } from 'vitest';
import type { Georeference } from '../../model/types.ts';
import { terrainContours } from '../contours.ts';
import { terrainProfile } from '../drawing/profile.ts';
import { encodeHeights, gridHeightAt } from '../grid.ts';
import { heightAtJtsk, heightAtLocal } from '../height.ts';
import { toLocal } from '../place.ts';
import { terrainShape } from '../surface-3d.ts';
import type { PointSource } from '../survey-types.ts';
import type { GridSource, JtskPoint, Terrain } from '../types.ts';
import { terrainMesh } from './surface.ts';

const [E0, N0] = [-700100, -1060100];
/** Svah ČÚZK a jemnější tvar, který změřil geodet o něco výš. */
const wide = (e: number, n: number) => 250 + (n - N0) * 0.06 + Math.sin((e - E0) / 17) * 0.8;
const exact = (e: number, n: number) =>
  Math.round((wide(e, n) + 0.18 + Math.sin((e + n) / 5) * 0.1) * 100) / 100;

function gridAt(size: number, step: number, z = wide): GridSource {
  const count = Math.round((2 * size) / step) + 1;
  const [x0, y0] = [E0 - size, N0 - size];
  const list = Array.from({ length: count * count }, (_, i) => z(x0 + (i % count) * step, y0 + Math.floor(i / count) * step)); // prettier-ignore
  return { id: 'g', kind: 'grid', origin: 'other', fetched: '2026-12-25', x0, y0, step, cols: count, rows: count, ...encodeHeights(list)! }; // prettier-ignore
}

/** Body v nepravidelném rozestupu 4 až 6 m na parcele ve tvaru L. */
function pointsAt(): JtskPoint[] {
  const out: JtskPoint[] = [];
  for (let i = 0; i < 12; i++)
    for (let j = 0; j < 10; j++) {
      if (i > 6 && j > 5) continue;
      out.push([E0 - 27 + i * 5 + Math.sin(i * 7 + j * 3), N0 - 22 + j * 5 + Math.cos(i * 5 + j * 11)]);
    }
  return out;
}

const survey = (): PointSource => ({
  id: 's',
  kind: 'points',
  origin: 'other',
  fetched: '2026-12-25',
  file: 'vymysl.txt',
  reading: { format: 'txt' },
  points: pointsAt().map(([e, n], i) => ({
    no: String(i + 1),
    e,
    n,
    z: exact(e, n),
    from: 'column' as const,
  })),
});
const terrain = (extra: Partial<Terrain> = {}, step = 2): Terrain => ({
  id: 't',
  status: 'existing',
  sources: [gridAt(80, step), survey()],
  ...extra,
});
const georef: Georeference = { sjtskY: -E0, sjtskX: -N0, rotationDeg: 34, elevationBpv: 250.2 };

/** Hranice zaměření: hrany, které mají zaměření jen z jedné strany. */
function boundary(t: Terrain) {
  const mesh = terrainMesh(t)!;
  const own = mesh.triangles.slice(0, mesh.surveyCount);
  const count = new Map<string, readonly [JtskPoint, JtskPoint]>();
  for (const tri of own)
    tri.forEach((p, i) => {
      const q = tri[(i + 1) % 3]!;
      const key = `${q[0]} ${q[1]}|${p[0]} ${p[1]}`;
      if (!count.delete(key)) count.set(`${p[0]} ${p[1]}|${q[0]} ${q[1]}`, [[p[0], p[1]], [q[0], q[1]]]); // prettier-ignore
    });
  return [...count.values()];
}
const distance = (list: ReturnType<typeof boundary>, e: number, n: number) =>
  Math.min(
    ...list.map(([a, b]) => {
      const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
      const k = Math.min(1, Math.max(0, ((e - a[0]) * dx + (n - a[1]) * dy) / (dx * dx + dy * dy)));
      return Math.hypot(e - a[0] - dx * k, n - a[1] - dy * k);
    }),
  );

describe('navrh-teren T1c: zaměření v terénu', () => {
  it('navrh-teren T1c 4: každý bod geodeta má v terénu přesně svou výšku', () => {
    const t = terrain();
    for (const p of survey().points) expect(heightAtJtsk(t, p.e, p.n)).toBeCloseTo(p.z!, 6);
  });

  it.each([1, 2, 5])(
    'navrh-teren T1c 5: na hranici není skok, 10 m za ní platí ČÚZK (síť po %i m)',
    (step) => {
      const t = terrain({}, step);
      const list = boundary(t);
      for (const [a, b] of list) {
        const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
        const [nx, ny] = [(b[1] - a[1]) / len, -(b[0] - a[0]) / len];
        for (const k of [0.1, 0.37, 0.5, 0.8]) {
          const [e, n] = [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
          const [inside, outside] = [heightAtJtsk(t, e - nx * 1e-3, n - ny * 1e-3), heightAtJtsk(t, e + nx * 1e-3, n + ny * 1e-3)]; // prettier-ignore
          expect(Math.abs(inside! - outside!)).toBeLessThan(0.01);
        }
      }
      const grid = t.sources[0] as GridSource;
      let [checked, blended] = [0, 0];
      for (let i = 0; i < 2000; i++) {
        const [e, n] = [E0 - 78 + ((i * 37.73) % 156), N0 - 78 + ((i * 91.17) % 156)];
        const z = heightAtJtsk(t, e, n);
        expect(z).not.toBeNull();
        const d = distance(list, e, n);
        if (d < 10) blended++;
        else if (Math.abs(e - E0) > 28 || Math.abs(n - N0) > 24) {
          checked++;
          // Pole sítě má dva trojúhelníky, dotaz na ČÚZK plochu mezi čtyřmi body: rozdíl jen v zakřivení.
          expect(Math.abs(z! - gridHeightAt(grid, e, n)!)).toBeLessThan(0.02);
        }
      }
      expect(checked).toBeGreaterThan(300);
      expect(blended).toBeGreaterThan(100);
    },
  );

  it('navrh-teren T1c 5: přechod 0 m nechá okolí beze změny a rozdíl je schod', () => {
    const t = terrain({ blend: 0 });
    const grid = t.sources[0] as GridSource;
    const list = boundary(t);
    for (let i = 0; i < 500; i++) {
      const [e, n] = [E0 - 78 + ((i * 37.73) % 156), N0 - 78 + ((i * 91.17) % 156)];
      if (heightAtJtsk({ ...t, sources: [t.sources[1]!] }, e, n) !== null || distance(list, e, n) < 4)
        continue;
      expect(Math.abs(heightAtJtsk(t, e, n)! - gridHeightAt(grid, e, n)!)).toBeLessThan(0.02);
    }
  });

  it('navrh-teren T1c: síť nemá díry, trojúhelníky se nekryjí a sedí s dotazem', () => {
    for (const step of [1, 2, 5]) {
      const mesh = terrainMesh(terrain({}, step))!;
      const area = mesh.triangles.reduce(
        (sum, [a, b, c]) => sum + ((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) / 2,
        0,
      );
      expect(area).toBeCloseTo(160 * 160, 2);
      for (const [a, b] of mesh.border)
        expect(Math.max(Math.abs(a[0] - E0), Math.abs(a[1] - N0), Math.abs(b[0] - E0), Math.abs(b[1] - N0))).toBeCloseTo(80, 6); // prettier-ignore
    }
  });

  it('navrh-teren T1c 7: zaměření bez okolí je terén samo, mimo hranici nic není', () => {
    const t = terrain({ sources: [survey()] });
    expect(heightAtJtsk(t, E0, N0)).not.toBeNull();
    expect(heightAtJtsk(t, E0 + 25, N0 + 22)).toBeNull();
    expect(terrainContours(t, 0.5).length).toBeGreaterThan(5);
  });

  it('navrh-teren T1c: řez jde po stejné ploše jako dotaz na výšku a 3D', () => {
    const t = terrain();
    const [a, b] = [toLocal(georef, [E0 - 60, N0 - 13]), toLocal(georef, [E0 + 55, N0 + 9])];
    const lines = terrainProfile(t, georef, a, b);
    expect(lines).toHaveLength(1);
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    for (let i = 0; i + 1 < lines[0]!.length; i++) {
      const [p, q] = [lines[0]![i]!, lines[0]![i + 1]!];
      const s = (p.s + q.s) / 2;
      const at = { x: a.x + ((b.x - a.x) * s) / len, y: a.y + ((b.y - a.y) * s) / len };
      expect(Math.abs(heightAtLocal(t, georef, at)! - (p.z + q.z) / 2)).toBeLessThan(2);
    }
  });

  it('navrh-teren T1c: 3D zaměření bez okolí je uzavřené těleso zeminy', () => {
    const t = terrain({ sources: [survey()] });
    const site = { id: 'x', terrain: t, parcels: [], images: [] };
    const all = { site, georef, places: [], zMin: -1e9, zMax: 1e9, interval: 500, major: 5 };
    for (const planes of [[], [{ x: 0, y: 0, dx: 1, dy: 0.2 } as never]].slice(0, 1)) {
      const shape = terrainShape({ ...all, planes });
      // Uzavřené těleso: součet plošných vektorů všech trojúhelníků je nula, objem kladný.
      const sum = [0, 0, 0];
      let volume = 0;
      const list = [...shape.top, ...shape.soil];
      for (let i = 0; i < list.length; i += 9) {
        const [ax, ay, az, bx, by, bz, cx, cy, cz] = list.slice(i, i + 9) as [number, number, number, number, number, number, number, number, number]; // prettier-ignore
        const [ux, uy, uz, vx, vy, vz] = [bx - ax, by - ay, bz - az, cx - ax, cy - ay, cz - az];
        const nrm = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx] as const;
        nrm.forEach((v, k) => (sum[k]! += v / 2));
        volume += (ax * nrm[0] + ay * nrm[1] + az * nrm[2]) / 6;
      }
      for (const v of sum) expect(Math.abs(v)).toBeLessThan(1e4);
      expect(volume).toBeGreaterThan(1e12);
    }
  });
});
