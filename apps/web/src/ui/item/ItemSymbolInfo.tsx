// Značka typu předmětu v info boxu (návrh Značky 2D kap. 13, Z3): podrobnost značky, Upravit v Editoru 2D
// a Obnovit generovanou (jen u vlastní značky). Malý editor značek je zrušený; model mění jen příkazy.
import type { ItemType, SymbolDetail } from '@bim-light/core';
import { useState } from 'preact/hooks';
import { editItemSymbol } from '../../session/item-symbol.ts';
import type { Session } from '../../session/session.ts';
import { Seg } from '../stair/StairFields.tsx';

const DETAILS = [
  ['coarse', 'Hrubá'],
  ['medium', 'Střední'],
  ['fine', 'Jemná'],
] as const;

export function ItemSymbolInfo({ s, type }: { s: Session; type: ItemType }) {
  const [detail, setDetail] = useState<SymbolDetail>('medium');
  const own = !!type.planSymbols?.[detail];
  return (
    <div class="item-symbol-info" data-testid="item-symbol">
      <label>{`Značka shora${own ? ' (vlastní)' : ''}`}</label>
      <Seg
        testid="item-symbol-detail"
        value={detail}
        items={DETAILS}
        on={(v) => setDetail(v as SymbolDetail)}
      />
      <button
        data-testid="item-symbol-edit"
        title="Půdorysná značka typu v okně Editoru 2D – platí pro všechny kusy typu; Hotovo ji uloží"
        onClick={() => editItemSymbol(s, type.id, detail)}
      >
        Upravit v Editoru 2D
      </button>
      {own && (
        <button
          data-testid="item-symbol-reset"
          title="Zahodí vlastní značku této podrobnosti; vrátí se značka generovaná ze šablony"
          onClick={() => s.run('itemType.resetSymbol', { typeId: type.id, detail })}
        >
          Obnovit generovanou
        </button>
      )}
    </div>
  );
}
