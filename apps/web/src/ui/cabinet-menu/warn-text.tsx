// Text varování s odkazy na dílce: označení dílce (d8) najetím zvýrazní dílec v kresbě a klikem ho vybere.
import type { Cabinet } from '@bim-light/core';
import { useEffect } from 'preact/hooks';
import { pickBoard, pickedBoardsOf } from '../../session/cabinet-board.ts';
import { setHotBoard } from '../../session/cabinet-hot.ts';
import type { Session } from '../../session/session.ts';

/** Text rozdělený na kusy; `board` = označení dílce, který skříň opravdu má. */
export function warnParts(c: Cabinet, text: string): { text: string; board: boolean }[] {
  const ids = new Set(c.boards.map((b) => b.id));
  return text
    .split(/(?<![\p{L}\d])(d\d+)(?![\p{L}\d])/u)
    .filter(Boolean)
    .map((x) => ({ text: x, board: ids.has(x) }));
}

function BoardLink({ s, c, id }: { s: Session; c: Cabinet; id: string }) {
  const hot = (on: boolean) => () => setHotBoard(s, c.id, on ? id : null);
  // Po opravě varování zmizí i s odkazem: zvýraznění nesmí zůstat viset.
  useEffect(() => hot(false), []);
  const pick = () => {
    const now = pickedBoardsOf(c.id);
    if (now.length !== 1 || now[0] !== id) pickBoard(s, c.id, id);
  };
  return (
    <button
      type="button"
      class="link cab-warn-id"
      data-testid={`warn-board-${id}`}
      title="Vybrat dílec v kresbě"
      onMouseEnter={hot(true)}
      onMouseLeave={hot(false)}
      onFocus={hot(true)}
      onBlur={hot(false)}
      onClick={pick}
    >
      {id}
    </button>
  );
}

export const WarnText = ({ s, c, text }: { s: Session; c: Cabinet; text: string }) => (
  <>{warnParts(c, text).map((x, i) => (x.board ? <BoardLink key={i} s={s} c={c} id={x.text} /> : x.text))}</>
);
