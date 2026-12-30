// Revize okna 3D 30. 12. 2026 (docs/revize/2026-12-30-vzhled-a-3d.md): návrat grafické karty a ořez výběru.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Box3, Vector3, type Mesh, type MeshLambertMaterial } from 'three';
import type { Solid } from '@bim-light/core/solids-3d';
import type { Session } from '../session/session.ts';
import { cutPlaneFor } from './Cut3D.tsx';
import { Viewer } from './viewer.ts';

const drawn = vi.hoisted(() => ({ frames: 0, ratio: 0 }));
const R = 'revize 2026-12-30-vzhled-a-3d';

vi.mock('three', async (load) => ({
  ...(await load<typeof import('three')>()),
  WebGLRenderer: class {
    shadowMap = {};
    setPixelRatio(k: number) {
      drawn.ratio = k;
    }
    setOpaqueSort() {}
    setTransparentSort() {}
    setSize() {}
    render() {
      drawn.frames++;
    }
    dispose() {}
    forceContextLoss() {}
  },
}));

const ring = [
  [0, 0],
  [1000, 0],
  [1000, 1000],
  [0, 1000],
  [0, 0],
] as [number, number][];
const BOX: Solid = {
  elementId: 'a',
  materialId: null,
  color: '#aa8866',
  opacity: 1,
  slabs: [{ z0: 0, z1: 1000, shape: [[ring]] }],
};

/** Prohlížeč na plátně, které posílá události jako prohlížeč. */
function open() {
  const root = new EventTarget();
  const canvas = Object.assign(new EventTarget(), {
    style: {},
    clientWidth: 400,
    clientHeight: 300,
    getRootNode: () => root,
    ownerDocument: root,
  });
  const win = Object.assign(new EventTarget(), { devicePixelRatio: 1 });
  vi.stubGlobal('window', win);
  vi.stubGlobal('requestAnimationFrame', (f: () => void) => (f(), 0));
  vi.stubGlobal('cancelAnimationFrame', () => {});
  const v = new Viewer(canvas as unknown as HTMLCanvasElement, {
    background: '#ffffff',
    selection: '#0000ff',
  });
  return { v, canvas, win };
}

afterEach(() => void vi.unstubAllGlobals());

describe(`${R}: okno 3D`, () => {
  it(`${R}: po návratu grafické karty se okno samo překreslí a ohlásí to`, () => {
    const { v, canvas } = open();
    const seen: boolean[] = [];
    v.onLost = (lost) => seen.push(lost);
    canvas.dispatchEvent(new Event('webglcontextlost'));
    const before = drawn.frames;
    canvas.dispatchEvent(new Event('webglcontextrestored'));
    expect(drawn.frames).toBeGreaterThan(before);
    v.dispose();
    canvas.dispatchEvent(new Event('webglcontextlost'));
    expect(seen).toEqual([true, false]);
  });

  it(`${R}: vybraný prvek ořízne rovina řezu stejně jako ostatní`, () => {
    const { v } = open();
    v.setSolids([BOX]);
    v.setSelection(['a']);
    v.setCut({ origin: { x: 500, y: 0, z: 0 }, normal: { x: 1, y: 0, z: 0 } }, true);
    const mesh = v.root.children[0]!.children[0] as Mesh<never, MeshLambertMaterial>;
    expect(mesh.material.clippingPlanes).toHaveLength(1);
    v.setCut(null);
    expect(mesh.material.clippingPlanes).toHaveLength(0);
  });

  it(`${R}: rovina řezu míří na střed stavby, i když je terén jinde`, () => {
    const { v } = open();
    v.setSolids([BOX]);
    vi.spyOn(v.terrain, 'bounds').mockReturnValue(new Box3(new Vector3(0, 0, -5), new Vector3(300, 300, 0)));
    const s = { model: { storeys: {} }, storeyId: '' } as unknown as Session;
    const mid = { x: 500, y: 500 };
    expect(cutPlaneFor(s, v, 'vertical')?.origin).toMatchObject(mid);
    expect(cutPlaneFor(s, v, 'horizontal')?.origin).toMatchObject(mid);
  });

  it(`${R}: na jiném monitoru se okno kreslí v jeho rozlišení`, () => {
    const { v, win } = open();
    win.devicePixelRatio = 2;
    v.resize(400, 300);
    expect(drawn.ratio).toBe(2);
  });
});
