// Co skrývá sada a co pohled (zadání 2027-01-01): věta se jménem sady, seznam s Odkrýt u každého prvku a Odkrýt vše.
// Používá ji info box i panel trámu.
import { setHidden, unhideInSet } from '../../session/hidden.ts';
import type { Session } from '../../session/session.ts';

export function SetHiddenList({ s }: { s: Session }) {
  const set = setHidden(s);
  if (!set?.ids.length) return null;
  return (
    <details class="set-hidden" data-testid="set-hidden">
      <summary title="Tyto prvky se nekreslí v žádném pohledu s touto sadou">
        Skrývá sada {set.name} ({set.ids.length})
      </summary>
      <ul>
        {set.labels().map((h) => (
          <li key={h.id}>
            <span>{h.label}</span>
            <button
              data-testid={`set-unhide-${h.id}`}
              title={`Odkrýt ve všech pohledech se sadou ${set.name}`}
              onClick={() => unhideInSet(s, set.styleId, [h.id])}
            >
              Odkrýt
            </button>
          </li>
        ))}
      </ul>
      <button data-testid="set-unhide-all" onClick={() => unhideInSet(s, set.styleId)}>
        Odkrýt vše v sadě
      </button>
    </details>
  );
}
