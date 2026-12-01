// Řádek tabulky Nastavení podlaží: klik vybere, dvojklik otevře podlaží; název, úroveň a výška se píšou
// přímo do řádku (Enter / opuštění pole název zapíše). Testovací id podle pořadí odspodu (0 = nejnižší).
import type { StoreyRow } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { openStorey } from '../../session/sets.ts';
import { NumberInput } from '../NumberInput.tsx';
import { renameStorey, selectStoreyRow } from './storey-actions.ts';

const bpv = (v: number) => v.toLocaleString('cs-CZ', { minimumFractionDigits: 3, maximumFractionDigits: 3 });

export function StoreyTableRow({ s, row, selected }: { s: Session; row: StoreyRow; selected: boolean }) {
  const i = row.index;
  const active = s.storeyId === row.id;
  return (
    <tr
      data-testid={`storey-row-${i}`}
      class={`${selected ? 'selected' : ''} ${active ? 'active' : ''}`}
      aria-selected={selected}
      onMouseDown={() => selected || selectStoreyRow(s, row.id)}
      onDblClick={(e) => e.target instanceof HTMLInputElement || openStorey(s, row.id)}
    >
      <td class="num" title={row.autoName ? 'Automatický název – po vložení nebo smazání se přečísluje' : ''}>
        {row.number}
      </td>
      <td>
        <input
          data-testid={`storey-name-${i}`}
          key={row.name}
          defaultValue={row.name}
          onKeyDown={(e) => e.key === 'Enter' && renameStorey(s, row.id, e.currentTarget.value)}
          onBlur={(e) => renameStorey(s, row.id, e.currentTarget.value)}
        />
      </td>
      <td>
        <NumberInput
          testid={`storey-elev-${i}`}
          value={row.elevation}
          onSet={(v) => s.run('storey.update', { storeyId: row.id, elevation: v })}
        />
      </td>
      <td>
        <NumberInput
          testid={`storey-height-${i}`}
          value={row.height}
          onSet={(v) => s.run('storey.update', { storeyId: row.id, height: v })}
        />
      </td>
      <td class="num muted" data-testid={`storey-bpv-${i}`}>
        {bpv(row.elevationBpv)}
      </td>
    </tr>
  );
}
