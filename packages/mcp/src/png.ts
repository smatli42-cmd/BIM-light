// SVG → PNG pro AI (etapa K0). resvg (@resvg/resvg-js) běží v Node bez prohlížeče a instaluje se přes npm
// s hotovou binárkou pro danou platformu (bez kompilace). Písmo ze systému; bez něj se texty vynechají.
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { Resvg, type ResvgRenderOptions } from '@resvg/resvg-js';

type Fonts = NonNullable<ResvgRenderOptions['font']>;

const SYSTEM_FONTS: Fonts = { loadSystemFonts: true, defaultFontFamily: 'Arial' };

/** Řezy písma kreseb (Arial). Všechna písma Windows se načítají půl vteřiny u každého obrázku znovu. */
const ARIAL = ['arial', 'arialbd', 'ariali', 'arialbi'].map((name) =>
  join(process.env['WINDIR'] ?? 'C:/Windows', 'Fonts', `${name}.ttf`),
);

/** Znaky, které Arial jistě má (latinka, pomlčky, uvozovky, výpustka); jiné si resvg hledá v dalších písmech. */
const IN_ARIAL = /^[\t\n\r\u0020-\u017f\u2013\u2014\u2018-\u201e\u2026]*$/;

let arialReady: boolean | null = null;

/** Písma pro kresbu z jádra: jen Arial, když stačí, jinak všechna ze systému. */
export function drawingFonts(svg: string): Fonts {
  arialReady ??= ARIAL.every((f) => existsSync(f));
  if (!arialReady || !IN_ARIAL.test(svg)) return SYSTEM_FONTS;
  return { loadSystemFonts: false, fontFiles: ARIAL, defaultFontFamily: 'Arial' };
}

/** `width` = šířka v bodech a průhledné pozadí (logo do PDF, písma si volí sám); bez ní velikost podle SVG na bílé. */
export function svgToPng(svg: string, width?: number): Buffer {
  const r = new Resvg(
    svg,
    width
      ? { font: SYSTEM_FONTS, fitTo: { mode: 'width', value: width } }
      : { font: drawingFonts(svg), background: '#ffffff' },
  );
  return r.render().asPng();
}

/** Je to PNG? (hlavička souboru) – pro testy a kontrolu výsledku. */
export const isPng = (b: Uint8Array): boolean =>
  b.length > 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47;
