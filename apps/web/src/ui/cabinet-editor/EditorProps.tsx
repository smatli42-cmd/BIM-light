// Pravý panel editoru skříně (připomínka uživatele 2026-12-11 / 6): krátké vlastnosti výběru – vybraný
// dílec (rozměry, materiál, role, pant), vybrané přihrádky (obsah, velikost), bez výběru skříň (rozměry,
// role a materiály). Úpravy struktury jsou v liště ikon nad pohledem.
import {
  barOfBoard,
  frontCellRef,
  isFittingId,
  isRailId,
  RAIL_KIND_NAMES,
  RAIL_KINDS,
  railOf,
  type Board,
  type Cabinet,
} from '@bim-light/core';
import { FrontProps, FrontsToggle } from './FrontProps.tsx';
import { railsWith } from './rail-drag.ts';
import { BoardFittings, FittingProps, SpanWarnings } from './FittingProps.tsx';
import { Num, Pick } from '../stair/StairFields.tsx';
import { pickedBoardsOf, pickedSpacesOf } from '../../session/cabinet-board.ts';
import type { Session } from '../../session/session.ts';
import { BoardFields } from '../cabinet/CabinetBoards.tsx';
import { OneCabinet } from '../cabinet/CabinetInfo.tsx';
import { SpaceProps } from './SpaceProps.tsx';
import { RailProfile } from './RailProfile.tsx';
import { BoardShape } from './BoardShape.tsx';
import { ProfileParts } from './ProfileParts.tsx';
import { PathParts } from './PathParts.tsx';
import { flag } from '../../flags.ts';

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

/** Vybraná šatní tyč (připomínka uživatele 2026-12-11 / 10; A2): druh, délka, výška osy; Delete ji odebere. */
function RailProps({ s, c, id }: { s: Session; c: Cabinet; id: string }) {
  const r = railOf(c, id);
  if (!r) return null;
  const set = (z: number) => s.run('cabinet.setRails', railsWith(s, c.id, id, z));
  const kind = (k: string) => {
    const x = railsWith(s, c.id, id, r.z);
    const rails = x.rails.map((t) => (t.id === r.railId ? { id: t.id, kind: k } : t));
    s.run('cabinet.setRails', { ...x, rails });
  };
  return (
    <div data-testid="rail-props">
      <h3>Šatní tyč {RAIL_KIND_NAMES[r.kind]}</h3>
      <p class="hint">
        Délka {r.length} mm
        {r.kind === 'fixed'
          ? `, ${r.profile?.name ?? 'oválná 30 × 15'}, 2 držáky`
          : ', kování pod horní deskou'}
        . Delete ji odebere (Ctrl+Z vrátí).
      </p>
      <Pick
        label="Druh"
        testid="rail-kind"
        value={r.kind}
        items={RAIL_KINDS.map((k) => [k, RAIL_KIND_NAMES[k]] as const)}
        on={kind}
      />
      {r.kind === 'fixed' && (
        <>
          <Num label="Osa od spodku skříně" testid="rail-z" value={Math.round(r.z)} on={set} />
          <Num
            label="Osa nad podlahou"
            testid="rail-floor"
            value={Math.round(r.z + c.elevation)}
            on={(v) => set(v - c.elevation)}
          />
          <RailProfile s={s} c={c} r={r} />
        </>
      )}
    </div>
  );
}

/** Cesta pole nezávislých čel vybraného čela (null = dílec není z mřížky čel). */
const face = (b: Board) => {
  const r = frontCellRef(b);
  return r?.grid === 'fronts' ? r.path : null;
};

export function EditorProps({ s, c }: { s: Session; c: Cabinet }) {
  return (
    <>
      <SpanWarnings s={s} c={c} />
      <Props s={s} c={c} />
    </>
  );
}

function Props({ s, c }: { s: Session; c: Cabinet }) {
  const boards = pickedBoardsOf(c.id);
  if (boards[0] && isRailId(boards[0])) return <RailProps s={s} c={c} id={boards[0]} />;
  if (boards[0] && isFittingId(boards[0])) return <FittingProps s={s} c={c} id={boards[0]} />;
  const spaces = pickedSpacesOf(c.id);
  const b = c.boards.find((x) => x.id === boards[0]);
  if (b)
    return (
      <div data-testid="board-props">
        <h3>{boards.length > 1 ? `Dílců: ${boards.length} (první: ${b.name})` : `Dílec ${b.name}`}</h3>
        <BoardFields s={s} c={c} b={b} />
        <DoubleGap s={s} c={c} boardId={b.id} />
        {boards.length === 1 && <BoardFittings s={s} c={c} b={b} />}
        {boards.length === 1 && <BoardShape s={s} c={c} b={b} />}
        {boards.length === 1 && face(b) && <FrontProps s={s} c={c} path={face(b) as number[]} />}
      </div>
    );
  if (spaces.length) return <SpaceProps s={s} c={c} paths={spaces} />;
  return (
    <>
      <FrontsToggle s={s} c={c} />
      <ProfileParts s={s} c={c} />
      {flag('a3d') && <PathParts s={s} c={c} />}
      <OneCabinet s={s} c={c} parts={false} boards={false} />
    </>
  );
}
