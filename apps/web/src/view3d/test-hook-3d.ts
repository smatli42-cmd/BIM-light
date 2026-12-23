// Okno do 3D náhledu pro prohlížečové testy (Playwright): co je ve scéně a kde je prvek na stránce.
import { Box3, Vector3, type Mesh, type MeshLambertMaterial } from 'three';
import type { Camera3d } from '@bim-light/core';
import type { Session } from '../session/session.ts';
import type { Box3D } from '@bim-light/core/solids-3d';
import { active3d } from './state.ts';
import { dropTarget } from './use-appearance-drop.tsx';
import { terrainAt } from './terrain-3d.ts';
import type { Viewer } from './viewer.ts';

export interface TestHook3D {
  /** Prvky, které má 3D scéna. */
  elements(): string[];
  /** Izolované prvky (F4, Alt+I), nebo null = bez izolace. */
  only(): string[] | null;
  /** Střed prvku v px stránky. */
  pageOf(id: string): { x: number; y: number } | null;
  /** Nejvyšší bod prvku ve 3D scéně (mm nad ±0), nebo null. */
  topOf(id: string): number | null;
  /** Scéna se opravdu vykreslila (poslední snímek měl trojúhelníky). */
  drawn(): boolean;
  /** Ořezový kvádr (mm), nebo null. */
  box(): Box3D | null;
  /** Rozsah podlaží, nebo null = všechna. */
  storeys(): string[] | null;
  /** Úchyt ořezového kvádru v px stránky. */
  handleOf(axis: 'x' | 'y' | 'z', side: 'min' | 'max'): { x: number; y: number } | null;
  /** Stav prohlížeče: projekce kamery, stíny, mřížka, procházka, poloha kamery (m). */
  scene(): {
    projection: string;
    shadows: boolean;
    grid: boolean;
    walking: boolean;
    eye: number[];
    sheets: number;
    /** Sítě spár (jedna na plochu) a počet spár v nich (podle jádra). */
    jointMeshes: number;
    joints: number;
  };
  /** Kamera okna v mm modelu a její projekce. */
  camera(): Camera3d & { projection: string };
  /** Bod stránky (px), kde klik trefí prvek `id` (hledá v mřížce po 8 px), nebo null. */
  hitOf(id: string): { x: number; y: number } | null;
  /** Bod stránky (px) uprostřed zásahů plochy `face` prvku `id` puštěným povrchem (mřížka 12 px) a počet
   *  zásahů (jak velká je plocha vidět), nebo null. */
  faceHitOf(id: string, face: string): { x: number; y: number; count: number } | null;
  /** Barvy ploch přetření prvku ve 3D (#rrggbb, Rozhodl Code 23). */
  paintColors(id: string): string[];
  /** Počet zvýrazněných ploch při tažení povrchu (face-highlight.ts). */
  highlighted(): number;
  /** Úchyt roviny řezu v px stránky, nebo null. */
  cutHandle(): { x: number; y: number } | null;
  /** Terén ve scéně: nejnižší a nejvyšší bod (mm), počet čar a snímek na povrchu; null = žádný. */
  terrain(): { bottom: number; top: number; lines: number; photo: boolean } | null;
  /** Bod stránky (px), kde klik trefí terén, nebo null. */
  terrainHit(): { x: number; y: number } | null;
}

declare global {
  interface Window {
    __bim3d?: TestHook3D;
  }
}

/** Bod modelu (mm) v px plátna. */
function screenOfPoint(v: Viewer, x: number, y: number, z: number): { x: number; y: number } {
  const c = new Vector3(x, y, z).multiplyScalar(0.001).project(v.camera);
  const r = v.canvas.getBoundingClientRect();
  return { x: ((c.x + 1) / 2) * r.width, y: ((1 - c.y) / 2) * r.height };
}

/** Střed prvku v px plátna, nebo null. */
function screenOf(v: Viewer, id: string): { x: number; y: number } | null {
  const g = v.root.children.find((o) => o.userData.elementId === id);
  if (!g) return null;
  const c = new Box3().setFromObject(g).getCenter(new Vector3());
  return screenOfPoint(v, c.x * 1000, c.y * 1000, c.z * 1000);
}

/** Rozsah podlaží 3D pohledu, nebo null = všechna. */
function storeysOf(s: Session): string[] | null {
  const ids = active3d(s).storeyIds;
  return ids ? [...ids] : null;
}

/** Nejvyšší bod prvku ve 3D scéně (mm), nebo null. */
function topOf(v: Viewer, id: string): number | null {
  const g = v.root.children.find((o) => o.userData.elementId === id);
  return g ? Math.round(new Box3().setFromObject(g).max.z * 1000) : null;
}

/** Izolované prvky 3D pohledu (F4), nebo null. */
function isolated(s: Session): string[] | null {
  const t = active3d(s).temporary;
  return t?.mode === 'isolate' ? [...t.elementIds] : null;
}

/** Spáry ve scéně: počet sítí a součet spár (userData.count z view3d/joint-lines.ts). */
function jointsOf(v: Viewer): { jointMeshes: number; joints: number } {
  const lines = v.root.children.filter((g) => g.userData.joints).flatMap((g) => g.children);
  return { jointMeshes: lines.length, joints: lines.reduce((n, l) => n + (l.userData.count as number), 0) };
}

/** Body mřížky plátna po `step` px, kde platí `ok` (všechny, nebo jen první), v px stránky. */
function gridHits(v: Viewer, ok: (x: number, y: number) => boolean, step: number, all: boolean) {
  const r = v.canvas.getBoundingClientRect();
  const out: { x: number; y: number }[] = [];
  for (let y = step / 2; y < r.height; y += step)
    for (let x = step / 2; x < r.width; x += step)
      if (ok(x, y) && out.push({ x: x + r.left, y: y + r.top }) && !all) return out;
  return out;
}
const firstHit = (v: Viewer, ok: (x: number, y: number) => boolean) => gridHits(v, ok, 8, false)[0] ?? null;
/** Prostřední zásah – ne kraj plochy u hrany. */
const middleHit = (v: Viewer, ok: (x: number, y: number) => boolean) => {
  const all = gridHits(v, ok, 12, true);
  const p = all[Math.floor(all.length / 2)];
  return p ? { ...p, count: all.length } : null;
};

/** Barvy sítí přetření prvku (sheets-mesh.ts, id `paint:<prvek>|<barva>`). */
function paintColors(v: Viewer, id: string): string[] {
  const sheets = v.root.children.filter((g) => g.userData.sheets).flatMap((g) => g.children);
  return sheets
    .filter((m) => String(m.userData.sheet).startsWith(`paint:${id}|`))
    .map((m) => `#${((m as Mesh).material as MeshLambertMaterial).color.getHexString()}`);
}

/** Úchyt roviny řezu v px stránky, nebo null. */
function cutHandle(s: Session, v: Viewer): { x: number; y: number } | null {
  const c = active3d(s).cutPlane;
  if (!c) return null;
  const p = screenOfPoint(v, c.origin.x, c.origin.y, c.origin.z);
  const r = v.canvas.getBoundingClientRect();
  return { x: p.x + r.left, y: p.y + r.top };
}

function terrainOf3D(v: Viewer) {
  if (!v.terrain.shown) return null;
  const { min, max } = v.terrain.bounds();
  const { group, surfaces } = v.terrain;
  const top = surfaces[0]?.material as MeshLambertMaterial;
  return {
    bottom: Math.round(min.z * 1000),
    top: Math.round(max.z * 1000),
    lines: group.children.length - surfaces.length,
    photo: !!top.map,
  };
}

export function installTestHook3D(s: Session, v: Viewer): () => void {
  window.__bim3d = {
    elements: () => v.elementIds,
    only: () => isolated(s),
    pageOf(id) {
      const p = screenOf(v, id);
      const r = v.canvas.getBoundingClientRect();
      return p && { x: p.x + r.left, y: p.y + r.top };
    },
    topOf: (id) => topOf(v, id),
    drawn: () => v.renderer.info.render.triangles > 0,
    box: () => active3d(s).sectionBox,
    storeys: () => storeysOf(s),
    handleOf(axis, side) {
      const b = active3d(s).sectionBox;
      if (!b) return null;
      const c = { x: (b.min.x + b.max.x) / 2, y: (b.min.y + b.max.y) / 2, z: (b.min.z + b.max.z) / 2 };
      c[axis] = b[side][axis];
      const p = screenOfPoint(v, c.x, c.y, c.z);
      const r = v.canvas.getBoundingClientRect();
      return { x: p.x + r.left, y: p.y + r.top };
    },
    scene: () => ({
      projection: v.rig.projection,
      shadows: v.renderer.shadowMap.enabled,
      grid: v.hasGrid,
      walking: v.walk.active,
      eye: v.camera.position.toArray(),
      sheets: v.root.children.reduce((n, g) => n + (g.userData.sheets ? g.children.length : 0), 0),
      ...jointsOf(v),
    }),
    camera: () => ({ ...v.rig.state(), projection: v.rig.projection }),
    hitOf: (id) => firstHit(v, (x, y) => v.pickAll(x, y)[0] === id),
    faceHitOf: (id, face) =>
      middleHit(v, (x, y) => {
        const t = dropTarget(s, v, x, y, false);
        return t?.elementId === id && t.face.key === face;
      }),
    paintColors: (id) => paintColors(v, id),
    highlighted: () => v.overlay.children.length / 2,
    cutHandle: () => cutHandle(s, v),
    terrain: () => terrainOf3D(v),
    terrainHit: () => middleHit(v, (x, y) => terrainAt(v, x, y) !== null && !v.pickAll(x, y).length),
  };
  return () => {
    delete window.__bim3d;
  };
}
