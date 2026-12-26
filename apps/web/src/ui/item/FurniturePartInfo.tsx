// Čalouněný panel, sedák, opěrák a vlastní díl nábytku v projektu (přepínač nabytek-menu; pokyn uživatele 2026-12-26):
// jen souhrn, Upravit v editoru a Smazat – stejně jako pracovní deska (WorktopEditLink.tsx). Pole jsou v editoru.
import { itemPickKind, type Item } from '@bim-light/core';
import { editFurniturePart, needsJoin } from '../../session/assembly-soft.ts';
import type { Session } from '../../session/session.ts';
import { holderText } from '../item-place/face-names.ts';
import { itemName } from '../cabinet-menu/selection.ts';

const num = (v: unknown) => String(Math.round(Number(v)));

/** Míry souhrnu: šířka × výška (× tloušťka), u řady počet polí. */
function sizes(it: Item): string {
  const p = it.params;
  const all = [p['width'], p['height'], p['thickness'] ?? p['depth']].filter((v) => typeof v === 'number');
  const n = Number(p['cols'] ?? 1) * Number(p['rows'] ?? 1);
  return `${all.map(num).join(' × ')} mm${n > 1 ? `, ${n} ${n < 5 ? 'pole' : 'polí'}` : ''}`;
}

export function FurniturePartInfo({ s, it }: { s: Session; it: Item }) {
  const join = needsJoin(s, it);
  return (
    <div data-testid="item-info">
      <div data-testid="item-part-project">
        <button
          class="primary"
          data-testid="item-editor-open"
          title={
            join
              ? 'Skříně kolem se seskupí do nábytkové sestavy a otevře se její editor'
              : 'Otevře editor nábytku, na kterém kus drží, a vybere ho'
          }
          onClick={() => editFurniturePart(s, it)}
        >
          {join ? 'Seskupit a upravit v editoru' : 'Upravit v editoru'}
        </button>
        <h4>
          {itemName(s.model, it)} {it.mark}
        </h4>
        <p class="hint" data-testid="item-part-summary">
          {[holderText(s.model, it), ...(itemPickKind(s.model, it) === 'dil' ? [] : [sizes(it)])].join(' · ')}
        </p>
        <button data-testid="item-part-delete" onClick={() => s.run('item.delete', { itemIds: [it.id] })}>
          Smazat
        </button>
      </div>
    </div>
  );
}
