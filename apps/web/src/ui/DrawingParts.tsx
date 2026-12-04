// Co je v pohledu vidět (pokyn uživatele 2026-11-30): podprvky kresby stylu po skupinách (Okna a dveře…)
// se zaškrtávátky – generované z katalogu jádra (partsOfView), ne psané ručně. Změna = místní úprava
// pohledu (view.setParts, „upraveno“); Uložit jako styl ji převezme.
import { partsOfView, type GraphicView } from '@bim-light/core';
import type { Session } from '../session/session.ts';

export function DrawingParts({ s, view }: { s: Session; view: GraphicView & { id: string } }) {
  const parts = partsOfView(s.model.display, view);
  const groups = [...new Set(parts.map((p) => p.group))];
  return (
    <div class="drawing-parts" data-testid="drawing-parts">
      {groups.map((g) => (
        <fieldset key={g}>
          <legend>{g}</legend>
          {parts
            .filter((p) => p.group === g)
            .map((p) => (
              <label key={p.key} title={p.description}>
                <input
                  type="checkbox"
                  data-testid={`part-${p.key}`}
                  checked={p.visible}
                  onChange={(e) =>
                    s.run('view.setParts', { viewId: view.id, parts: { [p.key]: e.currentTarget.checked } })
                  }
                />
                {p.label}
              </label>
            ))}
        </fieldset>
      ))}
    </div>
  );
}
