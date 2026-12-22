// Cesta od skříně, pracovní desky nebo sestavy k předmětu, který v ní je (základ 19, uživatel 2026-12-22): řádek
// „V desce: Umyvadlová mísa – zapuštěné“, klik předmět vybere a info box hned ukáže jeho osazení.
import { itemsHostedBy, SEATING_NAMES, type HostedItem, type Id } from '@bim-light/core';
import { selectIds } from '../../session/groups.ts';
import type { Session } from '../../session/session.ts';
import { Icon } from '../icons/Icon.tsx';

const text = (x: HostedItem): readonly [string, string] =>
  x.seating && x.seating !== 'top'
    ? ['V desce', `${x.name} – ${SEATING_NAMES[x.seating].toLowerCase()}`]
    : ['Na desce', x.name];

export function HostedItems({ s, hosts }: { s: Session; hosts: readonly Id[] }) {
  const rows = itemsHostedBy(s.model, hosts);
  if (!rows.length) return null;
  return (
    <div class="seat-rows" data-testid="hosted-items">
      {rows.map((x) => {
        const [where, what] = text(x);
        return (
          <button
            key={x.id}
            type="button"
            class="seat-row"
            data-testid="hosted-item"
            title="Vybrat předmět"
            onClick={() => {
              selectIds(s, [x.id]);
              s.changed();
            }}
          >
            <span>
              <span class="muted">{where}:</span> {what}
            </span>
            <Icon name="chevron-right" size={14} />
          </button>
        );
      })}
    </div>
  );
}
