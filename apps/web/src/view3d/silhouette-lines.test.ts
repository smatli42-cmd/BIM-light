// Silueta oblých těles ve 3D (STAV-tvary-3d S): hrany pro shader tvoří z každého směru uzavřený obrys, scéna je
// drží vedle obrysových hran a při otáčení ani změně vzhledu je nepočítá znovu. Shader sám hlídá e2e koupelna-3d.
import { describe, expect, it } from 'vitest';
import { buildSample, findSample, itemSolids, meshBuffers } from '@bim-light/core';
import { LineBasicMaterial, MeshLambertMaterial, type BufferGeometry } from 'three';
import { sequentialIds } from '../../../../packages/core/src/ids/index.ts';
import { sphere } from '../../../../packages/core/src/testing/mesh-shapes.ts';
import { drawList, drawnOf } from '../testing/scene-snapshot.ts';
import { clipSolids } from './clip.ts';
import { GpuScene } from './gpu-scene.ts';
import { DEFAULT_LOOK } from './mesh.ts';
import { contourGeometry } from './silhouette-lines.ts';
import type { Solid } from './solids.ts';

const T = 'STAV-tvary-3d S';
type V = readonly [number, number, number];
const PLACE = { key: '', point: <P>(p: P) => p, dir: <P>(p: P) => p, mirror: false };
const dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** Úsečky, které ukáže shader: `eye` = oko (perspektiva), nebo směr k pozorovateli (axonometrie). */
function visible(geo: BufferGeometry, eye: V, perspective: boolean): [V, V][] {
  const at = (name: string, i: number) => {
    const a = geo.getAttribute(name);
    return [a.getX(i), a.getY(i), a.getZ(i)] as const;
  };
  const out: [V, V][] = [];
  for (let i = 0; i < geo.getAttribute('position').count; i += 2) {
    const p = at('position', i);
    const to: V = perspective ? [eye[0] - p[0], eye[1] - p[1], eye[2] - p[2]] : eye;
    if (dot(at('normal', i), to) * dot(at('normalB', i), to) <= 0) out.push([p, at('position', i + 1)]);
  }
  return out;
}

/** Volné konce čar: uzavřený obrys žádný nemá. */
function looseEnds(lines: readonly [V, V][]): string[] {
  const ends = new Map<string, number>();
  for (const p of lines.flat()) {
    const key = p.map((v) => v.toFixed(3)).join();
    ends.set(key, (ends.get(key) ?? 0) + 1);
  }
  return [...ends].filter(([, n]) => n % 2).map(([key]) => key);
}

const ball = meshBuffers(sphere(100, { x: 0, y: 0, z: 0 }), PLACE).positions;
const round = (id: string, mesh: readonly number[], more: Partial<Solid> = {}): Solid => ({
  ...{ elementId: id, materialId: null, color: '#aa8866', opacity: 1, slabs: [] },
  ...{ mesh, edges: [0, 0, 0, 100, 0, 0], round: true, ...more },
});
const contours = (s: GpuScene) => drawnOf(s).filter((o) => o.geometry.hasAttribute('normalB'));

const H = 'STAV-tvary-3d H';

describe(T, () => {
  it(`${T} 1: obrys koule je kružnice kolmá na pohled – v axonometrii velká, v perspektivě blíž k oku`, () => {
    const geo = contourGeometry([{ mesh: ball }], 1);
    const eye: V = [0.48, -0.6, 0.64];
    for (const [perspective, dist] of [
      [false, 0],
      [true, 100 / 3],
    ] as const) {
      const to = perspective ? (eye.map((v) => v * 300) as unknown as V) : eye;
      const lines = visible(geo, to, perspective);
      expect(lines.length).toBeGreaterThan(24);
      expect(looseEnds(lines)).toEqual([]);
      for (const p of lines.flat()) expect(Math.abs(dot(p, eye) - dist)).toBeLessThan(12);
    }
  });

  it(`${T} 2: každý oblý díl koupelny má z každého směru uzavřený obrys (i podél rovných zad poklopu)`, () => {
    const m = buildSample(findSample('koupelna')!, sequentialIds());
    const views: V[] = [
      [0.71, -0.69, 0.1],
      [0.5, -0.8, 0.12],
      [-0.6, -0.7, 0.31],
      [0.9, -0.41, 0.05],
      [0.13, -0.97, 0.7],
    ];
    const bad = Object.values(m.items ?? {}).flatMap((it) =>
      itemSolids(m, it).flatMap((s) => {
        if (!s.mesh) return [];
        const geo = contourGeometry([{ mesh: meshBuffers(s.mesh.local, s.mesh.place).positions }], 1);
        return views.flatMap((v) => looseEnds(visible(geo, v, false)).map((p) => `${s.boardId} ${p}`));
      }),
    );
    expect(bad).toEqual([]);
  });

  it(`${T} 3: silueta má barvu obrysových hran ve všech režimech a otáčení ani vzhled ji nepočítají znovu`, () => {
    const s = new GpuScene(new MeshLambertMaterial());
    s.setContent([round('a', ball)], [], []);
    const first = contours(s)[0]!.geometry;
    for (const mode of ['materials', 'white', 'wireframe', 'hidden-lines', 'sketch'] as const) {
      s.setLook({ ...DEFAULT_LOOK, mode });
      const lines = drawnOf(s).filter((o) => o.type === 'LineSegments');
      expect(lines).toHaveLength(2);
      expect(new Set(lines.map((o) => o.material.color.getHexString())).size).toBe(1);
      expect(contours(s)[0]!.geometry).toBe(first);
    }
    s.setSelection(['a']);
    expect(contours(s)[0]!.material).toBeInstanceOf(LineBasicMaterial);
  });

  it(`${T} 4: přírůstková scéna vymění siluetu jen změněnému kusu a výsledek je jako od nuly`, () => {
    const small = ball.map((v) => v / 2);
    const s = new GpuScene(new MeshLambertMaterial());
    s.setContent([round('a', ball), round('b', ball)], [], []);
    const [a, b] = contours(s).map((o) => o.geometry);
    const next = [round('a', ball), round('b', small)];
    s.setContent(next, [], []);
    expect(contours(s)[0]!.geometry).toBe(a);
    expect(contours(s)[1]!.geometry).not.toBe(b);
    const fresh = new GpuScene(new MeshLambertMaterial());
    fresh.setContent(next, [], []);
    expect(drawList(s)).toEqual(drawList(fresh));
    s.setContent([round('a', ball), { ...round('b', small), round: undefined } as unknown as Solid], [], []);
    expect(contours(s)).toHaveLength(1);
  });

  it(`${T} 5: těleso oříznuté kvádrem siluetu má; klik ji nevybírá`, () => {
    const box = { min: { x: 0, y: -999, z: -999 }, max: { x: 999, y: 999, z: 999 } };
    const s = new GpuScene(new MeshLambertMaterial());
    s.setContent(clipSolids([round('a', ball)], box), [], []);
    const [c] = contours(s);
    const p = c!.geometry.getAttribute('position');
    expect(Math.min(...Array.from({ length: p.count }, (_, i) => p.getX(i)))).toBeGreaterThanOrEqual(0);
    const hits: unknown[] = [];
    c!.raycast(null as never, hits as never);
    expect(hits).toEqual([]);
  });

  it(`${H} 4: zaoblená hrana je vidět, jen když obě plochy koukají k pozorovateli – jinak ji kreslí obrys`, () => {
    // Okraj nádoby: hrana po ose x, plocha nahoru a stěna dovnitř (y+).
    const rounded = [0, 0, 0, 100, 0, 0, 0, 0, 1, 0, 1, 0];
    const geo = contourGeometry([{ mesh: [], rounded }], 1);
    expect(visible(geo, [0, 0.6, 0.8], false)).toHaveLength(1);
    expect(visible(geo, [0, -0.6, 0.8], false)).toHaveLength(0);
  });

  it(`${H} 3: obrys schovaný uvnitř jiného dílu se nekreslí, ani po ořezu kvádrem`, () => {
    const all = contourGeometry([{ mesh: ball }], 1).getAttribute('position').count;
    const buried = Array.from({ length: ball.length / 3 }, (_, i) => ball.slice(3 * i, 3 * i + 3))
      .filter(([, , z]) => z! < 0)
      .flat();
    expect(contourGeometry([{ mesh: ball, buried }], 1).getAttribute('position').count).toBeLessThan(
      all * 0.6,
    );
    const box = { min: { x: 0, y: -999, z: -999 }, max: { x: 999, y: 999, z: 999 } };
    const s = new GpuScene(new MeshLambertMaterial());
    s.setContent(clipSolids([round('a', ball, { buried })], box), [], []);
    const p = contours(s)[0]!.geometry.getAttribute('position');
    const low = Array.from({ length: p.count }, (_, i) => i).filter(
      (i) => p.getZ(i) < -0.03 && p.getX(i) > 0.02,
    );
    expect(low).toEqual([]);
  });
});
