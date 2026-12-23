// Hledání v registru příkazů pro AI (command.find): slova česky i bez diakritiky a v různých pádech. Slovo dotazu se
// hledá ve jméně, českém názvu, popisu a popisech parametrů; kmeny navíc určí oblast a sloveso (command-words.ts).
// Vzácné slovo váží víc než slovo, které je v popisu každého druhého příkazu.
import type { CommandRegistry, ToolDescription } from '../commands/registry.ts';
import type { JsonSchema } from '../commands/schema.ts';
import { ACTION_WORDS, AREA_WORDS } from './command-words.ts';

export const areaOf = (name: string) => name.split('.')[0] ?? name;

const plain = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
/** Text jako „ slovo slovo “ – hledá se od začátku slova. */
const words = (s: string) => ` ${plain(s).replace(/[^a-z0-9]+/g, ' ')} `;

interface Entry {
  readonly tool: ToolDescription;
  readonly name: string;
  readonly area: string;
  readonly verb: string;
  readonly label: string;
  readonly text: string;
  readonly params: string;
}

/** Popisy parametrů i vnořených (např. „3D pohled“ ve zdroji výkresu). */
function paramText(s: JsonSchema, depth = 0): string {
  if (depth > 3) return '';
  const inner = [...Object.values(s.properties ?? {}), ...(s.items ? [s.items] : []), ...(s.oneOf ?? [])];
  const own = [s.description ?? '', ...(s.enum ?? []).map(String)].join(' ');
  return [own, ...inner.map((x) => paramText(x, depth + 1))].join(' ');
}

const cache = new WeakMap<CommandRegistry, readonly Entry[]>();

function entries(registry: CommandRegistry): readonly Entry[] {
  const known = cache.get(registry);
  const all = registry.toolDescriptions();
  if (known?.length === all.length) return known;
  const list = all.map((tool) => ({
    tool,
    name: plain(tool.name),
    area: areaOf(tool.name),
    verb: tool.name.split('.').slice(1).join('.'),
    label: words(registry.get(tool.name)?.label ?? ''),
    text: words(tool.description),
    params: words(paramText(tool.inputSchema)),
  }));
  cache.set(registry, list);
  return list;
}

/** Slova dotazu; krátká (na, do, a) jen šumí, „3d“ a „2d“ ne. */
const tokensOf = (query: string) =>
  plain(query)
    .split(/[^a-z0-9.]+/)
    .filter((w) => w.length > 2 || /^\dd$/.test(w));

/** Slovo bez koncovky, ať „popiska“ najde „popisky“ a „čalouněný“ najde „čalounění“. */
const stem = (w: string) => (w.length >= 8 ? w.slice(0, -2) : w.length >= 5 ? w.slice(0, -1) : w);

interface Token {
  readonly raw: string;
  readonly stem: string;
  /** Oblast → váha: hlavní (první u kmene) 3, příbuzné 1,5. */
  readonly areas: ReadonlyMap<string, number>;
  readonly verbs: readonly string[];
  /** Váha výskytu v popisu podle vzácnosti. */
  readonly weight: number;
}

function token(raw: string, all: readonly Entry[]): Token {
  const s = stem(raw);
  const fits = (w: string) => raw.startsWith(w) && (w.length > 3 || raw.length <= w.length + 3);
  // Nejdelší kmen: „tiskárna“ je předmět, ne tisk.
  const longest = Math.max(0, ...[...AREA_WORDS, ...ACTION_WORDS].map(([w]) => (fits(w) ? w.length : 0)));
  const starts = (w: string) => w.length === longest && fits(w);
  const areas = new Map<string, number>();
  for (const [w, list] of AREA_WORDS)
    if (starts(w)) list.forEach((a, i) => areas.set(a, Math.max(areas.get(a) ?? 0, i ? 1.5 : 3)));
  const verbs = ACTION_WORDS.flatMap(([w, list]) => (starts(w) ? list : []));
  const found = all.filter((e) => e.text.includes(` ${s}`) || e.label.includes(` ${s}`)).length;
  const weight = found > all.length / 8 ? 0.25 : found > 40 ? 0.75 : 1.5;
  return { raw, stem: s, areas, verbs, weight };
}

function scoreOf(e: Entry, t: Token): number {
  const area = t.areas.get(e.area) ?? (t.areas.has('*Type') && e.area.endsWith('Type') ? 2 : 0);
  // „Zkopírovat“ bez věci = výběr libovolných prvků (selection.*), ne kopie materiálu.
  const verb = t.verbs.some((v) => e.verb.startsWith(v)) ? (e.area === 'selection' ? 2.5 : 2) : 0;
  const text = e.text.includes(` ${t.stem}`) ? t.weight : e.params.includes(` ${t.stem}`) ? t.weight / 3 : 0;
  return (e.name.includes(t.raw) ? 3 : 0) + area + verb + (e.label.includes(` ${t.stem}`) ? 2 : 0) + text;
}

/** Jméno z dotazu nebo z command.run: i s podtržítkem jako jména nástrojů MCP (wall_move → wall.move). */
export function canonicalName(registry: CommandRegistry, name: string): string {
  const known = (n: string) => !!registry.get(n) || !!registry.getQuery(n);
  const dotted = name.replace('_', '.');
  return !known(name) && known(dotted) ? dotted : name;
}

/** Příkazy a dotazy od nejlepší shody; bez slov jen celá oblast podle abecedy. */
export function searchCommands(registry: CommandRegistry, query: string, area: string): ToolDescription[] {
  const all = entries(registry);
  const pool = area ? all.filter((e) => e.area.toLowerCase() === area.toLowerCase()) : all;
  const tokens = tokensOf(query).map((w) => token(w, all));
  if (!tokens.length) return query ? [] : pool.map((e) => e.tool);
  return pool
    .map((e) => {
      const s = tokens.map((t) => scoreOf(e, t));
      return { e, hits: s.filter((x) => x > 0).length, score: s.reduce((a, b) => a + b, 0) };
    })
    .filter((r) => r.hits > 0)
    .sort((a, b) => b.hits - a.hits || b.score - a.score || a.e.name.localeCompare(b.e.name))
    .map((r) => r.e.tool);
}
