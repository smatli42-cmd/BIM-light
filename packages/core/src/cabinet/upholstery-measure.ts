// Potah a pěna čalounění z vlastního tvaru (STAV-calouneni 10): díly modeláře mimo měkký povrch se změří ze svých
// těles. Potah = povrch, který je vidět, bez zad na desce a bez styků dílů; pěna = objem. Díl z tvrdého materiálu
// (rám, noha) není ani jedno, jen zakryje, co se ho dotýká.
import type { ItemBox, ItemShape, ItemType } from '../item/types.ts';
import { prismsOf } from '../item/shape-solids.ts';
import { exposedArea, facesMesh, filledVolume, meshVolume, type TriMesh } from '../mesh/index.ts';
import type { MaterialCategory } from '../material/types.ts';
import type { Model } from '../model/types.ts';
import { prism } from '../stair/prism.ts';

const HARD: readonly MaterialCategory[] = ['Dřevo', 'Zdivo', 'Beton a potěry', 'Omítky', 'Kov', 'Sklo'];

/** Díl modeláře, který není měkký povrch ani jeho vrstva. */
export const isOwnBox = (b: ItemBox): boolean => !b.cushion && !b.layer;

const meshesOf = (b: ItemBox, mesh = b.mesh): readonly TriMesh[] =>
  mesh ? [mesh] : prismsOf(b).map((p) => facesMesh(prism([...p.a], [...p.b])));

export interface SoftMeasure {
  /** Čistá plocha potahu (mm²). */
  readonly area: number;
  /** Objem pěny (mm³). */
  readonly volume: number;
}

const DONE = new WeakMap<ItemShape, Map<string, SoftMeasure>>();

function measured(shape: ItemShape, hardRole: (role: string) => boolean): SoftMeasure {
  const own = shape.boxes.filter(isOwnBox);
  const soft = own.filter((b) => !hardRole(b.role));
  // Boky měkkého povrchu, kterých se díl dotýká, nejsou vidět z žádné strany.
  const others = soft.length ? shape.boxes.filter((b) => !soft.includes(b)).flatMap((b) => meshesOf(b)) : [];
  const skins = soft.flatMap((b) => meshesOf(b, b.skin ?? b.mesh));
  const onBoard = (p: { y: number }, n: { y: number }) => p.y < 0.5 && n.y < -0.99;
  const cushions = shape.boxes.filter((b) => b.cushion);
  const seen = exposedArea(skins, others, onBoard);
  const touching = cushions.length
    ? exposedArea(
        skins,
        shape.boxes.filter((b) => isOwnBox(b) && !soft.includes(b)).flatMap((b) => meshesOf(b)),
        onBoard,
      ) - seen
    : 0;
  const cover = cushions.reduce((n, b) => n + (b.cushion?.area ?? 0), 0);
  return {
    area: cover + seen - touching,
    volume:
      cushions.flatMap((b) => meshesOf(b)).reduce((n, x) => n + meshVolume(x), 0) +
      filledVolume(
        soft.flatMap((b) => meshesOf(b)),
        others,
      ),
  };
}

/** Potah a pěna jednoho pole; stejný tvar se stejnými tvrdými díly se počítá jednou. */
export function softMeasure(m: Model, type: ItemType, shape: ItemShape): SoftMeasure {
  const hard = new Set(
    Object.entries(type.materials).flatMap(([role, id]) => {
      const category = id ? m.materials[id]?.category : undefined;
      return category && HARD.includes(category) ? [role] : [];
    }),
  );
  const key = [...hard].sort().join('|');
  const all = DONE.get(shape) ?? new Map<string, SoftMeasure>();
  DONE.set(shape, all);
  const have = all.get(key);
  if (have) return have;
  const out = measured(shape, (role) => hard.has(role));
  all.set(key, out);
  return out;
}
