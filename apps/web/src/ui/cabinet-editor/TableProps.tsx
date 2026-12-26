// Doplňky desky stolu (atyp A4, navrh-jednotny-predmet J3) – průchodka, blok zásuvek, zásuvka, kabelový žlab.
// Klik do desky v půdorysu položí předmět (item.place), × ho smaže (item.delete).
import {
  KIT_WORKTOP,
  kitBoard,
  tableAccessories,
  tableTop,
  TEMPLATES,
  type Board,
  type Cabinet,
  type ItemTemplateId,
} from '@bim-light/core';
import { startBoardCutoutPlacing } from '../../session/board-cutout-place.ts';
import type { Session } from '../../session/session.ts';
import { IconButton } from '../icons/Icon.tsx';

/** Výchozí rozměr šablony (průchodka = průměr). */
function sizeOf(t: ItemTemplateId) {
  const d = (k: string) => Number(TEMPLATES[t].params.find((p) => p.key === k)?.default ?? 0);
  return t === 'grommet'
    ? { width: d('diameter'), depth: d('diameter') }
    : { width: d('width'), depth: d('depth') };
}

/** Deska pro průchodku a další doplňky: stůl, pracovní deska pultu, nebo volná deska. */
export const accessoryTop = (c: Cabinet): Board | undefined =>
  tableTop(c) ??
  kitBoard(c, KIT_WORKTOP) ??
  c.boards.find((b) => b.role === 'tableTop' && b.orientation === 'flat');

export function placeAccessory(s: Session, c: Cabinet, template: ItemTemplateId) {
  const top = accessoryTop(c);
  if (!top) return;
  const size = sizeOf(template);
  startBoardCutoutPlacing(s, {
    cabinetId: c.id,
    boardId: top.id,
    ...size,
    radius: template === 'grommet' ? size.width / 2 : 5,
    view: 'plan',
    template,
  });
}

/** Doplňky na desce stolu s rozměrem a křížkem k odebrání. */
export function AccessoryList({ s, c }: { s: Session; c: Cabinet }) {
  return (
    <ul class="table-acc">
      {tableAccessories(s.model, c.id).map((it) => {
        const t = s.model.itemTypes[it.typeId];
        const p = { ...t?.params, ...it.params };
        const size = p.diameter !== undefined ? `ø ${p.diameter}` : `${p.width} × ${p.depth}`;
        return (
          <li key={it.id} data-testid={`table-acc-${it.id}`}>
            {t?.name} {size}
            <IconButton
              icon="close"
              label="Odebrat doplněk"
              onClick={() => s.run('item.delete', { itemIds: [it.id] })}
            />
          </li>
        );
      })}
    </ul>
  );
}
