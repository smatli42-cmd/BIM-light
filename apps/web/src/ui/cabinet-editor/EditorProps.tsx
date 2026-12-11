// Pravý panel editoru skříně (připomínka uživatele 2026-12-11 / 6): krátké vlastnosti výběru – vybraný
// dílec (rozměry, materiál, role, pant), vybrané přihrádky (obsah, velikost), bez výběru skříň (rozměry,
// role a materiály). Úpravy struktury jsou v liště ikon nad pohledem.
import type { Cabinet } from '@bim-light/core';
import { pickedBoardsOf, pickedSpacesOf } from '../../session/cabinet-board.ts';
import type { Session } from '../../session/session.ts';
import { BoardFields } from '../cabinet/CabinetBoards.tsx';
import { OneCabinet } from '../cabinet/CabinetInfo.tsx';
import { SpaceProps } from './SpaceProps.tsx';

export function EditorProps({ s, c }: { s: Session; c: Cabinet }) {
  const boards = pickedBoardsOf(c.id);
  const spaces = pickedSpacesOf(c.id);
  const b = c.boards.find((x) => x.id === boards[0]);
  if (b)
    return (
      <div data-testid="board-props">
        <h3>{boards.length > 1 ? `Dílců: ${boards.length} (první: ${b.name})` : `Dílec ${b.name}`}</h3>
        <BoardFields s={s} c={c} b={b} />
      </div>
    );
  if (spaces.length) return <SpaceProps s={s} c={c} paths={spaces} />;
  return <OneCabinet s={s} c={c} parts={false} boards={false} />;
}
