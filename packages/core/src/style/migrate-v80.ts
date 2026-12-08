// Migrace projektu 80 → 81 (návrh šablon a pohledů 2.1, etapa SP1): styl je úplná sada – dostane pořadí
// v přepínači sad (`order` podle dosavadního pořadí), předlohu (`presetOf`: Studie / Projekt podle názvu,
// Elektro podle stálého id) a výchozí filtr rekonstrukce `phaseFilterId: null` (= vše, kresba beze změny).
// Pohled s `phaseFilterId: null` dál znamená „vše“, protože styl žádnou fázi nemá. Jen data (zmrazený tvar
// verze 80); totéž dělá `withStyleSets` u nového projektu.
type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);

const PRESET_BY_NAME: Readonly<Record<string, string>> = { Studie: 'study', Projekt: 'project' };

function presetOf(style: Obj): string | null {
  if (style['id'] === 'style-electro') return 'electro';
  return typeof style['name'] === 'string' ? (PRESET_BY_NAME[style['name']] ?? null) : null;
}

export function projectV80toV81(data: Obj): Obj {
  const display = data['display'];
  if (!isObj(display) || !isObj(display['styles'])) return data;
  const styles = Object.entries(display['styles']).map(([id, s], order) => {
    if (!isObj(s)) return [id, s] as const;
    return [id, { phaseFilterId: null, order, presetOf: presetOf(s), ...s }] as const;
  });
  return { ...data, display: { ...display, styles: Object.fromEntries(styles) } };
}
