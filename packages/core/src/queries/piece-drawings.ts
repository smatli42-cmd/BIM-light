// Dotaz na výkresy kusů: kus, počet stejných kusů v projektu, pohledy a listy, na kterých leží.
import { S } from '../commands/schema.ts';
import type { Id } from '../ids/index.ts';
import { pieceViewRows } from '../piece-drawing/in-views.ts';
import { pieceLook } from '../piece-drawing/look.ts';
import { isCutSide } from '../piece-drawing/types.ts';
import { drawingOfPiece, pieceDrawingName, pieceSections, pieceViewName, pieceViews3d, sameIds } from '../piece-drawing/names.ts'; // prettier-ignore
import { pieceDrawingsOf } from '../piece-drawing/scope.ts';
import { defineQuery } from './types.ts';

export const pieceDrawingList = defineQuery<{ targetId?: Id }, unknown>({
  name: 'pieceDrawing.list',
  label: 'Výkresy kusů',
  description:
    'Výkresy jednotlivých kusů nábytku (pieceDrawing.create): název, kus (targetId), count = kolik stejných kusů v ' +
    'projektu výkres popisuje, parts = jen část kusu (null = celý), pohledy (id řezu, strana, název, měřítko, poloha ' +
    'řezu at – null = uprostřed, look = kam se dívá: left / right / back / front / down), inViewIds = pohledy zařazené mezi Pohledy (organizer.addView; ostatní jsou jen v Projektu) a listy. targetId = jen výkresy tohoto kusu nebo kusu stejného.',
  group: 'Výkres kusu',
  params: S.object({ targetId: S.id }, []),
  run: (m, p) => {
    const same = p.targetId ? drawingOfPiece(m, p.targetId)?.id : undefined;
    return pieceDrawingsOf(m)
      .filter((d) => !p.targetId || d.targetId === p.targetId || d.id === same)
      .map((d) => {
        const views = pieceSections(m, d.id);
        const views3d = pieceViews3d(m, d.id);
        const ids = new Set([...views, ...views3d].map((s) => s.id));
        return {
          id: d.id,
          name: pieceDrawingName(m, d),
          targetId: d.targetId,
          count: sameIds(m, d.targetId).length,
          parts: d.parts ?? null,
          views: views.map((s) => ({
            sectionId: s.id,
            side: s.piece.side,
            name: pieceViewName(s),
            scale: s.scale,
            at: s.piece.at ?? null,
            look: isCutSide(s.piece.side) ? pieceLook(s.piece) : null,
          })),
          view3dIds: views3d.map((v) => v.id),
          inViewIds: pieceViewRows(m, d).filter((r) => r.inViews).map((r) => r.id), // prettier-ignore
          sheetIds: Object.values(m.sheets)
            .filter((s) => s.drawings.some((x) => ids.has(x.source.id)))
            .map((s) => s.id),
        };
      });
  },
});
