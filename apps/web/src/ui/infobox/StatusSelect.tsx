// Stav (fáze) vybraných prvků – stávající / bourání / nový; stejná volba u stěn, desek i místností.
import { STATUS_LABELS } from './NewStatus.tsx';

export function StatusSelect(o: {
  testid: string;
  /** undefined = vybrané prvky mají různý stav. */
  value: string | undefined;
  onPick: (v: string) => void;
}) {
  return (
    <label>
      Stav (fáze)
      <select
        data-testid={o.testid}
        value={o.value ?? ''}
        onChange={(e) => e.currentTarget.value && o.onPick(e.currentTarget.value)}
      >
        {o.value === undefined && <option value="">různé</option>}
        {STATUS_LABELS.map(([v, label]) => (
          <option key={v} value={v}>
            {label}
          </option>
        ))}
      </select>
    </label>
  );
}
