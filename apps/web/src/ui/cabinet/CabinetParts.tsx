// Seznam dílců skříně v info boxu (nábytek N1b): pozice, název, materiál, rozměry, počet; seříznuté dílce
// (šikmina) označené hvězdičkou. Stejná data jako dotaz cabinet.parts.
import { cabinetParts, type Cabinet } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { Section } from '../infobox/Section.tsx';

export function CabinetParts({ s, c }: { s: Session; c: Cabinet }) {
  const rows = cabinetParts(s.model, c);
  return (
    <Section
      title="Seznam dílců"
      info="Stejné dílce sečtené; * = seříznuto šikminou, přířez upravit podle skutečnosti."
    >
      <table class="ib-table" data-testid="cabinet-parts">
        <thead>
          <tr>
            <th>Poz.</th>
            <th>Název</th>
            <th>Materiál</th>
            <th>Rozměry</th>
            <th>Ks</th>
            <th title="Ručně upravený dílec (zámek) – přestavba přihrádek ho nemění">🔒</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.position} data-testid={`cabinet-part-${r.position}`}>
              <td>{r.position}</td>
              <td>
                {r.name}
                {r.clipped ? ' *' : ''}
              </td>
              <td>{r.material}</td>
              <td>
                {r.length} × {r.width} × {r.thickness}
              </td>
              <td>{r.count}</td>
              <td data-testid={`cabinet-part-lock-${r.position}`}>
                {r.boardIds.some((id) => c.boards.find((b) => b.id === id)?.locked) ? '🔒' : ''}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </Section>
  );
}
