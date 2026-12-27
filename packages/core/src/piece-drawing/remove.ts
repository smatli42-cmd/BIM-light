// Zrušení pohledů a výkresů kusu i s jejich kótami, texty a kresbami na listech.
import { removeSections } from '../commands/section/section.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { omitIds } from '../model/update.ts';
import { pieceSections, pieceViews3d } from './names.ts';

/** Smaže řezy, pohledy a 3D pohledy výkresu kusu i z listů. */
export function removePieceViews(m: Model, ids: readonly Id[]): Model {
  if (!ids.length) return m;
  const gone = new Set(ids);
  const bare = removeSections(m, ids);
  const sheets = Object.fromEntries(
    Object.entries(bare.sheets).map(([id, s]) => {
      const drawings = s.drawings.filter((d) => !gone.has(d.source.id));
      return [id, drawings.length === s.drawings.length ? s : { ...s, drawings }];
    }),
  );
  return { ...bare, sheets, views3d: omitIds(bare.views3d, ids.filter((id) => bare.views3d[id])) }; // prettier-ignore
}

export function removePieceDrawing(m: Model, drawingId: Id): Model {
  const views = [...pieceSections(m, drawingId), ...pieceViews3d(m, drawingId)].map((s) => s.id);
  const bare = removePieceViews(m, views);
  return { ...bare, pieceDrawings: omitIds(bare.pieceDrawings, [drawingId]) };
}

/** Na kolika listech pohledy výkresu leží. */
export function sheetsWith(m: Model, drawingId: Id): number {
  const ids = new Set([...pieceSections(m, drawingId), ...pieceViews3d(m, drawingId)].map((s) => s.id));
  return Object.values(m.sheets).filter((s) => s.drawings.some((d) => ids.has(d.source.id))).length;
}
