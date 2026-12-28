// Zařizovací předměty a vývody ve výkresu místnosti (docs/navrh-zarizovaci-predmety.md, Z3): volba nahoře v pravém panelu
// výkresu, za přepínačem. Dosavadní výkres obkladu je bez předmětů, dokud je tu někdo nezapne.
import type { RoomElevation } from '@bim-light/core';
import { flag } from '../../flags.ts';
import type { Session } from '../../session/session.ts';
import '../../styles/fixtures.css';

const FIXTURES = [
  ['none', 'Bez předmětů'],
  ['items', 'Předměty'],
  ['outlets', 'Předměty a vývody'],
] as const;

export function DrawingFixtures({ s, e }: { s: Session; e: RoomElevation }) {
  if (!flag('zarizovaci-predmety')) return null;
  return (
    <label class="fx-drawing">
      Na stěnách
      <select
        data-testid="elevation-fixtures"
        title="Zařizovací předměty na stěnách s kótami os a výšek, případně i vývody vody a odpadu"
        value={e.fixtures ?? 'none'}
        onChange={(ev) =>
          s.run('roomElevation.update', { roomElevationId: e.id, fixtures: ev.currentTarget.value })
        }
      >
        {FIXTURES.map(([k, label]) => (
          <option key={k} value={k}>
            {label}
          </option>
        ))}
      </select>
    </label>
  );
}
