// Scéna 3D náhledu okna (three.js): tělesa z jádra (fillSolidsAt v náhledové poloze – kus stěny 300 mm),
// světla, kamera na kouli kolem okna (otáčení tažením, kolečko přiblížení). Jen čtení jádra.
import { fillSolidsAt, hardwareSolidsAt, previewPlace, PREVIEW_WALL, type WindowType } from '@bim-light/core';
import {
  AmbientLight,
  BufferAttribute,
  BufferGeometry,
  Color,
  DirectionalLight,
  Group,
  LineBasicMaterial,
  LineSegments,
  Mesh,
  MeshLambertMaterial,
  PerspectiveCamera,
  Scene,
  Vector3,
  WebGLRenderer,
} from 'three';
import { roofPreview3D } from './roof-preview-3d.ts';

export interface Orbit {
  yaw: number;
  pitch: number;
  dist: number;
}

/** Kus stěny kolem otvoru (4 kvádry) – světlá šedá, aby bylo vidět osazení a ostění. */
function wallFrame(t: WindowType): number[] {
  const W = t.width;
  const H = t.height;
  const T = PREVIEW_WALL;
  const m = 400;
  const boxes: [number, number, number, number][] = [
    [-m, 0, -m, H + m], // vlevo: x0, x1, z0, z1
    [W, W + m, -m, H + m],
    [0, W, H, H + m],
    [0, W, -m, 0],
  ];
  const out: number[] = [];
  for (const [x0, x1, z0, z1] of boxes) {
    const v = (x: number, y: number, z: number) => [W - x, y, z];
    const c = [
      v(x0, 0, z0),
      v(x1, 0, z0),
      v(x1, T, z0),
      v(x0, T, z0),
      v(x0, 0, z1),
      v(x1, 0, z1),
      v(x1, T, z1),
      v(x0, T, z1),
    ];
    const f = [
      0, 1, 2, 0, 2, 3, 4, 6, 5, 4, 7, 6, 0, 4, 5, 0, 5, 1, 1, 5, 6, 1, 6, 2, 2, 6, 7, 2, 7, 3, 3, 7, 4, 3, 4,
      0,
    ];
    for (const i of f) out.push(...(c[i] as number[]));
  }
  return out;
}

function meshOf(tri: readonly number[], color: string, opacity: number): Mesh {
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(tri), 3));
  g.computeVertexNormals();
  const transparent = opacity < 1;
  return new Mesh(
    g,
    new MeshLambertMaterial({ color, transparent, opacity, depthWrite: !transparent, side: 2 }),
  );
}

/**
 * Okno ve kusu stěny, střešní okno ve výseku střechy (Rozhodl Code 48) – tělesa jádra s hranami.
 */
function build(t: WindowType): Group {
  const g = new Group();
  const roof = roofPreview3D(t);
  const place = roof ? null : previewPlace(t);
  const parts = roof?.parts ?? (place ? [...fillSolidsAt(place), ...hardwareSolidsAt(place)] : []);
  for (const p of parts) {
    g.add(meshOf(p.mesh, p.color, p.opacity));
    if (!p.edges?.length) continue;
    const e = new BufferGeometry();
    e.setAttribute('position', new BufferAttribute(new Float32Array(p.edges), 3));
    g.add(new LineSegments(e, new LineBasicMaterial({ color: 0x404040 })));
  }
  if (!roof) g.add(meshOf(wallFrame(t), '#d9d6d0', 1));
  return g;
}

/** Střed okna (u střešního okna střed na horním líci rámu ve střeše). */
function centerOf(t: WindowType): Vector3 {
  const c = roofPreview3D(t)?.center;
  return c ? new Vector3(c.x, c.y, c.z) : new Vector3(t.width / 2, PREVIEW_WALL / 2, t.height / 2);
}

/** Střed okna a poloha kamery na kouli kolem něj (mm). */
export function cameraPosition(t: WindowType, o: Orbit): { center: Vector3; position: Vector3 } {
  const center = centerOf(t);
  const d = o.dist * (Math.max(t.width, t.height) + 800);
  const c = Math.cos(o.pitch);
  const position = new Vector3(
    center.x + d * c * Math.sin(o.yaw),
    center.y - d * c * Math.cos(o.yaw),
    center.z + d * Math.sin(o.pitch),
  );
  return { center, position };
}

/**
 * Tažení myší jako v hlavním 3D okně (OrbitControls, oprava podle uživatele 2026-11-30): objekt sleduje
 * ruku – doprava se otočí doprava (kamera obíhá doleva), dolů se nakloní k pozorovateli (kamera výš).
 */
export function dragOrbit(o: Orbit, dx: number, dy: number): void {
  o.yaw -= dx * 0.01;
  o.pitch = Math.max(-1.4, Math.min(1.4, o.pitch + dy * 0.01));
}

/** Kamera na kouli kolem středu okna. */
function camera(t: WindowType, o: Orbit, cam: PerspectiveCamera, aspect: number) {
  const { center, position } = cameraPosition(t, o);
  cam.position.copy(position);
  cam.aspect = aspect;
  cam.lookAt(center);
  cam.updateProjectionMatrix();
}

/** Ovládání myší: tažení otáčí, kolečko přibližuje; vrací odpojení. */
function controls(canvas: HTMLCanvasElement, orbit: Orbit, draw: () => void): () => void {
  let drag: { x: number; y: number } | null = null;
  const down = (e: PointerEvent) => {
    drag = { x: e.clientX, y: e.clientY };
    canvas.setPointerCapture(e.pointerId);
  };
  const move = (e: PointerEvent) => {
    if (!drag) return;
    dragOrbit(orbit, e.clientX - drag.x, e.clientY - drag.y);
    drag = { x: e.clientX, y: e.clientY };
    draw();
  };
  const up = () => (drag = null);
  const wheel = (e: WheelEvent) => {
    e.preventDefault();
    orbit.dist = Math.max(0.6, Math.min(8, orbit.dist * (e.deltaY > 0 ? 1.1 : 0.9)));
    draw();
  };
  const on: [string, EventListener][] = [
    ['pointerdown', down as EventListener],
    ['pointermove', move as EventListener],
    ['pointerup', up],
  ];
  for (const [k, f] of on) canvas.addEventListener(k, f);
  canvas.addEventListener('wheel', wheel, { passive: false });
  return () => {
    for (const [k, f] of on) canvas.removeEventListener(k, f);
    canvas.removeEventListener('wheel', wheel);
  };
}

/** Postaví scénu na plátně; vrací úklid (null, když WebGL není). */
export function mountPreview(canvas: HTMLCanvasElement, t: WindowType, orbit: Orbit): (() => void) | null {
  let r: WebGLRenderer;
  try {
    r = new WebGLRenderer({ canvas, antialias: true });
  } catch {
    return null;
  }
  const scene = new Scene();
  scene.background = new Color(getComputedStyle(canvas).getPropertyValue('--paper').trim() || '#ffffff');
  scene.add(new AmbientLight(0xffffff, 1.6));
  const sun = new DirectionalLight(0xffffff, 1.4);
  sun.position.set(-1, -2, 3);
  scene.add(sun);
  const model = build(t);
  scene.add(model);
  const cam = new PerspectiveCamera(35, 1, 10, 100000);
  cam.up.set(0, 0, 1);
  const draw = () => {
    r.setSize(canvas.clientWidth, canvas.clientHeight, false);
    camera(t, orbit, cam, canvas.clientWidth / Math.max(1, canvas.clientHeight));
    r.render(scene, cam);
  };
  const off = controls(canvas, orbit, draw);
  const ro = new ResizeObserver(draw);
  ro.observe(canvas);
  draw();
  return () => {
    ro.disconnect();
    off();
    model.traverse((x) => {
      if (x instanceof Mesh || x instanceof LineSegments) {
        x.geometry.dispose();
        (x.material as MeshLambertMaterial).dispose();
      }
    });
    r.dispose();
  };
}
