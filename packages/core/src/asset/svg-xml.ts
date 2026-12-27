// Čtení SVG jako obyčejného textu (atyp A6): vlastní malý parser místo prohlížeče, takže se z nahraného souboru nic
// nespustí ani nenačte. Co by mohlo škodit nebo odkazovat ven, odmítne s důvodem.
import { refuse, SVG_MAX_NODES } from './types.ts';

export interface SvgNode {
  readonly name: string;
  readonly attrs: Readonly<Record<string, string>>;
  readonly children: SvgNode[];
  text: string;
}

const MAX_DEPTH = 60;
const ENTITY: Readonly<Record<string, string>> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };

/** Jen pět základních entit a čísla znaků; vlastní entita dokumentu se nerozbaluje. */
const decoded = (s: string): string =>
  s.replace(/&([^;\s]{1,12});/g, (_, k: string) => {
    if (Object.hasOwn(ENTITY, k)) return ENTITY[k] as string;
    const n = /^#x[0-9a-f]+$/i.test(k)
      ? parseInt(k.slice(2), 16)
      : /^#\d+$/.test(k)
        ? Number(k.slice(1))
        : NaN;
    return n > 0 && n <= 0x10ffff
      ? String.fromCodePoint(n)
      : refuse('SVG používá vlastní entity – uložte ho znovu jako prosté SVG');
  });

const local = (name: string) => name.slice(name.indexOf(':') + 1);

/** Prvky, které smí být v kresbě logem jen omylem, nebo úmyslně škodí. */
const FORBIDDEN: Readonly<Record<string, string>> = {
  script: 'SVG obsahuje skript. Takový soubor program nepřijme.',
  foreignObject: 'SVG obsahuje vloženou webovou stránku (foreignObject). Takový soubor program nepřijme.',
  iframe: 'SVG obsahuje vloženou webovou stránku. Takový soubor program nepřijme.',
  image: 'SVG v sobě má vložený obrázek. Nahrajte ho samostatně jako PNG.',
  use: 'SVG se odkazuje na jiné prvky (use). V grafickém programu převeďte kresbu na křivky.',
  text: 'SVG obsahuje text. V grafickém programu ho převeďte na křivky.',
  animate: 'SVG obsahuje animaci. Uložte ho bez ní.',
  set: 'SVG obsahuje animaci. Uložte ho bez ní.',
};
const OUTSIDE = 'SVG odkazuje na jiný soubor nebo web. Takový soubor program nepřijme.';

/** Odkaz ven, spustitelná adresa nebo vložený soubor ve stylu. */
export function checkCss(value: string): void {
  // Zpětné lomítko a komentář v CSS umí slovo schovat (`u\72l(`), v kresbě loga nejsou k ničemu.
  if (/\\|@import|expression\s*\(|javascript:/i.test(value)) refuse(OUTSIDE);
  for (const m of value.matchAll(/url\s*\(\s*(['"]?)([^)]*)/gi))
    if (!(m[2] ?? '').trim().startsWith('#')) refuse(OUTSIDE);
}

function checkAttr(name: string, value: string): void {
  if (/^on/i.test(name)) refuse('SVG obsahuje skript v atributu. Takový soubor program nepřijme.');
  if (/^href$/i.test(name) && !value.trim().startsWith('#')) refuse(OUTSIDE);
  if (/^(xmlns|space|version|baseProfile|id|class|schemaLocation)$/.test(name)) return;
  if (/javascript:|data:/i.test(value)) refuse(OUTSIDE);
  if (/url|import|\\/i.test(value)) checkCss(value);
}

const ATTR = /([^\s=/"'<>]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/y;

function attrsOf(text: string): Record<string, string> {
  const out: Record<string, string> = {};
  let at = 0;
  while (at < text.length) {
    if (/\s/.test(text[at] as string)) {
      at++;
      continue;
    }
    ATTR.lastIndex = at;
    const m = ATTR.exec(text);
    if (!m) return refuse('SVG je poškozené (atribut nejde přečíst).');
    at = ATTR.lastIndex;
    const full = m[1] as string;
    // Deklarace jmenných prostorů jsou jen názvy, program je nečte.
    if (full === 'xmlns' || full.startsWith('xmlns:')) continue;
    const value = decoded(m[2] ?? m[3] ?? '');
    checkAttr(local(full), value);
    out[local(full)] = value;
  }
  return out;
}

const BROKEN = 'SVG je poškozené (značka není ukončená).';

/** Konec značky `>` mimo uvozovky. */
function tagEnd(s: string, from: number): number {
  let quote = '';
  for (let i = from; i < s.length; i++) {
    const ch = s[i] as string;
    if (quote) {
      if (ch === quote) quote = '';
    } else if (ch === '"' || ch === "'") quote = ch;
    else if (ch === '>') return i;
  }
  return refuse(BROKEN);
}

const after = (s: string, end: string, from: number): number => {
  const i = s.indexOf(end, from);
  return i < 0 ? refuse(BROKEN) : i + end.length;
};

/** Přeskočí poznámku, deklaraci a DOCTYPE bez vlastních entit; vrací nový začátek, nebo -1, když jde o značku. */
function skipped(s: string, i: number, top: SvgNode | undefined): number {
  if (s.startsWith('<!--', i)) return after(s, '-->', i);
  if (s.startsWith('<![CDATA[', i)) {
    const end = after(s, ']]>', i);
    if (top) top.text += s.slice(i + 9, end - 3);
    return end;
  }
  if (s.startsWith('<?', i)) {
    if (/^<\?xml-stylesheet/i.test(s.slice(i, i + 20))) refuse(OUTSIDE);
    return after(s, '?>', i);
  }
  if (s.startsWith('<!', i)) {
    const end = tagEnd(s, i);
    if (/\[|<!ENTITY/i.test(s.slice(i, end)))
      refuse('SVG definuje vlastní entity. Takový soubor program nepřijme.');
    return end + 1;
  }
  return -1;
}

function nodeOf(body: string): SvgNode {
  const m = /^([A-Za-z_][\w:.-]*)/.exec(body);
  if (!m) return refuse('SVG je poškozené (název značky nejde přečíst).');
  const name = local(m[1] as string);
  const why =
    (Object.hasOwn(FORBIDDEN, name) ? FORBIDDEN[name] : undefined) ??
    (/^animate/.test(name) ? FORBIDDEN['animate'] : undefined);
  if (why) refuse(why);
  return { name, attrs: attrsOf(body.slice((m[1] as string).length)), children: [], text: '' };
}

/** Strom prvků SVG; poškozený nebo podezřelý soubor = AssetError. */
export function parseSvg(source: string): SvgNode {
  const s = source.replace(/^\uFEFF/, '');
  const stack: { node: SvgNode; tag: string }[] = [];
  let root: SvgNode | null = null;
  let count = 0;
  for (let i = 0; i < s.length;) {
    const top = stack[stack.length - 1]?.node;
    if (s[i] !== '<') {
      const next = s.indexOf('<', i);
      const end = next < 0 ? s.length : next;
      if (top?.name === 'style') top.text += decoded(s.slice(i, end));
      else if (!top && s.slice(i, end).trim()) refuse('Soubor není SVG.');
      i = end;
      continue;
    }
    const jump = skipped(s, i, top);
    if (jump >= 0) {
      i = jump;
      continue;
    }
    const end = tagEnd(s, i + 1);
    const body = s.slice(i + 1, end).trim();
    i = end + 1;
    if (body.startsWith('/')) {
      if (stack.pop()?.tag !== body.slice(1).trim()) refuse('SVG je poškozené (značky do sebe nesedí).');
      continue;
    }
    if (!top && root) refuse('SVG je poškozené (víc kořenů).');
    const single = body.endsWith('/');
    const node = nodeOf(single ? body.slice(0, -1) : body);
    if (++count > SVG_MAX_NODES) refuse(`SVG má víc než ${SVG_MAX_NODES} prvků. Zjednodušte kresbu.`);
    if (top) top.children.push(node);
    else root = node;
    if (!single) stack.push({ node, tag: /^[\w:.-]+/.exec(body)?.[0] ?? '' });
    if (stack.length > MAX_DEPTH) refuse('SVG je příliš zanořené.');
  }
  if (stack.length) refuse(BROKEN);
  if (root?.name !== 'svg') return refuse('Soubor není SVG.');
  return root;
}
