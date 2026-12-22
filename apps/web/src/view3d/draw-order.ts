// Pořadí kreslení 3D scény (nález 55-1). three.js řadí stejně vzdálené sítě podle čísla materiálu a sítě, tedy
// podle pořadí vzniku. Přírůstková scéna sítě přidává postupně, proto se pořadí určí výslovně podle pořadí prvků:
// průhledné plochy se skládají stejně, ať scéna vznikla najednou, nebo po změnách.
import type { Material, Object3D, WebGLRenderer } from 'three';

/** Krok pořadí: miliony položek se vejdou mezi dvě celá čísla `id` pomůcek (mřížka, úchyty). */
const STEP = 1e-7;

interface Ordered {
  readonly id: number;
  readonly userData: { order?: number };
}

const orderOf = (o: Ordered): number => o.userData.order ?? o.id;

interface Drawn {
  readonly object: Object3D;
  readonly material: Material;
  readonly groupOrder: number;
  readonly renderOrder: number;
  readonly z: number;
}

const front = (a: Drawn, b: Drawn) => a.groupOrder - b.groupOrder || a.renderOrder - b.renderOrder;
const byObject = (a: Drawn, b: Drawn) => orderOf(a.object) - orderOf(b.object);

/** Plné plochy a čáry: jako three.js, jen s pořadím místo čísla vzniku. */
export const opaqueOrder = (a: Drawn, b: Drawn): number =>
  front(a, b) || orderOf(a.material) - orderOf(b.material) || a.z - b.z || byObject(a, b);

/** Průhledné plochy: odzadu, stejně vzdálené podle pořadí prvků. */
export const transparentOrder = (a: Drawn, b: Drawn): number => front(a, b) || b.z - a.z || byObject(a, b);

export function keepDrawOrder(renderer: WebGLRenderer) {
  // Typy three.js popisují položky seznamu jako `any`.
  renderer.setOpaqueSort(opaqueOrder as Parameters<WebGLRenderer['setOpaqueSort']>[0]);
  renderer.setTransparentSort(transparentOrder as Parameters<WebGLRenderer['setTransparentSort']>[0]);
}

/** Očísluje objekty (nebo materiály) za sebou od `base`. */
export function numberFrom(base: number, list: Iterable<Ordered>) {
  let i = 0;
  for (const o of list) o.userData.order = base + ++i * STEP;
}
