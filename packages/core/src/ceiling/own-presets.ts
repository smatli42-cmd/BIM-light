// Vlastní předlohy podhledů v projektu (pokyn uživatele 2026-12-28: šablona nese všechno, co si uživatel uloží).
// Záznam = předloha s id; stejnou předlohu drží i prohlížeč, seznam v panelu je sjednocení obou.
import { sameContent } from '../clipboard/remap.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import type { CeilingPreset } from './presets.ts';

export interface OwnCeilingPreset extends CeilingPreset {
  readonly id: Id;
}

/** Předloha bez id záznamu (tvar pro ceiling.create a prohlížeč). */
export const presetBody = ({ id: _i, ...p }: OwnCeilingPreset): CeilingPreset => p;

export const projectPresets = (m: Model): OwnCeilingPreset[] => Object.values(m.ceilingPresets);

export interface PresetRow {
  /** Název u předlohy z prohlížeče, jinak id záznamu projektu. */
  readonly key: string;
  readonly preset: CeilingPreset;
  readonly browser: boolean;
  /** Id záznamu projektu, když ji má i projekt. */
  readonly projectId?: Id;
}

/** Táž předloha v projektu: stejný tvar a stejný název, nebo název s číslem, které dostal při shodě názvů. */
export function presetTwin(own: readonly OwnCeilingPreset[], p: CeilingPreset): OwnCeilingPreset | undefined {
  const same = own.filter((x) => sameContent({ ...presetBody(x), name: '' }, { ...p, name: '' }));
  const numbered = (name: string) =>
    name.startsWith(`${p.name} `) && /^\d+$/.test(name.slice(p.name.length + 1));
  return same.find((x) => x.name === p.name) ?? same.find((x) => numbered(x.name));
}

/** Předlohy projektu a prohlížeče dohromady: stejné jednou, stejný název s jiným obsahem obě. */
export function presetRows(m: Model, browser: readonly CeilingPreset[]): PresetRow[] {
  const own = projectPresets(m);
  const names = new Set(browser.map((p) => p.name));
  const used = new Set<Id>();
  const rows = browser.map((p): PresetRow => {
    // Záznam, který patří jiné předloze prohlížeče podle názvu, se nebere.
    const hit = presetTwin(
      own.filter((x) => !used.has(x.id) && (x.name === p.name || !names.has(x.name))),
      p,
    );
    if (hit) used.add(hit.id);
    return { key: p.name, preset: p, browser: true, ...(hit && { projectId: hit.id }) };
  });
  const rest = own.filter((x) => !used.has(x.id));
  return [
    ...rows,
    ...rest.map((x): PresetRow => ({ key: x.id, preset: presetBody(x), browser: false, projectId: x.id })),
  ];
}
