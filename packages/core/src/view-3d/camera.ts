// Kamera uloženého 3D pohledu (3D pohled na výkrese, STAV-vykresy): poloha a cíl v mm, u perspektivy ohnisko
// (mm na políčku 36 × 24, jako na fotoaparátu), u axonometrie výška obrazu v cíli (přiblížení okna – kresba na
// výkrese má měřítko). Projekci drží pohled (`View3d.projection`). Hotové směry: axonometrie z rohů a pohledy
// zepředu, zezadu, z boků a shora.
import type { Vec3 } from '../covering/frame.ts';
import type { Box3, Point3, Projection3d } from './types.ts';

export interface Camera3d {
  readonly position: Point3;
  readonly target: Point3;
  /** Ohnisko perspektivy (mm, políčko 36 × 24). */
  readonly focalLength: number;
  /** Výška obrazu v rovině cíle (mm modelu) – přiblížení axonometrie v okně. */
  readonly height: number;
  /** Poměr stran obrazu (šířka : výška) – rámeček perspektivy na výkrese. */
  readonly aspect: number;
}

/** Výška políčka kinofilmu (mm). */
const FILM_HEIGHT = 24;
/** Výchozí ohnisko: svislý úhel záběru 40° (dosavadní kamera 3D okna). */
export const DEFAULT_FOCAL = FILM_HEIGHT / 2 / Math.tan((20 * Math.PI) / 180);
export const FOCAL_RANGE = [10, 200] as const;
export const DEFAULT_ASPECT = 1.5;
/** Výchozí měřítko axonometrie a šířka perspektivy na papíře (mm). */
export const DEFAULT_SCALE_3D = 100;
export const DEFAULT_PAPER_WIDTH = 150;

/** Svislý úhel záběru (rad) z ohniska a zpět. */
export const fovOf = (focalLength: number): number => 2 * Math.atan(FILM_HEIGHT / 2 / focalLength);
export const focalOf = (fov: number): number => FILM_HEIGHT / 2 / Math.tan(fov / 2);

export const DIRECTIONS_3D = [
  'south-east',
  'south-west',
  'north-east',
  'north-west',
  'front',
  'back',
  'left',
  'right',
  'top',
] as const;
export type Direction3d = (typeof DIRECTIONS_3D)[number];

/**
 * Název směru a vektor od cíle ke kameře (osy modelu, y = sever projektu). Axonometrie z rohů je izometrie: všechny tři
 * osy se zkrátí stejně.
 */
export const DIRECTION_3D: Readonly<Record<Direction3d, { readonly label: string; readonly from: Vec3 }>> = {
  'south-east': { label: 'Axonometrie z jihovýchodu', from: { x: 0.5, y: -0.5, z: 0.5 } },
  'south-west': { label: 'Axonometrie z jihozápadu', from: { x: -0.5, y: -0.5, z: 0.5 } },
  'north-east': { label: 'Axonometrie ze severovýchodu', from: { x: 0.5, y: 0.5, z: 0.5 } },
  'north-west': { label: 'Axonometrie ze severozápadu', from: { x: -0.5, y: 0.5, z: 0.5 } },
  front: { label: 'Zepředu (od jihu)', from: { x: 0, y: -1, z: 0 } },
  back: { label: 'Zezadu (od severu)', from: { x: 0, y: 1, z: 0 } },
  left: { label: 'Z levého boku (od západu)', from: { x: -1, y: 0, z: 0 } },
  right: { label: 'Z pravého boku (od východu)', from: { x: 1, y: 0, z: 0 } },
  top: { label: 'Shora', from: { x: 0, y: 0, z: 1 } },
};
/** Výchozí směr 3D okna („Přiblížit vše“) – od jihovýchodu shora. */
export const FIT_FROM: Vec3 = { x: 1, y: -1.3, z: 0.9 };

export const dot3 = (a: Vec3, b: Vec3) => a.x * b.x + a.y * b.y + a.z * b.z;
export const minus3 = (a: Vec3, b: Vec3): Vec3 => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
const cross3 = (a: Vec3, b: Vec3): Vec3 => ({
  x: a.y * b.z - a.z * b.y,
  y: a.z * b.x - a.x * b.z,
  z: a.x * b.y - a.y * b.x,
});
const unit = (a: Vec3): Vec3 => {
  const l = Math.hypot(a.x, a.y, a.z) || 1;
  return { x: a.x / l, y: a.y / l, z: a.z / l };
};

/** Výška obrazu v cíli (mm) pro perspektivu a vzdálenost kamery, která ji dá. */
const heightAt = (dist: number, focal: number) => 2 * dist * Math.tan(fovOf(focal) / 2);
const distFor = (height: number, focal: number) => height / (2 * Math.tan(fovOf(focal) / 2));

/** Táž kamera pro jinou projekci: směr, cíl a velikost obrazu v cíli zůstanou (jako tlačítka Persp. / Axon.). */
export function convertCamera(c: Camera3d, to: Projection3d): Camera3d {
  const back = minus3(c.position, c.target);
  const dist = Math.hypot(back.x, back.y, back.z) || 1;
  if (to === 'axonometric') return { ...c, height: heightAt(dist, c.focalLength) };
  const k = distFor(c.height, c.focalLength) / dist;
  const { x, y, z } = c.target;
  return { ...c, position: { x: x + back.x * k, y: y + back.y * k, z: z + back.z * k } };
}

export interface CameraAxes {
  readonly right: Vec3;
  readonly up: Vec3;
  /** Směr pohledu (od kamery k cíli). */
  readonly forward: Vec3;
}

/** Osy obrazu; svislice modelu míří nahoru, při pohledu shora je nahoře sever. */
export function cameraAxes(c: Pick<Camera3d, 'position' | 'target'>): CameraAxes {
  const forward = unit(minus3(c.target, c.position));
  const side = cross3(forward, { x: 0, y: 0, z: 1 });
  const right = Math.hypot(side.x, side.y) < 1e-4 ? { x: 1, y: 0, z: 0 } : unit(side);
  return { right, up: cross3(right, forward), forward };
}

/** Kamera, která ze směru `from` (od cíle ke kameře) ukáže celý kvádr. */
export function fitCamera(
  box: Box3,
  from: Vec3,
  projection: Projection3d,
  o: { readonly aspect?: number; readonly focalLength?: number } = {},
): Camera3d {
  const { min, max } = box;
  const target = { x: (min.x + max.x) / 2, y: (min.y + max.y) / 2, z: (min.z + max.z) / 2 };
  const radius = Math.max(1, Math.hypot(max.x - min.x, max.y - min.y, max.z - min.z) / 2);
  const aspect = o.aspect ?? DEFAULT_ASPECT;
  const focalLength = o.focalLength ?? DEFAULT_FOCAL;
  const fov = fovOf(focalLength);
  const narrow = Math.min(fov, 2 * Math.atan(Math.tan(fov / 2) * aspect));
  const dist = projection === 'perspective' ? (radius / Math.sin(narrow / 2)) * 1.05 : radius * 8;
  const d = unit(from);
  const position = { x: target.x + d.x * dist, y: target.y + d.y * dist, z: target.z + d.z * dist };
  return { position, target, focalLength, height: (radius * 2.1) / Math.min(1, aspect), aspect };
}
