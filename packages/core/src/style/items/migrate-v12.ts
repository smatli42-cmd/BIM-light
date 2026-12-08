// Migrace zobrazení 12 → 13 a projektu 78 → 79 (NZ1, jednotné nastavení zobrazení): projekt dostane tabulku
// významů čar (tovární = dosavadní konstanty LINE_USE a ABOVE_PEN, kresba se nezmění) a podprvky kresby
// (`parts`: klíč → vidět) se stanou hodnotami položek (`items`: klíč → { visible }) ve stylu i v místní
// úpravě pohledu a řezu. Hodnoty jsou zmrazené tady (otisky migrací, revize 03-3), ne z dnešního katalogu.
type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Tabulka významů čar ve verzi 13 (zmrazená kopie; dnešní je `defaultLineMeanings`). */
const V13_LINE_MEANINGS: Obj = {
  cut: { pen: 'cut', lineType: 'element' },
  projection: { pen: 'projection', lineType: 'element' },
  layer: { pen: 'layer', lineType: 'element' },
  above: { pen: 5, lineType: 'dash-double-dot' },
  hidden: { pen: 'projection', lineType: 'dashed' },
  axis: { pen: 'layer', lineType: 'dash-dot' },
  sectionPlane: { pen: 'projection', lineType: 'dash-dot' },
  boundary: { pen: 'layer', lineType: 'dashed' },
};

/** `parts` → `items` v jednom držiteli (styl, místní úpravy); už existující `items` mají přednost. */
function partsToItems(holder: Obj): Obj {
  if (!('parts' in holder)) return holder;
  const { parts, ...rest } = holder;
  if (!isObj(parts)) return rest;
  const fromParts = Object.fromEntries(
    Object.entries(parts)
      .filter(([, v]) => typeof v === 'boolean')
      .map(([key, visible]) => [key, { visible }]),
  );
  const items = { ...fromParts, ...(isObj(rest['items']) ? rest['items'] : {}) };
  return Object.keys(items).length ? { ...rest, items } : rest;
}

const mapRecords = (v: unknown, fn: (o: Obj) => Obj): unknown =>
  isObj(v) ? Object.fromEntries(Object.entries(v).map(([id, o]) => [id, isObj(o) ? fn(o) : o])) : v;

export function displayV12toV13(data: Obj): Obj {
  return {
    ...data,
    lineMeanings: isObj(data['lineMeanings']) ? data['lineMeanings'] : V13_LINE_MEANINGS,
    styles: mapRecords(data['styles'], partsToItems),
  };
}

const localItems = (v: Obj): Obj => (isObj(v['local']) ? { ...v, local: partsToItems(v['local']) } : v);

/** Projekt 78 → 79: totéž v nastavení zobrazení projektu, v pohledech a v řezech. */
export function projectV78toV79(data: Obj): Obj {
  const display = data['display'];
  return {
    ...data,
    ...(isObj(display) ? { display: { ...displayV12toV13(display), schemaVersion: 13 } } : {}),
    views: mapRecords(data['views'], localItems),
    ...('sections' in data ? { sections: mapRecords(data['sections'], localItems) } : {}),
  };
}
