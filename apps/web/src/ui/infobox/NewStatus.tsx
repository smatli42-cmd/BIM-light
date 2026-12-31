// Stav nových prvků (fáze, jako paleta Rekonstrukce v Archicadu; pokyn uživatele 2026-11-26): nejdřív
// „Stávající“ a kreslí se zaměření, pak „Nový“ a kreslí se návrh. Výchozí je podle pohledu (B3). Platí pro stěny i otvory; je to volba
// nástroje (ne data modelu), nový prvek ji dostane do svého příkazu.
import { newStatusIn, type Status } from '@bim-light/core';
import { drawnView, newStatusChoice, pickNewStatus, type NewStatusChoice } from '../../session/new-status.ts';
import type { Session } from '../../session/session.ts';

export const STATUS_LABELS: [Status, string][] = [
  ['existing', 'Stávající'],
  ['demolished', 'Bourání'],
  ['new', 'Nový'],
];

/** Volby pro nový prvek: podle pohledu (s tím, co to teď znamená) a tři stavy. */
export function newStatusOptions(
  s: Session,
  labels: readonly (readonly [string, string])[] = STATUS_LABELS,
): [NewStatusChoice, string][] {
  const byView = newStatusIn(s.model, drawnView(s));
  const now = labels.find(([v]) => v === byView)?.[1].toLowerCase() ?? '';
  const own = labels.map(([v, label]): [NewStatusChoice, string] => [v as Status, label]);
  return [['view', `podle pohledu (${now})`], ...own];
}

export function NewStatusField({ s }: { s: Session }) {
  return (
    <label>
      Stav nových prvků (fáze)
      <select
        data-testid="new-status"
        value={newStatusChoice(s)}
        onChange={(e) => pickNewStatus(s, e.currentTarget.value as NewStatusChoice)}
      >
        {newStatusOptions(s).map(([v, label]) => (
          <option key={v} value={v}>
            {label}
          </option>
        ))}
      </select>
    </label>
  );
}
