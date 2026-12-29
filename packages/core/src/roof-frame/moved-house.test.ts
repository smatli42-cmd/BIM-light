// Poloha domu na výsledku nic nemění (revize 12-29): táž střecha s vikýři, střešním oknem a krovem stranou počátku,
// otočená nebo o podlaží výš má tytéž kusy na týchž místech. Testy kolem počátku chybu ve znaménku neuvidí.
import { describe, expect, it } from 'vitest';
import { trussCut } from './drawings.ts';
import { frameTrusses } from './truss-list.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { roofPlaneAreas } from '../roof-edge/report.ts';
import { roofGeometry } from '../roof/planes.ts';
import { roofSolidsCut, solidTriangles } from '../roof/solids.ts';
import type { Roof } from '../roof/types.ts';
import { fixture } from '../testing/fixture.ts';

interface Place {
  readonly x: number;
  readonly y: number;
  readonly deg: number;
  readonly storey: number;
}
type P3 = { x: number; y: number; z?: number };

/** Střecha 10 × 8 m se dvěma vikýři (volný a v líci fasády), oknem a krovem v poloze `at`. */
function house(at: Place, preset: string) {
  const f = fixture();
  const [cos, sin] = [Math.cos((at.deg * Math.PI) / 180), Math.sin((at.deg * Math.PI) / 180)];
  const put = (x: number, y: number): Vec2 => ({
    x: at.x + x * cos - y * sin,
    y: at.y + x * sin + y * cos,
  });
  /** Bod zpátky v souřadnicích domu; `base` = výška, od které se z měří. */
  const back = (p: P3, base = 0) => {
    const [x, y] = [p.x - at.x, p.y - at.y];
    return [x * cos + y * sin, y * cos - x * sin, (p.z ?? base) - base];
  };
  const [storeyId] = f.run('storey.create', { name: 'Podkroví', elevation: at.storey, height: 3000 });
  const slope = { kind: 'slope', slope: 45, overhang: 500 };
  const gable = { kind: 'gable', slope: 45, overhang: 300 };
  const [roofId = ''] = f.run('roof.create', {
    ...{ storeyId, typeId: 'roof-type-tiles-240', refOffset: 800 },
    outline: [put(0, 0), put(10000, 0), put(10000, 8000), put(0, 8000)],
    edges: [slope, gable, slope, gable],
  });
  f.run('dormer.create', { roofId, edge: 0, along: 3000, eaveDistance: 600 });
  f.run('dormer.create', { roofId, edge: 2, along: 6000, eaveDistance: 0, front: 'facade' });
  f.run('roofWindow.place', { roofId, point: put(7500, 1500), template: 'stresni-kyvne-78x118' });
  f.run('roofFrame.create', { roofId, preset, trussSpacing: 4000 });
  return { m: f.model, back, storey: at.storey };
}

const volume = (m: Model, r: Roof) =>
  roofSolidsCut(m, r)
    .flatMap(solidTriangles)
    .reduce((v, [a, b, c]) => {
      const [p, q] = [
        { x: b.x - a.x, y: b.y - a.y },
        { x: c.x - a.x, y: c.y - a.y },
      ];
      return v + ((p.x * q.y - p.y * q.x) * (a.z + b.z + c.z)) / 6e9;
    }, 0);

/** Co se nesmí změnit: kusy krovu, díly vikýřů, čáry střech, výměry a vazby. */
function facts({ m, back, storey }: ReturnType<typeof house>) {
  const out: Record<string, unknown> = {};
  const roofs: Roof[] = [];
  for (const e of [...Object.values(m.elements), ...Object.values(m.slabOpenings)]) {
    const key = `${'category' in e ? e.category : 'otvor'} ${e.generator?.key ?? e.id}`;
    if ('category' in e && e.category === 'beam')
      out[key] = [e.role, back(e.start), back(e.end), e.startCut?.kind, e.endCut?.kind];
    else if ('outline' in e && Array.isArray(e.outline))
      out[`${key} ${e.id}`] = (e.outline as readonly Vec2[]).map((p) => back(p));
    if ('category' in e && e.category === 'roof') roofs.push(e);
  }
  for (const r of roofs) {
    const g = roofGeometry(m, r);
    out[`čáry ${r.id}`] = g.lines.map((l) => [l.kind, back(l.a, storey), back(l.b, storey)]);
    out[`plochy ${r.id}`] = roofPlaneAreas(m, r).map((p) => p.area);
    out[`objem ${r.id}`] = volume(m, r);
  }
  for (const f of Object.values(m.roofFrames)) {
    out[`vazby ${f.id}`] = frameTrusses(m, f).map((t) => [t.truss, t.along, t.beamIds.length, t.locked]);
    out[`nastavení ${f.id}`] = Object.entries(f.settings);
    // Řez vazbou pro výkres: čára, viditelné vazníky a výška nejvyššího místa.
    const cut = trussCut(m, m.elements[f.roofId] as Roof);
    if (cut) out[`řez ${f.id}`] = [back(cut.start), back(cut.end), cut.plates.length, cut.top];
  }
  return out;
}

/**
 * Klíče, ve kterých se dva výsledky liší o víc než 1 mm, 0,001 m² nebo 0,01 m³ (klínky vrstev u hřebene pod tloušťku
 * vrstvy se vynechávají, a kudy je těleso rozdělené, záleží na pořadí řezů).
 */
function differs(a: Record<string, unknown>, b: Record<string, unknown>): string[] {
  const same = (x: unknown, y: unknown, tol: number): boolean =>
    typeof x === 'number' && typeof y === 'number'
      ? Math.abs(x - y) < tol
      : Array.isArray(x) && Array.isArray(y)
        ? x.length === y.length && x.every((v, i) => same(v, y[i], tol))
        : x === y;
  const keys = [...new Set([...Object.keys(a), ...Object.keys(b)])];
  const tol = (k: string) => (k.startsWith('objem') ? 1e-2 : k.startsWith('plochy') ? 1e-3 : 1);
  return keys.filter((k) => !same(a[k], b[k], tol(k)));
}

const HOME: Place = { x: 0, y: 0, deg: 0, storey: 3000 };

describe('základ 25 / revize 12-29: poloha domu střechu, vikýře ani krov nemění', () => {
  describe.each(['standing2', 'lying2'])('krov %s', (preset) => {
    const home = facts(house(HOME, preset));
    it('scéna má krov s vazbami a řezem, dva vikýře (jeden přeruší pozednici) i okno', () => {
      expect(Object.values(home).some((v) => Array.isArray(v) && v[0] === 'wallplate')).toBe(true);
      expect(Object.keys(home).filter((k) => k.startsWith('beam w2'))).toHaveLength(2);
      expect(Object.keys(home).filter((k) => k.startsWith('řez'))).not.toHaveLength(0);
      expect(home[Object.keys(home).find((k) => k.startsWith('vazby')) ?? '']).toHaveLength(2);
      expect(Object.keys(home).filter((k) => k.startsWith('beam')).length).toBeGreaterThan(40);
      expect(Object.keys(home).filter((k) => k.startsWith('čáry'))).toHaveLength(3);
    });
    it.each<[string, Place]>([
      ['stranou počátku', { x: 23456, y: -7890, deg: 0, storey: 3000 }],
      ['otočený o 90°', { x: 0, y: 0, deg: 90, storey: 3000 }],
      ['otočený o 180° za počátkem', { x: -4000, y: 5000, deg: 180, storey: 3000 }],
      ['otočený o 30°', { x: 1000, y: 2000, deg: 30, storey: 3000 }],
      ['o podlaží výš', { x: 0, y: 0, deg: 0, storey: 6000 }],
    ])('%s', (_name, at) => {
      expect(differs(facts(house(at, preset)), home)).toEqual([]);
    });
  });
});
