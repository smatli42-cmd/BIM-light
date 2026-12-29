// Přírůstková scéna v grafické kartě: mění se jen to, co se liší, a výsledek je jako od nuly.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { BufferGeometry, Material, MeshLambertMaterial, Plane, Vector3 } from 'three';
import { drawList, drawnOf, rebuiltOwners } from '../testing/scene-snapshot.ts';
import { GpuScene } from './gpu-scene.ts';
import { DEFAULT_LOOK, type Look } from './mesh.ts';
import type { Solid } from '@bim-light/core/solids-3d';

const box = (id: string, x: number, more: Partial<Solid> = {}, w = 1000): Solid => {
  const ring = [
    [x, 0],
    [x + w, 0],
    [x + w, 1000],
    [x, 1000],
    [x, 0],
  ] as [number, number][];
  const slabs = [{ z0: 0, z1: 1000, shape: [[ring]] }];
  return { elementId: id, materialId: null, color: '#aa8866', opacity: 1, slabs, ...more };
};
const tri = (id: string, z: number): Solid => ({
  ...box(id, 0),
  slabs: [],
  mesh: [0, 0, z, 1000, 0, z, 0, 1000, z],
  edges: [0, 0, z, 1000, 0, z],
});
const scene = (solids: readonly Solid[], look: Look = DEFAULT_LOOK) => {
  const s = new GpuScene(new MeshLambertMaterial());
  s.setLook(look);
  s.setContent(solids, [], []);
  return s;
};
const sheet = (id: string, z: number, color = '#ff0000') => ({
  id,
  roomId: 'r',
  color,
  opacity: 1,
  positions: [0, 0, z, 1000, 0, z, 0, 1000, z],
});
const joint = (id: string, z: number) => ({
  ...sheet(id, z),
  pen: 1,
  count: 1,
  positions: [0, 0, z, 1, 0, z],
});

afterEach(() => void vi.restoreAllMocks());

describe('fronta 55-1: grafická karta dostane jen změněné prvky', () => {
  it('stejný obsah z nového výpočtu nevytvoří žádný objekt', () => {
    const s = scene([box('a', 0), tri('b', 0)]);
    const before = drawnOf(s);
    s.setContent([box('a', 0), tri('b', 0)], [], []);
    expect(rebuiltOwners(before, drawnOf(s))).toEqual([]);
  });

  it('základ 4: znovu otevřené 3D okno vezme hotové tvary a hrany (stejná pole čísel) a kreslí totéž', () => {
    const solids: Solid[] = [box('a', 0), box('b', 500), { ...tri('c', 0), round: true }];
    const arrays = (s: GpuScene) => {
      const out: unknown[] = [];
      s.root.traverse((o) => {
        const { geometry, isLineSegments } = o as unknown as {
          geometry?: BufferGeometry;
          isLineSegments?: true;
        };
        if (geometry && !isLineSegments) out.push(geometry.getAttribute('position').array);
      });
      return out;
    };
    const first = scene(solids);
    const [list, shapes] = [drawList(first), arrays(first)];
    first.dispose();
    const again = scene(solids);
    expect(shapes.length).toBe(3);
    expect(arrays(again).every((a, i) => a === shapes[i])).toBe(true);
    expect(drawList(again)).toEqual(list);
    const moved = scene([box('a', 0), box('b', 5000), solids[2] as Solid]);
    const fresh: Solid[] = [box('a', 0), box('b', 5000), { ...tri('c', 0), round: true }];
    expect(drawList(moved)).toEqual(drawList(scene(fresh)));
  });

  it('změna tvaru jednoho prvku vymění jen jeho, vzdálený zůstane; soused dostane jen nové hrany', () => {
    // Nižší soused: hrany, které zakryje delší „a“, zmizí.
    const ring = [
      [1000, 200],
      [2000, 200],
      [2000, 800],
      [1000, 800],
      [1000, 200],
    ] as [number, number][];
    const low = box('b', 1000, { slabs: [{ z0: 200, z1: 800, shape: [[ring]] }] });
    const s = scene([box('a', 0), low, box('daleko', 9000)]);
    const before = drawnOf(s);
    s.setContent([box('a', 0, {}, 1500), low, box('daleko', 9000)], [], []);
    const now = drawnOf(s);
    expect(rebuiltOwners(before, now)).toEqual(['a', 'b']);
    const faces = (list: typeof now) => list.filter((o) => o.type === 'Mesh' && o.userData.elementId === 'b');
    expect(faces(now)[0]?.geometry).toBe(faces(before)[0]?.geometry);
    expect(drawList(s)).toEqual(drawList(scene([box('a', 0, {}, 1500), low, box('daleko', 9000)])));
  });

  it('soused, kterému hrany vyjdou stejně, nedostane nic', () => {
    const s = scene([box('a', 0), box('b', 1000)]);
    const before = drawnOf(s);
    s.setContent([box('a', -500, {}, 1500), box('b', 1000)], [], []);
    expect(rebuiltOwners(before, drawnOf(s))).toEqual(['a']);
  });

  it('změna barvy vymění jen materiál, starý se uvolní', () => {
    const s = scene([box('a', 0), box('b', 5000, { color: '#112233' })]);
    const before = drawnOf(s);
    const freed = vi.spyOn(Material.prototype, 'dispose');
    s.setContent([box('a', 0), box('b', 5000, { color: '#445566' })], [], []);
    expect(rebuiltOwners(before, drawnOf(s))).toEqual([]);
    expect(freed).toHaveBeenCalledTimes(2); // plocha a čára původní barvy
    expect(drawList(s)).toEqual(drawList(scene([box('a', 0), box('b', 5000, { color: '#445566' })])));
  });

  it('vzhled scény (režim, řez, stíny, motiv) nechá tvary; Skica vymění jen hrany', () => {
    const solids = [box('a', 0), tri('b', 0)];
    const s = scene(solids);
    const looks: Look[] = [
      { ...DEFAULT_LOOK, mode: 'white', shadows: true },
      { ...DEFAULT_LOOK, clip: [new Plane(new Vector3(0, 0, 1), -1)] },
      { ...DEFAULT_LOOK, mode: 'hidden-lines', background: '#000000', ink: '#ffffff' },
      { ...DEFAULT_LOOK, mode: 'sketch' },
      DEFAULT_LOOK,
    ];
    for (const look of looks) {
      const faces = drawnOf(s).filter((o) => o.type === 'Mesh');
      s.setLook(look);
      const now = drawnOf(s).filter((o) => o.type === 'Mesh');
      expect(rebuiltOwners(faces, now)).toEqual([]);
      expect(drawList(s)).toEqual(drawList(scene(solids, look)));
    }
  });

  it('povrchy a spáry se vymění jen změněné; mimo své režimy zmizí', () => {
    const s = scene([box('a', 0)]);
    s.setContent([box('a', 0)], [sheet('p1', 1), sheet('p2', 2)], [joint('p1', 1), joint('p2', 2)]);
    const before = drawnOf(s);
    s.setContent(
      [box('a', 0)],
      [sheet('p1', 1, '#00ff00'), sheet('p2', 3)],
      [joint('p1', 1), joint('p2', 4)],
    );
    expect(rebuiltOwners(before, drawnOf(s))).toEqual(['p2']);
    s.setLook({ ...DEFAULT_LOOK, mode: 'wireframe' });
    expect(drawnOf(s).some((o) => o.userData.sheet || o.userData.joint)).toBe(false);
  });

  it('výběr zůstane i na vyměněné síti a po změně vzhledu', () => {
    const selected = new MeshLambertMaterial({ color: '#0000ff' });
    const s = new GpuScene(selected);
    s.setContent([box('a', 0), box('b', 5000)], [], []);
    s.setSelection(['a']);
    s.setContent([box('a', 100), box('b', 5000)], [], []);
    s.setLook({ ...DEFAULT_LOOK, mode: 'white' });
    const marked = drawnOf(s).filter((o) => o.material === selected);
    expect(marked.map((o) => o.userData.elementId)).toEqual(['a']);
    s.setSelection([]);
    expect(drawnOf(s).some((o) => o.material === selected)).toBe(false);
  });

  it('pořadí kreslení je podle obsahu, ne podle vzniku (průhledné plochy se skládají stejně)', () => {
    const glass = { opacity: 0.35, color: '#88ccff' };
    const [a, b, c] = [box('a', 0, glass), box('b', 500, glass), box('c', 900)];
    const s = scene([a!, c!]);
    s.setContent([b!, a!, c!], [], []);
    s.setContent([c!, b!, a!], [], []);
    expect(drawList(s)).toEqual(drawList(scene([c!, b!, a!])));
  });

  it('po sto změnách se uvolní všechno kromě toho, co scéna drží; dispose uvolní zbytek', () => {
    const freed = new Set<unknown>();
    const seen = new Set<unknown>();
    vi.spyOn(BufferGeometry.prototype, 'dispose').mockImplementation(function (this: BufferGeometry) {
      freed.add(this);
    });
    vi.spyOn(Material.prototype, 'dispose').mockImplementation(function (this: Material) {
      freed.add(this);
    });
    const selected = new MeshLambertMaterial();
    const s = new GpuScene(selected);
    const note = () => drawnOf(s).forEach((o) => [o.geometry, o.material].forEach((x) => seen.add(x)));
    for (let i = 0; i < 100; i++) {
      const color = `#0000${(16 + i).toString(16)}`;
      const solids = [box('a', i), box('b', 5000, { color }), ...(i % 3 ? [tri('c', i)] : [])];
      s.setContent(solids, i % 2 ? [sheet('p', i)] : [], [joint('p', i % 5)]);
      if (i % 10 === 0) s.setLook({ ...DEFAULT_LOOK, mode: i % 20 ? 'white' : 'materials' });
      note();
    }
    const live = new Set(drawnOf(s).flatMap((o) => [o.geometry, o.material] as unknown[]));
    expect([...seen].filter((x) => !freed.has(x)).length).toBe(live.size);
    expect(s.counts.geometries + s.counts.materials).toBe(live.size);
    s.dispose();
    expect([...seen].every((x) => freed.has(x))).toBe(true);
    expect(s.counts).toEqual({ geometries: 0, materials: 0 });
  });
});
