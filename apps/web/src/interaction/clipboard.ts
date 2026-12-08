// Schránka (Ctrl+C / Ctrl+V / Ctrl+D): samotné stěny jako popis stěn a jejich napojení (vložení přes wall.paste
// funguje i po smazání originálu); výběr s jinými prvky nebo se skupinami jako výběr pro selection.copy
// (všechny druhy, skupina = nová instance; skupiny-rozbor chyba 4) – originál musí při vložení existovat.
// Navíc nese balíček s plnými daty (kopie mezi projekty, clip-share.ts): ten se použije v jiném projektu
// nebo když originál zmizel.
import {
  type ClipPackage,
  boundsOf,
  connectionsWithin,
  findWall,
  type Id,
  type Model,
  type SelectionIds,
  selectionGrips,
  type SpecConnection,
  specOf,
  type Vec2,
  type Wall,
  type WallSpec,
} from '@bim-light/core';

export interface Clipboard {
  readonly walls: readonly WallSpec[];
  readonly connections: readonly SpecConnection[];
  /** Základní bod (střed obálky), ke kterému se vztahuje poloha vložení. */
  readonly base: Vec2;
  /** Výběr všech druhů (vloží se kopií výběru, celé skupiny jako nové instance); chybí = jen stěny. */
  readonly sel?: SelectionIds;
  /** Projekt, ve kterém se kopírovalo (jiný projekt = vložení z balíčku). */
  readonly projectId?: Id;
  /** Balíček s prvky a jejich typy, materiály a šrafami (vložení do jiného projektu). */
  readonly pkg?: ClipPackage;
  /** Proč výběr nejde do jiného projektu (okno bez stěny…); hláška při vložení jinam. */
  readonly packError?: string;
  /** Kdy se kopírovalo (ms): novější schránka z jiné karty vyhrává. */
  readonly stamp?: number;
}

/** Ctrl+C výběru: jen stěny bez skupin = popis stěn, jinak výběr všech druhů. Null = nic k zkopírování. */
export function copyToClipboard(model: Model, sel: SelectionIds, groups: boolean): Clipboard | null {
  const keys = Object.keys(sel);
  const walls = copyWalls(model, sel.wallIds ?? []);
  if (walls && !groups && keys.every((k) => k === 'wallIds' || k === 'openingIds')) return walls;
  const pts = selectionGrips(model, sel).map((g) => g.point);
  if (!pts.length) return walls;
  const b = boundsOf(pts);
  return {
    walls: walls?.walls ?? [],
    connections: walls?.connections ?? [],
    base: { x: (b.x0 + b.x1) / 2, y: (b.y0 + b.y1) / 2 },
    sel,
  };
}

export function copyWalls(model: Model, ids: readonly Id[]): Clipboard | null {
  const walls = ids.map((id) => findWall(model, id)).filter((w): w is Wall => !!w);
  if (!walls.length) return null;
  const b = boundsOf(walls.flatMap((w) => [w.path.start, w.path.end]));
  return {
    walls: walls.map((w) => specOf(w, model)),
    connections: connectionsWithin(
      model,
      walls.map((w) => w.id),
    ),
    base: { x: (b.x0 + b.x1) / 2, y: (b.y0 + b.y1) / 2 },
  };
}
