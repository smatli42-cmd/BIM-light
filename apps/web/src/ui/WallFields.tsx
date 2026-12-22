// Společné pole stěny v panelech: výběr typu.

import type { Session } from '../session/session.ts';

export function TypeSelect(props: {
  s: Session;
  value: string;
  mixed: boolean;
  testid: string;
  onPick: (id: string) => void;
}) {
  return (
    <label>
      Typ
      <select
        data-testid={props.testid}
        value={props.mixed ? '' : props.value}
        onChange={(e) => props.onPick(e.currentTarget.value)}
      >
        {props.mixed && <option value="">(různé)</option>}
        {Object.values(props.s.model.wallTypes).map((t) => (
          <option key={t.id} value={t.id}>
            {t.name}
          </option>
        ))}
      </select>
    </label>
  );
}
