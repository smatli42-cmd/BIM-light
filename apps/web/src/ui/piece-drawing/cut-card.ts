// Karta značky řezu ve výkresu kusu: jak se řez jmenuje, kam se dívá a co udělá klik, šipka a tah.
import { isCutSide, otherLook, PIECE_LOOK_NAMES, pieceLook, type Id, type Model } from '@bim-light/core';
import type { Card } from '../hover-card-data.ts';

export function cutCard(m: Model, id: Id): Card | null {
  const sec = m.sections[id];
  const p = sec?.piece;
  if (!sec || !p || !isCutSide(p.side)) return null;
  const other = otherLook(p);
  return {
    icon: 'section',
    title: `Řez ${sec.mark}`,
    sub: sec.name,
    head: PIECE_LOOK_NAMES[pieceLook(p)],
    note: 'směr řezu',
    rows: [
      ['Klik', 'vybere řez'],
      ...(other ? [['Klik na šipku', `otočí na ${PIECE_LOOK_NAMES[other]}`] as [string, string]] : []),
      ['Tah', 'posune řez'],
    ],
  };
}
