// Seznam dílců skříně (nábytek N1b, návrh kap. 4: pozice, název, materiál, rozměry, počet): stejné dílce
// (role, materiál, rozměry, dekor, hrana, ořez) se sečtou do jednoho řádku. Podklad pro výrobu a pro AI.
import type { Model } from '../model/types.ts';
import { boardMaterialId } from './materials.ts';
import { ROLE_NAMES } from './roles.ts';
import { cabinetSolids, hasVolume } from './solids.ts';
import type { Board, BoardRole, Cabinet } from './types.ts';

export interface PartRow {
  /** Pozice 1, 2, 3… v pořadí prvního dílce. */
  readonly position: number;
  readonly name: string;
  readonly role: BoardRole;
  readonly materialId: string | null;
  readonly material: string;
  readonly decor: string;
  readonly edge: string;
  /** Rozměry přířezu (obdélník před ořezem šikminou), mm. */
  readonly length: number;
  readonly width: number;
  readonly thickness: number;
  readonly count: number;
  /** Dílec je seříznutý rovinou střechy (šikmina) – přířez se upraví podle skutečnosti. */
  readonly clipped: boolean;
  readonly boardIds: readonly string[];
}

const r1 = (v: number) => Math.round(v * 10) / 10;

/** Dílce seříznuté střechou (těleso není celý kvádr nebo je celé nad střechou). */
export function clippedBoards(model: Model, c: Cabinet): Set<string> {
  const solids = new Map(cabinetSolids(model, c).map((s) => [s.boardId, s]));
  // Dílec bez tělesa je celý nad střechou (dílec s nulovým rozměrem těleso nemá a seříznutý není).
  return new Set(
    c.boards.filter((b) => hasVolume(b) && (solids.get(b.id)?.clipped ?? true)).map((b) => b.id),
  );
}

function keyOf(c: Cabinet, b: Board, clipped: boolean): string {
  const spec = c.roles[b.role];
  return [
    b.role,
    boardMaterialId(c, b),
    r1(b.length),
    r1(b.width),
    r1(b.thickness),
    spec?.decor,
    spec?.edge,
    clipped,
  ].join('|');
}

/** Řádky seznamu dílců jedné skříně. */
export function cabinetParts(model: Model, c: Cabinet): PartRow[] {
  const cut = clippedBoards(model, c);
  const rows = new Map<string, { b: Board; ids: string[] }>();
  for (const b of c.boards) {
    const k = keyOf(c, b, cut.has(b.id));
    const row = rows.get(k);
    if (row) row.ids.push(b.id);
    else rows.set(k, { b, ids: [b.id] });
  }
  return [...rows.values()].map(({ b, ids }, i) => {
    const materialId = boardMaterialId(c, b);
    const spec = c.roles[b.role];
    return {
      position: i + 1,
      name: ids.length > 1 ? ROLE_NAMES[b.role] : b.name,
      role: b.role,
      materialId,
      material: (materialId && model.materials[materialId]?.name) || '',
      decor: spec?.decor ?? '',
      edge: spec?.edge ?? '',
      length: r1(b.length),
      width: r1(b.width),
      thickness: r1(b.thickness),
      count: ids.length,
      clipped: cut.has(b.id),
      boardIds: ids,
    };
  });
}
