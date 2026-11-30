// Generovaná část nápovědy (návrh nápovědy 4.1): přehled příkazů a dotazů z registru. Nic se nepíše
// ručně – název, popis, skupina, klávesa a parametry jsou ty samé, které vidí tlačítka, Ctrl+K i AI.
import type { CommandRegistry } from '../commands/registry.ts';
import type { JsonSchema } from '../commands/schema.ts';

export interface HelpParam {
  readonly name: string;
  readonly type: string;
  readonly required: boolean;
  readonly description: string;
}

export interface HelpCommand {
  /** Technický název (pro AI a odkazy v nápovědě), např. „wall.create“. */
  readonly name: string;
  readonly label: string;
  readonly description: string;
  readonly shortcut: string;
  readonly params: readonly HelpParam[];
}

export interface HelpCommandGroup {
  readonly group: string;
  readonly commands: readonly HelpCommand[];
}

function typeText(s: JsonSchema): string {
  if (s.enum) return s.enum.map(String).join(' | ');
  if (s.type === 'array') return `seznam ${s.items ? typeText(s.items) : ''}`.trim();
  if (s.oneOf) return 'jedna z variant';
  return s.type ?? '';
}

/** Parametry příkazu z JSON schématu (u variant `oneOf` sjednocené podle jména). */
export function helpParams(schema: JsonSchema): HelpParam[] {
  const shapes = schema.oneOf ?? [schema];
  const out = new Map<string, HelpParam>();
  for (const shape of shapes)
    for (const [name, p] of Object.entries(shape.properties ?? {})) {
      if (out.has(name)) continue;
      const required = shapes.every((x) => x.required?.includes(name) ?? false);
      out.set(name, { name, type: typeText(p), required, description: p.description ?? '' });
    }
  return [...out.values()];
}

const byLabel = (a: HelpCommand, b: HelpCommand) => a.label.localeCompare(b.label, 'cs');

/** Příkazy po skupinách (skupiny i příkazy podle abecedy). `groups` vybere jen některé skupiny. */
export function commandOverview(r: CommandRegistry, groups?: readonly string[]): HelpCommandGroup[] {
  const map = new Map<string, HelpCommand[]>();
  for (const c of r.list()) {
    if (groups && !groups.includes(c.group)) continue;
    const list = map.get(c.group) ?? [];
    list.push({
      name: c.name,
      label: c.label,
      description: c.description,
      shortcut: c.shortcut ?? '',
      params: helpParams(c.params),
    });
    map.set(c.group, list);
  }
  return [...map.entries()]
    .sort((a, b) => a[0].localeCompare(b[0], 'cs'))
    .map(([group, commands]) => ({ group, commands: commands.sort(byLabel) }));
}

/** Dotazy jen pro čtení (co AI z modelu vidí), podle jména. */
export function queryOverview(r: CommandRegistry): HelpCommand[] {
  return r
    .listQueries()
    .map((q) => ({
      name: q.name,
      label: q.name,
      description: q.description,
      shortcut: '',
      params: helpParams(q.params),
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

/** Všechny skupiny příkazů v registru (kontrola, že každá má stránku nápovědy – návrh 4.3 bod 2). */
export const commandGroups = (r: CommandRegistry): string[] =>
  [...new Set(r.list().map((c) => c.group))].sort((a, b) => a.localeCompare(b, 'cs'));
