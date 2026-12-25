// Změna rozměru základu tažením, polem i příkazem (návrh základů 3.5): jeden výpočet, proto stejný výsledek. Rozměr
// typu platí pro všechny jeho základy; vlastní rozměr kusu je ruční úprava (základ 16).
import { padMain, partSize } from './pads.ts';
import { mainWidth, widthOf } from './resolve.ts';
import type { FootingPart, FootingType, FootingWidth } from './types.ts';

/** Nová šířka pasu: podle stěny se rozdíl rozdělí na oba přesahy, ať osa zůstane. */
function resizedWidth(w: FootingWidth, host: number, width: number): FootingWidth {
  if ('fixed' in w) return { fixed: width };
  const by = (width - (host + w.left + w.right)) / 2;
  return { ...w, left: w.left + by, right: w.right + by, min: Math.min(w.min, width) };
}

/** Zkosená část po zúžení nesmí zůstat nahoře širší než dole. */
function fitted(p: FootingPart): FootingPart {
  const [w, top] = [p.width, p.topWidth];
  if (p.profile !== 'taper' || !top) return p;
  if ('fixed' in w) {
    const length = p.length ?? w.fixed;
    // Bez vlastní délky je nahoře čtverec podle šířky.
    const own = p.topLength ?? ('fixed' in top ? top.fixed : length);
    return {
      ...p,
      ...('fixed' in top && { topWidth: { fixed: Math.min(top.fixed, w.fixed) } }),
      ...((p.topLength !== undefined || own > length) && { topLength: Math.min(own, length) }),
    };
  }
  if ('fixed' in top) return p;
  const least = (k: 'left' | 'right' | 'min') => Math.min(top[k], w[k]);
  return { ...p, topWidth: { from: 'host', left: least('left'), right: least('right'), min: least('min') } };
}

/** Typ pasu, jehož nejširší část má nad nosnou vrstvou `host` šířku `width`. */
export function stripResized(t: FootingType, host: number, width: number): FootingType {
  const main = mainWidth(t, host);
  const was = widthOf(main, host);
  return {
    ...t,
    name: renamed(t.name, { width: was, length: was }, { width, length: width }),
    parts: t.parts.map((p) =>
      p.width === main ? fitted({ ...p, width: resizedWidth(main, host, width) }) : p,
    ),
  };
}

/** Část patky s rozměry; délka stejná jako šířka se nezapisuje. */
export function sizedPart(p: FootingPart, width: number, length: number): FootingPart {
  const { length: _l, ...rest } = p;
  return { ...rest, width: { fixed: width }, ...(length !== width && { length }) };
}

const pairText = (w: number, l: number) => `${Math.round(w)} × ${Math.round(l)}`;

interface Size {
  readonly width: number;
  readonly length: number;
}

/** Název s rozměrem drží s typem krok: „Patka 500 × 500“ → „Patka 600 × 600“, „Pas 600 s bedněním“ → 700. */
function renamed(name: string, was: Size, now: Size): string {
  const pair = pairText(was.width, was.length);
  if (name.includes(pair)) return name.replace(pair, pairText(now.width, now.length));
  const next = now.width === now.length ? String(Math.round(now.width)) : pairText(now.width, now.length);
  return name
    .split(' ')
    .map((x) => (x === String(Math.round(was.width)) ? next : x))
    .join(' ');
}

/** Název typu patky po změně rozměru; přejmenovaný ručně zůstane. */
export function padNameFor(was: FootingType, now: FootingType): string {
  const [a, b] = [padMain(was), padMain(now)];
  return a && b && was.name === now.name ? renamed(now.name, partSize(a), partSize(b)) : now.name;
}

/** Typ patky s rozměrem hlavní části; podkladní vrstvy pod ní si drží přesah. */
export function padResized(t: FootingType, width: number, length: number): FootingType {
  const main = padMain(t);
  if (!main) return t;
  const old = partSize(main);
  const [dw, dl] = [width - old.width, length - old.length];
  const from = t.parts.indexOf(main);
  const parts = t.parts.map((p, i) => {
    if (i < from) return p;
    const s = partSize(p);
    return fitted(sizedPart(p, s.width + dw, s.length + dl));
  });
  const now = { ...t, parts };
  return { ...now, name: padNameFor(t, now) };
}
