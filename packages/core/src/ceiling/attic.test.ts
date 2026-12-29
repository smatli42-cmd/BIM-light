// Podhled v podkroví (P10): čísla makety docs/navrh-podhledy, stav #podkrovi.
import { describe, expect, it } from 'vitest';
import type { Roof } from '../roof/types.ts';
import { ATTIC, atticRoom } from './testing-attic.ts';

const TAN = Math.tan((40 * Math.PI) / 180);
const m2 = (v: number) => v / 1e6;

describe('navrh-podhledy P10 / rozměry podkroví podle makety', () => {
  const made = () => {
    const t = atticRoom();
    const [id = ''] = t.f.run('ceiling.create', { roomId: t.roomId, clearHeight: 2500, typeId: 'po1' });
    t.f.run('ceiling.setAttic', { ceilingId: id, path: 'collar', clearHeight: 2500 });
    return { ...t, id };
  };

  it('navrh-podhledy P10 / 1: sklon 40°, kolínko 900 a výška 2500 dají zlom 1907 od stěny a výměry makety', () => {
    const t = made();
    const s = t.solved(t.id);
    const xs = s.regions.flatMap((r) => r.polygons.flatMap((p) => p.outer.map((q) => q.x)));
    expect(Math.min(...xs)).toBeCloseTo((2500 - 900) / TAN, 0);
    expect(Math.max(...xs)).toBeCloseTo(ATTIC.width - 1600 / TAN, 0);
    const z = t.sizes(t.id);
    expect(m2(z.slope)).toBeCloseTo(29.87, 1);
    expect(m2(z.flat)).toBeCloseTo(8.32, 1);
    expect(m2(z.knee)).toBeCloseTo(10.8, 1);
    expect(z.angles).toEqual([40]);
    expect(z.kneeHeight?.map(Math.round)).toEqual([900, 900]);
  });

  it('navrh-podhledy P10 / 2: zlomy se vykážou v metrech, 24 m na 6 m délky', () => {
    const { joints } = ((t) => t.sizes(t.id))(made());
    expect(joints.flat).toBeCloseTo(12000, -1);
    expect(joints.knee).toBeCloseTo(12000, -1);
    expect(joints.ridge).toBe(0);
  });

  it('navrh-podhledy P10 / 5: hranice 1300 leží pod podhledem a plocha místnosti s ní souhlasí', () => {
    const t = atticRoom();
    const before = t.geo().area;
    const [id = ''] = t.f.run('ceiling.create', { roomId: t.roomId, clearHeight: 2500, typeId: 'po1' });
    t.f.run('ceiling.setAttic', { ceilingId: id, path: 'collar' });
    const x = 400 / TAN;
    expect(t.geo().area).toBeCloseTo(ATTIC.length * (ATTIC.width - 2 * x), -4);
    expect(t.geo().area).toBeLessThan(before);
  });

  it('navrh-podhledy P10 / 6: změna výšky střechy podhled přepočítá', () => {
    const t = made();
    const roof = t.f.model.elements[t.roofId] as Roof;
    t.f.run('roof.update', { roofIds: [t.roofId], refOffset: roof.refOffset + 100 });
    expect(t.sizes(t.id).kneeHeight?.map(Math.round)).toEqual([1000, 1000]);
  });

  it('navrh-podhledy P10 / 3: předstěna 600 má líc 1403 vysoký a zkrátí šikminy, je to skutečná stěna', () => {
    const t = made();
    const fronts = t.f.run('ceiling.setAttic', { ceilingId: t.id, path: 'front', depth: 600 });
    expect(fronts).toHaveLength(2);
    for (const id of fronts) {
      expect(t.f.wall(id).front).toBeDefined();
      expect(t.f.wall(id).roofAttach?.roofId).toBe(t.roofId);
    }
    const z = t.sizes(t.id);
    expect(z.kneeHeight?.map(Math.round)).toEqual([1403, 1403]);
    expect(m2(z.slope)).toBeCloseTo(20.47, 1);
    expect(m2(z.flat)).toBeCloseTo(8.32, 1);
    expect(z.knee).toBe(0);
    expect(m2(z.front)).toBeCloseTo(16.84, 1);
    // Jiná hloubka předstěny posune, zpátky pod kleštiny je smaže.
    t.f.run('ceiling.setAttic', { ceilingId: t.id, depth: 400 });
    expect(t.sizes(t.id).kneeHeight?.map(Math.round)).toEqual([1236, 1236]);
    t.f.run('ceiling.setAttic', { ceilingId: t.id, path: 'collar' });
    expect(fronts.some((id) => t.f.model.elements[id])).toBe(false);
    expect(m2(t.sizes(t.id).slope)).toBeCloseTo(29.87, 1);
  });

  it('navrh-podhledy P10 / 3: hluboká předstěna výš než kolínko zůstane předstěnou podkroví', () => {
    const t = atticRoom(50, 1300);
    const [id = ''] = t.f.run('ceiling.create', { roomId: t.roomId, clearHeight: 2500, attic: 'front' });
    expect(t.sizes(id).kneeHeight?.map(Math.round)).toEqual([2015, 2015]);
    t.f.run('ceiling.setAttic', { ceilingId: id, path: 'rafters' });
    expect(t.sizes(id).front).toBe(0);
  });

  it('navrh-podhledy P10 / 4: pod krokvemi jdou šikminy do hřebene bez vodorovné části', () => {
    const t = made();
    t.f.run('ceiling.setAttic', { ceilingId: t.id, path: 'rafters' });
    const z = t.sizes(t.id);
    expect(z.flat).toBe(0);
    expect(m2(z.slope)).toBeCloseTo((5.2 * 6) / Math.cos((40 * Math.PI) / 180), 1);
    expect(z.joints.ridge).toBeCloseTo(6000, -1);
    // Zadaná výška vodorovnou část vrátí.
    t.f.run('ceiling.update', { ceilingIds: [t.id], clearHeight: 2400 });
    expect(m2(t.sizes(t.id).flat)).toBeGreaterThan(8);
  });

  it('navrh-podhledy P10: Zpět vrátí celé podkroví jedním krokem a mimo střechu jde příkaz odmítnout', () => {
    const t = made();
    t.f.run('ceiling.setAttic', { ceilingId: t.id, path: 'front' });
    t.f.editor.undo();
    expect(t.sizes(t.id).front).toBe(0);
    t.f.run('selection.delete', { roofIds: [t.roofId] });
    const r = t.f.editor.execute('ceiling.setAttic', { ceilingId: t.id, path: 'collar' });
    expect(r.ok ? '' : r.error.message).toContain('není šikmá střecha');
  });
});
