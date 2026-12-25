// Sada Nábytek tak, jak ji zakládala migrace 96 → 97 (revize 03-3: starý krok dává pořád stejný výsledek):
// stavba šedě pravidlem „Nábytek – stavba tence“, bez stavu Šedá vrstev a bez vzhledu šedé stylu. Nový
// projekt má šedou ve stavu vrstev (H1b, cabinet/furniture-display.ts).
import { FURNITURE_DISPLAY as F, withFurnitureDisplay } from '../cabinet/furniture-display.ts';
import type { DisplaySettings, Rule, Style } from '../style/types.ts';

const RULE: Rule = {
  id: 'rule-furniture-thin',
  name: 'Nábytek – stavba tence',
  conditions: [
    { property: 'category', op: 'neq', value: 'furniture' },
    { property: 'category', op: 'neq', value: 'room' },
    { property: 'category', op: 'neq', value: 'drawing-2d' },
    { property: 'category', op: 'neq', value: 'label' },
    { property: 'category', op: 'neq', value: 'dimension' },
  ],
  effect: { lineColor: '#7a7a7a', hatch: 'none', fillColor: null, cutPen: 2 },
};

/** Tehdejší tvar stylu: přepínače razítka a barva kót v polích stylu (od NZ6 položky kresby), bez vzhledu šedé. */
function styleV97({ halftone: _h, items: _i, ...s }: Style): Style {
  const {
    id,
    name,
    layerCombinationId,
    detail,
    overrideCombinationId,
    categoryGraphics,
    tileJoints,
    ...rest
  } = s;
  return {
    ...{ id, name, layerCombinationId, detail, overrideCombinationId, categoryGraphics },
    labels: { roomNumber: false, roomName: true, roomArea: false, elevations: true },
    tileJoints,
    items: {
      'cabinet.cutBold': { visible: false },
      'cabinet.viewHidden': { visible: true, lineType: 'dashed-fine' },
    },
    dimension: { color: '#1f5fd1' },
    ...rest,
  } as Style;
}

export function withFurnitureDisplayV97(display: DisplaySettings): DisplaySettings {
  if (display.layers[F.annotations]) return display;
  const d = withFurnitureDisplay(display);
  const combo = d.layerCombinations[F.layerCombination];
  const style = d.styles[F.style];
  if (!combo || !style) return d;
  const states = Object.fromEntries(
    Object.entries(combo.states).map(([id, { halftone: _x, ...st }]) => [id, st]),
  );
  return {
    ...d,
    layerCombinations: { ...d.layerCombinations, [combo.id]: { ...combo, states } },
    rules: { ...d.rules, [RULE.id]: RULE },
    overrideCombinations: {
      ...d.overrideCombinations,
      [F.combo]: { id: F.combo, name: 'Nábytek – stavba tence', ruleIds: [RULE.id] },
    },
    styles: { ...d.styles, [style.id]: styleV97(style) },
  };
}
