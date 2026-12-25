// Formát 169 → 170, balíček zobrazení 17 → 18 (NZ6): kóty, písmo, razítko, výškové kóty a popisky terénu jsou položky
// kresby; dřívější pole stylu se odstraní bez převodu (vývojová fáze) – přísné schéma balíčku by soubor odmítlo.
type Data = Record<string, unknown>;

/** Pole stylu, která nahradily položky kresby. */
const OLD_FIELDS = [
  'labels',
  'roomStamp',
  'dimension',
  'drawingFont',
  'text',
  'levelMarkFilled',
  'terrainLabels',
];

export function displayV17toV18(display: Data): Data {
  const styles = Object.entries((display['styles'] ?? {}) as Record<string, Data>).map(([id, style]) => [
    id,
    Object.fromEntries(Object.entries(style).filter(([k]) => !OLD_FIELDS.includes(k))),
  ]);
  return { ...display, styles: Object.fromEntries(styles) };
}
