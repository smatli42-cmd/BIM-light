// Revize 2026-12-24: ovládání 3D okna – Esc, procházka, kamera, první klik Trámu, tažení úchytů, terén
// (docs/revize/2026-12-24-rozhrani.md, RR-78 až RR-94).
import type { Id } from '@bim-light/core';
import { Box3, type Material, Plane, Vector3 } from 'three';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { escapeKey } from '../interaction/keyboard.ts';
import { beamPlaceDefaults } from '../session/beam-place-defaults.ts';
import type { Session } from '../session/session.ts';
import { sampleSession } from '../testing/section-driver.ts';
import { beam3DClick, beam3DEscape } from './beam-3d.ts';
import { CameraRig } from './camera-rig.ts';
import { installHandles } from './handles.ts';
import { DEFAULT_LOOK } from './mesh.ts';
import { tab3D, tool3DTabbed, track3D } from './tab-3d.ts';
import { type TerrainContent, TerrainLayer } from './terrain-layer.ts';
import type { Viewer } from './viewer.ts';
import { Walk } from './walk.ts';

type Fire = (e: Record<string, unknown>) => void;

/** Posluchače události bez prohlížeče: `fire` zavolá všechny a vrátí, zda někdo klávesu použil. */
function events() {
  const on = new Map<string, Set<Fire>>();
  const of = (t: string) => on.get(t) ?? on.set(t, new Set()).get(t)!;
  return {
    addEventListener: (t: string, f: Fire) => void of(t).add(f),
    removeEventListener: (t: string, f: Fire) => void of(t).delete(f),
    count: () => [...on.values()].reduce((n, l) => n + l.size, 0),
    fire(t: string, props: Record<string, unknown> = {}) {
      let used = false;
      const stop = () => (used = true);
      const base = {
        stopImmediatePropagation: stop,
        stopPropagation() {},
        preventDefault: stop,
        target: null,
      };
      for (const f of [...of(t)]) f({ button: 0, clientX: 0, clientY: 0, ...base, ...props });
      return used;
    },
  };
}

const canvasOf = () => {
  const e = events();
  const el = { ...e, style: {}, clientWidth: 400, clientHeight: 300, getRootNode: () => e, ownerDocument: e };
  return { e, el: el as unknown as HTMLCanvasElement };
};

let win: ReturnType<typeof events>;
beforeEach(() => {
  win = events();
  vi.stubGlobal('window', win);
  vi.stubGlobal('requestAnimationFrame', () => 1);
  vi.stubGlobal('cancelAnimationFrame', () => {});
});
afterEach(() => void vi.unstubAllGlobals());

describe('revize rozhraní 2026-12-24: 3D okno', () => {
  it('základy 6, 15: Esc ve 3D místo jediného půdorysu ukončí nástroj i výběr (RR-78)', () => {
    const s = sampleSession('rezy-uchopy');
    s.setTool('beam');
    escapeKey(s);
    expect(s.tool.id).toBe('select');
    s.selection.only('wallIds', [Object.keys(s.model.elements)[0]!]);
    escapeKey(s);
    expect(s.selection.empty).toBe(true);
  });

  it.each(['axonometric', 'perspective'] as const)(
    'nahled-3d: „Zobrazit výběr“ malého kusu – kus i zbytek stavby leží mezi rovinami kamery (RR-79, %s)',
    (projection) => {
      const rig = new CameraRig(canvasOf().el, () => {});
      rig.setProjection(projection);
      rig.fit(new Box3(new Vector3(0, 0, 0), new Vector3(0.4, 0.4, 0.4)));
      const c = rig.camera;
      const depth = c.position.distanceTo(new Vector3(0.2, 0.2, 0.2));
      expect(c.near).toBeLessThan(depth);
      expect(c.far).toBeGreaterThan(depth + 50);
    },
  );

  const walking = () => {
    const { e, el } = canvasOf();
    const walk = new Walk(
      new CameraRig(el, () => {}),
      el,
      () => {},
      () => {},
    );
    walk.start(0);
    return { walk, canvas: e };
  };
  const input = { tagName: 'INPUT', type: 'text' };

  it('nahled-3d: procházka nebere písmena psaná do pole ani zkratky (RR-80)', () => {
    walking();
    expect(win.fire('keydown', { key: 'w' })).toBe(true);
    expect(win.fire('keydown', { key: 's', target: input })).toBe(false);
    expect(win.fire('keydown', { key: 's', ctrlKey: true })).toBe(false);
  });

  it('nahled-3d: po přepnutí do jiného programu se chůze zastaví (RR-81)', () => {
    const frames: ((t: number) => void)[] = [];
    vi.stubGlobal('requestAnimationFrame', (f: (t: number) => void) => frames.push(f));
    walking();
    win.fire('keydown', { key: 'w' });
    win.fire('blur');
    frames.shift()!(100);
    expect(frames).toHaveLength(0);
  });

  it('nahled-3d: konec procházky uprostřed rozhlížení kameru dál neotáčí (RR-81)', () => {
    const { walk, canvas } = walking();
    canvas.fire('pointerdown');
    walk.stop();
    const move = vi.spyOn(walk as unknown as { look(): void }, 'look');
    win.fire('pointermove', { clientX: 50 });
    expect(move).not.toHaveBeenCalled();
  });
});

describe('revize rozhraní 2026-12-24: nástroje ve 3D', () => {
  const start = () => {
    const s = sampleSession('dum-podkrovi');
    s.setTool('beam');
    beamPlaceDefaults(s).method = 'collar';
    const beam = Object.values(s.model.elements).find((e) => e.category === 'beam')!.id;
    beam3DClick(s, [{ id: beam, point: { x: 0, y: 0, z: 0 }, normal: null }], null);
    return s;
  };

  it('pravidla-interakce / krov ve 3D: první klik nepřežije změnu metody ani nástroje (RR-82)', () => {
    expect(beam3DEscape(start())).toBe(true);
    const other = start();
    beamPlaceDefaults(other).method = 'trimmer';
    expect(beam3DEscape(other)).toBe(false);
    const again = start();
    again.setTool('select');
    again.setTool('beam');
    expect(beam3DEscape(again)).toBe(false);
  });

  it('skupiny-rozbor 19: Spojit ve 3D – klik použije kandidáta zvoleného Tabem (RR-94)', () => {
    const s: Session = sampleSession('dum-podkrovi');
    const ids = Object.values(s.model.elements)
      .filter((e) => e.category === 'beam')
      .slice(0, 2)
      .map((e) => e.id) as Id[];
    s.setTool('join');
    track3D(s, { pickAll: () => ids } as unknown as Viewer, { x: 10, y: 10 });
    expect(tab3D(s)).toBe(true);
    const tabbed = tool3DTabbed(s);
    expect(ids).toContain(tabbed);
    expect(s.selection.empty).toBe(true);
  });

  it('standard-rucni-kresleni: Esc zruší tažení ořezového kvádru a puštění myši už nic nezapíše (RR-91)', () => {
    const { e, el } = canvasOf();
    const box = { min: { x: 0, y: 0, z: 0 }, max: { x: 1, y: 1, z: 1 } };
    const set = vi.fn();
    const done = vi.fn();
    const v = {
      canvas: Object.assign(el, { getBoundingClientRect: () => ({ width: 400, height: 300 }) }),
      walk: { active: false },
      cut: { value: null, handle: null },
      gizmo: { value: box, dragged: () => ({ ...box, moved: true }) },
      handleAt: () => 'x1',
      setBox: set,
      onBoxChange: done,
    };
    installHandles(v as unknown as Viewer);
    e.fire('pointerdown', { offsetX: 1, offsetY: 1 });
    win.fire('pointermove', { clientX: 20 });
    expect(win.fire('keydown', { key: 'Escape' })).toBe(true);
    expect(set).toHaveBeenLastCalledWith(box);
    win.fire('pointerup');
    expect(done).not.toHaveBeenCalled();
    expect(win.count()).toBe(0);
  });

  it('navrh-teren T1a: tažení roviny řezu terén jen ořízne, znovu ho nestaví (RR-92)', () => {
    const tri = [0, 0, 0, 1000, 0, 0, 0, 1000, 0];
    const none = { contours: [], mainContours: [], parcels: [] };
    const layer = new TerrainLayer(() => {});
    layer.setLook(DEFAULT_LOOK);
    layer.set({
      shape: { top: tri, normals: [0, 0, 1, 0, 0, 1, 0, 0, 1], soil: tri, ...none },
      colors: { surface: '#88aa66', soil: '#aa8866', contour: '#555555', parcel: '#333333', opacity: 1 },
      photo: null,
      contours: false,
      parcels: false,
    } as unknown as TerrainContent);
    const before = layer.surfaces[0];
    const plane = new Plane(new Vector3(1, 0, 0), 0);
    layer.setLook({ ...DEFAULT_LOOK, clip: [plane] });
    expect(layer.surfaces[0]).toBe(before);
    expect((before!.material as Material).clippingPlanes).toEqual([plane]);
  });
});
