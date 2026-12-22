// Vlastnosti výběru v panelu editoru skříně (připomínka uživatele 2026-12-11 / 6): vybraný dílec (rozměry,
// materiál, role, pant), šatní tyč nebo kování. Skříň a přihrádky upravují skupiny panelu (cabinet-panel/).
import {
  barOfBoard,
  frontCellRef,
  isFittingId,
  isLegId,
  isRailId,
  RAIL_KIND_NAMES,
  RAIL_KINDS,
  railOf,
  type Board,
  type Cabinet,
} from '@bim-light/core';
import { FrontProblems, FrontProps } from './FrontProps.tsx';
import { railsWith } from './rail-drag.ts';
import { BoardFittings, FittingProps, SpanWarnings } from './FittingProps.tsx';
import { LegProps, PlinthWarnings } from './LegProps.tsx';
import { Num, Pick } from '../stair/StairFields.tsx';
import { pickedBoardsOf } from '../../session/cabinet-board.ts';
import type { Session } from '../../session/session.ts';
import { BoardFields } from '../cabinet/CabinetBoards.tsx';
import { RailProfile } from './RailProfile.tsx';
import { BoardShape } from './BoardShape.tsx';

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

/** Vlastnosti vybraného dílce, tyče nebo kování; přihrádky a celá skříň mají skupiny panelu. */
export function EditorProps({ s, c }: { s: Session; c: Cabinet }) {
  const boards = pickedBoardsOf(c.id);
  if (boards[0] && isRailId(boards[0])) return <RailProps s={s} c={c} id={boards[0]} />;
  if (boards[0] && isFittingId(boards[0])) return <FittingProps s={s} c={c} id={boards[0]} />;
  if (boards[0] && isLegId(boards[0])) return <LegProps s={s} c={c} />;
  const b = c.boards.find((x) => x.id === boards[0]);
  if (!b) return null;
  const one = boards.length === 1;
  return (
    <div data-testid="board-props">
      <h3>{one ? `Dílec ${b.name}` : `Dílců: ${boards.length} (první: ${b.name})`}</h3>
      <BoardFields s={s} c={c} b={b} />
      <DoubleGap s={s} c={c} boardId={b.id} />
      {one && <BoardFittings s={s} c={c} b={b} />}
      {one && <BoardShape s={s} c={c} b={b} />}
      {one && face(b) && <FrontProps s={s} c={c} path={face(b) as number[]} />}
    </div>
  );
}

/** Hlášky skříně: prohnuté police a nesoulad nezávislých čel s vnitřkem; bez nich nic. */
export const Warnings = ({ s, c }: { s: Session; c: Cabinet }) => (
  <div class="cp-warns">
    <SpanWarnings s={s} c={c} />
    <PlinthWarnings s={s} c={c} />
    {!pickedBoardsOf(c.id).length && <FrontProblems c={c} />}
  </div>
);
