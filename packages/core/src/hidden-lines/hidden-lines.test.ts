// Čárová kresba 3D těles na zkušebních kvádrech (3D pohled na výkrese, akceptační list 3–6).
import { describe, expect, it } from 'vitest';
import { fitCamera, DIRECTION_3D, type Direction3d } from '../view-3d/camera.ts';
import type { CutPlane3d, Projection3d } from '../view-3d/types.ts';
import { lineChains, lineField, projectorOf, visibleRegions, soupBox } from './index.ts';
import type { LineBody, LineScene } from './types.ts';

type P = readonly [number, number, number];

/** Kvádr jako síť (12 trojúhelníků, normály ven). */
export function boxMesh([x0, y0, z0]: P, [x1, y1, z1]: P): number[] {
  const v = (i: number): P => [i & 1 ? x1 : x0, i & 2 ? y1 : y0, i & 4 ? z1 : z0];
  const quads = [
    [0, 2, 3, 1],
    [4, 5, 7, 6],
    [0, 1, 5, 4],
    [2, 6, 7, 3],
    [0, 4, 6, 2],
    [1, 3, 7, 5],
  ] as const;
  return quads.flatMap(([a, b, c, d]) => [a, b, c, a, c, d].flatMap((i) => v(i)));
}

const box = (a: P, b: P, more: Partial<LineBody> = {}): LineBody => ({
  mesh: boxMesh(a, b),
  edges: [],
  group: 'zdivo',
  ...more,
});

type XY = readonly [number, number];

/** Hranol nad vypuklým mnohoúhelníkem (proti směru hodin). */
function prism(shape: readonly XY[], height: number): LineBody {
  const [cx, cy] = shape[0] as XY;
  const mesh = shape.flatMap(([x, y], i) => {
    const [X, Y] = shape[(i + 1) % shape.length] as XY;
    const side = [x, y, 0, X, Y, 0, X, Y, height, x, y, 0, X, Y, height, x, y, height];
    if (i === 0 || i === shape.length - 1) return side;
    return [...side, cx, cy, 0, X, Y, 0, x, y, 0, cx, cy, height, x, y, height, X, Y, height];
  });
  return { mesh, edges: [], group: 'keramika' };
}

const ring = (n: number, r: number, far: number): XY[] =>
  Array.from({ length: n }, (_, i) => {
    const a = (2 * Math.PI * i) / n;
    return [far + r * Math.cos(a), far + r * Math.sin(a)];
  });

interface Options {
  readonly from?: Direction3d;
  readonly projection?: Projection3d;
  readonly planes?: readonly CutPlane3d[];
  readonly unit?: number;
}

function sceneOf(bodies: readonly LineBody[], o: Options = {}): LineScene {
  const projection = o.projection ?? 'axonometric';
  const all = { min: { x: 0, y: 0, z: 0 }, max: { x: 4000, y: 4000, z: 3000 } };
  const camera = fitCamera(all, DIRECTION_3D[o.from ?? 'south-east'].from, projection);
  return {
    bodies,
    projector: projectorOf(camera, projection, 200),
    unit: projection === 'perspective' ? 1 : (o.unit ?? 100),
    planes: o.planes ?? [],
    fillOf: (_, cut) => (cut ? 'řez' : null),
  };
}

const length = (points: readonly { x: number; y: number }[], closed: boolean) =>
  points.reduce((s, p, i) => {
    const q = points[i + 1] ?? (closed ? points[0] : undefined);
    return q ? s + Math.hypot(q.x - p.x, q.y - p.y) : s;
  }, 0);

function drawn(bodies: readonly LineBody[], o: Options = {}) {
  const chains = lineChains(sceneOf(bodies, o), () => '');
  const sum = (cls: string) =>
    Math.round(chains.filter((c) => c.cls === cls).reduce((s, c) => s + length(c.points, c.closed), 0));
  return { chains, inner: sum('inner'), outline: sum('outline'), cut: sum('cut'), layer: sum('layer') };
}

/** Izometrie zkrátí každou hranu ve směru osy stejně. */
const ISO = Math.sqrt(2 / 3);

describe('3D pohled na výkrese 4: viditelné hrany a obrysy', () => {
  it('krychle v axonometrii: obrys šest hran, uvnitř tři, zadní tři se nekreslí', () => {
    const d = drawn([box([0, 0, 0], [1000, 1000, 1000])]);
    expect(d.outline).toBe(Math.round(6000 * ISO));
    expect(d.inner).toBe(Math.round(3000 * ISO));
    expect(d.chains.filter((c) => c.cls === 'outline')).toHaveLength(1);
    expect(d.chains.find((c) => c.cls === 'outline')?.closed).toBe(true);
  });

  it('zepředu je krychle jen obdélník, hrany za sebou se nekreslí dvakrát', () => {
    const d = drawn([box([0, 0, 0], [1000, 1000, 500])], { from: 'front' });
    expect(d).toMatchObject({ outline: 3000, inner: 0 });
  });

  it('co stojí za jiným tělesem, se nekreslí; co vyčnívá, začíná přesně na jeho obrysu', () => {
    const wall = box([0, 0, 0], [3000, 200, 1000]);
    const behind = box([500, 1000, 0], [1500, 2000, 800], { group: 'dřevo' });
    expect(drawn([wall, behind], { from: 'front' })).toMatchObject(drawn([wall], { from: 'front' }));
    const tall = box([500, 1000, 0], [1500, 2000, 1600], { group: 'dřevo' });
    const d = drawn([wall, tall], { from: 'front' });
    // Obrys jde kolem obou, styk (vršek zdi před skříní) je zlom.
    expect(d).toMatchObject({ outline: 2 * (3000 + 1600), inner: 1000 });
  });

  it('spára mezi díly téhož materiálu v jedné rovině není vidět, mezi různými materiály ano', () => {
    const a = box([0, 0, 0], [1000, 300, 1000]);
    const same = box([1000, 0, 0], [2000, 300, 1000]);
    const other = { ...same, group: 'dřevo' };
    const whole = drawn([box([0, 0, 0], [2000, 300, 1000])]);
    expect(drawn([a, same])).toMatchObject({ inner: whole.inner, outline: whole.outline });
    expect(drawn([a, other]).inner).toBeGreaterThan(whole.inner + 1000 * ISO);
    // Dílce nábytku mají vlastní spáry i z jednoho materiálu.
    const parts = [a, same].map((b) => ({ ...b, keepEdges: true }));
    expect(drawn(parts).outline).toBe(whole.outline);
  });

  it('průnik dvou těles dostane čáru, i když tam žádné hrana nemá', () => {
    const slab = box([0, 0, 0], [3000, 3000, 200]);
    const post = box([1000, 1000, -1000], [1300, 1300, 2000]);
    const d = drawn([slab, post], { from: 'south-east' });
    const only = drawn([slab]).inner + drawn([post]).inner;
    // Dvě přivrácené strany sloupku dole na desce (2 × 300), spodní část sloupku deska částečně zakryje.
    expect(d.inner).toBeGreaterThan(only - 1200 * ISO);
    const foot = d.chains.filter(
      (c) => c.points.length === 3 && Math.abs(length(c.points, false) - 600 * ISO) < 1,
    );
    expect(foot).toHaveLength(1);
  });

  it('přes sklo je vidět, co je za ním, a okno proti obloze nemá tlustý obrys', () => {
    const glass = box([0, 0, 0], [2000, 20, 1000], { group: 'sklo', clear: true });
    const behind = box([500, 1000, 200], [1000, 1500, 700], { group: 'dřevo' });
    const d = drawn([glass, behind], { from: 'front' });
    expect(d.inner).toBe(2000);
  });

  it('oblý obrys daleko od středu obrazu je souvislý (slučování čar neubere kusy vedle sebe)', () => {
    const [n, r, far] = [48, 400, 20000];
    const at = (i: number, z: number) => {
      const a = (2 * Math.PI * i) / n;
      return [far + r * Math.cos(a), far + r * Math.sin(a), z];
    };
    const mesh = Array.from({ length: n }, (_, i) => {
      const [a, b, c, d] = [at(i, 0), at(i + 1, 0), at(i + 1, 900), at(i, 900)];
      const [low, top] = [
        [far, far, 0],
        [far, far, 900],
      ];
      return [a, b, c, a, c, d, low, b, a, top, d, c].flat() as number[];
    }).flat();
    const d = drawn([{ mesh, edges: [], group: 'keramika' }]);
    const outline = d.chains.filter((c) => c.cls === 'outline' && c.closed);
    expect(outline).toHaveLength(1);
    // Dva svislé kraje pláště a obvod elipsy (vršek a spodek po půlkách).
    const b = r * Math.sqrt(1 / 3);
    const ellipse = Math.PI * (3 * (r + b) - Math.sqrt((3 * r + b) * (r + 3 * b)));
    const all = length(outline[0]?.points ?? [], true);
    expect(Math.abs(all - (ellipse + 2 * 900 * ISO))).toBeLessThan(10);
  });

  it('drobné fasety oblého tvaru: žádná část obrysu se neztratí', () => {
    const whole = Math.PI * 2 * 90 * 0.8 + 2 * 400 * ISO;
    for (const n of [120, 200, 300]) {
      const { chains } = drawn([prism(ring(n, 90, 5000), 400)]);
      const outline = chains.filter((c) => c.cls === 'outline');
      expect(Math.abs(outline.reduce((s, c) => s + length(c.points, c.closed), 0) - whole)).toBeLessThan(20);
    }
  });

  it('ploška viděná skoro hranou nezakryje obrys, který na ni navazuje', () => {
    const shape: XY[] = [
      [0, 0],
      [1000, 0],
      [1000.0018, 0.8],
      [900, 50],
      [0, 50],
    ];
    expect(drawn([prism(shape, 700)], { from: 'front' }).outline).toBe(2 * (1000 + 700));
  });

  it('hrana skla opřeného o stěnu je vidět', () => {
    const wall = box([0, 0, 0], [3000, 200, 2000]);
    const pane = box([1000, -800, 0], [1008, 0, 1500], { group: 'sklo', clear: true });
    const plain = drawn([wall]).inner;
    const own = (3 * 800 + 2 * 1500) * ISO;
    expect(drawn([wall, pane]).inner).toBeGreaterThan(plain + own - 100);
  });

  it('perspektiva: bližší hrana je delší a kresba nepřesáhne rámeček', () => {
    const { chains } = drawn([box([0, 0, 0], [4000, 4000, 3000])], { projection: 'perspective' });
    const xs = chains.flatMap((c) => c.points.map((p) => p.x));
    expect(Math.max(...xs)).toBeLessThanOrEqual(100);
    expect(Math.min(...xs)).toBeGreaterThanOrEqual(-100);
    expect(chains.some((c) => c.cls === 'outline' && c.closed)).toBe(true);
  });
});

describe('3D pohled na výkrese 6: řez a ořez', () => {
  const plane: CutPlane3d = { origin: { x: 0, y: 0, z: 0 }, normal: { x: 0, y: 1, z: 0 } };
  const a = box([0, 0, 0], [1000, 500, 1000]);
  const b = box([1000, 0, 0], [1400, 500, 1000], { group: 'izolace' });

  it('řezná plocha má silný obrys a mezi vrstvami tenkou čáru', () => {
    const d = drawn([a, b], { planes: [plane] });
    expect(d.layer).toBe(Math.round(1000 * ISO));
    expect(d.cut + d.outline).toBeGreaterThan((1400 + 1000) * ISO);
  });

  it('výplň řezné plochy je jeden mnohoúhelník přesně na jejím obrysu', () => {
    const scene = sceneOf([a, b], { planes: [plane], from: 'front' });
    const field = lineField(scene);
    const chains = lineChains(scene, () => '', field);
    const regions = visibleRegions(field, scene, soupBox(field.soup), chains);
    expect(regions).toHaveLength(1);
    const xs = regions[0]?.points.map((p) => Math.round(p.x)) ?? [];
    expect(Math.max(...xs) - Math.min(...xs)).toBe(1400);
    expect(regions[0]?.key).toBe('řez');
  });
});

describe('3D pohled na výkrese 5: barevné plochy', () => {
  it('rozhraní dvou povrchů na jedné stěně (sokl a malba) je rovné, i když tam čára není', () => {
    const wall = box([0, 0, 0], [3000, 200, 2500]);
    const face = (z0: number, z1: number): LineBody => {
      const [a, b, c, d] = [
        [0, -0.5, z0],
        [3000, -0.5, z0],
        [3000, -0.5, z1],
        [0, -0.5, z1],
      ] as const;
      return { mesh: [a, b, c, a, c, d].flat(), edges: [], group: `${z0}`, sheet: true };
    };
    const base = sceneOf([wall, face(0, 137), face(137, 2500)]);
    const scene: LineScene = { ...base, fillOf: (i) => ['zeď', 'sokl', 'malba'][i] ?? null };
    const field = lineField(scene);
    const chains = lineChains(scene, () => '', field);
    const regions = visibleRegions(field, scene, soupBox(field.soup), chains);
    // Rohy zdi a sokl na jejích krajích; odchylka do 0,1 mm papíru.
    const corners = [137, 2500].flatMap((z) => [0, 3000].map((x) => [x, -0.5, z]));
    const at = new Float64Array(3);
    for (const p of regions.find((r) => r.key === 'malba')?.points ?? []) {
      const off = corners.map(([x = 0, y = 0, z = 0]) => {
        scene.projector.put(x, y, z, at, 0);
        return Math.hypot((at[0] as number) - p.x, (at[1] as number) - p.y);
      });
      expect(Math.min(...off)).toBeLessThan(10);
    }
    expect(regions.map((r) => r.key)).toContain('malba');
  });
});

describe('doplněk PDF vrstvy: každá čára a plocha patří jednomu prvku', () => {
  const ids = (list: readonly LineBody[], chains: readonly { body: number }[]) =>
    new Set(chains.map((c) => list[c.body]?.owner));

  it('hrana, kterou mají dva prvky, patří tomu, jehož plocha je blíž kameře – v obou pořadích těles', () => {
    const step = box([0, 0, 0], [1000, 1000, 300], { owner: 'stupeň' });
    const wall = box([0, 1000, 300], [1000, 2000, 1300], { owner: 'stěna', group: 'omítka' });
    for (const list of [
      [step, wall],
      [wall, step],
    ]) {
      const { chains } = drawn(list);
      const at = new Float64Array(3);
      sceneOf(list).projector.put(500, 1000, 300, at, 0);
      const through = chains.filter((c) =>
        c.points.some((q, i) => {
          const p = c.points[i - 1] ?? (c.closed ? c.points[c.points.length - 1] : undefined);
          if (!p) return false;
          const l = Math.hypot(q.x - p.x, q.y - p.y);
          const [x, y] = [(at[0] as number) - p.x, (at[1] as number) - p.y];
          const t = (x * (q.x - p.x) + y * (q.y - p.y)) / l;
          return Math.abs((x * (q.y - p.y) - y * (q.x - p.x)) / l) < 1 && t > 0 && t < l;
        }),
      );
      expect(through).toHaveLength(1);
      expect([...ids(list, through)]).toEqual(['stupeň']);
    }
  });

  it('obrys dvou prvků se rozdělí, roh na jejich styku zůstane ostrý a nic nechybí', () => {
    const a = box([0, 0, 0], [1000, 300, 1000], { owner: 'a' });
    const b = box([1000, 0, 0], [2000, 300, 600], { owner: 'b' });
    const free = drawn([a, b].map(({ owner: _, ...rest }) => rest));
    const both = drawn([a, b]);
    expect([...ids([a, b], both.chains)].sort()).toEqual(['a', 'b']);
    // Každé rozdělení přesáhne nejvýš o půl milimetru papíru (50 mm modelu).
    for (const k of ['outline', 'inner'] as const) {
      expect(both[k]).toBeGreaterThanOrEqual(free[k] - 1);
      expect(both[k]).toBeLessThan(free[k] + 6 * 50);
    }
  });

  it('dvě stejně barevné plochy vedle sebe jsou dva mnohoúhelníky a pod spárou je proužek téže barvy', () => {
    const list = [
      box([0, 0, 0], [1000, 300, 1000], { owner: 'a' }),
      box([1000, 0, 0], [2000, 300, 1000], { owner: 'b' }),
    ];
    const scene: LineScene = { ...sceneOf(list, { from: 'front' }), fillOf: () => 'žlutá' };
    const field = lineField(scene);
    const chains = lineChains(scene, () => '', field);
    const regions = visibleRegions(field, scene, soupBox(field.soup), chains);
    const area = (p: readonly { x: number; y: number }[]) =>
      Math.abs(
        p.reduce((s, q, i) => s + q.x * p[(i + 1) % p.length]!.y - p[(i + 1) % p.length]!.x * q.y, 0) / 2,
      );
    expect(regions).toHaveLength(3);
    const [seam, ...faces] = regions;
    expect(area(seam!.points)).toBeLessThan(1000 * 15);
    expect(faces.map((f) => list[f.body]?.owner).sort()).toEqual(['a', 'b']);
    for (const f of faces) expect(Math.abs(area(f.points) - 1e6)).toBeLessThan(2e4);
  });
});
