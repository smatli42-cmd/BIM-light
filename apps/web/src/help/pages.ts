// Stránky nápovědy (návrh nápovědy 4.2, 6.3): markdown v repu `docs/napoveda/`, přibalený do aplikace
// při buildu (funguje offline). Hlavička stránky říká, ke kterým nástrojům, skupinám příkazů a prvkům patří.
import { parseMarkdown, plainText, splitFrontMatter, type Block, type FrontMatter } from './markdown.ts';

export interface HelpPage {
  /** Klíč stránky (adresa `?napoveda=<id>`, odkaz `napoveda:<id>`). */
  readonly id: string;
  readonly title: string;
  /** Oddíl rozcestníku (Začínáme, Prvky stavby, Přehledy…). */
  readonly section: string;
  /** Pořadí v oddílu. */
  readonly order: number;
  /** Nástroje (ToolId), ze kterých vede F1 sem (návrh 6.1, etapa N4). */
  readonly tools: readonly string[];
  /** Skupiny příkazů registru, které stránka popisuje (kontrola v CI, návrh 4.3). */
  readonly groups: readonly string[];
  readonly blocks: readonly Block[];
  /** Prostý text pro hledání. */
  readonly text: string;
  /** Soubor (pro hlášky testů). */
  readonly file: string;
}

type Meta = FrontMatter[string] | undefined;
const list = (v: Meta): string[] => (Array.isArray(v) ? v : v ? [v] : []);
const one = (v: Meta): string => (Array.isArray(v) ? (v[0] ?? '') : (v ?? ''));

/** Stránka z markdownu (soubor jen pro hlášky). */
export function makePage(file: string, src: string): HelpPage {
  const { meta, body } = splitFrontMatter(src);
  const blocks = parseMarkdown(body);
  return {
    id: one(meta['id']) || file.replace(/^.*\/|\.md$/g, ''),
    title: one(meta['nazev']) || file,
    section: one(meta['oddil']) || 'Ostatní',
    order: Number(one(meta['poradi'])) || 99,
    tools: list(meta['nastroje']),
    groups: list(meta['skupiny']),
    blocks,
    text: plainText(blocks),
    file,
  };
}

const SOURCES = import.meta.glob(['../../../../docs/napoveda/**/*.md', '!**/README.md'], {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;

export const HELP_PAGES: readonly HelpPage[] = Object.entries(SOURCES)
  .map(([file, src]) => makePage(file.replace(/^(\.\.\/)+/, ''), src))
  .sort((a, b) => a.order - b.order || a.title.localeCompare(b.title, 'cs'));

/** Rozcestník: první stránka nápovědy. */
export const HOME_PAGE = 'rozcestnik';

export const findPage = (id: string): HelpPage | undefined => HELP_PAGES.find((p) => p.id === id);

/** Oddíly rozcestníku v pořadí podle nejnižšího pořadí stránky v nich. */
export function pageSections(pages: readonly HelpPage[] = HELP_PAGES): [string, HelpPage[]][] {
  const map = new Map<string, HelpPage[]>();
  for (const p of pages) if (p.id !== HOME_PAGE) map.set(p.section, [...(map.get(p.section) ?? []), p]);
  return [...map.entries()];
}

/** Hledání ve stránkách: název má přednost před textem. */
export function searchPages(q: string, pages: readonly HelpPage[] = HELP_PAGES): HelpPage[] {
  const s = q.trim().toLowerCase();
  if (!s) return [];
  const inTitle = pages.filter((p) => p.title.toLowerCase().includes(s));
  const inText = pages.filter((p) => !inTitle.includes(p) && p.text.toLowerCase().includes(s));
  return [...inTitle, ...inText];
}
