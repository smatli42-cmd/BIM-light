// Pravý panel editoru skříně (připomínka uživatele 2026-12-11 / 6): krátké vlastnosti výběru – vybraný
// dílec (rozměry, materiál, role, pant), vybrané přihrádky (obsah, velikost), bez výběru skříň (rozměry,
// role a materiály). Úpravy struktury jsou v liště ikon nad pohledem.
import { barOfBoard, cabinetRails, isFittingId, isRailId, RAIL_PREFIX, type Cabinet } from '@bim-light/core';
import { flag } from '../../flags.ts';
import { BoardFittings, FittingProps, SpanWarnings } from './FittingProps.tsx';
import { Num } from '../stair/StairFields.tsx';
import { pickedBoardsOf, pickedSpacesOf } from '../../session/cabinet-board.ts';
import type { Session } from '../../session/session.ts';
import { BoardFields } from '../cabinet/CabinetBoards.tsx';
import { OneCabinet } from '../cabinet/CabinetInfo.tsx';
import { SpaceProps } from './SpaceProps.tsx';

/** Zdvojená deska (připomínka uživatele – 7): mezera mezi oběma deskami dělení (výchozí 0). */
function DoubleGap({ s, c, boardId }: { s: Session; c: Cabinet; boardId: string }) {
  const at = barOfBoard(c, boardId);
  if (!at || at.gap === null) return null;
  return (
    <Num
      label="Mezera mezi deskami"
      testid="board-double-gap"
      value={at.gap}
      on={(gap) => s.run('cabinet.doubleBar', { cabinetId: c.id, path: at.path, double: true, gap })}
    />
  );
}

/** Vybraná šatní tyč (připomínka uživatele 2026-12-11 / 10): délka; Delete ji odebere. */
function RailProps({ c, id }: { c: Cabinet; id: string }) {
  const r = cabinetRails(c).find((x) => RAIL_PREFIX + x.key === id);
  return (
    <div data-testid="rail-props">
      <h3>Šatní tyč</h3>
      <p class="hint">Délka {r?.length ?? 0} mm, oválná 30 × 15. Delete ji odebere (Ctrl+Z vrátí).</p>
    </div>
  );
}

export function EditorProps({ s, c }: { s: Session; c: Cabinet }) {
  // Kování, průhyb polic a prosklení (E4a–c) jen za přepínačem e4abc.
  if (!flag('e4abc')) return <Props s={s} c={c} />;
  return (
    <>
      <SpanWarnings s={s} c={c} />
      <Props s={s} c={c} />
    </>
  );
}

function Props({ s, c }: { s: Session; c: Cabinet }) {
  const e4 = flag('e4abc');
  const boards = pickedBoardsOf(c.id);
  if (boards[0] && isRailId(boards[0])) return <RailProps c={c} id={boards[0]} />;
  if (e4 && boards[0] && isFittingId(boards[0])) return <FittingProps s={s} c={c} id={boards[0]} />;
  const spaces = pickedSpacesOf(c.id);
  const b = c.boards.find((x) => x.id === boards[0]);
  if (b)
    return (
      <div data-testid="board-props">
        <h3>{boards.length > 1 ? `Dílců: ${boards.length} (první: ${b.name})` : `Dílec ${b.name}`}</h3>
        <BoardFields s={s} c={c} b={b} />
        <DoubleGap s={s} c={c} boardId={b.id} />
        {e4 && boards.length === 1 && <BoardFittings s={s} c={c} b={b} />}
      </div>
    );
  if (spaces.length) return <SpaceProps s={s} c={c} paths={spaces} />;
  return <OneCabinet s={s} c={c} parts={false} boards={false} />;
}
