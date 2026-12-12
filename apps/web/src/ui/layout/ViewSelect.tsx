// Rozbalovací seznam pohledů v hlavičce okna. S přepínačem pohledy-ovladani (návrh ovládání pohledů, bod 4)
// rozdělený na Pracovní okna (podlaží) a Uložené pohledy, ať je vidět, co je co.
import type { View } from '@bim-light/core';
import { flag } from '../../flags.ts';
import type { Session } from '../../session/session.ts';
import { setWindowView } from '../../session/windows.ts';

const option = (x: View, label = x.name) => (
  <option key={x.id} value={x.id}>
    {label}
  </option>
);

export function ViewSelect(p: { s: Session; index: number; v: View; testid: string }) {
  const { s } = p;
  const all = Object.values(s.model.views);
  const working = all.filter((x) => !x.saved);
  const saved = all.filter((x) => x.saved);
  return (
    <select
      data-testid={p.testid}
      value={p.v.id}
      onChange={(e) => setWindowView(s, p.index, e.currentTarget.value)}
    >
      {flag('pohledy-ovladani') ? (
        <>
          <optgroup label="Pracovní okna">
            {working.map((x) => option(x, `${s.model.storeys[x.storeyId]?.name ?? x.name} · pracovní`))}
          </optgroup>
          {saved.length > 0 && <optgroup label="Uložené pohledy">{saved.map((x) => option(x))}</optgroup>}
        </>
      ) : (
        all.map((x) => option(x))
      )}
    </select>
  );
}
