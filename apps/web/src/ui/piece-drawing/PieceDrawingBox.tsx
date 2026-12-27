// Výkres kusu (připomínka uživatele 2026-12-26) v info boxu i v Nastavit: zaškrtnout pohledy, jeden klik založí výkres
// a otevře čelo. Hotový výkres: zaškrtnutí pohled přidá nebo ubere, poloha řezů, na list. Výkres části = vybrané dílce.
import {
  drawingOfPiece,
  isCutSide,
  pieceSections,
  pieceViewName,
  pieceViews3d,
  pieceDrawingName,
  PIECE_VIEW_SIDE_NAMES,
  PIECE_VIEW_SIDES,
  DEFAULT_SIDES,
  sameIds,
  type Id,
  type PieceDrawing,
  type PieceViewSide,
} from '@bim-light/core';
import { useState } from 'preact/hooks';
import { pickedBoardsOf } from '../../session/cabinet-board.ts';
import {
  makePieceDrawing,
  openPieceDrawing,
  partDrawings,
  placePieceDrawing,
  togglePieceView,
  type PieceChoice,
} from '../../session/piece-drawing.ts';
import type { Session } from '../../session/session.ts';
import { capital, PieceCutFields } from './PieceCutFields.tsx';

/** Zaškrtávací seznam pohledů: před založením výběr, u hotového výkresu přímo přidá nebo ubere. */
function Views(p: {
  on: (side: PieceViewSide | '3d') => boolean;
  set: (side: PieceViewSide | '3d', on: boolean) => void;
}) {
  return (
    <div class="piece-views" data-testid="piece-views">
      {([...PIECE_VIEW_SIDES, '3d'] as const).map((side) => (
        <label key={side} class="check">
          <input
            type="checkbox"
            data-testid={`piece-view-${side}`}
            checked={p.on(side)}
            onChange={(e) => p.set(side, e.currentTarget.checked)}
          />
          {side === '3d' ? '3D' : capital(PIECE_VIEW_SIDE_NAMES[side])}
        </label>
      ))}
    </div>
  );
}

/** Poloha a směr řezů kusu. */
function Cuts({ s, d }: { s: Session; d: PieceDrawing }) {
  const cuts = pieceSections(s.model, d.id).filter((x) => isCutSide(x.piece.side));
  return (
    <>
      {cuts.map((x) => (
        <PieceCutFields key={x.id} s={s} sec={x} name={capital(pieceViewName(x))} />
      ))}
    </>
  );
}

function Made({ s, d }: { s: Session; d: PieceDrawing }) {
  const views = pieceSections(s.model, d.id);
  const has = (side: PieceViewSide | '3d') =>
    side === '3d' ? pieceViews3d(s.model, d.id).length > 0 : views.some((x) => x.piece.side === side);
  const count = sameIds(s.model, d.targetId).length;
  return (
    <>
      <Views on={has} set={(side, on) => togglePieceView(s, d, side, on)} />
      <Cuts s={s} d={d} />
      {count > 1 && !d.parts && (
        <p class="muted" data-testid="piece-count">
          Stejných kusů v projektu: {count}. Výkres platí pro všechny.
        </p>
      )}
      <div class="ib-buttons">
        <button class="primary" data-testid="piece-drawing-open" onClick={() => openPieceDrawing(s, d)}>
          Otevřít výkres kusu
        </button>
        <button
          data-testid="piece-drawing-place"
          title="Všechny pohledy zarovnané na otevřený list, jinak na nový"
          onClick={() => placePieceDrawing(s, d)}
        >
          Na list
        </button>
      </div>
    </>
  );
}

/** Výkres vybraných dílců a hotové výkresy částí. */
function Parts({ s, id, choice }: { s: Session; id: Id; choice: PieceChoice }) {
  const boards = s.model.cabinets[id] ? pickedBoardsOf(id) : [];
  const parts = partDrawings(s, id);
  return (
    <>
      {boards.length > 0 && (
        <button
          data-testid="piece-drawing-part"
          title="Samostatný výkres jen z dílců vybraných v kresbě"
          onClick={() => makePieceDrawing(s, id, choice, boards)}
        >
          Výkres vybraných dílců ({boards.length})
        </button>
      )}
      {parts.map((d) => (
        <button key={d.id} data-testid="piece-part-open" onClick={() => openPieceDrawing(s, d)}>
          Otevřít: {pieceDrawingName(s.model, d)}
        </button>
      ))}
    </>
  );
}

/** Obsah oddílu Výkres kusu: `id` = skříň, stůl, předmět nebo sestava. */
export function PieceDrawingBox({ s, id }: { s: Session; id: Id }) {
  const [choice, setChoice] = useState<PieceChoice>({ sides: DEFAULT_SIDES, view3d: false });
  const d = drawingOfPiece(s.model, id);
  const pick = (side: PieceViewSide | '3d', on: boolean) =>
    setChoice(
      side === '3d'
        ? { ...choice, view3d: on }
        : { ...choice, sides: PIECE_VIEW_SIDES.filter((x) => (x === side ? on : choice.sides.includes(x))) },
    );
  const none = !choice.sides.length && !choice.view3d;
  return (
    <div data-testid="piece-drawing">
      {d ? (
        <Made s={s} d={d} />
      ) : (
        <>
          <Views on={(x) => (x === '3d' ? choice.view3d : choice.sides.includes(x))} set={pick} />
          <button
            class="primary"
            data-testid="piece-drawing-create"
            disabled={none}
            title={
              none
                ? 'Zaškrtni aspoň jeden pohled'
                : 'Pohledy jen na tento kus, rovně podle jeho os, bez okolí'
            }
            onClick={() => makePieceDrawing(s, id, choice)}
          >
            Výkres kusu
          </button>
        </>
      )}
      <Parts s={s} id={id} choice={choice} />
    </div>
  );
}
