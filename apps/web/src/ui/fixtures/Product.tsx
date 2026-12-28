// Řádek Výrobek a výpis v panelu zařizovacího předmětu a jeho stránka (maketa, scéna Vybrané umyvadlo): označení, výrobce,
// kód a popis do výpisu. Údaje patří typu; Samostatný typ oddělí vybraný kus.
import { composedDescription, isListed, productOf, type Item, type ItemType } from '@bim-light/core';
import { flag } from '../../flags.ts';
import type { Session } from '../../session/session.ts';
import { Txt } from '../cabinet/fields.tsx';
import { Note, Row } from '../cabinet-menu/parts.tsx';

type P = { s: Session; it: Item; type: ItemType };

export const PRODUCT_PAGE = 'Výrobek a výpis';

export function ProductRow({ s, it, type, open }: P & { open: () => void }) {
  if (!flag('zarizovaci-predmety') || !isListed(s.model, it)) return null;
  const { maker, code } = productOf(type);
  return (
    <div class="cm-sez">
      <Row
        testid="fixture-product"
        name={PRODUCT_PAGE}
        pic="oznaceni"
        note={[maker, code].filter(Boolean).join(' ') || 'výrobce, kód, poznámka'}
        run={open}
      />
    </div>
  );
}

export function ProductPage({ s, it, type }: P) {
  const own = productOf(type);
  const same = Object.values(s.model.items).filter((x) => x.typeId === type.id).length;
  const set = (p: Record<string, string>) => s.run('itemType.update', { typeId: type.id, ...p });
  return (
    <div class="cm-dnes">
      <Txt label="Označení" testid="product-mark" value={type.mark} on={(mark) => set({ mark })} />
      <Txt label="Výrobce" testid="product-maker" value={own.maker} on={(maker) => set({ maker })} />
      <Txt label="Kód" testid="product-code" value={own.code} on={(code) => set({ code })} />
      <Txt
        label="Popis ve výpisu"
        testid="product-description"
        value={own.description}
        on={(description) => set({ description })}
      />
      {!own.description && <Note>Bez popisu bude ve výpisu: {composedDescription(s.model, it)}.</Note>}
      {same > 1 && (
        <>
          <Note>
            Platí pro všech {same} kusů typu {type.mark}.
          </Note>
          <button
            type="button"
            class="btn"
            data-testid="product-own-type"
            title="Vybraný kus dostane vlastní označení a výrobek, ostatní zůstanou"
            onClick={() =>
              s.run('itemType.duplicate', { typeId: type.id, name: type.name, itemIds: [it.id] })
            }
          >
            Samostatný typ pro tento kus
          </button>
        </>
      )}
    </div>
  );
}
