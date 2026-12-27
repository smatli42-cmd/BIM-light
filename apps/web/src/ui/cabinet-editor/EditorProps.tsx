// Upozornění dole v panelu editoru skříně: rozpětí polic, sokl, spotřebič v dráze posuvných dveří a nezávislá čela.
import { slidingClashes, type Cabinet } from '@bim-light/core';
import { WarnText } from '../cabinet-menu/warn-text.tsx';
import { FrontProblems } from './FrontProps.tsx';
import { SpanWarnings } from './FittingProps.tsx';
import { PlinthWarnings } from './LegProps.tsx';
import { pickedBoardsOf } from '../../session/cabinet-board.ts';
import type { Session } from '../../session/session.ts';

/** Spotřebič, do kterého by narazila posuvná křídla. */
function SlidingWarnings({ s, c }: { s: Session; c: Cabinet }) {
  const bad = slidingClashes(s.model, c);
  if (!bad.length) return null;
  return (
    <div class="cab-warn" data-testid="sliding-warnings" role="status">
      {bad.map((x) => (
        <p key={x}>
          ⚠ <WarnText s={s} c={c} text={x} />
        </p>
      ))}
    </div>
  );
}

/** Hlášky skříně: prohnuté police a nesoulad nezávislých čel s vnitřkem; bez nich nic. */
export const Warnings = ({ s, c }: { s: Session; c: Cabinet }) => (
  <div class="cp-warns">
    <SpanWarnings s={s} c={c} />
    <PlinthWarnings s={s} c={c} />
    <SlidingWarnings s={s} c={c} />
    {!pickedBoardsOf(c.id).length && <FrontProblems c={c} />}
  </div>
);
