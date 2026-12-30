// Jediná brána, kterou jde obrázek složený z textu do stránky jako HTML (bezpečnost 2026-12-30). Do obrázků se dostanou
// názvy, barvy a klíče z otevřeného projektu a ten může být od cizího člověka. Pustí se jen kreslicí značky bez
// skriptů a bez odkazů ven; cokoli jiného = obrázek se nevykreslí. Hlídá tools/bezpecnost-webu.test.mjs.
/** Kreslicí značky; `span` = popisek vedle obrázku. */
const TAGS = new Set(
  (
    'svg g defs path rect circle ellipse line polyline polygon text tspan title clippath mask pattern ' +
    'lineargradient radialgradient stop filter feflood fecomposite image span'
  ).split(' '),
);
const TAG = /<\/?([a-z][a-z0-9]*)((?:\s+[a-z][\w:-]*="[^"<]*")*)\s*\/?>/gi;
/** Text, klíč nebo barva z projektu do obrázku; už ošetřený text nechá, jak je. */
export const esc = (t: string): string =>
  t
    .replace(/&(?!(?:amp|lt|gt|quot);)/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const ATTR = /([a-z][\w:-]*)="([^"]*)"/gi;
/** Odkaz smí vést jen na jiný díl téhož obrázku nebo na obrázek uložený v projektu. */
const LINK = /^(#|blob:|data:image\/(png|jpeg|webp|gif|bmp|svg\+xml)[;,])/i;
const OUTSIDE = /url\((?!#)|javascript:|\\|&(?!amp;|lt;|gt;|quot;)/i;

function safeAttrs(text: string): boolean {
  for (const [, name = '', value = ''] of text.matchAll(ATTR)) {
    if (/^on/i.test(name)) return false;
    if (/href$/i.test(name) || name === 'src') {
      if (!LINK.test(value)) return false;
    } else if (/^(style|fill|stroke|filter|mask|clip-path|marker.*)$/i.test(name) && OUTSIDE.test(value))
      return false;
  }
  return true;
}

/** První místo, kvůli kterému obrázek do stránky nesmí (začátek značky); null = jen kresba. */
export function unsafePart(svg: string): string | null {
  let bad: string | null = null;
  const rest = svg.replace(TAG, (all, tag: string, attrs: string) => {
    if (!TAGS.has(tag.toLowerCase()) || !safeAttrs(attrs)) bad ??= all;
    return '';
  });
  const at = rest.indexOf('<');
  return bad ?? (at < 0 ? null : rest.slice(at, at + 200));
}

/** Je text jen kresba, která nic nespustí ani nestáhne? */
export const isSafeSvg = (svg: string): boolean => unsafePart(svg) === null;

/** Hodnota pro `dangerouslySetInnerHTML`: ověřený obrázek, podezřelý se vynechá. */
export function svgHtml(svg: string): { __html: string } {
  const bad = unsafePart(svg);
  if (bad === null) return { __html: svg };
  console.error(`[obrázek] vynechán, nedovolená značka nebo odkaz: ${bad.slice(0, 200)}`);
  return { __html: '' };
}
