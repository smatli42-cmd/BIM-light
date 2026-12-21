// Texty DXF (TEXT, ATTRIB, ATTDEF, MTEXT) → texty 2D kresby: řídicí znaky %%c / %%d / %%p, formátování MTEXT se
// vynechá, \P = nový řádek (samostatný text). Text kresby je vodorovný (Archicad), natočení se nepřevezme.
import type { DraftShape, TextAlign } from '../drafting/types.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Rec } from './types.ts';
import { need, numOf, pointOf, strOf } from './values.ts';

const SPECIAL: Readonly<Record<string, string>> = { c: 'Ø', d: '°', p: '±', u: '', o: '', k: '', '%': '%' };

/** Řídicí znaky AutoCADu: %%c Ø, %%d °, %%p ±, %%nnn kód znaku; podtržení se vynechá. */
export const controlChars = (s: string): string =>
  s.replace(/%%(\d{3}|[cdpuok%])/gi, (_, k: string) =>
    /^\d/.test(k) ? String.fromCharCode(Number(k)) : (SPECIAL[k.toLowerCase()] ?? ''),
  );

/** Značky formátu MTEXT: \X…; s parametrem, \L přepínače, \S zlomek, \P řádek, \\ \{ \} znaky, { } skupiny. */
const FORMAT = /\\(?:S([^;]*);|[ACFHQTWcfp][^;\\{}]*;|([\\{}PNX~LlOoKk]))|\^J|[{}]/g;

/** MTEXT bez formátování; řádky odděluje „\n“. */
export function plainMtext(s: string): string {
  const out = s.replace(FORMAT, (all: string, fraction?: string, sign?: string) => {
    if (fraction !== undefined) return fraction.replace(/[\^#]/, '/');
    if (all === '^J' || sign === 'P' || sign === 'N' || sign === 'X') return '\n';
    if (sign === '~') return ' ';
    return sign && '\\{}'.includes(sign) ? sign : '';
  });
  return controlChars(out);
}

const ALIGN: readonly TextAlign[] = ['left', 'center', 'right'];

/** Posun `up` kolmo k účaří textu natočeného o `deg`. */
const raise = (p: Vec2, up: number, deg: number): Vec2 => {
  const t = (deg * Math.PI) / 180;
  return { x: p.x - up * Math.sin(t), y: p.y + up * Math.cos(t) };
};

const shape = (at: Vec2, text: string, height: number, align: TextAlign): DraftShape => ({
  kind: 'text',
  at,
  text,
  height,
  align,
});

/** TEXT, ATTRIB, ATTDEF; vložný bod kresby je uprostřed výšky písma. */
export function textShapes(r: Rec): DraftShape[] {
  const text = controlChars(strOf(r, 1) ?? '').trim();
  if (!text) return [];
  const h = need(r, 40);
  const hor = numOf(r, 72, 0);
  const ver = numOf(r, r.type === 'TEXT' ? 73 : 74, 0);
  const deg = numOf(r, 50, 0);
  const first = pointOf(r, 10);
  const second = strOf(r, 11) === undefined ? first : pointOf(r, 11);
  // Zarovnat mezi dva body (3 = Aligned, 5 = Fit): střed mezi nimi.
  const between = hor === 3 || hor === 5;
  const at = between
    ? { x: (first.x + second.x) / 2, y: (first.y + second.y) / 2 }
    : hor === 0 && ver === 0
      ? first
      : second;
  const middle = hor === 4 || ver === 2;
  const up = middle ? 0 : ver === 3 ? -h / 2 : h / 2;
  const align = between || hor === 4 ? 'center' : (ALIGN[hor] ?? 'left');
  return [shape(raise(at, up, deg), text, h, align)];
}

/** Rozteč řádků MTEXT (AutoCAD: 5/3 výšky písma). */
const LINE = 5 / 3;

export function mtextShapes(r: Rec): DraftShape[] {
  const parts = r.pairs.filter(([c]) => c === 3 || c === 1).map(([, v]) => v);
  const lines = plainMtext(parts.join('')).split('\n');
  const h = need(r, 40);
  const attach = Math.min(9, Math.max(1, numOf(r, 71, 1)));
  const align = ALIGN[(attach - 1) % 3] ?? 'left';
  const row = Math.floor((attach - 1) / 3);
  const step = h * LINE * numOf(r, 44, 1);
  const deg =
    strOf(r, 11) === undefined ? numOf(r, 50, 0) : (Math.atan2(need(r, 21), need(r, 11)) * 180) / Math.PI;
  const total = h + step * (lines.length - 1);
  const top = row === 0 ? -h / 2 : row === 1 ? total / 2 - h / 2 : total - h / 2;
  const at = pointOf(r, 10);
  return lines.flatMap((l, i) =>
    l.trim() ? [shape(raise(at, top - i * step, deg), l.trim(), h, align)] : [],
  );
}
