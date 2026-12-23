// Který soubor písma je který řez. Prohlížeč pod jednou rodinou vrací i řezy Black, Light nebo Narrow; výkres zná jen
// obyčejné, tučné a kurzívu, a jiný řez by se jinak vložil místo obyčejného.
export interface FontCut<T> {
  readonly font: T;
  readonly bold: boolean;
  readonly italic: boolean;
}

const BASIC =
  /^(regular|normal|roman|book|standard|obyčejné|normální|bold|tučné|italic|oblique|kurz[ií]va|\s)*$/i;

/** Čtyři základní řezy rodiny; rodina bez nich (jen Light) vrátí, co má. */
export function basicCuts<T extends { readonly style: string }>(fonts: readonly T[]): FontCut<T>[] {
  const basic = fonts.filter((f) => BASIC.test(f.style));
  return (basic.length ? basic : fonts).map((font) => ({
    font,
    bold: /bold|tučn/i.test(font.style),
    italic: /italic|oblique|kurz/i.test(font.style),
  }));
}
