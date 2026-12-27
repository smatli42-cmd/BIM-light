// Barvy a styly SVG (atyp A6): atributy, `style` a jednoduchá pravidla `.třída { fill: … }` z grafických programů.
import { checkCss, type SvgNode } from './svg-xml.ts';

export interface SvgStyle {
  /** null = bez výplně. */
  readonly fill: string | null;
  readonly stroke: string | null;
  readonly strokeWidth: number;
  readonly evenOdd: boolean;
  readonly hidden: boolean;
}

export const BASE_STYLE: SvgStyle = {
  fill: '#000000',
  stroke: null,
  strokeWidth: 1,
  evenOdd: false,
  hidden: false,
};

export type CssRules = ReadonlyMap<string, Readonly<Record<string, string>>>;

/** Tmavá náhrada barvy, kterou program nezná (přechod, vzorek, proměnná). */
const UNKNOWN = '#333333';
const NAMED: Readonly<Record<string, string>> = {
  ...{
    black: '#000000',
    white: '#ffffff',
    red: '#ff0000',
    lime: '#00ff00',
    blue: '#0000ff',
    yellow: '#ffff00',
  },
  ...{
    gray: '#808080',
    grey: '#808080',
    silver: '#c0c0c0',
    maroon: '#800000',
    green: '#008000',
    navy: '#000080',
  },
  ...{
    orange: '#ffa500',
    purple: '#800080',
    teal: '#008080',
    olive: '#808000',
    brown: '#a52a2a',
    gold: '#ffd700',
  },
};
const hex2 = (n: number) =>
  Math.max(0, Math.min(255, Math.round(n)))
    .toString(16)
    .padStart(2, '0');

/** Barva #rrggbb; null = nekreslí se. */
export function colorOf(value: string): string | null {
  const v = value.trim().toLowerCase();
  if (v === 'none' || v === 'transparent') return null;
  if (/^#[0-9a-f]{3,4}$/.test(v))
    return v[4] === '0' ? null : `#${[1, 2, 3].map((i) => `${v[i]}${v[i]}`).join('')}`;
  if (/^#[0-9a-f]{6}([0-9a-f]{2})?$/.test(v)) return v.slice(7) === '00' ? null : v.slice(0, 7);
  const m = /^rgba?\(([^)]*)\)$/.exec(v);
  if (m) {
    const p = (m[1] as string).split(/[\s,/]+/).filter(Boolean);
    if (p.length > 3 && parseFloat(p[3] as string) === 0) return null;
    const n = p.slice(0, 3).map((x) => parseFloat(x) * (x.endsWith('%') ? 2.55 : 1));
    return n.length === 3 && n.every(Number.isFinite) ? `#${n.map(hex2).join('')}` : UNKNOWN;
  }
  return NAMED[v] ?? UNKNOWN;
}

const declarations = (css: string): Record<string, string> =>
  Object.fromEntries(
    css.split(';').flatMap((d) => {
      const i = d.indexOf(':');
      return i > 0
        ? [
            [
              d.slice(0, i).trim().toLowerCase(),
              d
                .slice(i + 1)
                .replace('!important', '')
                .trim(),
            ],
          ]
        : [];
    }),
  );

/** Pravidla tříd ze všech prvků `<style>`; jiné selektory se přeskočí. */
export function cssRules(root: SvgNode): CssRules {
  const out = new Map<string, Record<string, string>>();
  const walk = (n: SvgNode) => {
    if (n.name === 'style') {
      checkCss(n.text);
      for (const m of n.text.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^{}]*)\}/g))
        for (const sel of (m[1] as string).split(',')) {
          const c = /^\.([\w-]+)$/.exec(sel.trim())?.[1];
          if (c) out.set(c, { ...out.get(c), ...declarations(m[2] as string) });
        }
    }
    n.children.forEach(walk);
  };
  walk(root);
  return out;
}

/** Styl prvku z rodiče, atributů, tříd a `style` (v tomto pořadí přednosti). */
export function styleOf(n: SvgNode, parent: SvgStyle, css: CssRules): SvgStyle {
  const classes = (n.attrs['class'] ?? '').split(/\s+/).flatMap((c) => {
    const rule = css.get(c);
    return rule ? [rule] : [];
  });
  const p: Readonly<Record<string, string>> = Object.assign(
    { ...n.attrs },
    ...classes,
    declarations(n.attrs['style'] ?? ''),
  );
  const zero = (k: string) => p[k] !== undefined && parseFloat(p[k]) === 0;
  const fill = p['fill'] === undefined ? parent.fill : colorOf(p['fill']);
  const stroke = p['stroke'] === undefined ? parent.stroke : colorOf(p['stroke']);
  const width = parseFloat(p['stroke-width'] ?? '');
  const rule = p['fill-rule'];
  return {
    fill: zero('fill-opacity') ? null : fill,
    stroke: zero('stroke-opacity') ? null : stroke,
    strokeWidth: Number.isFinite(width) ? Math.max(0, width) : parent.strokeWidth,
    evenOdd: rule === undefined ? parent.evenOdd : rule.trim() === 'evenodd',
    hidden: parent.hidden || p['display'] === 'none' || p['visibility'] === 'hidden' || zero('opacity'),
  };
}
