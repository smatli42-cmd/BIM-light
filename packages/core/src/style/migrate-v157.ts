// Formát 157 → 158, balíček zobrazení 16 → 17 (NZ5): značka schodiště jsou položky `stair.*`; dřívější pole
// `stairSymbol` stylu se odstraní bez převodu (vývojová fáze) – jinak by přísné schéma balíčku soubor odmítlo.
type Data = Record<string, unknown>;

export function displayV16toV17(display: Data): Data {
  const styles = Object.entries((display['styles'] ?? {}) as Record<string, Data>).map(([id, style]) => {
    const { stairSymbol: _old, ...rest } = style;
    return [id, rest] as const;
  });
  return { ...display, styles: Object.fromEntries(styles) };
}
