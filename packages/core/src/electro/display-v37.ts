// Sada Elektro tak, jak ji zakládala migrace 36 → 37 (revize 03-3: starý krok dává pořád stejný výsledek):
// stavba šedě pravidlem „Elektro – stavba šedě“ v kombinaci přepisů „Elektro – podklad šedě“, bez stavu
// Šedá vrstev a bez pozdějších položek stylu. Nový projekt má šedou ve stavu vrstev (H1b, display.ts).
import type { LayerCombination, OverrideCombination, Rule, Style } from '../style/types.ts';

const RULE_ID = 'rule-electro-grey';

export const ELECTRO_RULE_V37: Rule = {
  id: RULE_ID,
  name: 'Elektro – stavba šedě',
  conditions: [
    { property: 'discipline', op: 'neq', value: 'electrical' },
    { property: 'category', op: 'neq', value: 'room' },
  ],
  effect: { lineColor: '#9a9a9a', fillColor: '#ececec', hatch: 'none', cutPen: 3 },
};

export const electroComboV37 = (id: string): OverrideCombination => ({
  id,
  name: 'Elektro – podklad šedě',
  ruleIds: [RULE_ID],
});

/** Přepínače popisků, které styl tehdy měl (od NZ6 položky kresby). */
const LABELS_V37 = {
  roomNumber: true,
  roomName: true,
  roomArea: false,
  elevations: true,
  electroMarks: true,
  electroHeights: true,
};

/** Styl bez pozdějších položek (povrchové šrafy, vzhled šedé) a s tehdejšími přepínači popisků. */
export function electroStyleV37({ items: _i, halftone: _h, ...s }: Style): Style {
  const { id, name, layerCombinationId, detail, overrideCombinationId, categoryGraphics, ...rest } = s;
  const head = { id, name, layerCombinationId, detail, overrideCombinationId, categoryGraphics };
  return { ...head, labels: LABELS_V37, ...rest } as Style;
}

/** Kombinace vrstev bez stavu Šedá. */
export const electroCombinationV37 = (c: LayerCombination): LayerCombination => ({
  ...c,
  states: Object.fromEntries(Object.entries(c.states).map(([id, { halftone: _h, ...st }]) => [id, st])),
});
