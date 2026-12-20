// Paleta dekorů skříně (připomínka uživatele 2026-12-11 / 7, E3): materiály ve 3D zjednodušeně – dekor = jedna
// barva materiálu z knihovny (LTD …). Klíč palety = klíč materiálu v knihovně; název dekoru jde do role.
import { catalogInProject, catalogMaterial } from '../material/catalog.ts';
import { MATERIAL_LIBRARY } from '../material/library.ts';
import type { Model } from '../model/types.ts';
import type { Board, BoardRole, Cabinet } from './types.ts';

export interface PaletteDecor {
  readonly key: string;
  readonly decor: string;
}

export const CABINET_PALETTE: readonly PaletteDecor[] = [
  { key: 'ltd-white', decor: 'bílá' },
  { key: 'ltd-grey', decor: 'šedá' },
  { key: 'ltd-anthracite', decor: 'antracit' },
  { key: 'ltd-black', decor: 'černá' },
  { key: 'ltd-beech', decor: 'buk' },
  { key: 'ltd-oak', decor: 'dub' },
  { key: 'ltd-walnut', decor: 'ořech' },
  // Černý dub a kov pro plechové díly (fronta-nalezu-2 PK2-6).
  { key: 'ltd-oak-black', decor: 'dub černý' },
  { key: 'steel-painted', decor: 'ocel černá' },
  { key: 'stainless', decor: 'nerez' },
];

/** Barva dekoru (z knihovny materiálů) pro políčko palety. */
export const paletteColor = (key: string): string =>
  MATERIAL_LIBRARY.find((m) => m.key === key)?.color ?? '#cccccc';

/** Na co dekor působí: celá skříň, čela (dvířka, čela zásuvek), jedna role, vybrané dílce. */
export type PaintTarget = 'cabinet' | 'fronts' | 'role' | 'boards';
export const PAINT_TARGETS: readonly PaintTarget[] = ['cabinet', 'fronts', 'role', 'boards'];

export const FRONT_ROLES: readonly BoardRole[] = ['door', 'drawerFront'];

/** Dekor dílce: vlastní materiál dílce z palety (cabinet.paint › boards) má svůj dekor, jinak dekor role
 * (i ohýbaná deska, mezery recepce 3, bod 2). */
export function boardDecor(model: Model, c: Cabinet, b: Pick<Board, 'role' | 'materialId'>): string {
  const own = b.materialId && model.materials[b.materialId];
  const hit =
    own &&
    CABINET_PALETTE.find((p) => {
      const e = catalogMaterial(p.key);
      return e && catalogInProject(model, e)?.id === own.id;
    });
  return hit ? hit.decor : (c.roles[b.role]?.decor ?? '');
}

/** Hrana po změně dekoru: ABS ve shodném dekoru (poslední slovo hrany = dekor), jiná hrana (sklo, zrcadlo) zůstane. */
export function edgeForDecor(edge: string, oldDecor: string, decor: string): string {
  if (!edge.startsWith('ABS')) return edge;
  return oldDecor && edge.endsWith(` ${oldDecor}`) ? `${edge.slice(0, -oldDecor.length)}${decor}` : edge;
}

/** Hrana dílce: u dílce s vlastním dekorem z palety ABS v jeho dekoru, jinak hrana role. */
export function boardEdge(model: Model, c: Cabinet, b: Pick<Board, 'role' | 'materialId'>): string {
  const spec = c.roles[b.role];
  return edgeForDecor(spec?.edge ?? '', spec?.decor ?? '', boardDecor(model, c, b));
}
