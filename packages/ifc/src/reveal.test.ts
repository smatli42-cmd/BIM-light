// Ostění v IFC (navrh-nastaveni-zobrazeni, etapa O1): skutečný tvar otvoru a materiál vrstev v ostění.
import { beforeAll, describe, expect, it } from 'vitest';
import * as WebIFC from 'web-ifc';
import { fillPlace, vec } from '@bim-light/core';
import { fixture } from '../../core/src/testing/fixture.ts';
import { exportIfc } from './export.ts';
import { ifcReader, stepProblems } from './testing.ts';

let open: Awaited<ReturnType<typeof ifcReader>>;
beforeAll(async () => {
  open = await ifcReader();
});

const [W, H] = [1000, 1500];

function scene(template: string) {
  const f = fixture();
  const typeId = f.type('Obvodová zateplená 465');
  const w = f.line(vec(0, 0), vec(6000, 0), { typeId });
  const [id, t] = f.run('window.place', { wallId: w, template, offset: 2500 });
  f.run('windowType.update', { typeId: t, width: W, height: H });
  // Křídlo se otvírá dovnitř, zateplení je na druhé straně.
  f.run('opening.flipFill', { openingIds: [id], side: true });
  return { f, w, id: id! };
}

const thickness = (f: ReturnType<typeof fixture>, typeId: string) =>
  f.model.wallTypes[typeId]!.bands[0]!.layers.reduce((s, l) => s + l.thickness, 0);

describe('navrh-nastaveni-zobrazeni / ostění: export do IFC', () => {
  it('navrh-nastaveni-zobrazeni / ostění: obloukové okno vyřízne ve stěně oblouk, ne kvádr', () => {
    const { f, w } = scene('okno-oblouk');
    const text = exportIfc(f.model);
    expect(stepProblems(text)).toEqual([]);
    const m = open(text);
    const depth = thickness(f, f.wall(w).typeId);
    const full = m.body(m.lines(WebIFC.IFCWALL)[0]!.expressID);
    const r = W / 2;
    const hole = W * (H - r) + 12 * r * r * Math.sin(Math.PI / 24);
    const h = full.box[5] - full.box[2];
    expect(full.volume / 1e6).toBeCloseTo((6000 * h - hole) * (depth / 1e6), 0);
    m.close();
  });

  it('navrh-nastaveni-zobrazeni / ostění: zateplení a omítka v ostění jsou IfcCovering s materiálem u stěny', () => {
    const { f, w, id } = scene('okno-1k');
    const text = exportIfc(f.model);
    expect(stepProblems(text)).toEqual([]);
    const m = open(text);
    const covs = m.lines(WebIFC.IFCCOVERING);
    const types = covs.map((c) => String(c.PredefinedType?.value)).sort();
    expect(types).toEqual(['CLADDING', 'INSULATION']);
    for (const c of covs) {
      const b = m.body(c.expressID);
      expect(b.volume).toBeGreaterThan(0);
      expect(b.open).toBe(0);
    }
    // Zateplení: 30 mm přes hranu po bocích a v nadpraží, v tloušťce izolace a dál k rámu uprostřed stěny.
    const toFrame = fillPlace(f.model, f.model.openings[id]!)!.frameDepth;
    const eps = m.body(covs.find((c) => c.PredefinedType?.value === 'INSULATION')!.expressID);
    const layer = f.model.wallTypes[f.wall(w).typeId]!.bands[0]!.layers.find(
      (l) => l.function === 'insulation',
    )!;
    expect(eps.volume / 1e6).toBeCloseTo(((W * H - (W - 60) * (H - 30)) * toFrame) / 1e6, 1);
    expect(toFrame).toBeGreaterThan(layer.thickness);
    expect(m.lines(WebIFC.IFCRELCOVERSBLDGELEMENTS)).toHaveLength(1);
    m.close();
  });

  it('navrh-nastaveni-zobrazeni / ostění nahoře: zateplení má v IFC nahoře vlastní tloušťku, i 0', () => {
    const { f, id } = scene('okno-1k');
    const toFrame = fillPlace(f.model, f.model.openings[id]!)!.frameDepth;
    for (const top of [80, 0]) {
      f.run('opening.setReveal', { openingIds: [id], overlapTop: top, insulationTop: top });
      const text = exportIfc(f.model);
      expect(stepProblems(text)).toEqual([]);
      const m = open(text);
      const eps = m.lines(WebIFC.IFCCOVERING).find((c) => c.PredefinedType?.value === 'INSULATION')!;
      const b = m.body(eps.expressID);
      expect(b.open).toBe(0);
      expect(b.volume / 1e6).toBeCloseTo(((W * H - (W - 60) * (H - top)) * toFrame) / 1e6, 1);
      m.close();
    }
  });
});
