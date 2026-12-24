// Nálezy kontroly rozdílu u sloučení, dráhy a lemu (docs/STAV-tvary-3d.md J, P, L): smrsknutá čára, ohyb přes celý
// úsek, skrytý díl v `from` a `on`, úpravy po dílech a stav bez knihovny.
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { meshVolume, setSolidKernel } from '../mesh/index.ts';
import { solidKernel } from '../mesh/kernel.ts';
import { fixture } from '../testing/fixture.ts';
import { loadTestKernel } from '../testing/solid-kernel.ts';
import type { CustomTemplateDef, PartDef } from './custom-types.ts';
import { evaluateTemplate } from './evaluate-template.ts';
import { NO_TRIM } from './trim-parts.ts';
import type { TrimShape } from './trim-types.ts';

const T = 'STAV-tvary-3d';
const kernel = { k: null as ReturnType<typeof solidKernel> };
beforeAll(loadTestKernel);
afterEach(() => {
  if (kernel.k) setSolidKernel(kernel.k);
});

type Six = readonly [number, number, number, number, number, number];
const box = (id: string, [x, y, z, dx, dy, dz]: Six, more: Partial<PartDef> = {}): PartDef => ({
  ...{ id, name: id, role: 'latka', shape: { kind: 'box' }, x, y, z, dx, dy, dz },
  ...more,
});
const trim = (shape: Omit<TrimShape, 'kind'>): PartDef => ({
  ...{ id: 'lem', name: 'Lem', role: 'latka', x: 0, y: 0, z: 0 },
  shape: { kind: 'trim', ...shape },
});
const def = (...parts: PartDef[]): CustomTemplateDef => ({
  ...{ name: 'Zkouška', markPrefix: 'Z', params: [], parts },
  roles: [{ key: 'latka', label: 'Látka' }],
});
const p3 = (...pts: [number, number, number][]) => pts.map(([x, y, z]) => ({ x, y, z }));
const SEAT = box('sedak', [0, 0, 0, 600, 500, 150]);
const EAR = box('ucho', [0, 0, 140, 100, 100, 300], { join: { to: 'sedak', radius: 0 } });
const HOLE = (from: string): PartDef =>
  box('dira', [30, 30, -10, 40, 40, 600], { role: 'odečíst', from: [from] });

describe(`${T} L 7: čára smrsknutá do bodu`, () => {
  const spot: [number, number, number] = [300, 0, 150];
  it.each([
    ['hrana se dvěma stejnými body', { follow: 'edge' as const, path: p3(spot, spot) }],
    ['body na jednom místě', { path: p3(spot, spot) }],
    ['křivka na jednom místě', { curve: true, path: p3(spot, spot, spot) }],
  ])(`${T} L 7: %s je chyba s cestou, ne pád`, (_name, shape) => {
    const e = evaluateTemplate(def(SEAT, trim({ on: 'sedak', d: 6, ...shape })));
    expect(e.issues[0]?.path).toBe('parts[1].shape.path');
    expect(e.issues[0]?.message).toMatch(/na jednom místě/);
  });

  it(`${T} L 6: zdvojený bod křivky a zopakovaný začátek uzavřené čáry nevadí`, () => {
    const ring = p3([100, 100, 150], [400, 100, 150], [400, 400, 150], [100, 400, 150]);
    const of = (path: ReturnType<typeof p3>, closed: boolean) =>
      evaluateTemplate(def(SEAT, trim({ on: 'sedak', d: 6, curve: true, closed, path })));
    for (const e of [of([...ring, ring[0]!], true), of([ring[0]!, ring[0]!, ...ring.slice(1)], false)]) {
      expect(e.issues).toEqual([]);
      expect(e.solids.filter((s) => s.part === 'lem')).toHaveLength(1);
    }
  });
});

describe(`${T} P 1: ohyb přes celý úsek`, () => {
  it(`${T} P 1: ohyb s největším poloměrem drží obrys v posledním bodě dráhy`, () => {
    const shape = {
      ...{ kind: 'sweep' as const, bend: 100, path: p3([0, 0, 0], [100, 0, 0], [100, 0, 100]) },
      sections: [0, 2].map((at) => ({ at, contour: { ellipse: [20, 20] as [number, number] } })),
    };
    const part: PartDef = { ...{ id: 'a', name: 'A', role: 'latka', x: 0, y: 0, z: 0 }, shape };
    const e = evaluateTemplate(def(part));
    expect(e.issues).toEqual([]);
    const want = Math.PI * 100 * (Math.PI / 2) * 100;
    expect(Math.abs(meshVolume(e.solids[0]!.mesh!) / want - 1)).toBeLessThan(0.02);
  });
});

describe(`${T} J, L: skrytý připojený díl`, () => {
  const hidden = { ...EAR, when: 0 };
  it(`${T} J 5: odečítá-li se jen ze skrytého dílu, cílový díl zůstane celý; ze zobrazeného se vyřízne`, () => {
    const volume = (ear: PartDef) =>
      evaluateTemplate(def(SEAT, ear, HOLE('ucho'))).solids.find((s) => s.part === 'sedak')!;
    const plain = volume(hidden);
    expect(plain.mesh ? meshVolume(plain.mesh) : plain.dx * plain.dy * plain.dz).toBeCloseTo(600 * 500 * 150);
    const cut = 600 * 500 * 150 + 100 * 100 * 290 - 40 * 40 * 440;
    expect(meshVolume(volume(EAR).mesh!)).toBeCloseTo(cut, -1);
  });

  it(`${T} L 7: lem po skrytém dílu se nekreslí a upozorní, kus projde`, () => {
    const lace = trim({ on: 'ucho', d: 6, path: p3([0, 50, 430], [100, 50, 430]) });
    const e = evaluateTemplate(def(SEAT, hidden, lace));
    expect(e.issues).toEqual([]);
    expect(e.notes?.join()).toMatch(/ucho se nezobrazuje/);
  });

  it(`${T} L 5: lem po dílu, který splynul se zobrazeným článkem řetězu, se nakreslí i se skrytým koncem`, () => {
    const mid = { ...EAR, join: { to: 'konec', radius: 0 } };
    const top = box('vrsek', [0, 0, 430, 100, 100, 100], { join: { to: 'ucho', radius: 0 } });
    const end = box('konec', [0, 0, 0, 100, 100, 150], { when: 0 });
    const lace = trim({ on: 'vrsek', d: 6, path: p3([10, 0, 500], [90, 0, 500]) });
    const e = evaluateTemplate(def(SEAT, end, mid, top, lace));
    expect(e.issues).toEqual([]);
    expect(e.solids.filter((s) => s.part === 'lem')).toHaveLength(1);
  });
});

describe(`${T} J, L: úpravy po dílech a stav bez knihovny`, () => {
  const saved = (...parts: PartDef[]) => {
    const f = fixture();
    const [id] = f.run('itemTemplate.create', { definition: def(...parts) });
    return { f, id: id as string, parts: () => f.model.itemTemplates[id as string]!.parts };
  };

  it(`${T} J 8: setPart spoj změní i zruší, smazání cílového dílu spoj uvolní`, () => {
    const s = saved(SEAT, EAR);
    const set = (join: object | null) => s.f.run('itemTemplate.setPart', { id: s.id, partId: 'ucho', join });
    set({ to: 'sedak', radius: 12 });
    expect(s.parts()[1]?.join).toEqual({ to: 'sedak', radius: 12 });
    s.f.run('itemTemplate.removePart', { id: s.id, partId: 'sedak' });
    expect(s.parts().map((p) => [p.id, p.join])).toEqual([['ucho', undefined]]);
    const again = saved(SEAT, EAR);
    again.f.run('itemTemplate.setPart', { id: again.id, partId: 'ucho', join: null });
    expect(again.parts()[1]?.join).toBeUndefined();
  });

  it(`${T} L 7: díl, po kterém vede lem, smazat nejde a hláška řekne proč`, () => {
    const lace = trim({ on: 'sedak', d: 6, path: p3([100, 0, 150], [400, 0, 150]) });
    const s = saved(SEAT, box('noha', [0, 0, -100, 50, 50, 100]), lace);
    expect(() => s.f.run('itemTemplate.removePart', { id: s.id, partId: 'sedak' })).toThrow(/vede Lem/);
  });

  it(`${T} L 7: bez knihovny čeká lem na dílu z víc hranolů, místo aby tvrdil, že se díl nezobrazuje`, () => {
    kernel.k = solidKernel();
    const shape = {
      ...{ kind: 'extrusion' as const, axis: 'z' as const, fit: 'exact' as const },
      contour: {
        points: [
          [0, 0],
          [300, 0],
          [300, 300],
          [200, 300],
          [200, 100],
          [0, 100],
        ] as [number, number][],
      },
    };
    const angle = box('rohovka', [0, 0, 0, 300, 300, 100], { shape });
    const d = def(angle, trim({ on: 'rohovka', d: 6, path: p3([20, 0, 100], [280, 0, 100]) }));
    setSolidKernel(null);
    const e = evaluateTemplate(d);
    expect(e.issues).toEqual([]);
    expect(e.notes).toEqual([NO_TRIM]);
    setSolidKernel(kernel.k);
    expect(evaluateTemplate(d).solids.some((s) => s.part === 'lem')).toBe(true);
  });
});
