import { describe, expect, it } from 'vitest';
import type { Vec3 } from '../covering/frame.ts';
import { createCoreRegistry } from '../commands/all.ts';
import { Editor } from '../commands/editor.ts';
import { sequentialIds } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { roofSolidsCut } from '../roof/solids.ts';
import type { Roof } from '../roof/types.ts';
import { buildSample, findSample } from '../samples/index.ts';
import { insidePoly } from '../roof-frame/spec.ts';
import { dormerGeometry, type DormerGeometry } from './geometry.ts';

const H = 'hlášení uživatele 2026-12-01 / vikýř na hřeben bez otvoru';

function ridgeDormer(drop = 0) {
  const newId = sequentialIds();
  const e = new Editor(buildSample(findSample('vikyr-strecha')!, newId), {
    registry: createCoreRegistry(),
    newId,
  });
  const d0 = Object.values(e.model.dormers).find((x) => x.settings.roofTo === 'ridge')!;
  if (drop) e.execute('dormer.update', { dormerId: d0.id, ridgeDrop: drop });
  const m: Model = e.model;
  const d = m.dormers[d0.id]!;
  const main = Object.values(m.elements).find((x): x is Roof => x.category === 'roof' && !x.generator)!;
  const roof = Object.values(m.elements).find(
    (e): e is Roof => e.category === 'roof' && e.generator?.generatorId === d.id,
  )!;
  const g = dormerGeometry(m, main, d) as DormerGeometry;
  const sv = (p: Vec3) => ({
    s: g.edge.d.x * p.x + g.edge.d.y * p.y,
    v: g.edge.n.x * p.x + g.edge.n.y * p.y - g.edge.c,
  });
  return { m, main, roof, g, sv, edge: d.edge };
}

const apart = (a: Vec3, b: Vec3) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
/** Leží bod na obvodu plochy (vrchol nebo hrana, do 1 mm)? */
const onRing = (p: Vec3, ring: readonly Vec3[]) =>
  ring.some((a, i) => {
    const b = ring[(i + 1) % ring.length] as Vec3;
    return apart(p, a) + apart(p, b) - apart(a, b) < 1e-3 || apart(p, a) < 1;
  });

describe(`${H}: střecha vikýře začíná na hřebeni jako druhá rovina téže střechy`, () => {
  it(`${H}: pod střechou vikýře mezi zlomem a hřebenem nezůstane kus roviny hlavní střechy (žádný klín)`, () => {
    const { m, main, g, edge } = ridgeDormer();
    // Body půdorysu pod střechou vikýře mezi dosednutím bočnic a hřebenem (mezi vnitřními líci bočnic).
    const probes = [0.1, 0.5, 0.9].flatMap((a) =>
      [0.05, 0.5, 0.95].map((b) =>
        g.at(g.s0 + g.tc + a * (g.s1 - g.s0 - 2 * g.tc), g.vCheek + b * (g.vRidge - g.vCheek)),
      ),
    );
    const wedge = roofSolidsCut(m, main)
      .filter((x) => x.plane === edge)
      .flatMap((x) => probes.filter((q) => insidePoly(q, x.top) || insidePoly(q, x.bottom)));
    expect(wedge).toEqual([]);
  });

  it(`${H}: každá vrstva vikýře se v hřebeni potká pokosem se stejnou vrstvou protější roviny`, () => {
    const { m, main, roof, edge } = ridgeDormer();
    const back = roofSolidsCut(m, main).filter((x) => x.plane !== edge);
    // Díly krokví v přesahu (roof-overhang/rafters.ts) k hřebeni nesahají.
    const own = roofSolidsCut(m, roof).filter((x) => !x.rafter);
    expect(own.length).toBeGreaterThan(0);
    for (const s of own) {
      const pts = [...s.bottom, ...s.top];
      const shared = back
        .filter((b) => b.layer === s.layer)
        .map((b) => pts.filter((p) => [b.bottom, b.top].some((ring) => onRing(p, ring))).length);
      // Společná pokosová plocha = 4 vrcholy (dva na spodním a dva na horním líci); vrstvy pod krokvemi končí u bočnic,
      // jejich vrcholy proto leží na hraně širší protější vrstvy.
      expect(Math.max(0, ...shared), `vrstva ${s.layer}`).toBeGreaterThanOrEqual(4);
    }
  });

  it(`${H}: s posunem pod hřeben zůstane zlom a otvor končí svislou hranou`, () => {
    const { roof, g, sv } = ridgeDormer(400);
    expect(roof.joinRoof?.under).toBeUndefined();
    // Střecha vikýře končí v ploše hlavní střechy (zlom), ne na hřebeni.
    expect(Math.max(...roof.outline.map((p) => sv({ ...p, z: 0 }).v))).toBeLessThan(g.vRidge - 100);
  });
});
