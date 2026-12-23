// Terén v 3D okně: co z modelu se kreslí a výběr klikem. Terén se vybere, jen když je blíž než prvek stavby.
import { useEffect, useMemo, useRef } from 'preact/hooks';
import { terrainColors, terrainOptions, TerrainScene, type View3d } from '@bim-light/core';
import { flag } from '../flags.ts';
import type { Session } from '../session/session.ts';
import { clearTerrain, selectTerrain } from '../session/terrain-ui.ts';
import { pickHits } from './pick-hits.ts';
import { clipPlaneOf } from './cut-gizmo.ts';
import { MM } from './mesh.ts';
import type { TerrainContent } from './terrain-layer.ts';
import type { Viewer } from './viewer.ts';

/** Data terénu pohledu pro scénu; null = pohled terén neukazuje. */
export function useTerrain(s: Session, view: View3d): TerrainContent | null {
  const scene = useRef<TerrainScene | null>(null);
  const shape =
    flag('teren') && s.model.site ? (scene.current ??= new TerrainScene()).of(s.model, view) : null;
  const { georef } = s.model.project;
  const opt = terrainOptions(view);
  const photo = opt.photo ? (s.model.site?.images.find((i) => i.data) ?? null) : null;
  const colors = shape && terrainColors(s.model, view, !!photo);
  return useMemo(
    () => shape && colors && { shape, colors, georef, photo, contours: opt.contours, parcels: opt.parcels },
    [shape, JSON.stringify(colors), georef, photo, opt.contours, opt.parcels],
  );
}

/** Terén do scény až po stavbě: obálka scény je pak úplná a kamera se nastaví jednou. */
export function useTerrainLayer(s: Session, view: View3d, viewer: Viewer | null): TerrainContent | null {
  const terrain = useTerrain(s, view);
  useEffect(() => viewer?.setTerrain(terrain), [viewer, terrain]);
  return terrain;
}

/** Vzdálenost terénu pod bodem plátna (mm), nebo null. */
export function terrainAt(v: Viewer, x: number, y: number): number | null {
  const plane = v.cut.value ? clipPlaneOf(v.cut.value) : null;
  const hits = v.ray(x, y).intersectObjects(v.terrain.surfaces, false);
  const hit = hits.find((h) => !plane || plane.distanceToPoint(h.point) >= -1e-4);
  return hit ? hit.distance / MM : null;
}

/** Klik nástrojem Výběr: vybere terén (true), nebo výběr terénu zruší a klik zpracuje okno dál. */
export function terrainClick(s: Session, v: Viewer, x: number, y: number): boolean {
  if (!v.terrain.shown || s.tool.id !== 'select') return false;
  const d = terrainAt(v, x, y);
  const first = d === null ? undefined : pickHits(v, x, y)[0];
  const eye = v.ray(x, y).ray.origin;
  const element = first
    ? Math.hypot(first.point.x - eye.x / MM, first.point.y - eye.y / MM, first.point.z - eye.z / MM)
    : Infinity;
  if (d === null || element <= d) return (clearTerrain(s), false);
  selectTerrain(s);
  return true;
}
