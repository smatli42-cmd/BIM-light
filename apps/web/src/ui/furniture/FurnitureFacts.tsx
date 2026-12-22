// Označení a údaje kusu nábytku v info boxu (I1c, STAV-interier I1c 7): označení
// (furniture.setMark – stejné jako AI), místnost podle polohy kusu a rozměry. Skříň má pole označení
// atypu ve vlastním oddílu, tady jen místnost a rozměry.
import { furnitureFactsOf, sameTypeIds, type Id } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { Txt } from '../cabinet/fields.tsx';

export function FurnitureFacts({ s, id, mark = true }: { s: Session; id: Id; mark?: boolean }) {
  const f = furnitureFactsOf(s.model, id);
  if (!f) return null;
  const same = f.kind === 'cabinet' ? sameTypeIds(s.model, id).length : 1;
  return (
    <div data-testid="furniture-facts">
      {mark && (
        <Txt
          label="Označení"
          testid="furniture-mark"
          value={f.mark}
          on={(v) => s.run('furniture.setMark', { elementId: id, mark: v })}
        />
      )}
      {same > 1 && (
        <div class="muted" data-testid="furniture-same">
          Stejné skříně: {same} ks – mají společné označení, přepis změní všechny.
        </div>
      )}
      <div class="muted" data-testid="furniture-room">
        Místnost: {f.room || '–'}
      </div>
      <div class="muted">Rozměry: {f.size} mm</div>
    </div>
  );
}
