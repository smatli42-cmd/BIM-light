// Upozornění skladba × úprava povrchu v info boxu místnosti (rozhodnutí uživatele 2026-12-08): omítka nebo
// dlažba zadaná dvakrát – ve skladbě i jako úprava. Počítá jádro (`finishWarnings`, dotaz covering.finishCheck).
import { finishWarnings, type Room } from '@bim-light/core';
import type { Session } from '../../session/session.ts';

export function CoveringWarnings({ s, r }: { s: Session; r: Room }) {
  const list = finishWarnings(s.model, r);
  if (!list.length) return null;
  const unique = [...new Set(list.map((w) => w.message))];
  return (
    <div class="covering-warnings" data-testid="covering-warnings">
      {unique.map((m) => (
        <p key={m}>⚠ {m}</p>
      ))}
    </div>
  );
}
