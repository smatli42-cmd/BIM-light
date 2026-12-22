// Popis obsahu 3D scény pro testy přírůstkového překreslení (nálezy 55-1, 56-1): co se nakreslí a v jakém pořadí.
// Dvě scény se stejným popisem vypadají stejně; objekty grafické karty se porovnávají zvlášť (totožností).
import type { BufferGeometry, LineSegments, Mesh, MeshLambertMaterial, Object3D } from 'three';
import { opaqueOrder, transparentOrder } from '../view3d/draw-order.ts';
import type { GpuScene } from '../view3d/gpu-scene.ts';

export type Drawn =
  Mesh<BufferGeometry, MeshLambertMaterial> | LineSegments<BufferGeometry, MeshLambertMaterial>;

/** Všechny sítě a čáry scény v pořadí obsahu. */
export function drawnOf(scene: GpuScene): Drawn[] {
  const out: Drawn[] = [];
  scene.root.traverse((o: Object3D) => 'geometry' in o && out.push(o as Drawn));
  return out;
}

const ownerOf = (o: Drawn) =>
  String(o.userData.elementId ?? o.userData.sheet ?? o.userData.joint ?? o.parent?.userData.elementId);

function describe(o: Drawn): string {
  const m = o.material;
  const p = o.geometry.getAttribute('position').array;
  // Souřadnice jako krátký otisk (celá pole by zahltila hlášení testu).
  let hash = 7;
  for (const v of p) hash = (hash * 31 + Math.round(v * 1e5)) | 0;
  const look = [
    m.color.getHexString(),
    m.opacity,
    m.visible,
    m.clippingPlanes?.length ?? 0,
    m.polygonOffsetFactor,
  ];
  return [o.type, ownerOf(o), p.length, hash, ...look, o.castShadow, o.receiveShadow].join(' ');
}

const item = (o: Drawn) => ({
  object: o,
  material: o.material,
  groupOrder: 0,
  renderOrder: o.renderOrder,
  z: 0,
});

/** Popis scény v pořadí, ve kterém ji grafická karta kreslí (plné, pak průhledné). */
export function drawList(scene: GpuScene): string[] {
  const all = drawnOf(scene).map(item);
  const solid = all.filter((x) => !x.material.transparent).sort(opaqueOrder);
  const clear = all.filter((x) => x.material.transparent).sort(transparentOrder);
  return [...solid, ...clear].map((x) => describe(x.object));
}

/** Prvky, jejichž objekty v `now` nebyly v `before` (nové sítě nebo hrany). */
export function rebuiltOwners(before: readonly Drawn[], now: readonly Drawn[]): string[] {
  const old = new Set(before.map((o) => o.geometry));
  return [...new Set(now.filter((o) => !old.has(o.geometry)).map(ownerOf))].sort();
}
