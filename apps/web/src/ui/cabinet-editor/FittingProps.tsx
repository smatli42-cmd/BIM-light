// Hláška průhybu police v panelu editoru skříně (E4b).
import { shelfSpans, type Cabinet } from '@bim-light/core';
import '../../styles/cabinet-e4.css';
import type { Session } from '../../session/session.ts';

/** Hlášky průhybu všech polic skříně (nahoře v panelu). */
export function SpanWarnings({ s, c }: { s: Session; c: Cabinet }) {
  const bad = shelfSpans(s.model, c).filter((x) => x.message);
  if (!bad.length) return null;
  return (
    <div class="cab-warn" data-testid="span-warnings" role="status">
      {bad.map((x) => (
        <p key={x.boardId}>⚠ {x.message}</p>
      ))}
    </div>
  );
}
