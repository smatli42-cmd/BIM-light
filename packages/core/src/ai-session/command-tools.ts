// Obecný přístup AI k celému registru (rozšíření etapy K0 z 2026-12-09 na pokyn uživatele, základy 6 a 15):
// command.find hledá příkazy a dotazy registru, command.run je spustí stejnou cestou jako nástroje sady
// (kontrola schématu, rozdíl a nálezy, dryRun, dávka = jeden krok Zpět). Jen jména z registru – žádný kód,
// žádné soubory; model mění dál jen příkazy registru.
import type { CommandRegistry, ToolDescription } from '../commands/registry.ts';
import type { JsonSchema } from '../commands/schema.ts';

export const COMMAND_TOOLS: readonly ToolDescription[] = [
  {
    name: 'command.find',
    description:
      'Najde příkaz nebo dotaz programu v celém registru (stěny, desky, podlaží, místnosti, okna a dveře, ' +
      'střechy, kóty, pohledy, styly, materiály… – vše, co jde udělat myší). Bez query vrátí oblasti (area) ' +
      's počty. query = slova ze jména nebo popisu (česky i jméno, např. „posun stěny“, „slab.edges“), area = ' +
      'oblast (wall, slab, storey…). Vrací name, readOnly, popis a zkrácené parametry (* = povinný); přesné ' +
      'jméno vrátí úplné schéma a příklady. Spouští se command_run.',
    inputSchema: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'slova ze jména nebo popisu, nebo přesné jméno' },
        area: { type: 'string', description: 'oblast = začátek jména před tečkou (wall, slab, storey…)' },
        limit: {
          type: 'integer',
          minimum: 1,
          maximum: 40,
          description: 'nejvýš kolik výsledků (výchozí 12)',
        },
      },
      additionalProperties: false,
    },
    readOnly: true,
    examples: [{}, { query: 'posun stěny' }, { query: 'wall.move' }, { area: 'slab', limit: 20 }],
  },
  {
    name: 'command.run',
    description:
      'Spustí příkaz nebo dotaz registru podle jména z command_find (na cokoli mimo sadu schodiště). Parametry ' +
      'args se kontrolují schématem; zápis vrací diff a findings jako ostatní zápisy, dryRun: true = nanečisto. ' +
      'Uvnitř ai_batch jde do jednoho kroku Zpět, mimo dávku je každý zápis krok „AI: …“. Soubor .bim nikdy ' +
      'nepřepisuj jako text – každá změna jde přes command_run.',
    inputSchema: {
      type: 'object',
      properties: {
        name: { type: 'string', description: 'jméno příkazu nebo dotazu z command_find (např. wall.move)' },
        args: { type: 'object', description: 'parametry podle schématu příkazu (výchozí {})' },
        dryRun: { type: 'boolean', description: 'nanečisto: vrátí rozdíl a nálezy, model nezmění' },
      },
      required: ['name'],
      additionalProperties: false,
    },
    readOnly: false,
    examples: [
      { name: 'wall.list' },
      { name: 'wall.move', args: { wallIds: ['W1'], vector: { x: 1000, y: 0 } }, dryRun: true },
    ],
  },
];

/** České kmeny slov → oblast registru (hledání „posun stěny“ najde wall.*). */
const AREA_WORDS: readonly (readonly [string, readonly string[]])[] = [
  ['sten', ['wall', 'wallType', 'wallTag']],
  ['desk', ['slab', 'slabType', 'slabOpening']],
  ['podlah', ['slab', 'slabType']],
  ['strop', ['slab', 'slabType']],
  ['podlaz', ['storey']],
  ['mistnost', ['room', 'roomCategory', 'roomElevation']],
  ['okn', ['opening', 'windowType', 'window']],
  ['dver', ['opening', 'windowType']],
  ['otvor', ['opening', 'slabOpening']],
  ['strech', ['roof', 'roofType', 'roofFrame', 'dormer', 'drain']],
  ['spad', ['slab', 'drain']],
  ['vpust', ['drain']],
  ['kot', ['dimension', 'levelDim', 'sectionDim', 'planLevelDim']],
  ['schod', ['stair', 'stairType']],
  ['zabradl', ['railing', 'railingType']],
  ['nosnik', ['beam', 'beamType']],
  ['pohled', ['view', 'elevation']],
  ['rez', ['section', 'sectionPreset']],
  ['styl', ['style']],
  ['materi', ['material']],
  ['obklad', ['covering', 'coveringType']],
  ['skupin', ['group']],
  ['vyber', ['selection']],
];

const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const areaOf = (name: string) => name.split('.')[0] ?? name;
const clip = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);

/** Zkrácený popis parametru: typ, výčet, vnořené klíče (* = povinný) a začátek popisu. */
function briefParam(s: JsonSchema): string {
  const keys = (o: JsonSchema) =>
    Object.keys(o.properties ?? {})
      .map((k) => (o.required?.includes(k) ? `${k}*` : k))
      .join(', ');
  let type: string = s.type ?? (s.oneOf ? 'oneOf' : 'any');
  if (s.enum) type = s.enum.map(String).join('|');
  else if (s.type === 'object' && s.properties) type = `object {${keys(s)}}`;
  else if (s.type === 'array' && s.items) type = `array of ${briefParam({ ...s.items, description: '' })}`;
  return s.description ? `${type} – ${clip(s.description, 90)}` : type;
}

/** Zkrácené schéma: povinné klíče a jeden řádek na parametr (alternativy oneOf zvlášť). */
export function briefSchema(s: JsonSchema): unknown {
  if (s.oneOf) return { oneOf: s.oneOf.map(briefSchema) };
  const props = Object.entries(s.properties ?? {}).map(([k, v]) => [k, briefParam(v)] as const);
  return { required: s.required ?? [], params: Object.fromEntries(props) };
}

function score(t: ToolDescription, tokens: readonly string[]): { hits: number; score: number } {
  const name = norm(t.name);
  const area = areaOf(t.name);
  const desc = norm(t.description);
  let hits = 0;
  let total = 0;
  for (const tok of tokens) {
    const byArea = AREA_WORDS.some(([w, areas]) => tok.startsWith(w) && areas.includes(area));
    const s = (name.includes(tok) ? 3 : 0) + (byArea ? 2 : 0) + (desc.includes(tok) ? 1 : 0);
    if (s) hits++;
    total += s;
  }
  return { hits, score: total };
}

/** Odpověď command.find: přehled oblastí, nebo nalezené příkazy a dotazy. */
export function findCommands(registry: CommandRegistry, p: Record<string, unknown>) {
  const all = registry.toolDescriptions();
  const query = typeof p['query'] === 'string' ? p['query'].trim() : '';
  const area = typeof p['area'] === 'string' ? p['area'] : '';
  const limit = Math.min(Math.max(Number(p['limit']) || 12, 1), 40);
  const exact = all.find((t) => t.name === query);
  if (exact) return { total: 1, results: [exact] };
  const pool = area ? all.filter((t) => areaOf(t.name) === area) : all;
  if (!query && !area)
    return { total: all.length, areas: areaCounts(all), hint: 'command_find {query | area}' };
  // Krátká slova (na, do, a) hledání jen zašumí.
  const tokens = norm(query)
    .split(/[^a-z0-9.]+/)
    .filter((w) => w.length > 2);
  const rows = pool
    .map((t) => ({ t, ...(tokens.length ? score(t, tokens) : { hits: 1, score: 0 }) }))
    .filter((r) => r.hits > 0)
    .sort((a, b) => b.hits - a.hits || b.score - a.score || a.t.name.localeCompare(b.t.name));
  const results = rows.slice(0, limit).map(({ t }) => ({
    name: t.name,
    readOnly: t.readOnly,
    description: clip(t.description, 220),
    input: briefSchema(t.inputSchema),
  }));
  return { total: rows.length, results, ...(rows.length > limit ? { more: rows.length - limit } : {}) };
}

function areaCounts(all: readonly ToolDescription[]) {
  const m = new Map<string, { area: string; commands: number; queries: number }>();
  for (const t of all) {
    const a = areaOf(t.name);
    const row = m.get(a) ?? { area: a, commands: 0, queries: 0 };
    if (t.readOnly) row.queries++;
    else row.commands++;
    m.set(a, row);
  }
  return [...m.values()].sort((a, b) => b.commands + b.queries - (a.commands + a.queries));
}

function distance(a: string, b: string): number {
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++)
      row[j] = Math.min(
        (prev[j] ?? 0) + 1,
        (row[j - 1] ?? 0) + 1,
        (prev[j - 1] ?? 0) + (a[i - 1] === b[j - 1] ? 0 : 1),
      );
    prev = row;
  }
  return prev[b.length] ?? 0;
}

/** Nejpodobnější jména registru (neznámé jméno v command.run). */
export function similarNames(registry: CommandRegistry, name: string, count = 5): string[] {
  const want = name.toLowerCase();
  return registry
    .toolDescriptions()
    .map((t) => ({ n: t.name, d: distance(want, t.name.toLowerCase()) }))
    .sort((a, b) => a.d - b.d || a.n.localeCompare(b.n))
    .slice(0, count)
    .map((r) => r.n);
}

/** Volání jen čte (command.find, command.run s dotazem) – stránka ho pustí i během okna AI a po Přerušit. */
export function callReadsOnly(
  registry: CommandRegistry,
  tool: string,
  args: Record<string, unknown>,
): boolean {
  if (tool === 'command.find') return true;
  if (tool === 'command.run') return typeof args['name'] === 'string' && !!registry.getQuery(args['name']);
  return !!registry.getQuery(tool);
}
