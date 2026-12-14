// Označení a údaje kusu nábytku v info boxu (I1c, STAV-interier I1c 7; jen se ?flags=i1c): označení
// (furniture.setMark – stejné jako AI), místnost podle polohy kusu a rozměry. Skříň má pole označení
// atypu ve vlastním oddílu, tady jen místnost a rozměry.
import { furnitureFactsOf, type Id } from '@bim-light/core';
import { flag } from '../../flags.ts';
import type { Session } from '../../session/session.ts';
import { Txt } from '../cabinet/fields.tsx';

export function FurnitureFacts({ s, id, mark = true }: { s: Session; id: Id; mark?: boolean }) {
  if (!flag('i1c')) return null;
  const f = furnitureFactsOf(s.model, id);
  if (!f) return null;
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
      <div class="muted" data-testid="furniture-room">
        Místnost: {f.room || '–'}
      </div>
      <div class="muted">Rozměry: {f.size} mm</div>
    </div>
  );
}
