// Domovské podlaží střechy v info boxu (připomínka uživatele 2026-11-29; Archicad Home Story, Revit Base
// Level). Výchozí (připomínka 2026-11-29, druhá): odsazení zůstane a střecha se přesune s podlažím;
// zaškrtnuté „Zachovat výšku“ = zůstane na místě a přepočte se ref. čára nad podlahou. Jen volá roof.setStorey.
import { useState } from 'preact/hooks';
import type { Roof } from '@bim-light/core';
import type { Session } from '../../session/session.ts';

export function RoofStorey({ s, roof }: { s: Session; roof: Roof }) {
  const [keepHeight, setKeepHeight] = useState(false);
  const storeys = Object.values(s.model.storeys).sort((a, b) => a.elevation - b.elevation);
  return (
    <>
      <label>
        Domovské podlaží
        <select
          data-testid="roof-storey"
          value={roof.storeyId}
          onChange={(e) =>
            s.run('roof.setStorey', {
              roofIds: [roof.id],
              storeyId: e.currentTarget.value,
              keepElevation: keepHeight,
            })
          }
        >
          {storeys.map((st) => (
            <option key={st.id} value={st.id}>
              {st.name}
            </option>
          ))}
        </select>
      </label>
      <label class="check" title="Střecha zůstane ve stejné výšce, přepočte se ref. čára nad podlahou.">
        <input
          type="checkbox"
          data-testid="roof-storey-keep-height"
          checked={keepHeight}
          onChange={(e) => setKeepHeight(e.currentTarget.checked)}
        />
        Při změně zachovat výšku (přepočítat odsazení)
      </label>
    </>
  );
}
