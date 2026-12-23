// SVG → PNG pro AI (etapa K0). resvg (@resvg/resvg-js) běží v Node bez prohlížeče a instaluje se přes npm
// s hotovou binárkou pro danou platformu (bez kompilace). Písmo ze systému; bez něj se texty vynechají.
import { Resvg } from '@resvg/resvg-js';

/** `width` = šířka v bodech a průhledné pozadí (logo do PDF); bez ní velikost podle SVG na bílé. */
export function svgToPng(svg: string, width?: number): Buffer {
  const r = new Resvg(svg, {
    font: { loadSystemFonts: true, defaultFontFamily: 'Arial' },
    ...(width ? { fitTo: { mode: 'width' as const, value: width } } : { background: '#ffffff' }),
  });
  return r.render().asPng();
}

/** Je to PNG? (hlavička souboru) – pro testy a kontrolu výsledku. */
export const isPng = (b: Uint8Array): boolean =>
  b.length > 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47;
