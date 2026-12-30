// Zavřené 3D okno: do uvolněného kontextu grafické karty se už nic nekreslí ani neplánuje.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Viewer } from './viewer.ts';

const drawn = vi.hoisted(() => ({ frames: 0, released: false }));

vi.mock('three', async (load) => ({
  ...(await load<typeof import('three')>()),
  WebGLRenderer: class {
    shadowMap = {};
    localClippingEnabled = false;
    setPixelRatio() {}
    setOpaqueSort() {}
    setTransparentSort() {}
    setSize() {}
    render() {
      if (drawn.released) throw new Error('kreslí do uvolněného kontextu');
      drawn.frames++;
    }
    dispose() {
      drawn.released = true;
    }
    forceContextLoss() {}
  },
}));

/** Plátno, které 3D prohlížeči stačí bez prohlížeče. */
const canvas = () => {
  const listen = { addEventListener() {}, removeEventListener() {} };
  return {
    ...listen,
    style: {},
    clientWidth: 400,
    clientHeight: 300,
    getRootNode: () => listen,
    ownerDocument: listen,
  } as unknown as HTMLCanvasElement;
};

afterEach(() => void vi.unstubAllGlobals());

describe('fronta 57-1: zavření 3D okna', () => {
  it('s mřížkou a čekajícím snímkem nenaplánuje další kreslení', () => {
    const waiting = new Map<number, () => void>();
    let next = 1;
    vi.stubGlobal('window', { devicePixelRatio: 1, addEventListener() {}, removeEventListener() {} });
    vi.stubGlobal('requestAnimationFrame', (f: () => void) => (waiting.set(next, f), next++));
    vi.stubGlobal('cancelAnimationFrame', (id: number) => void waiting.delete(id));
    const v = new Viewer(canvas(), { background: '#ffffff', selection: '#0000ff' });
    v.setGrid(0);
    expect(waiting.size).toBe(1);
    for (const f of [...waiting.values()]) f();
    waiting.clear();
    expect(drawn.frames).toBe(1);
    v.setSelection([]);
    v.dispose();
    v.render();
    v.setGrid(100);
    v.renderNow();
    expect(waiting.size).toBe(0);
    expect(drawn.frames).toBe(1);
  });
});

describe('revize 2026-12-30 / celý den: zavřené 3D okno nezůstane v paměti', () => {
  it('po zavření nezůstane na dokumentu žádný posluchač, i když už plátno na stránce není', () => {
    vi.stubGlobal('window', { devicePixelRatio: 1, addEventListener() {}, removeEventListener() {} });
    vi.stubGlobal('requestAnimationFrame', () => 1);
    vi.stubGlobal('cancelAnimationFrame', () => {});
    const heard = new Set<unknown>();
    const page = {
      addEventListener: (_: string, f: unknown) => void heard.add(f),
      removeEventListener: (_: string, f: unknown) => void heard.delete(f),
    };
    const el = canvas();
    el.getRootNode = () => page as unknown as Node;
    const v = new Viewer(el, { background: '#ffffff', selection: '#0000ff' });
    expect(heard.size).toBe(1);
    el.getRootNode = () => el;
    v.dispose();
    expect(heard.size).toBe(0);
  });
});
