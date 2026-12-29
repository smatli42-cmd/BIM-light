// Hotové tvary 3D okna podle toho, z čeho vznikly: po zavření a novém otevření okna se čísla nepočítají znovu, jen
// se pošlou do nové grafické karty. Pole čísel jsou s živou geometrií společná (nic se nekopíruje) a mizí se svým
// tělesem (WeakMap).
import { BufferAttribute, BufferGeometry } from 'three';

interface Kept {
  readonly inputs: readonly unknown[];
  readonly attributes: readonly (readonly [name: string, attribute: BufferAttribute])[];
  readonly index: BufferAttribute | null;
  readonly groups: BufferGeometry['groups'];
}

const copy = (a: BufferAttribute) => new BufferAttribute(a.array, a.itemSize, a.normalized);

function keep(geo: BufferGeometry, inputs: readonly unknown[]): Kept {
  const attributes = Object.entries(geo.attributes).map(([k, a]) => [k, a as BufferAttribute] as const);
  return { inputs, attributes, index: geo.index, groups: geo.groups.map((g) => ({ ...g })) };
}

function restore(k: Kept): BufferGeometry {
  const geo = new BufferGeometry();
  for (const [name, a] of k.attributes) geo.setAttribute(name, copy(a));
  if (k.index) geo.setIndex(copy(k.index));
  for (const g of k.groups) geo.addGroup(g.start, g.count, g.materialIndex);
  return geo;
}

/** Paměť geometrie: podle zdroje a shodných (`===`) vedlejších vstupů. */
export function geometryMemo() {
  const kept = new WeakMap<object, Kept>();
  return (source: object, inputs: readonly unknown[], make: () => BufferGeometry): BufferGeometry => {
    const k = kept.get(source);
    if (k?.inputs.length === inputs.length && inputs.every((x, i) => x === k.inputs[i])) return restore(k);
    const geo = make();
    kept.set(source, keep(geo, inputs));
    return geo;
  };
}
