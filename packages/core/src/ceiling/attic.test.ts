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

  it('navrh-podhledy P10 / 3: ručně postavenou předstěnu podhled nesmaže a smazanou sám nevrátí', () => {
    const t = atticRoom();
    const { f, roomId } = t;
    const [wallId = '', other = ''] = t.walls.filter((id) => {
      const { start, end } = f.wall(id).path;
      return Math.abs(start.x - end.x) < 1;
    });
    const [own = ''] = f.run('wallFront.create', { wallId, depth: 150, height: null });
    f.run('wall.attachRoof', { wallIds: [own], roofId: t.roofId });
    const [id = '', made = '', ...more] = f.run('ceiling.create', { roomId, attic: 'front' });
    expect(more).toEqual([]);
    expect(f.wall(made).front?.wallId).toBe(other);
    // Druh zlomu hloubky nesjednotí.
    f.run('ceiling.setAttic', { ceilingId: id, kneeJoint: 'shadow' });
    const knees = t.sizes(id).kneeHeight?.map(Math.round);
    expect(knees?.[1]).toBe(1403);
    expect(knees?.[0]).toBeLessThan(1100);
    f.run('ceiling.setAttic', { ceilingId: id, path: 'collar' });
    expect(f.model.elements[own]).toBeDefined();
    expect(f.model.elements[made]).toBeUndefined();
    const fronts = () => Object.values(f.model.elements).filter((e) => 'front' in e).length;
    f.run('ceiling.setAttic', { ceilingId: id, path: 'front' });
    expect(fronts()).toBe(2);
  });

  it('navrh-podhledy P10 / 3: po smazání jedné předstěny změna zlomu druhou nepostaví', () => {
    const t = atticRoom();
    const [id = '', first = '', second = ''] = t.f.run('ceiling.create', {
      roomId: t.roomId,
      attic: 'front',
    });
    t.f.run('wall.delete', { wallIds: [first] });
    t.f.run('ceiling.setAttic', { ceilingId: id, flatJoint: 'round' });
    const fronts = Object.values(t.f.model.elements).filter((e) => 'front' in e);
    expect(fronts.map((e) => e.id)).toEqual([second]);
  });

  it('navrh-podhledy P10 / 4: z podhledu do hřebene se přepne na 2 500 a výška základní úrovně hřeben zruší', () => {
    const t = atticRoom();
    const [id = ''] = t.f.run('ceiling.create', { roomId: t.roomId, attic: 'rafters' });
    t.f.run('ceiling.setAttic', { ceilingId: id, path: 'collar' });
    const height = () => t.solved(id).bottom - t.solved(id).floor;
    expect(height()).toBe(2500);
    t.f.run('ceiling.setAttic', { ceilingId: id, path: 'rafters' });
    expect(height()).toBeGreaterThan(2900);
    t.f.run('ceiling.updateLevel', { ceilingId: id, levelId: 'base', clearHeight: 2400 });
    expect(height()).toBe(2400);
  });

  it('navrh-podhledy P10: co by se mlčky zahodilo, příkaz odmítne', () => {
    const { f, roomId } = atticRoom();
    const said = (p: object) => {
      const r = f.editor.execute('ceiling.create', { roomId, ...p });
      return r.ok ? '' : r.error.message;
    };
    expect(said({ attic: 'rafters', clearHeight: 2500 })).toContain('do hřebene');
    expect(said({ attic: 'collar', drop: 200 })).toContain('clearHeight');
    expect(said({ attic: 'collar', clearHeight: 2500, preset: 'band' })).toContain('Předloha');
  });
});
