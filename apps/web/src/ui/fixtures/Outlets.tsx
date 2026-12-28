// Řádek Vývody v panelu vybraného zařizovacího předmětu a jeho stránka (maketa, scéna Vybrané umyvadlo): výšky a rozteč
// připojení pro výkres koupelny. V půdorysu se vývody nekreslí.
import { fullParams, sourceKey, typeTemplate, type Item } from '@bim-light/core';
import { outletNote, outletParams } from '../../session/fixture-outlets.ts';
import type { Session } from '../../session/session.ts';
import { ItemFields } from '../cabinet-menu/new/ItemField.tsx';
import { Note, Row } from '../cabinet-menu/parts.tsx';

type P = { s: Session; it: Item };

function outletsOf({ s, it }: P) {
  const type = s.model.itemTypes[it.typeId];
  if (!type) return null;
  const t = typeTemplate(s.model, type);
  const values = fullParams(t, it.params);
  const params = outletParams(sourceKey(type.source), t.params, values);
  return params.length ? { params, values } : null;
}

export function OutletsRow(p: P & { open: () => void }) {
  const o = outletsOf(p);
  if (!o) return null;
  return (
    <div class="cm-sez">
      <Row
        testid="fixture-outlets"
        name="Vývody"
        pic="vyvody"
        note={outletNote(o.params, o.values)}
        run={p.open}
      />
    </div>
  );
}

export function OutletsPage(p: P) {
  const o = outletsOf(p);
  if (!o) return null;
  return (
    <div class="cm-dnes">
      <ItemFields
        params={o.params}
        values={o.values}
        of={p.it.id}
        id="cm-item-param"
        label={(x) => x.replace(/ nad podlahou$/, '').replace(/^Osa odpadu$/, 'Odpad')}
        on={(params) => p.s.run('item.update', { itemId: p.it.id, params })}
      />
      <Note>Výšky jsou od podlahy. Vývody ukáže výkres koupelny, v půdorysu nejsou.</Note>
    </div>
  );
}
