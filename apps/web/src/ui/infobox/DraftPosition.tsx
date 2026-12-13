// Přesná poloha 2D kresby na papíře (V3b, připomínka uživatele 2026-12-13): X a Y prvního úchytu (vložný bod
// textu, začátek čáry, první roh obdélníku) v mm od levého dolního rohu razítka nebo papíru výkresu; Enter
// = draft.setPosition. Stejné číslo dá stejný text opakovaně přesně na stejné místo.
import { shapeVertices, type DraftItem } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { NumberInput } from '../NumberInput.tsx';

const r1 = (n: number) => Math.round(n * 10) / 10;

export function DraftPosition({ s, d }: { s: Session; d: DraftItem }) {
  const at = shapeVertices(d.shape)[0];
  if (!at || (d.owner.kind !== 'titleBlock' && d.owner.kind !== 'sheet')) return null;
  const set = (patch: { x?: number; y?: number }) => s.run('draft.setPosition', { draftId: d.id, ...patch });
  const from =
    d.owner.kind === 'titleBlock' ? 'od levého dolního rohu razítka' : 'od levého dolního rohu papíru';
  return (
    <div data-testid="draft-position" title={`Poloha v mm ${from}`}>
      <label class="pi-row">
        <span class="pi-label">X (mm)</span>
        <NumberInput value={r1(at.x)} testid="draft-pos-x" onSet={(x) => set({ x })} />
      </label>
      <label class="pi-row">
        <span class="pi-label">Y (mm)</span>
        <NumberInput value={r1(at.y)} testid="draft-pos-y" onSet={(y) => set({ y })} />
      </label>
    </div>
  );
}
