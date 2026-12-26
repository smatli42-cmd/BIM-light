// Upozornění nahoře v panelu editoru skříně: rozpětí polic, sokl a nezávislá čela.
import { type Cabinet } from '@bim-light/core';
import { FrontProblems } from './FrontProps.tsx';
import { SpanWarnings } from './FittingProps.tsx';
import { PlinthWarnings } from './LegProps.tsx';
import { pickedBoardsOf } from '../../session/cabinet-board.ts';
import type { Session } from '../../session/session.ts';

/** Hlášky skříně: prohnuté police a nesoulad nezávislých čel s vnitřkem; bez nich nic. */
export const Warnings = ({ s, c }: { s: Session; c: Cabinet }) => (
  <div class="cp-warns">
    <SpanWarnings s={s} c={c} />
    <PlinthWarnings s={s} c={c} />
    {!pickedBoardsOf(c.id).length && <FrontProblems c={c} />}
  </div>
);
