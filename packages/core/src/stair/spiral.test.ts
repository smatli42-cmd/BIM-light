// Vřetenové schodiště (etapa K4b; navrh-schodiste-ai-2 2.7 – vřetenové = vřeteno ve středu oblouku + klínové
// stupně; E14 – podchodná výška nad sebou, zkouška 450°): předvolba, typ s vřetenem, kontrola vřetena
// s opravou, úhel přes otáčku a úchop nad 360°.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { sequentialIds } from '../ids/index.ts';
import { buildSample, findSample } from '../samples/index.ts';
import { selfHeadroom, spindleOf } from './checks-spindle.ts';
import { stairFindings } from './checks.ts';
import { arcZone, type StairFlightZone } from './footprint.ts';
import { dragArcGrip } from './footprint-grips-arc.ts';
import { allStairs, stairGeometry, type StairGeometry } from './geometry.ts';
import { structureLines } from './plan-structure.ts';
import { stairAllSolids } from './solids-all.ts';
import { testEditor } from './test-editor.ts';

const N = 'navrh-schodiste-ai-2 K4 – vřetenové';

function spiral(over: Record<string, unknown> = {}) {
  const e = testEditor();
  e.call('storey.create', { name: '2.NP', elevation: 3000, height: 3000 });
  const [id = ''] = e.call<string[]>('stair.createPreset', {
    storeyId: e.storeyId,
    shape: 'spiral',
    origin: vec(2000, 0),
    direction: 90,
    turn: 'left',
    ...over,
  });
  const s = () => allStairs(e.model()).find((x) => x.id === id)!;
  const g = (): StairGeometry => {
    const r = stairGeometry(e.model(), s());
    if (typeof r === 'string') throw new Error(r);
    return r;
  };
  return { e, id, s, g };
}

describe(`${N}: předvolba a typ`, () => {
  it(`${N}: předvolba založí typ se skladbou Vřetenové (vřeteno + stupnice), pravidla vedlejšího schodiště`, () => {
    const { e, g, s } = spiral();
    const t = g().type;
    expect(t.assembly?.key).toBe('vretenove');
    expect(spindleOf(t)?.diameter).toBe(160);
    expect(e.model().stairRules[t.rulesId]?.key).toBe('csn-podkrovi');
    const a = g().skeleton.flights[0]!.arc!;
    expect(a.inner).toBe(80);
    expect(a.outer - a.inner).toBe(900);
    // Bez nálezů kromě zábradlí: ani stěna konzolového, ani nejužší stupeň u vřetena (Rozhodl Code 133).
    expect(stairFindings(e.model(), s(), g()).map((f) => f.key)).toEqual(['railing']);
    // Druhé vřetenové vezme tentýž typ.
    const [id2] = e.call<string[]>('stair.createPreset', {
      storeyId: e.storeyId,
      shape: 'spiral',
      origin: vec(6000, 0),
    });
    expect(allStairs(e.model()).find((x) => x.id === id2)?.typeId).toBe(t.id);
  });

  it(`${N}: vřeteno ve 3D od podlahy po přesah nad poslední stupeň, v půdorysu obrys kruhu`, () => {
    const { e, s, g } = spiral();
    const top = Math.max(...g().layout.treads.map((t) => t.z));
    const member = stairAllSolids(e.model(), s()).filter((x) => x.key.includes(':member:'));
    expect(member).toHaveLength(1);
    const zs = member[0]!.faces.flat().map((p) => p.z);
    expect(Math.min(...zs)).toBeCloseTo(0, 6);
    expect(Math.max(...zs)).toBeCloseTo(top + 1000, 6);
    const c = g().skeleton.flights[0]!.arc!.center;
    const xy = member[0]!.faces.flat().map((p) => Math.hypot(p.x - c.x, p.y - c.y));
    expect(Math.max(...xy)).toBeLessThan(81);
    const ring = structureLines(g(), null).filter((l) => l.role === 'vřeteno');
    expect(ring).toHaveLength(1);
    expect(ring[0]!.points[0]).toEqual(ring[0]!.points[ring[0]!.points.length - 1]);
  });

  it(`${N}: úhel bez zadání nejvýš tak, aby vyšla podchodná výška nad sebou (vysoké podlaží > 360°)`, () => {
    const low = spiral({ width: 600 }).g().skeleton.flights[0]!.arc!;
    expect(Math.abs(low.sweep)).toBeLessThanOrEqual(720);
    const { e, s, g } = spiral({ height: 4200 });
    expect(Math.abs(g().skeleton.flights[0]!.arc!.sweep)).toBeGreaterThan(360);
    expect(stairFindings(e.model(), s(), g()).some((f) => f.key === 'headroom')).toBe(false);
  });
});

describe(`${N}: kontroly a úpravy`, () => {
  it(`${N}: vřeteno zasahuje do stupňů – nález s opravou vnitřního poloměru, po opravě zmizí`, () => {
    const { e, id, s, g } = spiral();
    e.call('stair.setFootprint', { stairId: id, zone: 1, inner: 50 });
    const f = stairFindings(e.model(), s(), g()).find((x) => x.key === 'spindle');
    expect(f?.text).toMatch(/zasahuje/);
    e.call(f!.fixes![0]!.command, f!.fixes![0]!.args);
    expect(stairFindings(e.model(), s(), g()).some((x) => x.key === 'spindle')).toBe(false);
  });

  it(`${N}, E14: 600° v podlaží 3 000 – stupně nad sebou, podchodná výška k vyššímu stupni se ohlásí`, () => {
    const { e, id, s, g } = spiral();
    e.call('stair.setFootprint', { stairId: id, zone: 1, sweep: 600 });
    const self = selfHeadroom(g());
    expect(self).not.toBeNull();
    // O otáčku výš je ⌊360 / Δθ⌋ stupňů; spodní líc o tloušťku stupnice níž.
    const n = g().layout.treads.length;
    const rise = g().layout.runs[0]!.rise;
    expect(self!.min).toBeCloseTo(Math.floor(360 / (600 / n)) * rise - 50, 0);
    const hr = stairFindings(e.model(), s(), g()).find((x) => x.key === 'headroom');
    expect(hr?.text).toMatch(/nad stupněm/);
  });

  it(`${N}: úchop konce nad 360° – úhel zůstane u dosavadní otáčky, nejvýš dvě otáčky`, () => {
    const z = arcZone({ center: vec(0, 0), sweep: 450 }, vec(80, 0), vec(980, 0), null) as StairFlightZone & {
      arc: { center: { x: number; y: number }; sweep: number };
    };
    // Paprsek +y = 90° (o otáčku dál 450°); paprsek −x = 180° → 540°.
    expect(dragArcGrip(z, 'arc-end', vec(0, 500)).arc?.sweep).toBeCloseTo(450, 6);
    expect(dragArcGrip(z, 'arc-end', vec(-500, 0)).arc?.sweep).toBeCloseTo(540, 6);
    const two = arcZone({ center: vec(0, 0), sweep: 715 }, vec(80, 0), vec(980, 0), null) as typeof z;
    expect(dragArcGrip(two, 'arc-end', vec(500, 100)).arc?.sweep).toBe(720);
  });

  it(`${N}: ukázky vřetenových – bez NaN, ve 450° jen nález počtu stupňů v rameni`, () => {
    for (const key of ['schodiste-vretenove', 'schodiste-vretenove-450']) {
      const m = buildSample(findSample(key)!, sequentialIds());
      const s = allStairs(m)[0]!;
      const g = stairGeometry(m, s);
      if (typeof g === 'string') throw new Error(g);
      for (const x of stairAllSolids(m, s))
        for (const p of x.faces.flat()) expect(Number.isFinite(p.x + p.y + p.z)).toBe(true);
      const keys = stairFindings(m, s, g).map((f) => f.key);
      expect(keys).toEqual(key.endsWith('450') ? ['risersPerRun'] : []);
    }
  });
});
