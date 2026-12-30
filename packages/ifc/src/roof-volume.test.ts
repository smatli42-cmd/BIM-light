// Objem střech v IFC = objem těles modelu (3D a řez): revize 2026-12-24 RV-7 a RV-8.
import { describe, expect, it } from 'vitest';
import * as WebIFC from 'web-ifc';
import {
  roofSolidsCut,
  slabOpeningsOf,
  slopedSlabMeshes,
  solidTriangles,
  type Model,
  type Roof,
  type Slab,
} from '@bim-light/core';
import { buildSample, findSample } from '../../core/src/samples/index.ts';
import { sequentialIds } from '../../core/src/ids/index.ts';
import { exportIfc } from './export.ts';
import { derivedGlobalId } from './guid.ts';
import { ifcReader, stepProblems } from './testing.ts';

const M3 = 1e9;
type P = readonly number[];

/** Objem uzavřené sítě [x, y, z, …] v m³ (vztažený k prvnímu bodu). */
function meshM3(mesh: readonly number[]): number {
  const at = (i: number): P => [0, 1, 2].map((k) => (mesh[i + k] as number) - (mesh[k] as number));
  let v = 0;
  for (let i = 0; i < mesh.length; i += 9) {
    const [a, b, c] = [at(i), at(i + 3), at(i + 6)] as [number, number, number][] as [
      [number, number, number],
      [number, number, number],
      [number, number, number],
    ];
    v +=
      a[0] * (b[1] * c[2] - b[2] * c[1]) +
      a[1] * (b[2] * c[0] - b[0] * c[2]) +
      a[2] * (b[0] * c[1] - b[1] * c[0]);
  }
  return v / 6 / M3;
}

const model = (key: string): Model => {
  const s = findSample(key);
  if (!s) throw new Error(`chybí ukázka ${key}`);
  const r = buildSample(s, sequentialIds()) as unknown as Model & { model?: Model };
  return r.model ?? r;
};
const elements = <T>(m: Model, category: string) =>
  Object.values(m.elements).filter((e) => e.category === category) as unknown as T[];

describe('navrh-stresni-okna 181 / IFC: střecha má stejná tělesa jako 3D a řez (revize 2026-12-24)', () => {
  it.each(['vikyr', 'dum', 'editor-typu-schodiste', 'vikyr-strecha'])(
    'RV-7: otvory a napojení šikmé střechy ubírají objem i v IFC – %s',
    async (key) => {
      const m = model(key);
      const text = exportIfc(m);
      expect(stepProblems(text)).toEqual([]);
      const ifc = (await ifcReader())(text);
      const slabs = ifc.byGlobalId(WebIFC.IFCSLAB);
      const roofs = elements<Roof>(m, 'roof');
      expect(roofs.length).toBeGreaterThan(0);
      for (const r of roofs) {
        const solids = roofSolidsCut(m, r);
        const want = meshM3(
          solids.flatMap((s) =>
            solidTriangles(s)
              .flat()
              .flatMap((p) => [p.x, p.y, p.z]),
          ),
        );
        const got = [...new Set(solids.map((s) => s.plane))].reduce((sum, plane) => {
          const line = slabs.get(derivedGlobalId(`${r.id}/plane/${plane}`));
          return sum + ifc.body(Number(line?.expressID)).volume / M3;
        }, 0);
        expect(Math.abs(got - want) / want, `${want} × ${got}`).toBeLessThan(0.005);
      }
      ifc.close();
    },
    30_000,
  );

  it.each(['plocha-strecha-p4', 'atika'])(
    'RV-8: spádová vrstva ploché střechy má v IFC spád a svůj objem – %s',
    async (key) => {
      const m = model(key);
      const text = exportIfc(m);
      expect(stepProblems(text)).toEqual([]);
      const ifc = (await ifcReader())(text);
      const lines = ifc.byGlobalId(WebIFC.IFCSLAB);
      // Deska s otvorem má objem menší o otvor (ten je v IFC samostatný prvek).
      const sloped = elements<Slab>(m, 'slab').filter(
        (s) => slopedSlabMeshes(m, s) && !slabOpeningsOf(m, s.id).length,
      );
      expect(sloped.length).toBeGreaterThan(0);
      for (const s of sloped) {
        const want = (slopedSlabMeshes(m, s) ?? []).reduce((sum, l) => sum + meshM3(l.mesh), 0);
        const got = ifc.body(Number(lines.get(s.id)?.expressID)).volume / M3;
        expect(Math.abs(got - want) / want, `${want} × ${got}`).toBeLessThan(0.002);
      }
      ifc.close();
    },
    30_000,
  );
});
