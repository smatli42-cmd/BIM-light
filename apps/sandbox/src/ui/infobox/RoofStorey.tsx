// Domovské podlaží střechy v info boxu (připomínka uživatele 2026-11-29; Archicad Home Story, Revit Base
// Level). Výchozí: střecha zůstane ve stejné výšce a přepočte se ref. čára nad podlahou; zaškrtnuté
// „Zachovat odsazení“ = odsazení zůstane a střecha se posune s podlažím. Jen volá příkaz roof.setStorey.
import { useState } from 'preact/hooks';
import type { Roof } from '@bim-light/core';
import type { Session } from '../../session/session.ts';

export function RoofStorey({ s, roof }: { s: Session; roof: Roof }) {
  const [keepOffset, setKeepOffset] = useState(false);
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
              keepElevation: !keepOffset,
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
      <label class="check" title="Odsazení ref. čáry od podlaží zůstane, střecha se posune s podlažím.">
        <input
          type="checkbox"
          data-testid="roof-storey-keep-offset"
          checked={keepOffset}
          onChange={(e) => setKeepOffset(e.currentTarget.checked)}
        />
        Při změně zachovat odsazení
      </label>
    </>
  );
}
