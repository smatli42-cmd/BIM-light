// Nohy a podnož z AI pod skříní, lavicí a sestavou (menu nábytku E7 bod 3): výška kusu zůstane, výpis je počítá.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { fixture } from '../testing/fixture.ts';
import { cabinetClashes } from './clash.ts';
import { cabinetCustomParts } from './custom-parts.ts';
import { cabinetFittings } from './handles.ts';
import { cabinetSolids } from './solids.ts';
import type { Cabinet } from './types.ts';

const P = 'maketa-menu-nabytku 5 / E7';

function cab(more: object = {}) {
  const f = fixture();
  const at = { storeyId: f.storeyId, point: vec(0, 0), width: 1200, height: 800, depth: 400 };
  const [id] = f.run('cabinet.create', { ...at, ...more });
  return scene(f, id as string);
}
function scene(f: ReturnType<typeof fixture>, cabinetId: string) {
  const c = () => f.model.cabinets[cabinetId] as Cabinet;
  const set = (p: object) => f.run('cabinet.setUnderside', { cabinetId, ...p });
  const zs = () => cabinetSolids(f.model, c()).flatMap((s) => s.faces.flat().map((p) => p.z));
  const size = () => [Math.min(...zs()), Math.max(...zs())].map((v) => Math.round(v));
  const parts = () => cabinetCustomParts(f.model, c());
  return { f, c, set, size, parts };
}
const turned = { template: 'turned-leg' };

describe(`${P} 3: nohy z AI mimo stůl`, () => {
  it(`${P} 3: čtyři nohy v rozích souměrně, výška skříně stojí a výpis je počítá`, () => {
    const t = cab();
    const was = t.size();
    t.set({ kind: 'foot', height: 150, part: turned });
    expect(t.size()).toEqual(was);
    expect(t.c().elevation).toBe(150);
    const at = t
      .parts()
      .map((p) => [p.box.x + p.box.dx / 2, p.box.y + p.box.dy / 2].map((v) => Math.round(v)));
    const ys = at.map((q) => q[1]!);
    expect(at.map((q) => q[0])).toEqual([45, 1155, 45, 1155]);
    expect(new Set(ys).size).toBe(2);
    expect(cabinetFittings(t.c(), t.f.model).find((r) => r.kind === 'leg')).toMatchObject({ count: 4 });
    expect(cabinetClashes(t.f.model)).toEqual([]);
    t.set({ kind: 'foot', count: 6, height: 200 });
    expect(t.parts()).toHaveLength(6);
    expect(t.size()).toEqual(was);
    t.set({ kind: 'foot', part: null });
    expect(t.parts()).toHaveLength(0);
    expect(t.c().fittings).toMatchObject([{ kind: 'foot', height: 200 }]);
    t.set({ kind: 'none' });
    expect(t.size()).toEqual(was);
  });

  it(`${P} 3: noha s pevnou výškou – korpus se jí přizpůsobí, celková výška zůstane`, () => {
    const t = cab();
    const was = t.size();
    const definition = {
      ...{ name: 'Hranolek', markPrefix: 'NO', function: 'hardware', mounts: ['leg'], params: [] },
      roles: [{ key: 'wood', label: 'Dřevo' }],
      parts: [
        {
          id: 'a',
          name: 'Noha',
          role: 'wood',
          shape: { kind: 'box' },
          x: '0',
          y: '0',
          z: '0',
          dx: '40',
          dy: '60',
          dz: '130',
        },
      ],
    };
    const [template] = t.f.run('itemTemplate.create', { definition });
    t.set({ kind: 'foot', part: { template } });
    expect([t.c().elevation, ...t.size()]).toEqual([130, ...was]);
  });

  it(`${P} 3: ližiny pod skříní převezmou šířku a hloubku dna, dvě podnože jdou na konce`, () => {
    const t = cab();
    const was = t.size();
    expect(() => t.set({ kind: 'base' })).toThrow(/potřebuje šablonu/);
    t.set({ kind: 'base', height: 120, part: { template: 'sled-base' } });
    expect(t.parts()).toHaveLength(1);
    expect(t.parts()[0]!.box).toMatchObject({ x: 20, dx: 1160, dz: 120 });
    expect(t.size()).toEqual(was);
    t.f.run('cabinet.setCorpus', { cabinetId: t.c().id, width: 1500 });
    expect(t.parts()[0]!.box.dx).toBe(1460);
    expect(() => t.set({ kind: 'base', count: 4 })).toThrow(/1 nebo 2/);
    expect(cabinetClashes(t.f.model)).toEqual([]);
  });

  it(`${P} 3: dvě široké ližiny se na konce vejdou – každá vezme třetinu dna`, () => {
    const t = cab();
    t.set({ kind: 'base', height: 120, count: 2, part: { template: 'sled-base' } });
    const [a, b] = t.parts().map((q) => q.box);
    expect(t.parts()).toHaveLength(2);
    expect(a!.dx).toBeCloseTo(b!.dx, 0);
    expect(a!.x + a!.dx).toBeLessThan(b!.x);
  });

  it(`${P} 3: lavice z šablony stojí na nohách z AI a její výška se nezmění`, () => {
    const f = fixture();
    const [id] = f.run('cabinet.createFromTemplate', {
      template: 'bench',
      storeyId: f.storeyId,
      point: vec(0, 0),
    });
    const t = scene(f, id as string);
    const was = t.size();
    t.set({ kind: 'foot', height: 150, part: turned });
    expect(t.size()).toEqual(was);
    expect(cabinetFittings(t.c(), f.model).find((r) => r.kind === 'leg')?.count).toBe(4);
    expect(cabinetClashes(f.model)).toEqual([]);
  });

  it(`${P} 3: sestava – všechny skříně na podlaze na nohy, společný sokl zmizí, výška zůstane`, () => {
    const f = fixture();
    const at = { storeyId: f.storeyId, height: 800, depth: 400, width: 600 };
    const ids = [0, 600].map((x) => f.run('cabinet.create', { ...at, point: vec(x, 0) })[0] as string);
    const [a] = f.run('assembly.create', { memberIds: ids });
    f.run('assembly.addSharedPart', { assemblyId: a, kind: 'plinth' });
    const own = () => ids.map((id) => scene(f, id));
    f.run('assembly.setUnderside', { id: a, kind: 'foot', height: 120, part: turned });
    expect(Object.values(f.model.cabinets).filter((c) => c.shared)).toEqual([]);
    for (const t of own()) {
      expect(t.size()).toEqual([0, 800]);
      expect(t.parts()).toHaveLength(4);
    }
    expect(Object.keys(f.model.itemTypes)).toHaveLength(1);
    f.run('assembly.setUnderside', { id: a, kind: 'none' });
    for (const t of own()) expect([t.c().elevation, ...t.size()]).toEqual([0, 0, 800]);
  });

  it(`${P} 3: použitou nohu smazat nejde a hláška řekne kde`, () => {
    const t = cab();
    t.set({ kind: 'foot', part: turned });
    const typeId = t.c().fittings![0]!.typeId;
    expect(() => t.f.run('itemType.delete', { typeId })).toThrow(/noha nábytku/);
  });
});
