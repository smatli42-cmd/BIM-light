import { describe, expect, it } from 'vitest';
import { must, start } from '../ai/scenario-helpers.ts';

interface Row {
  id: string;
  role: string;
  start: { x: number; y: number; z: number };
  end: { x: number; y: number; z: number };
  startCut: { kind: string; elementId?: string };
  endCut: { kind: string; elementId?: string };
  locked: boolean;
}
interface Truss {
  truss: string;
  along: number;
  beamIds: string[];
  locked: boolean;
}

/** Sedlová střecha 10 × 8 m, 45°, ref. čára 600 nad podlažím. */
function krov(extra: Record<string, unknown>) {
  const c = start();
  const typeId = must(
    c.ai.call<{ id: string; name: string }[]>('roofType.list').find((t) => t.name.startsWith('Šikmá')),
  ).id;
  const [roofId] = c.ai.call<string[]>('roof.create', {
    storeyId: c.storeyId,
    typeId,
    rect: { a: { x: 0, y: 0 }, b: { x: 10000, y: 8000 } },
    shape: 'gable',
    slope: 45,
    refOffset: 600,
  });
  c.ai.call('roofFrame.create', { roofId, trussSpacing: 4000, ...extra });
  const rows = (role: string) => c.ai.call<Row[]>('beam.list', {}).filter((b) => b.role === role);
  return { ...c, roofId: must(roofId), rows };
}

describe('rozhodnutí 11 / krov S4c: ležatá stolice (šikmé sloupky, rozpěra, pásky, kleštiny)', () => {
  it('S4c ležatá: předvolba lying2 – 2 vaznice, v každé vazbě 2 šikmé sloupky, rozpěra, 2 pásky, kleštiny', () => {
    const k = krov({ preset: 'lying2' });
    expect(k.rows('purlin')).toHaveLength(2);
    const posts = k.rows('post');
    expect(posts).toHaveLength(4);
    expect(k.rows('strut')).toHaveLength(0);
    expect(k.rows('collarBeam')).toHaveLength(2);
    expect(k.rows('brace')).toHaveLength(4);
    // Dolní kleštiny přes celé rozpětí, párové po bocích sloupků (2 v každé vazbě).
    expect(k.rows('collar')).toHaveLength(4);
    for (const p of posts) {
      // Šikmý sloupek: pata na podlaze, skloněný (vodorovný průmět > 0), sklon 70° (výchozí).
      const run = Math.hypot(p.end.x - p.start.x, p.end.y - p.start.y);
      expect(p.start.z).toBeCloseTo(0, 0);
      expect(run).toBeGreaterThan(500);
      expect((Math.atan2(p.end.z - p.start.z, run) * 180) / Math.PI).toBeCloseTo(70, 0);
      expect(p.startCut.kind).toBe('horizontal');
    }
    // Pata sloupku leží dál od hřebene (y = 4000) než hlava – sloupek je skloněný ven.
    const p0 = must(posts[0]);
    expect(Math.abs(p0.start.y - 4000)).toBeGreaterThan(Math.abs(p0.end.y - 4000));
  });

  it('S4c ležatá: sloupek k vaznici, rozpěra ke sloupkům, pásek od sloupku k rozpěře', () => {
    const k = krov({ preset: 'lying2' });
    const purlins = k.rows('purlin').map((p) => p.id);
    const posts = k.rows('post').map((p) => p.id);
    const spreaders = k.rows('collarBeam').map((p) => p.id);
    expect(k.rows('post').every((p) => purlins.includes(p.endCut.elementId ?? ''))).toBe(true);
    expect(k.rows('collarBeam').every((b) => posts.includes(b.startCut.elementId ?? ''))).toBe(true);
    for (const b of k.rows('brace')) {
      expect(posts).toContain(b.startCut.elementId);
      expect(spreaders).toContain(b.endCut.elementId);
      expect(b.end.z).toBeGreaterThan(b.start.z);
    }
  });

  it('S4c ležatá: příliš strmý střed (pata mimo krov) – sloupky se vynechají, chyba nevznikne', () => {
    const k = krov({ preset: 'lying2', lyingAngle: 45, purlinHeight: 3900 });
    expect(k.rows('post').length).toBeLessThanOrEqual(4);
  });
});

describe('rozhodnutí 11 / krov S4c: stávající krov – posun plné vazby na zaměření a zámek (základ 16)', () => {
  it('S4c stávající: roofFrame.trusses vrátí 2 vazby s polohou po hřebeni', () => {
    const k = krov({ preset: 'standing2', status: 'existing' });
    const t = k.ai.call<Truss[]>('roofFrame.trusses', { roofId: k.roofId });
    expect(t).toHaveLength(2);
    // Hřeben s přesahy štítů (11 m) dělí vazby na 3 stejná pole.
    expect(t.map((x) => x.along)).toEqual([3667, 7333]);
    expect(k.rows('post').every((p) => !p.locked)).toBe(true);
  });

  it('S4c stávající: moveTruss to = zaměřená poloha – celá vazba se posune a zamkne', () => {
    const k = krov({ preset: 'standing2', status: 'existing' });
    const [t0] = k.ai.call<Truss[]>('roofFrame.trusses', { roofId: k.roofId });
    k.ai.call('roofFrame.moveTruss', { roofId: k.roofId, truss: must(t0).truss, to: 3100, dz: -20 });
    const [m0] = k.ai.call<Truss[]>('roofFrame.trusses', { roofId: k.roofId });
    expect(m0?.along).toBe(3100);
    expect(m0?.locked).toBe(true);
    expect(m0?.beamIds.sort()).toEqual(must(t0).beamIds.sort());
  });

  it('S4c stávající: zamčený krov se po změně sklonu střechy nepřepočítá (nová střecha nad zachovaným krovem)', () => {
    const k = krov({ preset: 'standing2', status: 'existing' });
    const before = k.rows('post').map((p) => p.end.z);
    k.ai.call('roofFrame.lock', { roofId: k.roofId });
    k.ai.call('roof.update', { roofIds: [k.roofId], slope: 40 });
    expect(k.rows('post').map((p) => p.end.z)).toEqual(before);
    expect(k.rows('rafter').every((r) => r.locked)).toBe(true);
  });

  it('S4c stávající: neznámá vazba a cizí trám jsou chyba', () => {
    const k = krov({ preset: 'standing2' });
    expect(() => k.ai.call('roofFrame.moveTruss', { roofId: k.roofId, truss: 'x|v9', along: 10 })).toThrow();
    expect(() => k.ai.call('roofFrame.lock', { roofId: k.roofId, beamIds: ['nic'] })).toThrow();
  });
});
