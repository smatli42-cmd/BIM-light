// Klik mimo stěnu s nástrojem Okno, Dveře nebo Otvor (návrhy 12-30 A6): řekne, kam prvek patří. Dokud hláška
// svítí, další kliky ji neopakují.
import type { Session } from '../../session/session.ts';

export function missedWall(s: Session, name: 'okno' | 'dveře' | 'otvor') {
  const text = `Klikni na stěnu, ${name} patří do stěny.`;
  if (!s.toasts.some((t) => t.text === text)) s.toast(text);
}
