// Migrace zobrazení 13 → 14 a projektu 83 → 84 (pokyn uživatele 2026-12-09): schodiště a zábradlí v půdorysu
// tenkými čarami – projekt dostane tři vlastní významy čar (pero 1). Mění se jen tovární hodnoty: co uživatel
// nastavil jinak (význam „nad rovinou řezu“ / „zakrytá hrana“ v projektu nebo stylu, pero pohledu kategorie
// schodiště či zábradlí), nové významy převezmou, takže kresba zůstane. Hodnoty položek (patro 2–6) jsou nad
// významy a nemění se. Zmrazené hodnoty verze 13 (otisky migrací), ne z dnešních knihoven.
type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const obj = (v: unknown): Obj => (isObj(v) ? v : {});

/** Tovární hodnoty verze 13: co se ve verzi 14 smí přepnout na tenké pero. */
const V13_ABOVE = { pen: 5, lineType: 'dash-double-dot' };
const V13_HIDDEN = { pen: 'projection', lineType: 'dashed' };
const THIN = 1;

/** Má grafika kategorií vlastní pero pohledu schodiště nebo zábradlí? (tovární hodnota ho nemá) */
const ownStairPen = (categories: unknown): boolean =>
  ['stair', 'railing'].some((c) => obj(obj(categories)[c])['projectionPen'] !== undefined);

function projectMeanings(display: Obj): Obj {
  const table = obj(display['lineMeanings']);
  const above = { ...V13_ABOVE, ...obj(table['above']) };
  const hidden = { ...V13_HIDDEN, ...obj(table['hidden']) };
  const own = ownStairPen(display['categoryGraphics']);
  return {
    stairs: { pen: own ? 'projection' : THIN, lineType: 'element' },
    stairsAbove: { pen: above.pen === V13_ABOVE.pen ? THIN : above.pen, lineType: above.lineType },
    stairsHidden: {
      pen: hidden.pen !== V13_HIDDEN.pen ? hidden.pen : own ? 'projection' : THIN,
      lineType: hidden.lineType,
    },
    ...table,
  };
}

/** Přepisy ve stylu: co styl měnil pro schodiště přes společné významy nebo pero kategorie, platí dál. */
function styleWithMeanings(style: Obj, table: Obj): Obj {
  const own = obj(style['lineMeanings']);
  const pen = ownStairPen(style['categoryGraphics']) ? { pen: 'projection' } : {};
  // Zakryté čáry šly perem kategorie jen tehdy, když je projekt nechával na peru prvku.
  const hiddenPen = obj(table['hidden'])['pen'] ?? V13_HIDDEN.pen;
  const added = Object.entries({
    stairs: pen,
    stairsAbove: obj(own['above']),
    stairsHidden: { ...(hiddenPen === V13_HIDDEN.pen ? pen : {}), ...obj(own['hidden']) },
  }).filter(([, v]) => Object.keys(v).length);
  if (!added.length) return style;
  return { ...style, lineMeanings: { ...Object.fromEntries(added), ...own } };
}

export function displayV13toV14(data: Obj): Obj {
  const styles = data['styles'];
  const table = obj(data['lineMeanings']);
  return {
    ...data,
    lineMeanings: projectMeanings(data),
    ...(isObj(styles)
      ? {
          styles: Object.fromEntries(
            Object.entries(styles).map(([id, s]) => [id, isObj(s) ? styleWithMeanings(s, table) : s]),
          ),
        }
      : {}),
  };
}

export function projectV83toV84(data: Obj): Obj {
  const display = data['display'];
  if (!isObj(display)) return data;
  return { ...data, display: { ...displayV13toV14(display), schemaVersion: 14 } };
}
